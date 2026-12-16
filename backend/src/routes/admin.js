import express from 'express';
import { z } from 'zod';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { Student, studentSchema, studentUpdateSchema } from '../models/Student.js';
import { SchoolAccounts } from '../models/SchoolAccounts.js';

const router = express.Router();
router.use(authenticate, authorize('admin'));

const teacherCreateSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(12).max(128),
  full_name: z.string().min(2).max(255),
  subjects: z.array(z.string().min(1).max(100)).min(1),
  hire_date: z.string().date(),
  phone: z.string().max(20).nullable().optional(),
});

const teacherUpdateSchema = z.object({
  email: z.string().email().max(255).optional(),
  password: z.string().min(12).max(128).optional(),
  full_name: z.string().min(2).max(255).optional(),
  subjects: z.array(z.string().min(1).max(100)).optional(),
  hire_date: z.string().date().nullable().optional(),
  status: z.enum(['active', 'inactive']).optional(),
  account_status: z.enum(['active', 'inactive']).optional(),
  phone: z.string().max(20).nullable().optional(),
});

const ownerUpdateSchema = z.object({
  email: z.string().email().max(255).optional(),
  password: z.string().min(12).max(128).optional(),
  full_name: z.string().min(2).max(255).optional(),
  phone: z.string().max(20).nullable().optional(),
  account_status: z.enum(['active', 'inactive']).optional(),
});

const ownerReplacementSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(12).max(128),
  full_name: z.string().min(2).max(255),
  phone: z.string().max(20).nullable().optional(),
});

router.get('/students', async (req, res, next) => {
  try {
    const students = await Student.findAll({
      limit: Math.min(Number(req.query.limit) || 50, 100),
      offset: Math.max(Number(req.query.offset) || 0, 0),
      status: req.query.status,
      search: req.query.search,
    });
    return res.json({ students });
  } catch (error) {
    return next(error);
  }
});

router.post('/students', validate(studentSchema), async (req, res, next) => {
  try {
    return res.status(201).json({ student: await Student.create(req.body) });
  } catch (error) {
    return next(error);
  }
});

router.get('/students/:id', async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    return res.json({ student });
  } catch (error) {
    return next(error);
  }
});

router.patch('/students/:id', validate(studentUpdateSchema), async (req, res, next) => {
  try {
    const student = await Student.update(req.params.id, req.body);
    if (!student) return res.status(404).json({ error: 'Student not found' });
    return res.json({ student });
  } catch (error) {
    return next(error);
  }
});

router.delete('/students/:id', async (req, res, next) => {
  try {
    if (!(await Student.delete(req.params.id))) return res.status(404).json({ error: 'Student not found' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

router.get('/teachers', async (req, res, next) => {
  try {
    const teachers = await SchoolAccounts.listTeachers({
      limit: Math.min(Number(req.query.limit) || 50, 100),
      offset: Math.max(Number(req.query.offset) || 0, 0),
      status: req.query.status,
      search: req.query.search,
    });
    return res.json({ teachers });
  } catch (error) {
    return next(error);
  }
});

router.post('/teachers', validate(teacherCreateSchema), async (req, res, next) => {
  try {
    return res.status(201).json({ teacher: await SchoolAccounts.createTeacher(req.body) });
  } catch (error) {
    return next(error);
  }
});

router.patch('/teachers/:id', validate(teacherUpdateSchema), async (req, res, next) => {
  try {
    const teacher = await SchoolAccounts.updateTeacher(req.params.id, req.body);
    if (!teacher) return res.status(404).json({ error: 'Teacher not found' });
    return res.json({ teacher });
  } catch (error) {
    return next(error);
  }
});

router.delete('/teachers/:id', async (req, res, next) => {
  try {
    if (!(await SchoolAccounts.deleteTeacher(req.params.id))) return res.status(404).json({ error: 'Teacher not found' });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

router.post('/teachers/:teacherId/students/:studentId', async (req, res, next) => {
  try {
    const assignment = await SchoolAccounts.assignStudent(req.params.teacherId, req.params.studentId, req.user.id);
    return res.status(201).json({ assignment });
  } catch (error) {
    return next(error);
  }
});

router.delete('/teachers/:teacherId/students/:studentId', async (req, res, next) => {
  try {
    if (!(await SchoolAccounts.unassignStudent(req.params.teacherId, req.params.studentId))) {
      return res.status(404).json({ error: 'Teacher-student assignment not found' });
    }
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

router.get('/owner', async (_req, res, next) => {
  try {
    const owner = await SchoolAccounts.findOwner();
    if (!owner) return res.status(404).json({ error: 'Owner not found' });
    return res.json({ owner });
  } catch (error) {
    return next(error);
  }
});

router.patch('/owner', validate(ownerUpdateSchema), async (req, res, next) => {
  try {
    const owner = await SchoolAccounts.findOwner();
    if (!owner) return res.status(404).json({ error: 'Owner not found' });
    const updated = await SchoolAccounts.updateOwner(owner.id, req.body);
    return res.json({ owner: updated });
  } catch (error) {
    return next(error);
  }
});

router.post('/owner/replace', validate(ownerReplacementSchema), async (req, res, next) => {
  try {
    const owner = await SchoolAccounts.replaceOwner(req.body);
    return res.status(201).json({ owner });
  } catch (error) {
    return next(error);
  }
});

export default router;
