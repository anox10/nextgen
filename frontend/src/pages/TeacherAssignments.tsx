import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

interface Student {
  id: string;
  full_name: string;
}

interface Assignment {
  id: string;
  student_id: string;
  student_name: string;
  title: string;
  description: string | null;
  due_date: string;
  status: string;
  priority: string;
  course: string | null;
}

interface TeacherPanel {
  teacher: { subjects: string[] };
  students: Student[];
}

const emptyForm = { student_id: '', title: '', description: '', due_date: '', priority: 'medium', course: '' };

export function TeacherAssignments() {
  const [students, setStudents] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [panel, assignmentData] = await Promise.all([
        apiRequest<TeacherPanel>('/api/panels/teacher'),
        apiRequest<{ deadlines: Assignment[] }>('/api/deadlines?type=assignment&limit=100'),
      ]);
      setStudents(panel.students);
      setAssignments(assignmentData.deadlines);
      setForm((current) => ({ ...current, student_id: current.student_id || panel.students[0]?.id || '' }));
    } catch (loadError) {
      setError(`Could not load assignments: ${loadError instanceof Error ? loadError.message : 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadData(); }, []);

  const submitAssignment = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    const body = {
      title: form.title,
      description: form.description || undefined,
      due_date: new Date(form.due_date).toISOString(),
      type: 'assignment',
      priority: form.priority,
      course: form.course || undefined,
      ...(!editingId ? { student_id: form.student_id } : {}),
    };
    try {
      if (editingId) {
        await apiRequest(`/api/deadlines/${editingId}`, { method: 'PUT', body: JSON.stringify(body) });
      } else {
        await apiRequest('/api/deadlines', { method: 'POST', body: JSON.stringify(body) });
      }
      setForm({ ...emptyForm, student_id: students[0]?.id || '' });
      setEditingId('');
      setNotice(editingId ? 'Assignment updated.' : 'Assignment created.');
      await loadData();
    } catch (saveError) {
      setError(`Could not save assignment: ${saveError instanceof Error ? saveError.message : 'Unknown error'}`);
    } finally {
      setSaving(false);
    }
  };

  const editAssignment = (assignment: Assignment) => {
    const localDate = new Date(assignment.due_date);
    const dueDate = new Date(localDate.getTime() - localDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setEditingId(assignment.id);
    setForm({
      student_id: assignment.student_id,
      title: assignment.title,
      description: assignment.description || '',
      due_date: dueDate,
      priority: assignment.priority,
      course: assignment.course || '',
    });
  };

  const deleteAssignment = async (assignment: Assignment) => {
    if (!window.confirm(`Delete "${assignment.title}" for ${assignment.student_name}?`)) return;
    setError('');
    setNotice('');
    try {
      await apiRequest(`/api/deadlines/${assignment.id}`, { method: 'DELETE' });
      setNotice('Assignment deleted.');
      await loadData();
    } catch (deleteError) {
      setError(`Could not delete assignment: ${deleteError instanceof Error ? deleteError.message : 'Unknown error'}`);
    }
  };

  return (
    <section className="pt-6 max-w-7xl mx-auto">
      <header className="mb-8">
        <h1 className="text-3xl font-serif font-bold tracking-tight text-[var(--dark)]">Assignments</h1>
        <p className="text-[var(--muted)] text-sm">Create and manage assignments for your assigned students.</p>
      </header>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700">{notice}</p>}

      <form onSubmit={submitAssignment} className="stat-card mb-6 grid gap-3 md:grid-cols-2">
        <h2 className="font-serif text-xl font-bold md:col-span-2">{editingId ? 'Edit assignment' : 'Create assignment'}</h2>
        <label className="text-sm">Assigned student
          <select required disabled={Boolean(editingId) || !students.length} value={form.student_id} onChange={(event) => setForm({ ...form, student_id: event.target.value })} className="login-input mt-1">
            <option value="">Select a student</option>
            {students.map((student) => <option key={student.id} value={student.id}>{student.full_name}</option>)}
          </select>
        </label>
        <label className="text-sm">Course
          <input value={form.course} onChange={(event) => setForm({ ...form, course: event.target.value })} className="login-input mt-1" maxLength={100} />
        </label>
        <label className="text-sm md:col-span-2">Title
          <input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="login-input mt-1" maxLength={255} />
        </label>
        <label className="text-sm md:col-span-2">Instructions
          <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="login-input mt-1 min-h-20" />
        </label>
        <label className="text-sm">Due date
          <input required type="datetime-local" value={form.due_date} onChange={(event) => setForm({ ...form, due_date: event.target.value })} className="login-input mt-1" />
        </label>
        <label className="text-sm">Priority
          <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })} className="login-input mt-1">
            {['low', 'medium', 'high', 'urgent'].map((priority) => <option key={priority} value={priority}>{priority}</option>)}
          </select>
        </label>
        <div className="flex gap-3 md:col-span-2">
          <button type="submit" disabled={saving || loading || !students.length} className="login-btn disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Create assignment'}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(''); setForm({ ...emptyForm, student_id: students[0]?.id || '' }); }} className="rounded-lg border border-stone px-4 py-2 text-sm">Cancel</button>}
        </div>
        {!loading && !students.length && <p className="text-sm text-[var(--muted)] md:col-span-2">You need an assigned student before creating an assignment.</p>}
      </form>

      <div className="overflow-x-auto rounded-lg bg-white shadow-sm">
        <table className="min-w-full text-left text-sm">
          <thead><tr className="border-b border-stone/30">
            <th className="p-4">Assignment</th><th className="p-4">Student</th><th className="p-4">Due date</th><th className="p-4">Status</th><th className="p-4">Actions</th>
          </tr></thead>
          <tbody>
            {loading && <tr><td colSpan={5} className="p-6 text-center text-[var(--muted)]">Loading assignments…</td></tr>}
            {!loading && !assignments.length && <tr><td colSpan={5} className="p-6 text-center text-[var(--muted)]">No assignments found for your assigned students.</td></tr>}
            {!loading && assignments.map((assignment) => (
              <tr key={assignment.id} className="border-b border-stone/20">
                <td className="p-4"><p className="font-medium">{assignment.title}</p><p className="text-xs text-[var(--muted)]">{assignment.course || 'No course'} · {assignment.priority}</p></td>
                <td className="p-4">{assignment.student_name}</td>
                <td className="p-4">{new Date(assignment.due_date).toLocaleString()}</td>
                <td className="p-4 capitalize">{assignment.status}</td>
                <td className="p-4 whitespace-nowrap">
                  <button onClick={() => editAssignment(assignment)} className="mr-3 underline">Edit</button>
                  <button onClick={() => void deleteAssignment(assignment)} className="text-red-700 underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
