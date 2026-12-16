import express from 'express';
import { Expense, expenseSchema, expenseUpdateSchema } from '../models/Expense.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getAccessibleStudentIds, requireStudentAccess } from '../middleware/studentAccess.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();
router.use(authenticate);

async function ensureStudentAccess(user, studentId) {
  const studentIds = await getAccessibleStudentIds(user);
  return studentIds === null || studentIds.includes(studentId);
}

router.get('/', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const studentIds = await getAccessibleStudentIds(req.user);
    const expenses = req.user.role === 'student'
      ? await Expense.findByStudent(req.user.id, {
        limit, offset, category: req.query.category, startDate: req.query.startDate, endDate: req.query.endDate,
      })
      : await Expense.findAll({
        limit, offset, category: req.query.category,
        student_id: req.user.role === 'admin' ? req.query.student_id : undefined,
        startDate: req.query.startDate, endDate: req.query.endDate, studentIds,
      });
    return res.json({ expenses, limit, offset });
  } catch (error) {
    return next(error);
  }
});

router.get('/summary', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentId = req.user.role === 'student' ? req.user.id : req.query.student_id;
    if (!studentId) return res.status(400).json({ error: 'student_id is required' });
    if (!(await ensureStudentAccess(req.user, studentId))) {
      return res.status(403).json({ error: 'Access denied to this student record' });
    }
    return res.json(await Expense.getSummary(studentId, {
      startDate: req.query.startDate,
      endDate: req.query.endDate,
    }));
  } catch (error) {
    return next(error);
  }
});

router.get('/trend', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentId = req.user.role === 'student' ? req.user.id : req.query.student_id;
    if (!studentId) return res.status(400).json({ error: 'student_id is required' });
    if (!(await ensureStudentAccess(req.user, studentId))) {
      return res.status(403).json({ error: 'Access denied to this student record' });
    }
    const months = Math.min(Math.max(Number(req.query.months) || 12, 1), 60);
    return res.json({ trend: await Expense.getMonthlyTrend(studentId, months) });
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentIds = await getAccessibleStudentIds(req.user);
    const expense = studentIds === null
      ? await Expense.findById(req.params.id)
      : await Expense.findByIdForStudents(req.params.id, studentIds);
    if (!expense) return res.status(studentIds === null ? 404 : 403).json({ error: studentIds === null ? 'Expense not found' : 'Access denied to this expense' });
    return res.json({ expense });
  } catch (error) {
    return next(error);
  }
});

router.post('/', authorize('admin', 'teacher', 'student'), validate(expenseSchema), requireStudentAccess, async (req, res, next) => {
  try {
    const studentId = req.user.role === 'student' ? req.user.id : req.body.student_id;
    return res.status(201).json({ expense: await Expense.create({ ...req.body, student_id: studentId }) });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', authorize('admin', 'teacher', 'student'), validate(expenseUpdateSchema), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    const expense = studentIds === null
      ? await Expense.update(req.params.id, req.body)
      : await Expense.update(req.params.id, req.body, studentIds);
    if (!expense) return res.status(req.user.role === 'admin' ? 404 : 403).json({ error: req.user.role === 'admin' ? 'Expense not found' : 'Access denied to this expense' });
    return res.json({ expense });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    const deleted = studentIds === null
      ? await Expense.delete(req.params.id)
      : await Expense.delete(req.params.id, studentIds);
    if (!deleted) return res.status(req.user.role === 'admin' ? 404 : 403).json({ error: req.user.role === 'admin' ? 'Expense not found' : 'Access denied to this expense' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
