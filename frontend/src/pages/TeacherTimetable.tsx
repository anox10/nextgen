import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

interface TeacherPanel {
  teacher: { subjects: string[] };
  students: Array<{ id: string; full_name: string; grade: string | null; class_name: string | null }>;
}

export function TeacherTimetable() {
  const [panel, setPanel] = useState<TeacherPanel | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<TeacherPanel>('/api/panels/teacher')
      .then((data) => { if (active) setPanel(data); })
      .catch((loadError: Error) => { if (active) setError(`Could not load your teaching profile: ${loadError.message}`); });
    return () => { active = false; };
  }, []);

  return (
    <section className="pt-6 max-w-4xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-serif font-bold tracking-tight text-[var(--dark)]">Timetable</h1>
        <p className="text-[var(--muted)] text-sm">Teaching subjects and assigned class groups.</p>
      </header>
      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {panel && (
        <div className="space-y-4">
          <section className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold">Subjects</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">{panel.teacher.subjects.join(', ') || 'No subjects listed on your profile.'}</p>
          </section>
          <section className="rounded-xl bg-white p-6 shadow-sm">
            <h2 className="font-serif text-xl font-bold">Assigned groups</h2>
            <p className="mt-2 text-sm text-[var(--muted)]">
              {panel.students.length
                ? [...new Set(panel.students.map((student) => [student.grade, student.class_name].filter(Boolean).join(' · ') || 'Class not set'))].join(', ')
                : 'No students are assigned to you yet.'}
            </p>
          </section>
          <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-900">Class meeting times and rooms are not configured in the database yet, so no schedule is shown.</p>
        </div>
      )}
    </section>
  );
}
