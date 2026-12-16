import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';
import { studentClassLabel } from '../lib/assignmentInstructions';

interface Student {
  id: string;
  full_name: string;
  student_id: string | null;
  grade: string | null;
  class_name: string | null;
  email: string;
}

interface TeacherPanel {
  teacher: { subjects: string[] };
  students: Student[];
}

export function TeacherClasses() {
  const [panel, setPanel] = useState<TeacherPanel | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingStudentId, setEditingStudentId] = useState('');
  const [studentDetails, setStudentDetails] = useState({ grade: '', class_name: '' });

  const loadPanel = async () => {
    setError('');
    setLoading(true);
    try {
      setPanel(await apiRequest<TeacherPanel>('/api/panels/teacher'));
    } catch (loadError) {
      setError(`Could not load assigned students: ${loadError instanceof Error ? loadError.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    apiRequest<TeacherPanel>('/api/panels/teacher')
      .then((data) => { if (active) setPanel(data); })
      .catch((loadError: Error) => { if (active) setError(`Could not load assigned students: ${loadError.message}`); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const saveStudentDetails = async (studentId: string) => {
    setError('');
    try {
      await apiRequest(`/api/panels/teacher/students/${studentId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          grade: studentDetails.grade || null,
          class_name: studentDetails.class_name || null,
        }),
      });
      setEditingStudentId('');
      await loadPanel();
    } catch (saveError) {
      setError(`Could not update student details: ${saveError instanceof Error ? saveError.message : 'Unknown error'}`);
    }
  };

  const classes = useMemo(() => {
    const groups = new Map<string, Student[]>();
    for (const student of panel?.students ?? []) {
      const key = studentClassLabel(student);
      groups.set(key, [...(groups.get(key) ?? []), student]);
    }
    return [...groups.entries()];
  }, [panel]);

  return (
    <section className="pt-6 max-w-7xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-serif font-bold tracking-tight text-[var(--dark)]">Assigned classes</h1>
        <p className="text-[var(--muted)] text-sm">Classes are grouped from the students assigned to your account.</p>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {loading && <p className="text-sm text-[var(--muted)]">Loading assigned students…</p>}
      {!loading && !error && !panel?.students.length && (
        <p className="rounded-xl bg-white p-6 text-sm text-[var(--muted)]">No students are assigned to you yet. Ask an administrator to assign students.</p>
      )}

      {panel && (
        <>
          <div className="mb-6 rounded-xl bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-widest text-[var(--muted)]">Subjects</p>
            <p className="mt-2 font-medium text-[var(--dark)]">{panel.teacher.subjects.join(', ') || 'No subjects listed'}</p>
          </div>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {classes.map(([className, students]) => (
              <section key={className} className="rounded-xl bg-white p-5 shadow-sm">
                <header className="mb-4 flex items-center justify-between border-b border-stone/30 pb-3">
                  <h2 className="font-serif text-xl font-bold text-[var(--dark)]">{className}</h2>
                  <span className="text-sm text-[var(--muted)]">{students.length} students</span>
                </header>
                <ul className="space-y-3">
                  {students.map((student) => (
                    <li key={student.id} className="border-b border-stone/20 py-2 last:border-0">
                      <div className="flex items-start justify-between gap-3 text-sm">
                        <span className="font-medium text-[var(--dark)]">{student.full_name}</span>
                        <span className="text-right text-xs text-[var(--muted)]">{student.student_id || student.email}</span>
                      </div>
                      {editingStudentId === student.id ? (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          <input aria-label={`${student.full_name} grade`} value={studentDetails.grade} onChange={(event) => setStudentDetails({ ...studentDetails, grade: event.target.value })} placeholder="Grade" className="login-input" />
                          <input aria-label={`${student.full_name} class`} value={studentDetails.class_name} onChange={(event) => setStudentDetails({ ...studentDetails, class_name: event.target.value })} placeholder="Class" className="login-input" />
                          <div className="flex gap-3 sm:col-span-2">
                            <button onClick={() => void saveStudentDetails(student.id)} className="text-sm font-medium text-terracotta underline">Save</button>
                            <button onClick={() => setEditingStudentId('')} className="text-sm text-[var(--muted)] underline">Cancel</button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setEditingStudentId(student.id);
                            setStudentDetails({ grade: student.grade || '', class_name: student.class_name || '' });
                          }}
                          className="mt-1 text-xs text-terracotta underline"
                        >
                          Edit grade / class
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
