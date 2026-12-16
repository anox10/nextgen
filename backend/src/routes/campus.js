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
    qty: z.number().int().positive().max(100),
  })).min(1).max(50),
});

const printRequestSchema = z.object({
  document_name: z.string().min(1).max(255),
  document_data_url: z.string().max(7_000_100).optional(),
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
      `SELECT id, document_name, pages, color_mode, binding, note, total, status, created_at,
              document_data IS NOT NULL AS has_document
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

router.get('/print-requests/:id/document', authorize('student', 'xerox_owner'), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT document_name, document_data, document_mime_type
       FROM print_requests WHERE id = $1 AND ($2::text = 'xerox_owner' OR student_id = $3)`,
      [req.params.id, req.user.role, req.user.id],
    );
    const request = rows[0];
    if (!request?.document_data) return res.status(404).json({ error: 'Print document not found' });
    res.setHeader('Content-Type', request.document_mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', request.document_data.length);
    const encodedName = encodeURIComponent(request.document_name).replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodedName}`);
    return res.send(request.document_data);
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
    const { rows: menuRows } = await query(
      `SELECT id, name, price FROM canteen_menu_items
       WHERE id = ANY($1::text[]) AND available = TRUE`,
      [req.body.items.map((item) => item.id)],
    );
    const menuById = new Map(menuRows.map((item) => [item.id, item]));
    if (req.body.items.some((item) => !menuById.has(item.id))) {
      return res.status(400).json({ error: 'One or more items are unavailable. Refresh the menu and try again.' });
    }
    const orderedItems = req.body.items.map((item) => ({
      id: item.id,
      name: menuById.get(item.id).name,
      price: Number(menuById.get(item.id).price),
      qty: item.qty,
    }));
    const total = orderedItems.reduce((sum, item) => sum + item.price * item.qty, 0);
    const { rows: numberRows } = await query("SELECT 'order' || LPAD(nextval('campus_food_order_number_seq')::TEXT, 3, '0') AS order_number");
    const order = await Order.create({
      student_id: req.user.id,
      order_number: numberRows[0].order_number,
      type: 'other',
      amount: total,
      currency: 'INR',
      status: 'pending',
      description: JSON.stringify(orderedItems),
    });
    return res.status(201).json({ order });
  } catch (error) {
    return next(error);
  }
});

router.post('/print-requests', authorize('student'), validate(printRequestSchema), async (req, res, next) => {
  try {
    let documentData = null;
    let documentMimeType = null;
    if (req.body.document_data_url) {
      const match = /^data:(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|image\/png|image\/jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(req.body.document_data_url);
      if (!match) return res.status(400).json({ error: 'Upload a PDF, Word document, PNG, or JPEG file.' });
      documentMimeType = match[1];
      documentData = Buffer.from(match[2], 'base64');
      if (!documentData.length || documentData.length > 5 * 1024 * 1024) {
        return res.status(400).json({ error: 'Print documents must be 5 MB or smaller.' });
      }
    }
    const costPerPage = req.body.color_mode === 'bw' ? 2 : 10;
    const total = req.body.pages * costPerPage + (req.body.binding ? 40 : 0);
    const { rows } = await query(
      `INSERT INTO print_requests
        (student_id, document_name, pages, color_mode, binding, note, total, document_data, document_mime_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, document_name, pages, color_mode, binding, note, total, status, created_at`,
      [
        req.user.id, req.body.document_name, req.body.pages, req.body.color_mode,
        req.body.binding, req.body.note, total, documentData, documentMimeType,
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
