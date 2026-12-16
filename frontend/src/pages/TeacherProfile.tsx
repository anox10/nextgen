import { FormEvent, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';

interface TeacherProfileData {
  full_name: string;
  email: string;
  phone: string | null;
  subjects: string[];
}

export function TeacherProfile({ onProfileUpdated }: { onProfileUpdated?: (fullName: string) => void }) {
  const [profile, setProfile] = useState<TeacherProfileData | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [subjects, setSubjects] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let active = true;
    apiRequest<{ teacher: TeacherProfileData }>('/api/panels/teacher')
      .then(({ teacher }) => {
        if (!active) return;
        setProfile(teacher);
        setFullName(teacher.full_name);
        setPhone(teacher.phone || '');
        setSubjects(teacher.subjects.join(', '));
      })
      .catch((loadError: Error) => {
        if (active) setError(`Could not load your profile: ${loadError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const { teacher } = await apiRequest<{ teacher: TeacherProfileData }>('/api/panels/teacher/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          full_name: fullName,
          phone: phone || null,
          subjects: subjects.split(',').map((subject) => subject.trim()).filter(Boolean),
        }),
      });
      setProfile(teacher);
      setFullName(teacher.full_name);
      setPhone(teacher.phone || '');
      setSubjects(teacher.subjects.join(', '));
      onProfileUpdated?.(teacher.full_name);
      setNotice('Profile saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="pt-6 max-w-xl">
      <header className="mb-8">
        <h1 className="text-3xl font-serif font-bold tracking-tight text-[var(--dark)]">Your profile</h1>
        <p className="text-[var(--muted)] text-sm">Update the details shown on your teacher account.</p>
      </header>
      <form onSubmit={saveProfile} className="stat-card space-y-4">
        {loading && <p className="text-sm text-soft">Loading profile…</p>}
        {profile && <p className="text-sm text-soft">{profile.email}</p>}
        <label className="block text-sm">Full name
          <input required minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} className="login-input mt-1" />
        </label>
        <label className="block text-sm">Phone
          <input value={phone} onChange={(event) => setPhone(event.target.value)} className="login-input mt-1" />
        </label>
        <label className="block text-sm">Subjects (comma separated)
          <input value={subjects} onChange={(event) => setSubjects(event.target.value)} className="login-input mt-1" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
        <button disabled={saving || loading} className="login-btn disabled:opacity-50" type="submit">{saving ? 'Saving…' : 'Save profile'}</button>
      </form>
    </section>
  );
}
