import express from 'express';
import { z } from 'zod';
import { query } from '../../../database/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { canAccessStudent } from '../middleware/studentAccess.js';
import { validate } from '../middleware/validate.js';
import { Student, studentUpdateSchema } from '../models/Student.js';
import { SchoolAccounts } from '../models/SchoolAccounts.js';

const router = express.Router();

const studentSelfUpdateSchema = z.object({
  full_name: z.string().min(2).max(255).optional(),
  phone: z.string().max(20).nullable().optional(),
  address: z.string().nullable().optional(),
  date_of_birth: z.string().date().nullable().optional(),
});

const teacherSelfUpdateSchema = z.object({
  full_name: z.string().min(2).max(255).optional(),
  phone: z.string().max(20).nullable().optional(),
  subjects: z.array(z.string().min(1).max(100)).optional(),
});

const teacherUpdateSchema = z.object({
  email: z.string().email().max(255).optional(),
  password: z.string().min(12).max(128).optional(),
  full_name: z.string().min(2).max(255).optional(),
  subjects: z.array(z.string().min(1).max(100)).optional(),
  hire_date: z.string().date().nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  account_status: z.enum(['active', 'inactive']).optional(),
  phone: z.string().max(20).nullable().optional(),
});

const teacherStudentUpdateSchema = z.object({
  grade: z.string().max(50).nullable().optional(),
  class_name: z.string().max(100).nullable().optional(),
});

const ownerSelfUpdateSchema = z.object({
  full_name: z.string().min(2).max(255).optional(),
  phone: z.string().max(20).nullable().optional(),
});

const attendanceSchema = z.object({
  teacher_id: z.string().uuid().optional(),
  student_id: z.string().uuid(),
  status: z.enum(['present', 'absent']),
  date: z.string().date().optional(),
  period: z.union([z.literal(1), z.literal(2)]).default(1),
});

const bulkAttendanceSchema = z.object({
  teacher_id: z.string().uuid().optional(),
  status: z.enum(['present', 'absent']),
  date: z.string().date().optional(),
  period: z.union([z.literal(1), z.literal(2)]).default(1),
});

const panel = (...roles) => [authenticate, authorize(...roles)];

router.get('/student', ...panel('student', 'admin'), async (req, res, next) => {
  try {
    const studentId = req.user.role === 'admin' ? req.query.student_id : req.user.id;
    if (!studentId) return res.status(400).json({ error: 'student_id is required for admin access' });
    const student = await Student.findById(studentId);
    if (!student) return res.status(404).json({ error: 'Student profile not found' });
    const stats = await Student.getStats(student.id);
    return res.json({ panel: 'student', student, stats });
  } catch (error) {
    return next(error);
  }
});

router.patch('/student/profile', ...panel('student', 'admin'), async (req, res, next) => {
  try {
    const studentId = req.user.role === 'admin' ? req.query.student_id : req.user.id;
    if (!studentId) return res.status(400).json({ error: 'student_id is required for admin access' });
    const schema = req.user.role === 'admin' ? studentUpdateSchema : studentSelfUpdateSchema;
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    const student = await Student.update(studentId, parsed.data, { selfService: req.user.role !== 'admin' });
    if (!student) return res.status(404).json({ error: 'Student profile not found' });
    return res.json({ student });
  } catch (error) {
    return next(error);
  }
});

router.get('/teacher', ...panel('teacher', 'admin'), async (req, res, next) => {
  try {
    const teacherId = req.user.role === 'admin' ? req.query.teacher_id : req.user.id;
    if (!teacherId) return res.status(400).json({ error: 'teacher_id is required for admin access' });
    const teacher = await SchoolAccounts.findTeacher(teacherId);
    if (!teacher) return res.status(404).json({ error: 'Teacher profile not found' });
    const students = await SchoolAccounts.getAssignedStudents(teacher.id);
    return res.json({ panel: 'teacher', teacher, students });
  } catch (error) {
    return next(error);
  }
});

router.patch('/teacher/profile', ...panel('teacher', 'admin'), async (req, res, next) => {
  try {
    const teacherId = req.user.role === 'admin' ? req.query.teacher_id : req.user.id;
    if (!teacherId) return res.status(400).json({ error: 'teacher_id is required for admin access' });
    const schema = req.user.role === 'admin' ? teacherUpdateSchema : teacherSelfUpdateSchema;
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    const teacher = await SchoolAccounts.updateTeacher(teacherId, parsed.data);
    if (!teacher) return res.status(404).json({ error: 'Teacher profile not found' });
    return res.json({ teacher });
  } catch (error) {
    return next(error);
  }
});

router.get('/teacher/students/:studentId', ...panel('teacher', 'admin'), async (req, res, next) => {
  try {
    if (req.user.role !== 'admin' && !(await canAccessStudent(req.user, req.params.studentId))) {
      return res.status(403).json({ error: 'Student is not assigned to this teacher' });
    }
    const student = await Student.findById(req.params.studentId);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    const stats = await Student.getStats(student.id);
    return res.json({ student, stats });
  } catch (error) {
    return next(error);
  }
});

router.patch(
  '/teacher/students/:studentId',
  ...panel('teacher', 'admin'),
  validate(teacherStudentUpdateSchema),
  async (req, res, next) => {
    try {
      if (req.user.role !== 'admin' && !(await canAccessStudent(req.user, req.params.studentId))) {
        return res.status(403).json({ error: 'Student is not assigned to this teacher' });
      }
      const student = await Student.update(req.params.studentId, req.body, { selfService: true });
      if (!student) return res.status(404).json({ error: 'Student not found' });
      return res.json({ student });
    } catch (error) {
      return next(error);
    }
  },
);

