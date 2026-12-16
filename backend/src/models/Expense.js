import { query } from '../../../database/database.js';
import { z } from 'zod';

export const expenseSchema = z.object({
  student_id: z.string().uuid('Invalid student ID'),
  category: z.enum(['food', 'transport', 'housing', 'books', 'supplies', 'entertainment', 'health', 'other']),
  amount: z.number().positive('Amount must be positive'),
  currency: z.string().length(3).default('USD'),
  description: z.string().optional(),
  expense_date: z.string().date().optional(),
  receipt_url: z.string().url().optional().or(z.literal('')),
  tags: z.array(z.string()).optional(),
});

export const expenseUpdateSchema = expenseSchema.partial().omit({ student_id: true });

export const Expense = {
  async create(data) {
    const validated = expenseSchema.parse(data);
    const result = await query(
      `INSERT INTO expenses (student_id, category, amount, currency, description, expense_date, receipt_url, tags)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [validated.student_id, validated.category, validated.amount, validated.currency, validated.description, validated.expense_date || new Date().toISOString().split('T')[0], validated.receipt_url || null, validated.tags || []]
    );
    return result.rows[0];
  },

  async findById(id) {
    const result = await query('SELECT * FROM expenses WHERE id = $1', [id]);
    return result.rows[0];
  },

  async findByIdForStudents(id, studentIds) {
    const result = await query(
      'SELECT * FROM expenses WHERE id = $1 AND student_id = ANY($2::uuid[])',
      [id, studentIds],
    );
    return result.rows[0];
  },

  async findByStudent(studentId, { limit = 50, offset = 0, category, startDate, endDate } = {}) {
    let where = 'WHERE student_id = $1';
    const params = [studentId];
    let paramIndex = 2;

    if (category) {
      where += ` AND category = $${paramIndex++}`;
      params.push(category);
    }
    if (startDate) {
      where += ` AND expense_date >= $${paramIndex++}`;
      params.push(startDate);
    }
    if (endDate) {
      where += ` AND expense_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    params.push(limit, offset);

    const result = await query(
      `SELECT * FROM expenses ${where} ORDER BY expense_date DESC, created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params
    );
    return result.rows;
  },

  async findAll({ limit = 50, offset = 0, category, student_id, startDate, endDate, studentIds = null } = {}) {
    let where = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (student_id) {
      where += ` AND e.student_id = $${paramIndex++}`;
      params.push(student_id);
    }
    if (studentIds !== null) {
      where += ` AND e.student_id = ANY($${paramIndex++}::uuid[])`;
      params.push(studentIds);
    }
    if (category) {
      where += ` AND e.category = $${paramIndex++}`;
      params.push(category);
    }
    if (startDate) {
      where += ` AND e.expense_date >= $${paramIndex++}`;
      params.push(startDate);
    }
    if (endDate) {
      where += ` AND e.expense_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    params.push(limit, offset);

    const result = await query(
      `SELECT e.*, s.full_name as student_name, u.email as student_email
       FROM expenses e
       JOIN students s ON e.student_id = s.id
       JOIN users u ON u.id = s.id
       ${where}
       ORDER BY e.expense_date DESC, e.created_at DESC
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params
    );
    return result.rows;
  },

  async update(id, data, studentIds = null) {
    const validated = expenseUpdateSchema.parse(data);
    const fields = Object.keys(validated);
    if (fields.length === 0) return this.findById(id);

    const setClause = fields.map((f, i) => `${f} = $${i + 2}`).join(', ');
    const values = [id, ...fields.map(f => {
      const val = validated[f];
      return Array.isArray(val) ? val : val;
    })];

    const scope = studentIds === null ? '' : ` AND student_id = ANY($${values.length + 1}::uuid[])`;
    if (studentIds !== null) values.push(studentIds);
    const result = await query(`UPDATE expenses SET ${setClause} WHERE id = $1${scope} RETURNING *`, values);
    return result.rows[0];
  },

  async delete(id, studentIds = null) {
    const values = [id];
    const scope = studentIds === null ? '' : ' AND student_id = ANY($2::uuid[])';
    if (studentIds !== null) values.push(studentIds);
    const result = await query(`DELETE FROM expenses WHERE id = $1${scope} RETURNING id`, values);
    return result.rowCount > 0;
  },

  async getSummary(studentId, { startDate, endDate } = {}) {
    let where = 'WHERE student_id = $1';
    const params = [studentId];
    let paramIndex = 2;

    if (startDate) {
      where += ` AND expense_date >= $${paramIndex++}`;
      params.push(startDate);
    }
    if (endDate) {
      where += ` AND expense_date <= $${paramIndex++}`;
      params.push(endDate);
    }

    const [byCategory, totals] = await Promise.all([
      query(
        `SELECT category, COUNT(*) as count, SUM(amount) as total
         FROM expenses ${where}
         GROUP BY category ORDER BY total DESC`,
        params
      ),
      query(
        `SELECT COUNT(*) as total_expenses, SUM(amount) as total_amount
         FROM expenses ${where}`,
        params
      ),
    ]);

    return {
      byCategory: byCategory.rows,
      totals: totals.rows[0],
    };
  },

  async getMonthlyTrend(studentId, months = 12) {
    const result = await query(
      `SELECT
        DATE_TRUNC('month', expense_date) as month,
        SUM(amount) as total,
        COUNT(*) as count
       FROM expenses
       WHERE student_id = $1
         AND expense_date >= CURRENT_DATE - ($2::int * INTERVAL '1 month')
       GROUP BY DATE_TRUNC('month', expense_date)
       ORDER BY month`,
      [studentId, months]
    );
    return result.rows;
  },
};

export default Expense;
