import jwt from 'jsonwebtoken';
import { query } from '../../../database/database.js';

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be set to at least 32 characters.');
}

export const generateToken = (user) => jwt.sign(
  { sub: user.id },
  JWT_SECRET,
  { expiresIn: JWT_EXPIRES_IN },
);

export const verifyToken = (token) => jwt.verify(token, JWT_SECRET);

export const authenticate = async (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const token = authorization.slice('Bearer '.length);
    const decoded = verifyToken(token);
    if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
      return res.status(401).json({ error: 'Invalid token' });
    }

    const { rows } = await query(
      `SELECT u.id, u.email, u.role, u.account_status,
              COALESCE(s.full_name, t.full_name, a.full_name, o.full_name, co.full_name, xo.full_name) AS full_name,
              CASE
                WHEN u.role = 'student' THEN s.status
                WHEN u.role = 'teacher' THEN t.status
                WHEN u.role = 'admin' THEN CASE WHEN a.id IS NULL THEN NULL ELSE 'active' END
                WHEN u.role = 'owner' THEN CASE WHEN o.id IS NULL THEN NULL ELSE 'active' END
                WHEN u.role = 'canteen_owner' THEN CASE WHEN co.id IS NULL THEN NULL ELSE 'active' END
                WHEN u.role = 'xerox_owner' THEN CASE WHEN xo.id IS NULL THEN NULL ELSE 'active' END
                ELSE 'active'
              END AS profile_status
       FROM users u
       LEFT JOIN students s ON s.id = u.id AND u.role = 'student'
       LEFT JOIN teachers t ON t.id = u.id AND u.role = 'teacher'
       LEFT JOIN admins a ON a.id = u.id AND u.role = 'admin'
       LEFT JOIN owners o ON o.id = u.id AND u.role = 'owner'
       LEFT JOIN canteen_owners co ON co.id = u.id AND u.role = 'canteen_owner'
       LEFT JOIN xerox_owners xo ON xo.id = u.id AND u.role = 'xerox_owner'
       WHERE u.id = $1`,
      [decoded.sub],
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Account no longer exists' });
    }

    const user = rows[0];
    if (user.account_status !== 'active' || user.profile_status !== 'active') {
      return res.status(403).json({ error: 'Account is not active' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
    };
    return next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: error.name === 'TokenExpiredError' ? 'Token expired' : 'Invalid token' });
    }
    return next(error);
  }
};

export const authorize = (...allowedRoles) => {
  const roles = allowedRoles.flat();
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    return next();
  };
};

export default { generateToken, verifyToken, authenticate, authorize };
