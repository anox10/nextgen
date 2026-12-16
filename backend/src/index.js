import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'node:path';
import { createServer as createHttpServer } from 'node:http';

import { pool } from '../../database/database.js';
import { runMigrations } from '../../database/migrate.js';
import authRoutes from './routes/auth.js';
import studentRoutes from './routes/students.js';
import adminRoutes from './routes/admin.js';
import panelRoutes from './routes/panels.js';
import campusRoutes from './routes/campus.js';
import serviceOwnerRoutes from './routes/service-owners.js';
import orderRoutes from './routes/orders.js';
import expenseRoutes from './routes/expenses.js';
import deadlineRoutes from './routes/deadlines.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet({
  contentSecurityPolicy: false, // Allow inline styles for API docs if needed
}));
app.use(cors({
  origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((value) => value.trim()) : true,
  credentials: true,
}));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), uptime: process.uptime() });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/panels', panelRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/campus', campusRoutes);
app.use('/api/service-owners', serviceOwnerRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/deadlines', deadlineRoutes);

// Graceful shutdown
const shutdown = async (signal) => {
  console.log(`${signal} received. Shutting down gracefully...`);
  await pool.end();
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Initialize database and start server
const start = async () => {
  try {
    try {
      await runMigrations();
    } catch (databaseError) {
      if (process.env.NODE_ENV === 'production') throw databaseError;
      console.warn('PostgreSQL is unavailable; starting the app UI without database-backed API access.');
    }
    const httpServer = createHttpServer(app);

    if (process.env.NODE_ENV === 'production') {
      const distDirectory = path.resolve(process.cwd(), 'dist');
      app.use(express.static(distDirectory));
      app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(distDirectory, 'index.html'));
      });
    } else {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        configFile: path.resolve(process.cwd(), 'vite.config.ts'),
        appType: 'spa',
        server: {
          middlewareMode: true,
          hmr: { server: httpServer },
        },
      });
      app.use(vite.middlewares);
    }

    app.use((req, res) => {
      res.status(404).json({ error: 'Not found', path: req.originalUrl });
    });
    app.use((err, req, res, next) => {
      console.error('Error:', err);
      const databaseUnavailable = err.code === 'ECONNREFUSED'
        || err.code === 'ENOTFOUND'
        || err.errors?.some((cause) => cause.code === 'ECONNREFUSED' || cause.code === 'ENOTFOUND');
      const status = err.status || (err.code === '23505' ? 409 : databaseUnavailable ? 503 : 500);
      if (res.headersSent) return next(err);
      const message = databaseUnavailable
        ? 'Local database is unavailable. Start PostgreSQL, then run the database migration and seed commands.'
        : process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message;
      res.status(status).json({
        error: message,
        ...(process.env.NODE_ENV !== 'production' && { stack: err.stack }),
      });
    });

    httpServer.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

start();

export default app;
