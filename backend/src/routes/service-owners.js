import express from 'express';
import { z } from 'zod';
import { query } from '../../../database/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();
router.use(authenticate);

const orderStatusSchema = z.object({ status: z.enum(['preparing', 'ready', 'completed', 'rejected']) });
const printStatusSchema = z.object({ status: z.enum(['processing', 'ready', 'completed', 'rejected']) });
const menuItemSchema = z.object({ price: z.number().positive().max(100000), available: z.boolean() });

router.get('/menu', authorize('student', 'canteen_owner'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT id, name, subtitle, emoji, price, available FROM canteen_menu_items ORDER BY sort_order, name',
    );
    return res.json({ items: rows });
  } catch (error) { return next(error); }
});

router.patch('/menu/:id', authorize('canteen_owner'), validate(menuItemSchema), async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE canteen_menu_items SET price = $2, available = $3, updated_at = NOW()
       WHERE id = $1 RETURNING id, name, subtitle, emoji, price, available`,
      [req.params.id, req.body.price, req.body.available],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Menu item not found' });
    return res.json({ item: rows[0] });
  } catch (error) { return next(error); }
});

router.get('/canteen/orders', authorize('canteen_owner'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT o.id, o.order_number, o.amount, o.status, o.description, o.created_at,
              s.full_name AS customer, u.email AS customer_email
       FROM orders o JOIN students s ON s.id = o.student_id JOIN users u ON u.id = o.student_id
       WHERE o.type = 'other' ORDER BY o.created_at DESC LIMIT 200`,
    );
    return res.json({ orders: rows });
  } catch (error) { return next(error); }
});

router.patch('/canteen/orders/:id/status', authorize('canteen_owner'), validate(orderStatusSchema), async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE orders SET status = $2, updated_at = NOW()
       WHERE id = $1 AND type = 'other' RETURNING id, order_number, status`,
      [req.params.id, req.body.status],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Canteen order not found' });
    return res.json({ order: rows[0] });
  } catch (error) { return next(error); }
});

router.get('/xerox/jobs', authorize('xerox_owner'), async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT p.id, p.document_name, p.document_data IS NOT NULL AS has_document,
              p.pages, p.color_mode, p.binding, p.note, p.total, p.status, p.created_at,
              s.full_name AS customer, u.email AS customer_email
       FROM print_requests p JOIN students s ON s.id = p.student_id
       JOIN users u ON u.id = p.student_id
       ORDER BY p.created_at DESC LIMIT 200`,
    );
    return res.json({ jobs: rows });
  } catch (error) { return next(error); }
});

router.patch('/xerox/jobs/:id/status', authorize('xerox_owner'), validate(printStatusSchema), async (req, res, next) => {
  try {
    const { rows } = await query(
      `UPDATE print_requests SET status = $2 WHERE id = $1
       RETURNING id, document_name, status`,
      [req.params.id, req.body.status],
    );
    if (!rows[0]) return res.status(404).json({ error: 'Xerox request not found' });
    return res.json({ job: rows[0] });
  } catch (error) { return next(error); }
});

export default router;
