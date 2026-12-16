CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS schema_migrations (
  name TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  student_id VARCHAR(50) UNIQUE,
  role VARCHAR(20) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher')),
  phone VARCHAR(20),
  address TEXT,
  date_of_birth DATE,
  enrollment_date DATE DEFAULT CURRENT_DATE,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'graduated', 'suspended')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE students ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'student'
  CHECK (role IN ('student', 'teacher'));

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'teacher', 'admin', 'owner')),
  account_status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'inactive')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO users (id, email, password_hash, role, account_status, created_at, updated_at)
SELECT legacy.id, legacy.email, legacy.password_hash, legacy.role,
       CASE WHEN legacy.status = 'inactive' THEN 'inactive' ELSE 'active' END,
       legacy.created_at, legacy.updated_at
FROM students AS legacy
ON CONFLICT (id) DO NOTHING;

CREATE UNIQUE INDEX IF NOT EXISTS users_email_lower_uq ON users (LOWER(email));
CREATE UNIQUE INDEX IF NOT EXISTS users_one_admin_uq ON users (role) WHERE role = 'admin';
CREATE UNIQUE INDEX IF NOT EXISTS users_one_owner_uq ON users (role) WHERE role = 'owner';
CREATE INDEX IF NOT EXISTS users_role_status_idx ON users (role, account_status);

CREATE TABLE IF NOT EXISTS teachers (
  id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  subjects TEXT[] NOT NULL DEFAULT '{}',
  hire_date DATE,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO teachers (id, full_name, hire_date, status, phone, created_at, updated_at)
SELECT id, full_name, NULL,
       CASE WHEN status = 'inactive' THEN 'inactive' ELSE 'active' END,
       phone, created_at, updated_at
FROM students
WHERE role = 'teacher'
ON CONFLICT (id) DO NOTHING;

DELETE FROM students WHERE role = 'teacher';

ALTER TABLE students DROP COLUMN IF EXISTS email;
ALTER TABLE students DROP COLUMN IF EXISTS password_hash;
ALTER TABLE students DROP COLUMN IF EXISTS role;
ALTER TABLE students ADD COLUMN IF NOT EXISTS grade VARCHAR(50);
ALTER TABLE students ADD COLUMN IF NOT EXISTS class_name VARCHAR(100);
ALTER TABLE students DROP CONSTRAINT IF EXISTS students_id_users_fkey;
ALTER TABLE students ADD CONSTRAINT students_id_users_fkey
  FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE;

CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS owners (
  id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  full_name VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teacher_students (
  teacher_id UUID NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (teacher_id, student_id)
);

CREATE INDEX IF NOT EXISTS teacher_students_student_idx ON teacher_students(student_id);
CREATE TABLE IF NOT EXISTS teacher_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL,
  student_id UUID NOT NULL,
  status VARCHAR(10) NOT NULL CHECK (status IN ('present', 'absent')),
  attendance_date DATE NOT NULL DEFAULT CURRENT_DATE,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (teacher_id, student_id, attendance_date),
  FOREIGN KEY (teacher_id, student_id)
    REFERENCES teacher_students(teacher_id, student_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS teacher_attendance_student_date_idx
  ON teacher_attendance(student_id, attendance_date);
CREATE INDEX IF NOT EXISTS students_grade_class_idx ON students(grade, class_name);
CREATE INDEX IF NOT EXISTS students_status_idx ON students(status);
CREATE INDEX IF NOT EXISTS teachers_status_idx ON teachers(status);
CREATE INDEX IF NOT EXISTS teachers_subjects_gin_idx ON teachers USING GIN(subjects);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  order_number VARCHAR(50) UNIQUE NOT NULL,
  type VARCHAR(50) NOT NULL CHECK (type IN ('tuition', 'books', 'materials', 'uniform', 'other')),
  amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
  currency VARCHAR(3) DEFAULT 'USD',
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'partial', 'refunded', 'cancelled')),
  description TEXT,
  due_date DATE,
  paid_date DATE,
  payment_method VARCHAR(50),
  transaction_id VARCHAR(100),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expenses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  category VARCHAR(50) NOT NULL CHECK (category IN ('food', 'transport', 'housing', 'books', 'supplies', 'entertainment', 'health', 'other')),
  amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
  currency VARCHAR(3) DEFAULT 'USD',
  description TEXT,
  expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
  receipt_url VARCHAR(500),
  tags TEXT[],
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS deadlines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  type VARCHAR(50) NOT NULL CHECK (type IN ('assignment', 'exam', 'project', 'payment', 'registration', 'other')),
  due_date TIMESTAMPTZ NOT NULL,
  reminder_date TIMESTAMPTZ,
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'overdue', 'cancelled')),
  priority VARCHAR(10) DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  course VARCHAR(100),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

