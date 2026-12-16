import { useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../lib/api';
import { Search } from 'lucide-react';

interface Student {
  id: string;
  student_id: string | null;
  full_name: string;
  grade: string | null;
  class_name: string | null;
}

interface AttendanceRecord {
  id: string;
  student_id: string;
  student_name: string;
  status: 'present' | 'absent';
  timestamp: string;
  date: string;
}

function localDateValue() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function TeacherAttendance() {
  const [students, setStudents] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [filterDate, setFilterDate] = useState(localDateValue);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingStudentId, setSavingStudentId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const presentCount = records.filter((record) => record.status === 'present').length;
  const absentCount = records.filter((record) => record.status === 'absent').length;
  const attendanceRate = records.length ? Math.round((presentCount / records.length) * 100) : 0;
  const filteredStudents = useMemo(() => students.filter((student) =>
    student.full_name.toLowerCase().includes(searchQuery.toLowerCase())
    || (student.student_id || '').toLowerCase().includes(searchQuery.toLowerCase())
  ), [students, searchQuery]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMessage('');
    Promise.all([
      apiRequest<{ students: Student[] }>('/api/panels/teacher'),
      apiRequest<{ records: AttendanceRecord[] }>(`/api/panels/teacher/attendance?date=${encodeURIComponent(filterDate)}`),
    ])
      .then(([studentData, attendanceData]) => {
        if (!active) return;
        setStudents(studentData.students);
        setRecords(attendanceData.records);
      })
      .catch((error: Error) => {
        if (active) setErrorMessage(`Could not load attendance: ${error.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [filterDate]);

  const saveAttendance = async (student: Student, status: 'present' | 'absent') => {
    setSavingStudentId(student.id);
    setErrorMessage('');
    try {
      const { record } = await apiRequest<{ record: AttendanceRecord }>('/api/panels/teacher/attendance', {
        method: 'POST',
        body: JSON.stringify({ student_id: student.id, status, date: filterDate }),
      });
      setRecords((previous) => [
        ...previous.filter((item) => item.student_id !== student.id),
        { ...record, student_name: student.full_name },
      ]);
    } catch (error) {
      setErrorMessage(`Could not save attendance: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setSavingStudentId('');
    }
  };

  return (
    <section className="pt-6 max-w-7xl mx-auto bg-[var(--cream)]">
      <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8 bg-white p-6 rounded-xl shadow-sm">
        <div>
          <h1 className="text-3xl font-serif font-bold tracking-tight text-[var(--dark)]">Attendance</h1>
          <p className="text-[var(--muted)] text-sm">Record attendance for your assigned students.</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-[var(--muted)]">Attendance rate: {attendanceRate}%</span>
        </div>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 bg-white p-6 rounded-xl shadow-sm">
        <label htmlFor="date-filter" className="block text-sm font-medium text-[var(--muted)]">
          Date
          <input
            id="date-filter"
            type="date"
            value={filterDate}
            onChange={(event) => setFilterDate(event.target.value)}
            className="mt-2 w-full rounded-lg border border-terracotta/30 bg-white px-3 py-2 text-sm"
          />
        </label>
        <div className="rounded-lg border border-stone/30 p-4"><p className="text-xs uppercase text-[var(--muted)]">Present</p><p className="text-2xl font-bold text-green-600">{presentCount}</p></div>
        <div className="rounded-lg border border-stone/30 p-4"><p className="text-xs uppercase text-[var(--muted)]">Absent</p><p className="text-2xl font-bold text-red-600">{absentCount}</p></div>
      </div>

      <div className="mb-6 bg-white p-4 rounded-xl shadow-sm">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--muted)]" />
          <input
            type="search"
            placeholder="Search assigned students..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            className="w-full rounded-lg border border-terracotta/30 bg-white pl-10 pr-4 py-2 text-sm"
            aria-label="Search assigned students"
          />
        </div>
      </div>

      {errorMessage && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>}
      <div className="overflow-x-auto bg-white rounded-xl shadow-sm">
        <table className="min-w-full">
          <thead><tr className="border-b border-stone/30">
            <th className="text-left p-4 text-xs uppercase text-[var(--muted)]">Student</th>
            <th className="text-left p-4 text-xs uppercase text-[var(--muted)]">Status</th>
            <th className="text-left p-4 text-xs uppercase text-[var(--muted)]">Marked at</th>
            <th className="text-right p-4 text-xs uppercase text-[var(--muted)]">Actions</th>
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan={4} className="p-6 text-center text-sm text-[var(--muted)]">Loading assigned students…</td></tr>}
            {!loading && filteredStudents.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-sm text-[var(--muted)]">No assigned students found.</td></tr>}
            {!loading && filteredStudents.map((student) => {
              const record = records.find((item) => item.student_id === student.id);
              return (
                <tr key={student.id} className="border-b border-stone/20">
                  <td className="p-4">
                    <p className="font-medium text-[var(--dark)]">{student.full_name}</p>
                    <p className="text-xs text-[var(--muted)]">{student.student_id || student.id} · {[student.grade, student.class_name].filter(Boolean).join(' / ')}</p>
                  </td>
                  <td className="p-4 text-sm">
                    <span className={record?.status === 'present' ? 'text-green-700' : record?.status === 'absent' ? 'text-red-700' : 'text-[var(--muted)]'}>
                      {record?.status || 'Not marked'}
                    </span>
                  </td>
                  <td className="p-4 text-sm text-[var(--muted)]">
                    {record ? new Date(record.timestamp).toLocaleTimeString() : '—'}
                  </td>
                  <td className="p-4 text-right">
                    <button disabled={savingStudentId === student.id} onClick={() => void saveAttendance(student, 'present')} className="mr-3 text-sm font-medium text-green-700 underline disabled:opacity-50">Present</button>
                    <button disabled={savingStudentId === student.id} onClick={() => void saveAttendance(student, 'absent')} className="text-sm font-medium text-red-700 underline disabled:opacity-50">Absent</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
