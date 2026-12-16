import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, apiRequest, AuthenticatedUser } from '../lib/api';

interface Student {
  id: string;
  email: string;
  full_name: string;
  student_id: string | null;
  department: string | null;
  year: string | null;
  status: string;
}

interface Teacher {
  id: string;
  email: string;
  full_name: string;
  subjects: string[];
  hire_date: string | null;
  status: string;
  phone: string | null;
}

interface Owner {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
}

interface Summary {
  students: string;
  teachers: string;
  orders: string;
  expenses: string;
  deadlines: string;
}

type AdminTab = 'students' | 'teachers' | 'owner';

export function AdminPanel({ user, onLogout }: { user: AuthenticatedUser; onLogout: () => void }) {
  const [tab, setTab] = useState<AdminTab>('students');
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [owner, setOwner] = useState<Owner | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [studentForm, setStudentForm] = useState({ full_name: '', email: '', password: '', student_id: '', department: '', year: '' });
  const [teacherForm, setTeacherForm] = useState({ full_name: '', email: '', password: '', subjects: '', hire_date: '', phone: '' });
  const [ownerForm, setOwnerForm] = useState({ full_name: '', email: '', password: '', phone: '' });
  const [editingStudent, setEditingStudent] = useState('');
  const [editingTeacher, setEditingTeacher] = useState('');
  const [assignmentTeacherId, setAssignmentTeacherId] = useState('');
  const [assignmentStudentId, setAssignmentStudentId] = useState('');
  const [assignedStudents, setAssignedStudents] = useState<Student[]>([]);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = useCallback(async (quiet = false) => {
    if (!quiet) {
      setLoading(true);
      setError('');
    }
    try {
      const [panel, studentData, teacherData, ownerData] = await Promise.all([
        apiRequest<{ summary: Summary }>('/api/panels/admin'),
        apiRequest<{ students: Student[] }>('/api/admin/students'),
        apiRequest<{ teachers: Teacher[] }>('/api/admin/teachers'),
        apiRequest<{ owner: Owner | null }>('/api/admin/owner'),
      ]);
      setSummary(panel.summary);
      setStudents(studentData.students);
      setTeachers(teacherData.teachers);
      setAssignmentTeacherId((current) =>
        teacherData.teachers.some((teacher) => teacher.id === current) ? current : teacherData.teachers[0]?.id || '',
      );
      setOwner(ownerData.owner);
      if (!quiet) {
        setOwnerForm(ownerData.owner ? {
          full_name: ownerData.owner.full_name,
          email: ownerData.owner.email,
          password: '',
          phone: ownerData.owner.phone || '',
        } : { full_name: '', email: '', password: '', phone: '' });
      }
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.status === 401) {
        onLogout();
      } else if (!quiet) {
        setError(loadError instanceof Error ? loadError.message : 'Unable to load admin data.');
      }
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [onLogout]);

  useEffect(() => { void loadData(); }, [loadData]);

  useEffect(() => {
    if (tab !== 'teachers') return;

    let refreshing = false;
    const refreshVisibleData = async () => {
      if (document.visibilityState !== 'visible' || refreshing) return;
      refreshing = true;
      try {
        await loadData(true);
        if (assignmentTeacherId) {
          const { students: teacherStudents } = await apiRequest<{ students: Student[] }>(
            `/api/panels/teacher?teacher_id=${encodeURIComponent(assignmentTeacherId)}`,
          );
          setAssignedStudents(teacherStudents);
        }
      } catch (refreshError) {
        if (refreshError instanceof ApiError && refreshError.status === 401) onLogout();
      } finally {
        refreshing = false;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refreshVisibleData();
    };
    void refreshVisibleData();
    window.addEventListener('focus', handleVisibilityChange);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    const refreshTimer = window.setInterval(() => void refreshVisibleData(), 30_000);

    return () => {
      window.removeEventListener('focus', handleVisibilityChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(refreshTimer);
    };
  }, [assignmentTeacherId, loadData, onLogout, tab]);

  useEffect(() => {
    if (tab !== 'teachers') return;
    if (!assignmentTeacherId) {
      setAssignedStudents([]);
      setAssignmentLoading(false);
      return;
    }
    let active = true;
    setAssignmentLoading(true);
    apiRequest<{ students: Student[] }>(`/api/panels/teacher?teacher_id=${encodeURIComponent(assignmentTeacherId)}`)
      .then(({ students: teacherStudents }) => {
        if (active) setAssignedStudents(teacherStudents);
      })
      .catch((loadError: Error) => {
        if (active) setError(`Could not load teacher assignments: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setAssignmentLoading(false);
      });
    return () => { active = false; };
  }, [tab, assignmentTeacherId]);

  const refreshAssignedStudents = async (teacherId: string) => {
    const { students: teacherStudents } = await apiRequest<{ students: Student[] }>(
      `/api/panels/teacher?teacher_id=${encodeURIComponent(teacherId)}`,
    );
    setAssignedStudents(teacherStudents);
  };

  const assignStudent = async (event: FormEvent) => {
    event.preventDefault();
    if (!assignmentTeacherId || !assignmentStudentId) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/teachers/${assignmentTeacherId}/students/${assignmentStudentId}`, { method: 'POST' });
      setNotice('Student assigned to teacher.');
      setAssignmentStudentId('');
      await refreshAssignedStudents(assignmentTeacherId);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to assign student.');
    }
  };

  const unassignStudent = async (studentId: string) => {
    if (!window.confirm('Remove this student from the teacher assignment?')) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/admin/teachers/${assignmentTeacherId}/students/${studentId}`, { method: 'DELETE' });
      setNotice('Student unassigned.');
      await refreshAssignedStudents(assignmentTeacherId);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to unassign student.');
    }
  };

  const submitStudent = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    try {
      if (editingStudent) {
        const { password, ...details } = studentForm;
        const body = password ? { ...details, password } : details;
        await apiRequest(`/api/admin/students/${editingStudent}`, { method: 'PATCH', body: JSON.stringify(body) });
      } else {
        await apiRequest('/api/admin/students', {
          method: 'POST',
          body: JSON.stringify({
            ...studentForm,
            student_id: studentForm.student_id || undefined,
            department: studentForm.department || undefined,
            year: studentForm.year || undefined,
          }),
        });
      }
      setStudentForm({ full_name: '', email: '', password: '', student_id: '', department: '', year: '' });
      setEditingStudent('');
      setNotice(editingStudent ? 'Student updated.' : 'Student created.');
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save student.');
    }
  };

  const submitTeacher = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const subjects = teacherForm.subjects.split(',').map((subject) => subject.trim()).filter(Boolean);
    try {
      if (editingTeacher) {
        const { password, ...details } = teacherForm;
        const body = {
          ...details,
          hire_date: teacherForm.hire_date || null,
          subjects,
          ...(password ? { password } : {}),
        };
        await apiRequest(`/api/admin/teachers/${editingTeacher}`, { method: 'PATCH', body: JSON.stringify(body) });
      } else {
        await apiRequest('/api/admin/teachers', {
          method: 'POST',
          body: JSON.stringify({ ...teacherForm, subjects }),
        });
      }
      setTeacherForm({ full_name: '', email: '', password: '', subjects: '', hire_date: '', phone: '' });
      setEditingTeacher('');
      setNotice(editingTeacher ? 'Teacher updated.' : 'Teacher created.');
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save teacher.');
    }
  };

  const submitOwner = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const { password, ...details } = ownerForm;
    try {
      if (!owner) {
        await apiRequest('/api/admin/owner/replace', { method: 'POST', body: JSON.stringify(ownerForm) });
        setNotice('Owner account created.');
        await loadData();
        return;
      }
      await apiRequest('/api/admin/owner', {
        method: 'PATCH',
        body: JSON.stringify({ ...details, ...(password ? { password } : {}) }),
      });
      setNotice('Owner details updated.');
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to update owner.');
    }
  };

  const replaceOwner = async () => {
    if (!window.confirm('Replace the current owner account? This changes the sole owner login in one database transaction.')) return;
    if (ownerForm.password.length < 12) {
      setError('A replacement owner password must be at least 12 characters.');
      return;
    }
    setError('');
    try {
      await apiRequest('/api/admin/owner/replace', { method: 'POST', body: JSON.stringify(ownerForm) });
      setNotice('Owner account replaced.');
      await loadData();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to replace owner.');
    }
  };

  const deleteRecord = async (path: string, label: string) => {
    if (!window.confirm(`Delete this ${label}?`)) return;
    setError('');
    try {
      await apiRequest(path, { method: 'DELETE' });
      setNotice(`${label} deleted.`);
      await loadData();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : `Unable to delete ${label}.`);
    }
  };

  return (
    <main className="min-h-screen bg-cream px-6 py-8 md:px-12">
      <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-terracotta">Administrator panel</p>
          <h1 className="font-serif text-3xl font-bold text-ink sm:text-4xl">College management</h1>
          <p className="text-sm text-soft">{user.full_name} · {user.email}</p>
        </div>
        <button onClick={onLogout} className="rounded-lg border border-stone px-4 py-2 text-sm font-medium">Sign out</button>
      </header>

      {summary && (
        <section className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-5" aria-label="College summary">
          {Object.entries(summary).map(([label, value]) => (
            <div key={label} className="stat-card">
              <p className="text-xs uppercase text-soft">{label}</p>
              <p className="text-2xl font-bold text-ink">{value}</p>
            </div>
          ))}
        </section>
      )}

      <nav className="mb-6 flex gap-2" aria-label="Admin resources">
        {(['students', 'teachers', 'owner'] as const).map((item) => (
          <button
            key={item}
            onClick={() => setTab(item)}
            aria-current={tab === item ? 'page' : undefined}
            className={`rounded-lg px-4 py-2 text-sm font-medium capitalize ${tab === item ? 'bg-terracotta text-white' : 'bg-white text-ink'}`}
          >
            {item}
          </button>
        ))}
      </nav>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}
      {loading && <p className="mb-4 text-sm text-soft">Loading college records…</p>}

      {tab === 'students' && (
        <section className="grid gap-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
          <form onSubmit={submitStudent} className="stat-card space-y-3">
            <h2 className="font-serif text-xl font-bold">{editingStudent ? 'Edit student' : 'Create student'}</h2>
            <input required minLength={2} placeholder="Full name" value={studentForm.full_name} onChange={(e) => setStudentForm({ ...studentForm, full_name: e.target.value })} className="login-input" />
            <input required type="email" placeholder="Email" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} className="login-input" />
            <input required={!editingStudent} minLength={6} type="password" placeholder={editingStudent ? 'New password (optional)' : 'Password (6+ characters)'} value={studentForm.password} onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })} className="login-input" />
            <input placeholder="Student number" value={studentForm.student_id} onChange={(e) => setStudentForm({ ...studentForm, student_id: e.target.value })} className="login-input" />
            <input placeholder="Department" value={studentForm.department} onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })} className="login-input" />
            <input placeholder="Year" value={studentForm.year} onChange={(e) => setStudentForm({ ...studentForm, year: e.target.value })} className="login-input" />
            <button className="login-btn" type="submit">{editingStudent ? 'Save student' : 'Create student'}</button>
            {editingStudent && <button type="button" className="text-sm underline" onClick={() => { setEditingStudent(''); setStudentForm({ full_name: '', email: '', password: '', student_id: '', department: '', year: '' }); }}>Cancel edit</button>}
          </form>
          <div className="stat-card overflow-x-auto">
            <h2 className="mb-3 font-serif text-xl font-bold">Students</h2>
            <table className="w-full text-left text-sm">
              <thead><tr><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Department</th><th className="p-2">Year</th><th className="p-2">Actions</th></tr></thead>
              <tbody>{students.map((student) => (
                <tr key={student.id} className="border-t border-stone/40">
                  <td className="p-2">{student.full_name}</td><td className="p-2">{student.email}</td>
                  <td className="p-2">{student.department || '—'}</td><td className="p-2">{student.year || '—'}</td>
                  <td className="whitespace-nowrap p-2">
                    <button className="mr-3 underline" onClick={() => { setEditingStudent(student.id); setStudentForm({ full_name: student.full_name, email: student.email, password: '', student_id: student.student_id || '', department: student.department || '', year: student.year || '' }); }}>Edit</button>
                    <button className="text-red-700 underline" onClick={() => void deleteRecord(`/api/admin/students/${student.id}`, 'student')}>Delete</button>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </section>
      )}

      {tab === 'teachers' && (
        <>
          <section className="grid gap-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
            <form onSubmit={submitTeacher} className="stat-card space-y-3">
              <h2 className="font-serif text-xl font-bold">{editingTeacher ? 'Edit teacher' : 'Create teacher'}</h2>
              <input required minLength={2} placeholder="Full name" value={teacherForm.full_name} onChange={(e) => setTeacherForm({ ...teacherForm, full_name: e.target.value })} className="login-input" />
              <input required type="email" placeholder="Email" value={teacherForm.email} onChange={(e) => setTeacherForm({ ...teacherForm, email: e.target.value })} className="login-input" />
              <input required={!editingTeacher} minLength={7} type="password" placeholder={editingTeacher ? 'New password (optional)' : 'Password (7+ characters)'} value={teacherForm.password} onChange={(e) => setTeacherForm({ ...teacherForm, password: e.target.value })} className="login-input" />
              <input required={!editingTeacher} placeholder="Subjects (comma separated)" value={teacherForm.subjects} onChange={(e) => setTeacherForm({ ...teacherForm, subjects: e.target.value })} className="login-input" />
              <input required={!editingTeacher} type="date" value={teacherForm.hire_date} onChange={(e) => setTeacherForm({ ...teacherForm, hire_date: e.target.value })} className="login-input" />
              <input placeholder="Phone" value={teacherForm.phone} onChange={(e) => setTeacherForm({ ...teacherForm, phone: e.target.value })} className="login-input" />
              <button className="login-btn" type="submit">{editingTeacher ? 'Save teacher' : 'Create teacher'}</button>
              {editingTeacher && <button type="button" className="text-sm underline" onClick={() => { setEditingTeacher(''); setTeacherForm({ full_name: '', email: '', password: '', subjects: '', hire_date: '', phone: '' }); }}>Cancel edit</button>}
            </form>
            <div className="stat-card overflow-x-auto">
              <h2 className="mb-3 font-serif text-xl font-bold">Teachers</h2>
              <table className="w-full text-left text-sm">
                <thead><tr><th className="p-2">Name</th><th className="p-2">Email</th><th className="p-2">Subjects</th><th className="p-2">Actions</th></tr></thead>
                <tbody>{teachers.map((teacher) => (
                  <tr key={teacher.id} className="border-t border-stone/40">
                    <td className="p-2">{teacher.full_name}</td><td className="p-2">{teacher.email}</td><td className="p-2">{teacher.subjects.join(', ')}</td>
                    <td className="whitespace-nowrap p-2">
                      <button className="mr-3 underline" onClick={() => { setEditingTeacher(teacher.id); setTeacherForm({ full_name: teacher.full_name, email: teacher.email, password: '', subjects: teacher.subjects.join(', '), hire_date: teacher.hire_date?.slice(0, 10) || '', phone: teacher.phone || '' }); }}>Edit</button>
                      <button className="text-red-700 underline" onClick={() => void deleteRecord(`/api/admin/teachers/${teacher.id}`, 'teacher')}>Delete</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </section>

          <section className="stat-card mt-6">
            <h2 className="mb-4 font-serif text-xl font-bold">Teacher-student assignments</h2>
            <div className="mb-5 grid gap-3 md:grid-cols-2">
              <label className="text-sm">Teacher
                <select value={assignmentTeacherId} onChange={(event) => setAssignmentTeacherId(event.target.value)} className="login-input mt-1">
                  <option value="">Select a teacher</option>
                  {teachers.map((teacher) => <option key={teacher.id} value={teacher.id}>{teacher.full_name} · {teacher.subjects.join(', ')}</option>)}
                </select>
              </label>
              <form onSubmit={assignStudent} className="flex items-end gap-2">
                <label className="flex-1 text-sm">Student
                  <select required disabled={!assignmentTeacherId} value={assignmentStudentId} onChange={(event) => setAssignmentStudentId(event.target.value)} className="login-input mt-1">
                    <option value="">Select a student</option>
                    {students.filter((student) => !assignedStudents.some((assigned) => assigned.id === student.id)).map((student) => (
                      <option key={student.id} value={student.id}>{student.full_name} · {student.email}</option>
                    ))}
                  </select>
                </label>
                <button disabled={!assignmentTeacherId || !assignmentStudentId} className="login-btn disabled:opacity-50" type="submit">Assign</button>
              </form>
            </div>
            {assignmentLoading && <p className="text-sm text-soft">Loading assignments…</p>}
            {!assignmentLoading && assignmentTeacherId && assignedStudents.length === 0 && <p className="text-sm text-soft">No students assigned to this teacher.</p>}
            {!assignmentLoading && assignedStudents.length > 0 && (
              <ul className="divide-y divide-stone/30">
                {assignedStudents.map((student) => (
                  <li key={student.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                    <span>{student.full_name} · {student.email} <span className="text-soft">{[student.department, student.year].filter(Boolean).join(' · ')}</span></span>
                    <button onClick={() => void unassignStudent(student.id)} className="text-red-700 underline">Unassign</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {tab === 'owner' && (
        <section className="stat-card max-w-xl">
          <h2 className="mb-4 font-serif text-xl font-bold">Owner account</h2>
          {owner && <p className="mb-4 text-sm text-soft">Current owner: {owner.full_name} ({owner.email})</p>}
          <form onSubmit={submitOwner} className="space-y-3">
            <input required minLength={2} placeholder="Full name" value={ownerForm.full_name} onChange={(e) => setOwnerForm({ ...ownerForm, full_name: e.target.value })} className="login-input" />
            <input required type="email" placeholder="Email" value={ownerForm.email} onChange={(e) => setOwnerForm({ ...ownerForm, email: e.target.value })} className="login-input" />
            <input required={!owner} type="password" minLength={12} placeholder={owner ? 'New password (optional)' : 'Password (at least 12 characters)'} value={ownerForm.password} onChange={(e) => setOwnerForm({ ...ownerForm, password: e.target.value })} className="login-input" />
            <input placeholder="Phone" value={ownerForm.phone} onChange={(e) => setOwnerForm({ ...ownerForm, phone: e.target.value })} className="login-input" />
            <button type="submit" className="login-btn">{owner ? 'Save owner details' : 'Create owner account'}</button>
          </form>
          {owner && (
            <button onClick={() => void replaceOwner()} className="mt-4 rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700">
              Replace sole owner account
            </button>
          )}
        </section>
      )}
    </main>
  );
}
