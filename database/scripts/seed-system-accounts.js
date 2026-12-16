import bcrypt from 'bcryptjs';
import { pool } from '../database.js';

const ownerConfigured = Boolean(process.env.SEED_OWNER_EMAIL || process.env.SEED_OWNER_PASSWORD);
if (ownerConfigured && (!process.env.SEED_OWNER_EMAIL || !process.env.SEED_OWNER_PASSWORD)) {
  throw new Error('SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD must be set together');
}

const accounts = [
  {
    role: 'admin',
    email: process.env.SEED_ADMIN_EMAIL,
    password: process.env.SEED_ADMIN_PASSWORD,
    name: process.env.SEED_ADMIN_NAME,
    phone: process.env.SEED_ADMIN_PHONE || null,
    profileTable: 'admins',
  },
  ...(ownerConfigured ? [{
    role: 'owner',
    email: process.env.SEED_OWNER_EMAIL,
    password: process.env.SEED_OWNER_PASSWORD,
    name: process.env.SEED_OWNER_NAME || 'School Owner',
    phone: process.env.SEED_OWNER_PHONE || null,
    profileTable: 'owners',
  }] : []),
];

function validateEnvironment() {
  for (const account of accounts) {
    if (!account.email || !account.password || !account.name) {
      throw new Error(`Missing SEED_${account.role.toUpperCase()}_EMAIL, _PASSWORD, or _NAME`);
    }
    if (account.password.length < 12) {
      throw new Error(`${account.role} seed password must be at least 12 characters`);
    }
  }
}

async function seedSystemAccounts() {
  validateEnvironment();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const account of accounts) {
      const { rows: existing } = await client.query(
        'SELECT id FROM users WHERE role = $1',
        [account.role],
      );
      if (existing.length) {
        const { rows: profile } = await client.query(
          `SELECT id FROM ${account.profileTable} WHERE id = $1`,
          [existing[0].id],
        );
        if (!profile.length) {
          await client.query(
            `INSERT INTO ${account.profileTable} (id, full_name, phone) VALUES ($1, $2, $3)`,
            [existing[0].id, account.name, account.phone],
          );
        }
        continue;
      }

      const passwordHash = await bcrypt.hash(account.password, 12);
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash, role)
         VALUES ($1, $2, $3)
         RETURNING id`,
        [account.email.trim().toLowerCase(), passwordHash, account.role],
      );
      await client.query(
        `INSERT INTO ${account.profileTable} (id, full_name, phone) VALUES ($1, $2, $3)`,
        [rows[0].id, account.name, account.phone],
      );
    }
    await client.query('COMMIT');
    console.log(ownerConfigured ? 'Admin and owner accounts are ready.' : 'Admin account is ready. No owner account was configured.');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

seedSystemAccounts()
  .catch((error) => {
    console.error('System account seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
