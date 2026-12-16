import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../lib/api';
import { decodeAssignmentInstructions, encodeAssignmentInstructions, studentClassLabel } from '../lib/assignmentInstructions';

interface Student {
  id: string;
  full_name: string;
  student_id?: string | null;
  grade?: string | null;
  class_name?: string | null;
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

const emptyForm = { student_id: '', title: '', description: '', audioDataUrl: '', audioFileName: '', due_date: '', priority: 'medium', course: '' };

export function TeacherAssignments() {
  const [students, setStudents] = useState<Student[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [recording, setRecording] = useState(false);
  const [audioError, setAudioError] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioFileRef = useRef<HTMLInputElement>(null);
  const classGroups = useMemo(() => {
    const groups = new Map<string, Student[]>();
    for (const student of students) {
      const label = studentClassLabel(student);
      groups.set(label, [...(groups.get(label) ?? []), student]);
    }
    return [...groups.entries()];
  }, [students]);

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
      description: encodeAssignmentInstructions({ text: form.description, audioDataUrl: form.audioDataUrl, audioFileName: form.audioFileName }),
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
        const recipients = form.student_id.startsWith('class:')
          ? classGroups.find(([label]) => `class:${label}` === form.student_id)?.[1] ?? []
          : students.filter((student) => student.id === form.student_id);
        const results = await Promise.allSettled(recipients.map((student) => apiRequest('/api/deadlines', {
          method: 'POST',
          body: JSON.stringify({ ...body, student_id: student.id }),
        })));
        const successful = results.filter((result) => result.status === 'fulfilled').length;
        setNotice(successful === recipients.length
          ? recipients.length > 1 ? `Assignment created for all ${recipients.length} students in ${form.student_id.slice(6)}.` : 'Assignment created.'
          : `Assignment saved for ${successful} of ${recipients.length} students.`);
        if (successful !== recipients.length) setError(`Could not save the assignment for ${recipients.length - successful} student(s).`);
      }
      setForm({ ...emptyForm, student_id: students[0]?.id || '' });
      setEditingId('');
      if (editingId) setNotice('Assignment updated.');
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
      description: decodeAssignmentInstructions(assignment.description).text,
      audioDataUrl: decodeAssignmentInstructions(assignment.description).audioDataUrl,
      audioFileName: decodeAssignmentInstructions(assignment.description).audioFileName || '',
      due_date: dueDate,
      priority: assignment.priority,
      course: assignment.course || '',
    });
  };

  const startRecording = async () => {
    setAudioError('');
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setAudioError('Audio recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 6 * 1024 * 1024) {
          setAudioError('Recording is too large. Keep audio instructions under two minutes.');
        } else {
          const reader = new FileReader();
          reader.onload = () => setForm((current) => ({ ...current, audioDataUrl: String(reader.result || ''), audioFileName: '' }));
          reader.readAsDataURL(blob);
        }
        stream.getTracks().forEach((track) => track.stop());
        setRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop();
      }, 120_000);
    } catch {
      setAudioError('Microphone access was not granted. Allow microphone access and try again.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  };

  const uploadAudio = (file?: File) => {
    setAudioError('');
    if (!file) return;
    if (!file.type.startsWith('audio/')) {
      setAudioError('Choose an audio file such as MP3, WAV, M4A, or WebM.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setAudioError('Audio files must be 6 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setForm((current) => ({ ...current, audioDataUrl: String(reader.result || ''), audioFileName: file.name }));
    reader.onerror = () => setAudioError('Could not read this audio file. Please choose it again.');
    reader.readAsDataURL(file);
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
        <label className="text-sm">Assigned student or class
          <select required disabled={Boolean(editingId) || !students.length} value={form.student_id} onChange={(event) => setForm({ ...form, student_id: event.target.value })} className="login-input mt-1">
            <option value="">Select a student</option>
            <optgroup label="Whole class">
              {classGroups.map(([label, members]) => <option key={label} value={`class:${label}`}>{label} · {members.length} students</option>)}
            </optgroup>
            <optgroup label="Individual student">
            {students.map((student) => <option key={student.id} value={student.id}>{student.full_name}</option>)}
            </optgroup>
          </select>
        </label>
        <label className="text-sm">Course
          <select value={form.course} onChange={(event) => setForm({ ...form, course: event.target.value })} className="login-input mt-1">
            <option value="">Select a course</option>
            {['CSE', 'IoT', 'Civil'].map((course) => <option key={course} value={course}>{course}</option>)}
          </select>
        </label>
        <label className="text-sm md:col-span-2">Title
          <input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className="login-input mt-1" maxLength={255} />
        </label>
        <label className="text-sm md:col-span-2">Instructions
          <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className="login-input mt-1 min-h-20" />
        </label>
        <div className="text-sm md:col-span-2">
          <span className="font-medium">Audio instructions (optional)</span>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <input ref={audioFileRef} type="file" accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.webm" className="sr-only" onChange={(event) => uploadAudio(event.target.files?.[0])} aria-label="Choose audio instruction file" />
            <button type="button" onClick={() => audioFileRef.current?.click()} className="rounded-lg border border-stone px-4 py-2 font-medium text-[var(--dark)]">Choose audio file</button>
            <span className="text-xs text-[var(--muted)]">MP3, WAV, M4A or WebM · up to 6 MB</span>
            <span className="text-xs text-[var(--muted)]">or</span>
            <button type="button" onClick={() => void (recording ? stopRecording() : startRecording())} className="rounded-lg border border-stone px-4 py-2 font-medium text-[var(--dark)]">
              {recording ? 'Stop recording' : form.audioDataUrl && !form.audioFileName ? 'Record again' : 'Record audio'}
            </button>
            {recording && <span role="status" className="text-red-700">Recording… (max 2 minutes)</span>}
          </div>
          {form.audioDataUrl && !recording && <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg bg-stone/10 p-3">
            <div className="min-w-0"><p className="truncate text-xs text-[var(--muted)]">{form.audioFileName || 'Recorded audio'}</p><audio controls src={form.audioDataUrl} className="mt-1 h-10 max-w-full" /></div>
            <button type="button" onClick={() => { setForm((current) => ({ ...current, audioDataUrl: '', audioFileName: '' })); if (audioFileRef.current) audioFileRef.current.value = ''; }} className="text-sm underline">Remove</button>
          </div>}
          {audioError && <p role="alert" className="mt-2 text-sm text-red-700">{audioError}</p>}
        </div>
        <label className="text-sm">Due date
          <input required type="date" value={form.due_date.split('T')[0] || ''} onChange={(event) => { const [, time] = form.due_date.split('T'); setForm({ ...form, due_date: event.target.value ? `${event.target.value}T${time || '09:00'}` : '' }); }} className="login-input mt-1" />
        </label>
        <label className="text-sm">Due time
          <input required type="time" value={form.due_date.split('T')[1] || ''} onChange={(event) => { const [date] = form.due_date.split('T'); setForm({ ...form, due_date: date ? `${date}T${event.target.value}` : form.due_date }); }} className="login-input mt-1" />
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
