import { query } from '../../../database/database.js';
import { z } from 'zod';

export const orderSchema = z.object({
  student_id: z.string().uuid('Invalid student ID'),
  order_number: z.string().min(1).max(50),
  type: z.enum(['tuition', 'books', 'materials', 'uniform', 'other']),
  amount: z.number().positive('Amount must be positive'),
  currency: z.string().length(3).default('USD'),
  status: z.enum(['pending', 'paid', 'partial', 'refunded', 'cancelled']).default('pending'),
  description: z.string().optional(),
  due_date: z.string().date().optional(),
  payment_method: z.string().max(50).optional(),
  transaction_id: z.string().max(100).optional(),
});

export const orderUpdateSchema = orderSchema.partial().omit({ student_id: true, order_number: true });

export const Order = {
  async create(data) {
    const validated = orderSchema.parse(data);
    const result = await query(
      `INSERT INTO orders (student_id, order_number, type, amount, currency, status, description, due_date, payment_method, transaction_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [validated.student_id, validated.order_number, validated.type, validated.amount, validated.currency, validated.status, validated.description, validated.due_date, validated.payment_method, validated.transaction_id]
    );
    return result.rows[0];
  },

  async findById(id) {
    const result = await query('SELECT * FROM orders WHERE id = $1', [id]);
    return result.rows[0];
  },

  async findByIdForStudents(id, studentIds) {
    const result = await query(
      'SELECT * FROM orders WHERE id = $1 AND student_id = ANY($2::uuid[])',
      [id, studentIds],
    );
    return result.rows[0];
  },

  async findByStudent(studentId, { limit = 50, offset = 0, status, type } = {}) {
    let where = 'WHERE student_id = $1';
    const params = [studentId];
    let paramIndex = 2;

    if (status) {
      where += ` AND status = $${paramIndex++}`;
      params.push(status);
    }
    if (type) {
      where += ` AND type = $${paramIndex++}`;
      params.push(type);
    }

    params.push(limit, offset);

    const result = await query(
      `SELECT * FROM orders ${where} ORDER BY created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params
    );
    return result.rows;
  },

  async findAll({ limit = 50, offset = 0, status, type, student_id, studentIds = null } = {}) {
    let where = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (student_id) {
      where += ` AND o.student_id = $${paramIndex++}`;
      params.push(student_id);
    }
    if (status) {
      where += ` AND o.status = $${paramIndex++}`;
      params.push(status);
    }
    if (type) {
      where += ` AND o.type = $${paramIndex++}`;
      params.push(type);
    }
    if (studentIds !== null) {
      where += ` AND o.student_id = ANY($${paramIndex++}::uuid[])`;
      params.push(studentIds);
    }

    params.push(limit, offset);

    const result = await query(
      `SELECT o.*, s.full_name as student_name, u.email as student_email
       FROM orders o
       JOIN students s ON o.student_id = s.id
       JOIN users u ON u.id = s.id
       ${where}
       ORDER BY o.created_at DESC
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params
    );
    return result.rows;
  },

  async update(id, data, studentIds = null) {
    const validated = orderUpdateSchema.parse(data);
    const fields = Object.keys(validated);
    if (fields.length === 0) return this.findById(id);

    const setClause = fields.map((f, i) => `${f} = $${i + 2}`).join(', ');
    const values = [id, ...fields.map(f => validated[f])];

    const scope = studentIds === null ? '' : ` AND student_id = ANY($${values.length + 1}::uuid[])`;
    if (studentIds !== null) values.push(studentIds);
    const result = await query(`UPDATE orders SET ${setClause} WHERE id = $1${scope} RETURNING *`, values);
    return result.rows[0];
  },

  async markPaid(id, { paid_date = new Date().toISOString().split('T')[0], payment_method, transaction_id } = {}, studentIds = null) {
    const values = [id, paid_date, payment_method, transaction_id];
    const scope = studentIds === null ? '' : ` AND student_id = ANY($5::uuid[])`;
    if (studentIds !== null) values.push(studentIds);
    const result = await query(
      `UPDATE orders SET status = 'paid', paid_date = $2, payment_method = $3, transaction_id = $4 WHERE id = $1${scope} RETURNING *`,
      values
    );
    return result.rows[0];
  },

  async delete(id, studentIds = null) {
    const values = [id];
    const scope = studentIds === null ? '' : ' AND student_id = ANY($2::uuid[])';
    if (studentIds !== null) values.push(studentIds);
    const result = await query(`DELETE FROM orders WHERE id = $1${scope} RETURNING id`, values);
    return result.rowCount > 0;
  },

  async getSummary(studentId) {
    const result = await query(
      `SELECT
        COUNT(*) as total_orders,
        SUM(amount) as total_amount,
        SUM(CASE WHEN status = 'paid' THEN amount ELSE 0 END) as paid_amount,
        SUM(CASE WHEN status IN ('pending', 'preparing', 'ready', 'partial') THEN amount ELSE 0 END) as pending_amount,
        COUNT(CASE WHEN status = 'overdue' OR (status IN ('pending', 'preparing', 'ready', 'partial') AND due_date < CURRENT_DATE) THEN 1 END) as overdue_count
       FROM orders WHERE student_id = $1`,
      [studentId]
    );
    return result.rows[0];
  },
};

export default Order;
