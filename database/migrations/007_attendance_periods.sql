ALTER TABLE teacher_attendance
  ADD COLUMN period SMALLINT NOT NULL DEFAULT 1 CHECK (period IN (1, 2));

ALTER TABLE teacher_attendance
  DROP CONSTRAINT IF EXISTS teacher_attendance_teacher_id_student_id_attendance_date_key;

ALTER TABLE teacher_attendance
  ADD CONSTRAINT teacher_attendance_teacher_student_date_period_key
  UNIQUE (teacher_id, student_id, attendance_date, period);
