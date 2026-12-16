import bcrypt from 'bcryptjs';
import { getClient, query } from '../../../database/database.js';
import { z } from 'zod';

export const studentSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(12).max(128),
  full_name: z.string().min(2).max(255),
  student_id: z.string().max(50).optional(),
  department: z.string().max(100).optional(),
  year: z.string().max(30).optional(),
  grade: z.string().max(50).optional(),
  class_name: z.string().max(100).optional(),
  phone: z.string().max(20).optional(),
  address: z.string().optional(),
  date_of_birth: z.string().date().optional(),
  enrollment_date: z.string().date().optional(),
  status: z.enum(['active', 'inactive', 'graduated', 'suspended']).default('active'),
});

export const studentUpdateSchema = z.object({
  email: z.string().email().max(255).optional(),
  password: z.string().min(12).max(128).optional(),
  full_name: z.string().min(2).max(255).optional(),
  student_id: z.string().max(50).nullable().optional(),
  department: z.string().max(100).nullable().optional(),
  year: z.string().max(30).nullable().optional(),
  grade: z.string().max(50).nullable().optional(),
  class_name: z.string().max(100).nullable().optional(),
  phone: z.string().max(20).nullable().optional(),
  address: z.string().nullable().optional(),
  date_of_birth: z.string().date().nullable().optional(),
  enrollment_date: z.string().date().optional(),
  status: z.enum(['active', 'inactive', 'graduated', 'suspended']).optional(),
  account_status: z.enum(['active', 'inactive']).optional(),
});

const STUDENT_COLUMNS = `s.id, u.email, s.full_name, s.student_id, s.department, s.academic_year AS year, s.grade, s.class_name,
  s.phone, s.address, s.date_of_birth, s.enrollment_date, s.status,
  s.created_at, s.updated_at, u.account_status`;

export const Student = {
  async create(data) {
    const validated = studentSchema.parse(data);
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const passwordHash = await bcrypt.hash(validated.password, 12);
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, role, account_status)
         VALUES (LOWER($1), $2, 'student', $3) RETURNING id`,
        [validated.email, passwordHash, validated.status === 'active' ? 'active' : 'inactive'],
      );
      const studentId = rows[0].id;
      const { password: _password, email, ...profile } = validated;
      const { rows: studentRows } = await client.query(
        `INSERT INTO students
          (id, full_name, student_id, department, academic_year, grade, class_name, phone, address,
           date_of_birth, enrollment_date, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, COALESCE($11::date, CURRENT_DATE), $12)
         RETURNING id, full_name, student_id, department, academic_year AS year, grade, class_name, phone, address,
                   date_of_birth, enrollment_date, status, created_at, updated_at`,
        [
          studentId, profile.full_name, profile.student_id ?? null, profile.department ?? null,
          profile.year ?? null, profile.grade ?? null, profile.class_name ?? null, profile.phone ?? null, profile.address ?? null,
          profile.date_of_birth ?? null, profile.enrollment_date ?? null, profile.status,
        ],
      );
      await client.query('COMMIT');
      return { ...studentRows[0], email: email.toLowerCase(), account_status: validated.status === 'active' ? 'active' : 'inactive' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async findById(id) {
    const { rows } = await query(
      `SELECT ${STUDENT_COLUMNS} FROM students s JOIN users u ON u.id = s.id WHERE s.id = $1`,
      [id],
    );
    return rows[0];
  },

  async findAll({ limit = 50, offset = 0, status, search } = {}) {
    const params = [];
    const conditions = [];
    if (status) {
      params.push(status);
      conditions.push(`s.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(s.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length} OR s.student_id ILIKE $${params.length})`);
    }
    params.push(limit, offset);
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const { rows } = await query(
      `SELECT ${STUDENT_COLUMNS} FROM students s JOIN users u ON u.id = s.id
       ${where} ORDER BY s.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return rows;
  },

  async update(id, data, { selfService = false } = {}) {
    const validated = studentUpdateSchema.parse(data);
    const profileFields = ['full_name', 'student_id', 'department', 'grade', 'class_name', 'phone', 'address', 'date_of_birth', 'enrollment_date', 'status'];
    const profileValues = profileFields.filter((field) => validated[field] !== undefined);
    if (validated.year !== undefined) profileValues.push('year');
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const userUpdates = [];
      const userValues = [id];
      if (validated.email !== undefined) {
        userValues.push(validated.email.toLowerCase());
        userUpdates.push(`email = $${userValues.length}`);
      }
      if (validated.password !== undefined) {
        userValues.push(await bcrypt.hash(validated.password, 12));
        userUpdates.push(`password_hash = $${userValues.length}`);
      }
      if (validated.account_status !== undefined) {
        userValues.push(validated.account_status);
        userUpdates.push(`account_status = $${userValues.length}`);
      } else if (validated.status !== undefined && !selfService) {
        userValues.push(validated.status === 'active' ? 'active' : 'inactive');
        userUpdates.push(`account_status = $${userValues.length}`);
      }
      if (userUpdates.length) {
        await client.query(
          `UPDATE users SET ${userUpdates.join(', ')}, updated_at = NOW() WHERE id = $1 AND role = 'student'`,
          userValues,
        );
      }

      const assignments = profileValues.map((field, index) => `${field === 'year' ? 'academic_year' : field} = $${index + 2}`);
      const profileValuesArray = profileValues.map((field) => validated[field]);
      let updated;
      if (assignments.length) {
        const { rows } = await client.query(
          `UPDATE students SET ${assignments.join(', ')}, updated_at = NOW()
           WHERE id = $1 RETURNING id, full_name, student_id, department, academic_year AS year, grade, class_name,
             phone, address, date_of_birth, enrollment_date, status, created_at, updated_at`,
          [id, ...profileValuesArray],
        );
        updated = rows[0];
      } else {
        const { rows } = await client.query(
          `SELECT id, full_name, student_id, department, academic_year AS year, grade, class_name, phone, address,
            date_of_birth, enrollment_date, status, created_at, updated_at
           FROM students WHERE id = $1`,
          [id],
        );
        updated = rows[0];
      }
      if (!updated) {
        await client.query('ROLLBACK');
        return null;
      }
      const { rows: userRows } = await client.query('SELECT email, account_status FROM users WHERE id = $1', [id]);
      await client.query('COMMIT');
      return { ...updated, ...userRows[0] };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async delete(id) {
    const { rowCount } = await query(
      `DELETE FROM users WHERE id = $1 AND role = 'student'`,
      [id],
    );
    return rowCount > 0;
  },

  async getStats(studentId) {
    const [orders, expenses, deadlines] = await Promise.all([
      query('SELECT COUNT(*) AS total, SUM(amount) AS total_amount, status FROM orders WHERE student_id = $1 GROUP BY status', [studentId]),
      query('SELECT COUNT(*) AS total, SUM(amount) AS total_amount, category FROM expenses WHERE student_id = $1 GROUP BY category', [studentId]),
      query('SELECT COUNT(*) AS total, status FROM deadlines WHERE student_id = $1 GROUP BY status', [studentId]),
    ]);
    return { orders: orders.rows, expenses: expenses.rows, deadlines: deadlines.rows };
  },
};

export default Student;
