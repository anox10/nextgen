import { runMigrations } from '../migrate.js';
import { pool } from '../database.js';

runMigrations()
  .catch((error) => {
    console.error('Database migration failed:', error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
