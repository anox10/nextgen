import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockQuery } = vi.hoisted(() => {
  process.env.JWT_SECRET = 'test-secret-with-more-than-thirty-two-characters';
  return { mockQuery: vi.fn() };
});

vi.mock('../../../database/database.js', () => ({ query: mockQuery }));

import { authorize } from '../auth.js';
import { canAccessStudent, getAccessibleStudentIds } from '../studentAccess.js';

function responseDouble() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

describe('role and student access guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 403 when a user opens another role panel', () => {
    const req = { user: { id: 'teacher-1', role: 'teacher' } };
    const res = responseDouble();
    const next = vi.fn();

    authorize('student')(req, res, next);

    expect(res.statusCode).toBe(403);
    expect(res.body).toEqual({ error: 'Insufficient permissions' });
    expect(next).not.toHaveBeenCalled();
  });

  it('allows admins through each role panel guard', () => {
    const req = { user: { id: 'admin-1', role: 'admin' } };
    const next = vi.fn();

    authorize('student', 'admin')(req, responseDouble(), next);

    expect(next).toHaveBeenCalledOnce();
  });

  it('limits teacher student access to assigned students', async () => {
    mockQuery.mockImplementation((_sql, params) => Promise.resolve({
      rows: params.length === 1
        ? [{ student_id: 'student-1' }]
        : params[1] === 'student-1' ? [{}] : [],
    }));
    const teacher = { id: 'teacher-1', role: 'teacher' };

    await expect(getAccessibleStudentIds(teacher)).resolves.toEqual(['student-1']);
    await expect(canAccessStudent(teacher, 'student-1')).resolves.toBe(true);
    await expect(canAccessStudent(teacher, 'student-2')).resolves.toBe(false);
  });

  it('does not query the database to determine a student’s own access', async () => {
    const student = { id: 'student-1', role: 'student' };

    await expect(getAccessibleStudentIds(student)).resolves.toEqual(['student-1']);
    await expect(canAccessStudent(student, 'student-1')).resolves.toBe(true);
    await expect(canAccessStudent(student, 'student-2')).resolves.toBe(false);
    expect(mockQuery).not.toHaveBeenCalled();
  });
});
