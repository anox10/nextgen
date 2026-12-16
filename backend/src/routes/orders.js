import express from 'express';
import { Order, orderSchema, orderUpdateSchema } from '../models/Order.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { getAccessibleStudentIds, requireStudentAccess } from '../middleware/studentAccess.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();
router.use(authenticate);

router.get('/', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const offset = Math.max(Number(req.query.offset) || 0, 0);
    const studentIds = await getAccessibleStudentIds(req.user);
    const orders = req.user.role === 'student'
      ? await Order.findByStudent(req.user.id, { limit, offset, status: req.query.status, type: req.query.type })
      : await Order.findAll({
        limit,
        offset,
        status: req.query.status,
        type: req.query.type,
        student_id: req.user.role === 'admin' ? req.query.student_id : undefined,
        studentIds,
      });
    return res.json({ orders, limit, offset });
  } catch (error) {
    return next(error);
  }
});

router.get('/summary', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentId = req.user.role === 'student' ? req.user.id : req.query.student_id;
    if (!studentId) return res.status(400).json({ error: 'student_id is required' });
    if (req.user.role !== 'admin' && !(await requireAccess(req.user, studentId))) {
      return res.status(403).json({ error: 'Access denied to this student record' });
    }
    return res.json(await Order.getSummary(studentId));
  } catch (error) {
    return next(error);
  }
});

router.get('/:id', authorize('admin', 'teacher', 'student'), async (req, res, next) => {
  try {
    const studentIds = await getAccessibleStudentIds(req.user);
    const order = studentIds === null
      ? await Order.findById(req.params.id)
      : await Order.findByIdForStudents(req.params.id, studentIds);
    if (!order) return res.status(studentIds === null ? 404 : 403).json({ error: studentIds === null ? 'Order not found' : 'Access denied to this order' });
    return res.json({ order });
  } catch (error) {
    return next(error);
  }
});

router.post('/', authorize('admin', 'teacher'), validate(orderSchema), requireStudentAccess, async (req, res, next) => {
  try {
    return res.status(201).json({ order: await Order.create(req.body) });
  } catch (error) {
    return next(error);
  }
});

router.put('/:id', authorize('admin', 'teacher'), validate(orderUpdateSchema), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    const order = studentIds === null
      ? await Order.update(req.params.id, req.body)
      : await Order.update(req.params.id, req.body, studentIds);
    if (!order) return res.status(req.user.role === 'admin' ? 404 : 403).json({ error: req.user.role === 'admin' ? 'Order not found' : 'Access denied to this order' });
    return res.json({ order });
  } catch (error) {
    return next(error);
  }
});

router.post('/:id/pay', authorize('admin', 'teacher'), async (req, res, next) => {
  try {
    const studentIds = req.user.role === 'admin' ? null : await getAccessibleStudentIds(req.user);
    const order = studentIds === null
      ? await Order.markPaid(req.params.id, req.body)
      : await Order.markPaid(req.params.id, req.body, studentIds);
    if (!order) return res.status(req.user.role === 'admin' ? 404 : 403).json({ error: req.user.role === 'admin' ? 'Order not found' : 'Access denied to this order' });
    return res.json({ order });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', authorize('admin'), async (req, res, next) => {
  try {
    if (!(await Order.delete(req.params.id))) return res.status(404).json({ error: 'Order not found' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

async function requireAccess(user, studentId) {
  const studentIds = await getAccessibleStudentIds(user);
  return studentIds?.includes(studentId) ?? true;
}

export default router;
