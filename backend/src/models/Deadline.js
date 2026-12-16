import { query } from '../../../database/database.js';
import { z } from 'zod';

export const deadlineSchema = z.object({
  student_id: z.string().uuid('Invalid student ID'),
  title: z.string().min(1, 'Title is required').max(255),
  description: z.string().optional(),
  type: z.enum(['assignment', 'exam', 'project', 'payment', 'registration', 'other']),
  due_date: z.string().datetime({ offset: true }),
  reminder_date: z.string().datetime({ offset: true }).optional(),
  status: z.enum(['pending', 'completed', 'overdue', 'cancelled']).default('pending'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  course: z.string().max(100).optional(),
});

export const deadlineUpdateSchema = deadlineSchema.partial().omit({ student_id: true });

export const Deadline = {
  async create(data) {
    const validated = deadlineSchema.parse(data);
    const result = await query(
      `INSERT INTO deadlines (student_id, title, description, type, due_date, reminder_date, status, priority, course)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [validated.student_id, validated.title, validated.description, validated.type, validated.due_date, validated.reminder_date, validated.status, validated.priority, validated.course]
    );
    return result.rows[0];
  },

  async findById(id) {
    const result = await query('SELECT * FROM deadlines WHERE id = $1', [id]);
    return result.rows[0];
  },

  async findByIdForStudents(id, studentIds) {
    const result = await query(
      'SELECT * FROM deadlines WHERE id = $1 AND student_id = ANY($2::uuid[])',
      [id, studentIds],
    );
    return result.rows[0];
  },

  async findByStudent(studentId, { limit = 50, offset = 0, status, type, course, upcomingOnly } = {}) {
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
    if (course) {
      where += ` AND course = $${paramIndex++}`;
      params.push(course);
    }
    if (upcomingOnly) {
      where += ` AND due_date >= NOW() AND status IN ('pending', 'overdue')`;
    }

    params.push(limit, offset);

    const result = await query(
      `SELECT * FROM deadlines ${where} ORDER BY due_date ASC LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params
    );
    return result.rows;
  },

  async findAll({ limit = 50, offset = 0, status, type, student_id, course, overdueOnly, studentIds = null } = {}) {
    let where = 'WHERE 1=1';
    const params = [];
    let paramIndex = 1;

    if (student_id) {
      where += ` AND d.student_id = $${paramIndex++}`;
      params.push(student_id);
    }
    if (studentIds !== null) {
      where += ` AND d.student_id = ANY($${paramIndex++}::uuid[])`;
      params.push(studentIds);
    }
    if (status) {
      where += ` AND d.status = $${paramIndex++}`;
      params.push(status);
    }
    if (type) {
      where += ` AND d.type = $${paramIndex++}`;
      params.push(type);
    }
    if (course) {
      where += ` AND d.course = $${paramIndex++}`;
      params.push(course);
    }
    if (overdueOnly) {
      where += ` AND d.due_date < NOW() AND d.status = 'pending'`;
    }

    params.push(limit, offset);

    const result = await query(
      `SELECT d.*, s.full_name as student_name, u.email as student_email
       FROM deadlines d
       JOIN students s ON d.student_id = s.id
       JOIN users u ON u.id = s.id
       ${where}
       ORDER BY d.due_date ASC
       LIMIT $${paramIndex++} OFFSET $${paramIndex}`,
      params
    );
    return result.rows;
  },

  async update(id, data, studentIds = null) {
    const validated = deadlineUpdateSchema.parse(data);
    if (validated.status === 'completed') {
      validated.completed_at = data.completed_at || new Date().toISOString();
    }
    const fields = Object.keys(validated);
    if (fields.length === 0) return this.findById(id);

    const setClause = fields.map((f, i) => `${f} = $${i + 2}`).join(', ');
    const values = [id, ...fields.map(f => validated[f])];

    const scope = studentIds === null ? '' : ` AND student_id = ANY($${values.length + 1}::uuid[])`;
    if (studentIds !== null) values.push(studentIds);
    const result = await query(`UPDATE deadlines SET ${setClause} WHERE id = $1${scope} RETURNING *`, values);
    return result.rows[0];
  },

  async markCompleted(id) {
    return this.update(id, { status: 'completed', completed_at: new Date().toISOString() });
  },

  async delete(id, studentIds = null) {
    const values = [id];
    const scope = studentIds === null ? '' : ' AND student_id = ANY($2::uuid[])';
    if (studentIds !== null) values.push(studentIds);
    const result = await query(`DELETE FROM deadlines WHERE id = $1${scope} RETURNING id`, values);
    return result.rowCount > 0;
  },

  async getUpcoming(studentId, days = 7) {
    const result = await query(
      `SELECT * FROM deadlines
       WHERE student_id = $1
         AND status IN ('pending', 'overdue')
         AND due_date BETWEEN NOW() AND NOW() + ($2::int * INTERVAL '1 day')
       ORDER BY due_date ASC`,
      [studentId, days]
    );
    return result.rows;
  },

  async getOverdue(studentId) {
    const result = await query(
      `SELECT * FROM deadlines
       WHERE student_id = $1
         AND status = 'pending'
         AND due_date < NOW()
       ORDER BY due_date ASC`,
      [studentId]
    );
    return result.rows;
  },

  async getSummary(studentId) {
    const result = await query(
      `SELECT
        COUNT(*) as total,
        COUNT(CASE WHEN status = 'pending' AND due_date >= NOW() THEN 1 END) as upcoming,
        COUNT(CASE WHEN status = 'pending' AND due_date < NOW() THEN 1 END) as overdue,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed,
        COUNT(CASE WHEN priority IN ('high', 'urgent') AND status = 'pending' THEN 1 END) as high_priority_pending
       FROM deadlines WHERE student_id = $1`,
      [studentId]
    );
    return result.rows[0];
  },

  async updateOverdueStatus(studentIds = null) {
    const values = [];
    const scope = studentIds === null ? '' : ' AND student_id = ANY($1::uuid[])';
    if (studentIds !== null) values.push(studentIds);
    const result = await query(
      `UPDATE deadlines SET status = 'overdue'
       WHERE status = 'pending' AND due_date < NOW()${scope}
       RETURNING id`,
      values,
    );
    return result.rowCount;
  },
};

export default Deadline;
