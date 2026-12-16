import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { query } from '../../../database/database.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Order } from '../models/Order.js';

const router = express.Router();
router.use(authenticate);

const cartSchema = z.object({
  items: z.array(z.object({
    id: z.string().min(1).max(64),
    name: z.string().min(1).max(255),
    price: z.number().positive().max(100000),
    qty: z.number().int().positive().max(100),
  })).min(1).max(50),
});

const printRequestSchema = z.object({
  document_name: z.string().min(1).max(255),
  pages: z.number().int().positive().max(1000),
  color_mode: z.enum(['bw', 'color']),
  binding: z.boolean().default(false),
  note: z.string().max(200).default(''),
});

const feePaymentSchema = z.object({
  amount: z.number().positive().max(10000000),
});

router.get('/print-requests', authorize('student'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, document_name, pages, color_mode, binding, note, total, status, created_at
       FROM print_requests
       WHERE student_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user.id],
    );
    return res.json({ requests: rows });
  } catch (error) {
    return next(error);
  }
});

router.get('/fee-payment-requests', authorize('student'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT id, amount, status, created_at
       FROM fee_payment_requests
       WHERE student_id = $1
       ORDER BY created_at DESC
       LIMIT 100`,
      [req.user.id],
    );
    return res.json({ requests: rows });
  } catch (error) {
    return next(error);
  }
});

router.post('/orders', authorize('student'), validate(cartSchema), async (req, res, next) => {
  try {
    const total = req.body.items.reduce((sum, item) => sum + item.price * item.qty, 0);
    const order = await Order.create({
      student_id: req.user.id,
      order_number: `QC-${crypto.randomUUID()}`,
      type: 'other',
      amount: total,
      currency: 'INR',
      status: 'pending',
      description: JSON.stringify(req.body.items),
    });
    return res.status(201).json({ order });
  } catch (error) {
    return next(error);
  }
});

router.post('/print-requests', authorize('student'), validate(printRequestSchema), async (req, res, next) => {
  try {
    const costPerPage = req.body.color_mode === 'bw' ? 2 : 10;
    const total = req.body.pages * costPerPage + (req.body.binding ? 40 : 0);
    const { rows } = await query(
      `INSERT INTO print_requests
        (student_id, document_name, pages, color_mode, binding, note, total)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, document_name, pages, color_mode, binding, note, total, status, created_at`,
      [
        req.user.id, req.body.document_name, req.body.pages, req.body.color_mode,
        req.body.binding, req.body.note, total,
      ],
    );
    return res.status(201).json({ request: rows[0] });
  } catch (error) {
    return next(error);
  }
});

router.post('/fee-payment-requests', authorize('student'), validate(feePaymentSchema), async (req, res, next) => {
  try {
    const { rows } = await query(
      `INSERT INTO fee_payment_requests (student_id, amount)
       VALUES ($1, $2)
       RETURNING id, amount, status, created_at`,
      [req.user.id, req.body.amount],
    );
    return res.status(201).json({ request: rows[0] });
  } catch (error) {
    return next(error);
  }
});

export default router;
