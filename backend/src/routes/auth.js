import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../../../database/database.js';
import { authenticate, generateToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = express.Router();

const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
});

router.post('/login', validate(loginSchema), async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.email, u.password_hash, u.role, u.account_status,
              COALESCE(s.full_name, t.full_name, a.full_name, o.full_name, co.full_name, xo.full_name) AS full_name,
              CASE
                WHEN u.role = 'student' THEN s.status
                WHEN u.role = 'teacher' THEN t.status
                WHEN u.role = 'admin' THEN CASE WHEN a.id IS NULL THEN NULL ELSE 'active' END
                WHEN u.role = 'owner' THEN CASE WHEN o.id IS NULL THEN NULL ELSE 'active' END
                WHEN u.role = 'canteen_owner' THEN CASE WHEN co.id IS NULL THEN NULL ELSE 'active' END
                WHEN u.role = 'xerox_owner' THEN CASE WHEN xo.id IS NULL THEN NULL ELSE 'active' END
              END AS profile_status
       FROM users u
       LEFT JOIN students s ON s.id = u.id AND u.role = 'student'
       LEFT JOIN teachers t ON t.id = u.id AND u.role = 'teacher'
       LEFT JOIN admins a ON a.id = u.id AND u.role = 'admin'
       LEFT JOIN owners o ON o.id = u.id AND u.role = 'owner'
       LEFT JOIN canteen_owners co ON co.id = u.id AND u.role = 'canteen_owner'
       LEFT JOIN xerox_owners xo ON xo.id = u.id AND u.role = 'xerox_owner'
       WHERE LOWER(u.email) = LOWER($1)`,
      [req.body.email.trim()],
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (user.account_status !== 'active' || user.profile_status !== 'active') {
      return res.status(403).json({ error: 'Account is not active' });
    }

    const publicUser = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    };
    return res.json({ token: generateToken(publicUser), user: publicUser });
  } catch (error) {
    return next(error);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.post('/refresh', authenticate, (req, res) => {
  res.json({ token: generateToken(req.user), user: req.user });
});

export default router;
