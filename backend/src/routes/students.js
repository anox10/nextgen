import express from 'express';
import { z } from 'zod';
import { Student, studentSchema, studentUpdateSchema } from '../models/Student.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { requireStudentAccess } from '../middleware/studentAccess.js';
import { validate } from '../middleware/validate.js';
import { SchoolAccounts } from '../models/SchoolAccounts.js';

const router = express.Router();
router.use(authenticate);

const studentSelfUpdateSchema = z.object({
  full_name: z.string().min(2).max(255).optional(),
  phone: z.string().max(20).nullable().optional(),
  address: z.string().nullable().optional(),
  date_of_birth: z.string().date().nullable().optional(),
});

const teacherUpdateSchema = z.object({
  grade: z.string().max(50).nullable().optional(),
  class_name: z.string().max(100).nullable().optional(),
});

const validateUpdateForRole = (req, res, next) => {
  const schema = req.user.role === 'admin'
    ? studentUpdateSchema
    : req.user.role === 'teacher'
      ? teacherUpdateSchema
      : studentSelfUpdateSchema;
  return validate(schema)(req, res, next);
};

router.get('/', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    if (req.user.role === 'student') {
      const student = await Student.findById(req.user.id);
      if (!student) return res.status(404).json({ error: 'Student not found' });
      return res.json({ students: [student], total: 1 });
    }

    if (req.user.role === 'teacher') {
      const students = await SchoolAccounts.getAssignedStudents(req.user.id);
      return res.json({ students, total: students.length });
    }

    const students = await Student.findAll({
      limit: Math.min(Number(req.query.limit) || 50, 100),
      offset: Math.max(Number(req.query.offset) || 0, 0),
      status: req.query.status,
      search: req.query.search,
    });
    return res.json({ students, limit: Math.min(Number(req.query.limit) || 50, 100) });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', authorize('admin', 'teacher', 'student'), requireStudentAccess, async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    const stats = await Student.getStats(student.id);
    return res.json({ student, stats });
  } catch (error) {
    return next(error);
  }
});

router.post('/', authorize('admin'), validate(studentSchema), async (req, res, next) => {
  try {
    return res.status(201).json({ student: await Student.create(req.body) });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', authorize('admin', 'teacher', 'student'), validateUpdateForRole, requireStudentAccess, async (req, res, next) => {
  try {
    const student = await Student.update(req.params.id, req.body, { selfService: req.user.role !== 'admin' });
    if (!student) return res.status(404).json({ error: 'Student not found' });
    return res.json({ student });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    if (!(await Student.delete(req.params.id))) return res.status(404).json({ error: 'Student not found' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
