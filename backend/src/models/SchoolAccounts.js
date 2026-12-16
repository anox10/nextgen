import bcrypt from 'bcryptjs';
import { getClient, query } from '../../../database/database.js';

async function createAccount(role, profileTable, data, profileColumns) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const passwordHash = await bcrypt.hash(data.password, 12);
    const { rows } = await client.query(
      'INSERT INTO users (email, password_hash, role) VALUES (LOWER($1), $2, $3) RETURNING id',
      [data.email, passwordHash, role],
    );
    const id = rows[0].id;
    const values = [id, ...profileColumns.map((column) => data[column] ?? null)];
    const columns = ['id', ...profileColumns];
    const placeholders = values.map((_, index) => `$${index + 1}`);
    const { rows: profileRows } = await client.query(
      `INSERT INTO ${profileTable} (${columns.join(', ')})
       VALUES (${placeholders.join(', ')}) RETURNING *`,
      values,
    );
    await client.query('COMMIT');
    return { ...profileRows[0], email: data.email.toLowerCase(), role };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function updateAccount(id, role, profileTable, data, allowedProfileFields) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const userAssignments = [];
    const userValues = [id];
    if (data.email !== undefined) {
      userValues.push(data.email.toLowerCase());
      userAssignments.push(`email = $${userValues.length}`);
    }
    if (data.password !== undefined) {
      userValues.push(await bcrypt.hash(data.password, 12));
      userAssignments.push(`password_hash = $${userValues.length}`);
    }
    if (data.account_status !== undefined) {
      userValues.push(data.account_status);
      userAssignments.push(`account_status = $${userValues.length}`);
    } else if (role === 'teacher' && data.status !== undefined) {
      userValues.push(data.status);
      userAssignments.push(`account_status = $${userValues.length}`);
    }
    if (userAssignments.length) {
      const { rowCount } = await client.query(
        `UPDATE users SET ${userAssignments.join(', ')}, updated_at = NOW()
         WHERE id = $1 AND role = $${userValues.push(role)}`,
        userValues,
      );
      if (!rowCount) {
        await client.query('ROLLBACK');
        return null;
      }
    }

    const profileFields = allowedProfileFields.filter((field) => data[field] !== undefined);
    let profile;
    if (profileFields.length) {
      const values = [id, ...profileFields.map((field) => data[field])];
      const assignments = profileFields.map((field, index) => `${field} = $${index + 2}`);
      const { rows } = await client.query(
        `UPDATE ${profileTable} SET ${assignments.join(', ')}, updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        values,
      );
      profile = rows[0];
    } else {
      const { rows } = await client.query(`SELECT * FROM ${profileTable} WHERE id = $1`, [id]);
      profile = rows[0];
    }
    if (!profile) {
      await client.query('ROLLBACK');
      return null;
    }
    const { rows: users } = await client.query(
      'SELECT email, account_status FROM users WHERE id = $1 AND role = $2',
      [id, role],
    );
    await client.query('COMMIT');
    return { ...profile, ...users[0], role };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function deleteAccount(id, role) {
  const { rowCount } = await query('DELETE FROM users WHERE id = $1 AND role = $2', [id, role]);
  return rowCount > 0;
}

export const SchoolAccounts = {
  createTeacher: (data) => createAccount('teacher', 'teachers', data, ['full_name', 'subjects', 'hire_date', 'phone']),
  updateTeacher: (id, data) => updateAccount(id, 'teacher', 'teachers', data, ['full_name', 'subjects', 'hire_date', 'status', 'phone']),
  deleteTeacher: (id) => deleteAccount(id, 'teacher'),
  async findTeacher(id) {
    const { rows } = await query(
      `SELECT t.*, u.email, u.account_status FROM teachers t JOIN users u ON u.id = t.id WHERE t.id = $1`,
      [id],
    );
    return rows[0];
  },
  async listTeachers({ limit = 50, offset = 0, status, search } = {}) {
    const params = [];
    const where = [];
    if (status) {
      params.push(status);
      where.push(`t.status = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      where.push(`(t.full_name ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    params.push(limit, offset);
    const { rows } = await query(
      `SELECT t.*, u.email, u.account_status FROM teachers t JOIN users u ON u.id = t.id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY t.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return rows;
  },
  createOwner: (data) => createAccount('owner', 'owners', data, ['full_name', 'phone']),
  updateOwner: (id, data) => updateAccount(id, 'owner', 'owners', data, ['full_name', 'phone']),
  async findOwner() {
    const { rows } = await query(
      `SELECT o.*, u.email, u.account_status FROM owners o JOIN users u ON u.id = o.id`,
    );
    return rows[0];
  },
  async replaceOwner(data) {
    const client = await getClient();
    try {
      await client.query('BEGIN');
      const { rows: previousOwners } = await client.query(
        `SELECT id FROM users WHERE role = 'owner' FOR UPDATE`,
      );
      if (!previousOwners.length) {
        const error = new Error('The required owner account does not exist.');
        error.status = 409;
        throw error;
      }
      await client.query('DELETE FROM users WHERE id = $1', [previousOwners[0].id]);
      const passwordHash = await bcrypt.hash(data.password, 12);
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, role) VALUES (LOWER($1), $2, 'owner') RETURNING id`,
        [data.email, passwordHash],
      );
      const { rows: profiles } = await client.query(
        'INSERT INTO owners (id, full_name, phone) VALUES ($1, $2, $3) RETURNING *',
        [rows[0].id, data.full_name, data.phone ?? null],
      );
      await client.query('COMMIT');
      return { ...profiles[0], email: data.email.toLowerCase(), role: 'owner' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
  async assignStudent(teacherId, studentId, adminId) {
    const { rows } = await query(
      `INSERT INTO teacher_students (teacher_id, student_id, assigned_by)
       VALUES ($1, $2, $3) ON CONFLICT (teacher_id, student_id) DO NOTHING
       RETURNING teacher_id, student_id, assigned_at`,
      [teacherId, studentId, adminId],
    );
    return rows[0] ?? { teacher_id: teacherId, student_id: studentId };
  },
  async unassignStudent(teacherId, studentId) {
    const { rowCount } = await query(
      'DELETE FROM teacher_students WHERE teacher_id = $1 AND student_id = $2',
      [teacherId, studentId],
    );
    return rowCount > 0;
  },
  async getAssignedStudents(teacherId) {
    const { rows } = await query(
      `SELECT s.id, s.full_name, s.student_id, s.grade, s.class_name, s.status,
              s.phone, s.enrollment_date, u.email
       FROM teacher_students ts
       JOIN students s ON s.id = ts.student_id
       JOIN users u ON u.id = s.id
       WHERE ts.teacher_id = $1
       ORDER BY s.full_name`,
      [teacherId],
    );
    return rows;
  },
  async getAdmin(id) {
    const { rows } = await query(
      `SELECT a.*, u.email, u.account_status FROM admins a JOIN users u ON u.id = a.id WHERE a.id = $1`,
      [id],
    );
    return rows[0];
  },
};

export default SchoolAccounts;
