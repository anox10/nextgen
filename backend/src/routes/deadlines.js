import express from 'express';
import { z } from 'zod';
import { Deadline, deadlineSchema, deadlineUpdateSchema } from '../models/Deadline.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getAccessibleStudentIds, requireStudentAccess } from '../middleware/studentAccess.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();
router.use(authenticate);

async function selectedStudentId(req, res) {
  const studentId = req.user.role === 'student' ? req.user.id : req.query.student_id;
  if (!studentId) {
    res.status(400).json({ error: 'student_id is required' });
    return null;
  }
  const studentIds = await getAccessibleStudentIds(req.user);
  if (studentIds !== null && !studentIds.includes(studentId)) {
    res.status(403).json({ error: 'Access denied to this student record' });
    return null;
  }
  return studentId;
}

router.get('/', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const studentIds = await getAccessibleStudentIds(req.user);
    const deadlines = req.user.role === 'student'
      ? await Deadline.findByStudent(req.user.id, {
        limit, offset, status: req.query.status, type: req.query.type,
        course: req.query.course, upcomingOnly: req.query.upcomingOnly === 'true',
      })
      : await Deadline.findAll({
        limit, offset, status: req.query.status, type: req.query.type,
        student_id: req.user.role === 'admin' ? req.query.student_id : undefined,
        course: req.query.course, overdueOnly: req.query.overdueOnly === 'true',
        studentIds,
      });
    return res.json({ deadlines, limit, offset });
  } catch (error) {
    return next(error);
  }
});

router.get('/upcoming', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentId = await selectedStudentId(req, res);
    if (!studentId) return;
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    return res.json({ deadlines: await Deadline.getUpcoming(studentId, days) });
  } catch (error) {
    return next(error);
  }
});

router.get('/overdue', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentId = await selectedStudentId(req, res);
    if (!studentId) return;
    return res.json({ deadlines: await Deadline.getOverdue(studentId) });
  } catch (error) {
    return next(error);
  }
});

router.get('/summary', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentId = await selectedStudentId(req, res);
    if (!studentId) return;
    return res.json(await Deadline.getSummary(studentId));
  } catch (error) {
    return next(error);
  }
});

router.post('/update-overdue', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    return res.json({ updated: await Deadline.updateOverdueStatus(studentIds) });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentIds = await getAccessibleStudentIds(req.user);
    const deadline = studentIds === null
      ? await Deadline.findById(req.params.id)
      : await Deadline.findByIdForStudents(req.params.id, studentIds);
    if (!deadline) return res.status(studentIds === null ? 404 : 403).json({ error: studentIds === null ? 'Deadline not found' : 'Access denied to this deadline' });
    return res.json({ deadline });
  } catch (error) {
    return next(error);
  }
});

router.post('/', authorize('admin', 'teacher', 'student'), validate(deadlineSchema), requireStudentAccess, async (req, res, next) => {
  try {
    const studentId = req.user.role === 'student' ? req.user.id : req.body.student_id;
    return res.status(201).json({ deadline: await Deadline.create({ ...req.body, student_id: studentId }) });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', authorize('admin', 'teacher', 'student'), validate(deadlineUpdateSchema), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    const deadline = studentIds === null
      ? await Deadline.update(req.params.id, req.body)
      : await Deadline.update(req.params.id, req.body, studentIds);
    if (!deadline) return res.status(req.user.role === 'admin' ? 404 : 403).json({ error: req.user.role === 'admin' ? 'Deadline not found' : 'Access denied to this deadline' });
    return res.json({ deadline });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/complete', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    const deadline = studentIds === null
      ? await Deadline.markCompleted(req.params.id)
      : await Deadline.update(req.params.id, { status: 'completed', completed_at: new Date().toISOString() }, studentIds);
    if (!deadline) return res.status(req.user.role === 'admin' ? 404 : 403).json({ error: req.user.role === 'admin' ? 'Deadline not found' : 'Access denied to this deadline' });
    return res.json({ deadline });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    const deleted = studentIds === null
      ? await Deadline.delete(req.params.id)
      : await Deadline.delete(req.params.id, studentIds);
    if (!deleted) return res.status(req.user.role === 'admin' ? 404 : 403).json({ error: req.user.role === 'admin' ? 'Deadline not found' : 'Access denied to this deadline' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