router.get('/teacher/attendance', ...panel('teacher', 'admin'), async (req, res, next) => {
  try {
    const parsedDate = z.string().date().safeParse(req.query.date);
    if (!parsedDate.success) return res.status(400).json({ error: 'A valid date is required' });
    const parsedPeriod = z.coerce.number().int().min(1).max(2).safeParse(req.query.period ?? '1');
    if (!parsedPeriod.success) return res.status(400).json({ error: 'Period must be 1 or 2' });
    const teacherId = req.user.role === 'admin' ? req.query.teacher_id : req.user.id;
    if (!teacherId) return res.status(400).json({ error: 'teacher_id is required for admin access' });
    const { rows } = await query(
      `SELECT a.id, a.student_id, s.full_name AS student_name, a.status,
              a.attendance_date AS date, a.marked_at AS timestamp
       FROM teacher_attendance a
       JOIN students s ON s.id = a.student_id
       WHERE a.teacher_id = $1 AND a.attendance_date = $2 AND a.period = $3
       ORDER BY s.full_name`,
      [teacherId, parsedDate.data, parsedPeriod.data],
    );
    const { rows: summaries } = await query(
      `SELECT ts.student_id,
              (COUNT(a.id) FILTER (WHERE a.status = 'present'))::int AS present_sessions,
              COUNT(a.id)::int AS total_sessions,
              CASE WHEN COUNT(a.id) = 0 THEN 0
                   ELSE ROUND(COUNT(a.id) FILTER (WHERE a.status = 'present') * 100.0 / COUNT(a.id))::int
              END AS attendance_percentage
       FROM teacher_students ts
       LEFT JOIN teacher_attendance a
         ON a.teacher_id = ts.teacher_id AND a.student_id = ts.student_id
       WHERE ts.teacher_id = $1
       GROUP BY ts.student_id`,
      [teacherId],
    );
    return res.json({ records: rows, summaries, period: parsedPeriod.data });
  } catch (error) {
    return next(error);
  }
});

router.post('/teacher/attendance/bulk', ...panel('teacher', 'admin'), validate(bulkAttendanceSchema), async (req, res, next) => {
  try {
    const teacherId = req.user.role === 'admin' ? req.body.teacher_id : req.user.id;
    if (!teacherId) return res.status(400).json({ error: 'teacher_id is required for admin access' });
    const { rows } = await query(
      `INSERT INTO teacher_attendance (teacher_id, student_id, status, attendance_date, period)
       SELECT teacher_id, student_id, $2, COALESCE($4::date, CURRENT_DATE), $3
       FROM teacher_students
       WHERE teacher_id = $1
       ON CONFLICT (teacher_id, student_id, attendance_date, period)
       DO UPDATE SET status = EXCLUDED.status, marked_at = NOW()
       RETURNING id, student_id, status, attendance_date AS date, period, marked_at AS timestamp`,
      [teacherId, req.body.status, req.body.period, req.body.date ?? null],
    );
    return res.json({ records: rows });
  } catch (error) {
    return next(error);
  }
});

router.post('/teacher/attendance', ...panel('teacher', 'admin'), validate(attendanceSchema), async (req, res, next) => {
  try {
    const teacherId = req.user.role === 'admin' ? req.body.teacher_id : req.user.id;
    if (!teacherId) return res.status(400).json({ error: 'teacher_id is required for admin access' });
    const { rows } = await query(
      `INSERT INTO teacher_attendance (teacher_id, student_id, status, attendance_date, period)
       SELECT $1, $2, $3, COALESCE($4::date, CURRENT_DATE), $5
       WHERE EXISTS (
         SELECT 1 FROM teacher_students
         WHERE teacher_id = $1 AND student_id = $2
       )
       ON CONFLICT (teacher_id, student_id, attendance_date, period)
       DO UPDATE SET status = EXCLUDED.status, marked_at = NOW()
       RETURNING id, student_id, status, attendance_date AS date, period, marked_at AS timestamp`,
      [teacherId, req.body.student_id, req.body.status, req.body.date ?? null, req.body.period],
    );
    if (!rows.length) return res.status(403).json({ error: 'Student is not assigned to this teacher' });
    return res.json({ record: rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.get('/owner', ...panel('owner', 'admin'), async (req, res, next) => {
  try {
    const owner = await SchoolAccounts.findOwner();
    if (!owner || (req.user.role !== 'admin' && owner.id !== req.user.id)) {
      return res.status(404).json({ error: 'Owner profile not found' });
    }
    return res.json({ panel: 'owner', owner });
  } catch (error) {
    return next(error);
  }
});

router.patch('/owner/profile', ...panel('owner', 'admin'), async (req, res, next) => {
  try {
    const parsed = ownerSelfUpdateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues });
    const currentOwner = req.user.role === 'admin' ? await SchoolAccounts.findOwner() : null;
    const ownerId = currentOwner?.id ?? req.user.id;
    const owner = await SchoolAccounts.updateOwner(ownerId, parsed.data);
    if (!owner) return res.status(404).json({ error: 'Owner profile not found' });
    return res.json({ owner });
  } catch (error) {
    return next(error);
  }
});

router.get('/admin', ...panel('admin'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT
        (SELECT COUNT(*) FROM students) AS students,
        (SELECT COUNT(*) FROM teachers) AS teachers,
        (SELECT COUNT(*) FROM orders) AS orders,
        (SELECT COUNT(*) FROM expenses) AS expenses,
        (SELECT COUNT(*) FROM deadlines) AS deadlines`,
    );
    return res.json({ panel: 'admin', summary: rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
