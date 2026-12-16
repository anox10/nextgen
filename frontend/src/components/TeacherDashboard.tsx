import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

interface Student {
  id: string;
  grade: string | null;
  class_name: string | null;
}

interface TeacherPanel {
  teacher: { subjects: string[] };
  students: Student[];
}

interface AttendanceRecord {
  status: 'present' | 'absent';
}

interface TeacherDashboardProps {
  onNavigate?: (section: string) => void;
}

function localDateValue() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export function TeacherDashboard({ onNavigate }: TeacherDashboardProps) {
  const [panel, setPanel] = useState<TeacherPanel | null>(null);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 18 ? 'Good afternoon' : 'Good evening';

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<TeacherPanel>('/api/panels/teacher'),
      apiRequest<{ records: AttendanceRecord[] }>(`/api/panels/teacher/attendance?date=${localDateValue()}`),
    ])
      .then(([teacherPanel, attendanceData]) => {
        if (!active) return;
        setPanel(teacherPanel);
        setAttendance(attendanceData.records);
      })
      .catch((loadError: Error) => {
        if (active) setError(`Could not load your dashboard: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const presentCount = attendance.filter((record) => record.status === 'present').length;
  const attendanceRate = attendance.length ? `${Math.round((presentCount / attendance.length) * 100)}%` : '—';
  const metrics = [
    { label: 'Assigned students', value: panel?.students.length.toString() ?? '—' },
    { label: 'Attendance marked today', value: attendance.length.toString() },
    { label: "Today's attendance rate", value: attendanceRate },
    { label: 'Subjects', value: panel?.teacher.subjects.join(', ') || 'Not set' },
  ];

  return (
    <section className="pt-6">
      <header className="mb-8 max-w-2xl">
        <p className="text-[var(--muted)] text-sm uppercase tracking-widest mb-2">{greeting},</p>
        <h1 className="text-4xl font-serif font-bold tracking-tight text-[var(--dark)] mb-2">Teacher Dashboard</h1>
        <p className="text-[var(--muted)] text-lg">Your assigned students and today's attendance.</p>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 max-w-6xl">
        {metrics.map((metric) => (
          <div key={metric.label} className="stat-card">
            <p className="text-sm font-medium text-soft">{metric.label}</p>
            <p className="mt-2 text-2xl font-serif font-bold text-ink">{loading ? '…' : metric.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <button onClick={() => onNavigate?.('attendance')} className="login-btn">Take attendance</button>
        <button onClick={() => onNavigate?.('classes')} className="rounded-lg border border-stone bg-white px-4 py-2 text-sm font-medium">View assigned classes</button>
        <button onClick={() => onNavigate?.('assignments')} className="rounded-lg border border-stone bg-white px-4 py-2 text-sm font-medium">Manage assignments</button>
      </div>
    </section>
  );
}