DO $$
DECLARE old_constraint RECORD;
BEGIN
  FOR old_constraint IN
    SELECT conname, conrelid::regclass AS table_name
    FROM pg_constraint
    WHERE contype = 'f'
      AND confrelid = 'students'::regclass
      AND conrelid IN ('orders'::regclass, 'expenses'::regclass, 'deadlines'::regclass)
  LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', old_constraint.table_name, old_constraint.conname);
  END LOOP;
END;
$$;

ALTER TABLE orders ADD CONSTRAINT orders_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE;
ALTER TABLE expenses ADD CONSTRAINT expenses_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE;
ALTER TABLE deadlines ADD CONSTRAINT deadlines_student_id_fkey
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS orders_student_id_idx ON orders(student_id);
CREATE INDEX IF NOT EXISTS expenses_student_id_idx ON expenses(student_id);
CREATE INDEX IF NOT EXISTS deadlines_student_id_idx ON deadlines(student_id);

CREATE TABLE IF NOT EXISTS print_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL,
  pages INTEGER NOT NULL CHECK (pages > 0),
  color_mode VARCHAR(10) NOT NULL CHECK (color_mode IN ('bw', 'color')),
  binding BOOLEAN NOT NULL DEFAULT FALSE,
  note VARCHAR(200) NOT NULL DEFAULT '',
  total NUMERIC(10, 2) NOT NULL CHECK (total >= 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'ready', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS fee_payment_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE table_name TEXT;
BEGIN
  FOREACH table_name IN ARRAY ARRAY['users', 'students', 'teachers', 'admins', 'owners', 'orders', 'expenses', 'deadlines']
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS update_%I_updated_at ON %I', table_name, table_name);
    EXECUTE format('CREATE TRIGGER update_%I_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()', table_name, table_name);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION enforce_single_admin_and_owner()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT COUNT(*) FROM users WHERE role = 'admin') <> 1
     OR (SELECT COUNT(*) FROM admins) <> 1
     OR NOT EXISTS (
       SELECT 1 FROM admins a JOIN users u ON u.id = a.id
       WHERE u.role = 'admin'
     ) THEN
    RAISE EXCEPTION 'Exactly one admin account and profile must exist' USING ERRCODE = '23514';
  END IF;

  IF (SELECT COUNT(*) FROM users WHERE role = 'owner') <> 1
     OR (SELECT COUNT(*) FROM owners) <> 1
     OR NOT EXISTS (
       SELECT 1 FROM owners o JOIN users u ON u.id = o.id
       WHERE u.role = 'owner'
     ) THEN
    RAISE EXCEPTION 'Exactly one owner account and profile must exist' USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS users_singleton_roles_check ON users;
CREATE CONSTRAINT TRIGGER users_singleton_roles_check
AFTER INSERT OR UPDATE OR DELETE ON users
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();

DROP TRIGGER IF EXISTS admins_singleton_profile_check ON admins;
CREATE CONSTRAINT TRIGGER admins_singleton_profile_check
AFTER INSERT OR UPDATE OR DELETE ON admins
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();

DROP TRIGGER IF EXISTS owners_singleton_profile_check ON owners;
CREATE CONSTRAINT TRIGGER owners_singleton_profile_check
AFTER INSERT OR UPDATE OR DELETE ON owners
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_single_admin_and_owner();

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE teachers ENABLE ROW LEVEL SECURITY;
ALTER TABLE admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE teacher_attendance ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE deadlines ENABLE ROW LEVEL SECURITY;
ALTER TABLE print_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE fee_payment_requests ENABLE ROW LEVEL SECURITY;

INSERT INTO schema_migrations (name) VALUES ('001_school_roles.sql')
ON CONFLICT (name) DO NOTHING;
