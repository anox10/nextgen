import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const connectionString = process.env.DATABASE_URL;
const sslMode = (process.env.PGSSLMODE || '').toLowerCase();

export const pool = new Pool({
  ...(connectionString ? { connectionString } : {
    host: process.env.PGHOST || process.env.DB_HOST || 'localhost',
    port: Number(process.env.PGPORT || process.env.DB_PORT || 5432),
    database: process.env.PGDATABASE || process.env.DB_NAME || 'student_system',
    user: process.env.PGUSER || process.env.DB_USER || 'postgres',
    password: process.env.PGPASSWORD || process.env.DB_PASSWORD || 'postgres',
  }),
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 15000,
  ssl: sslMode === 'disable' || sslMode === 'allow' ? false
    : sslMode || connectionString ? { rejectUnauthorized: false } : false,
});

pool.on('error', (error) => {
  console.error('Unexpected database error:', error);
});

export const query = (text, params) => pool.query(text, params);
export const getClient = () => pool.connect();

export default pool;
