import { query } from '../../../database/database.js';

export async function getAccessibleStudentIds(user) {
  if (user.role === 'admin') return null;
  if (user.role === 'student') return [user.id];
  if (user.role !== 'teacher') return [];

  const { rows } = await query(
    'SELECT student_id FROM teacher_students WHERE teacher_id = $1',
    [user.id],
  );
  return rows.map((row) => row.student_id);
}

export async function canAccessStudent(user, studentId) {
  if (user.role === 'admin') return true;
  if (user.role === 'student') return user.id === studentId;
  if (user.role !== 'teacher') return false;

  const { rows } = await query(
    'SELECT 1 FROM teacher_students WHERE teacher_id = $1 AND student_id = $2',
    [user.id, studentId],
  );
  return rows.length > 0;
}

export async function requireStudentAccess(req, res, next) {
  try {
    const studentId = req.params.studentId
      || req.params.id
      || req.body.student_id
      || req.query.student_id
      || (req.user.role === 'student' ? req.user.id : undefined);
    if (typeof studentId !== 'string') {
      return res.status(400).json({ error: 'student_id is required' });
    }
    if (!(await canAccessStudent(req.user, studentId))) {
      return res.status(403).json({ error: 'Access denied to this student record' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}
