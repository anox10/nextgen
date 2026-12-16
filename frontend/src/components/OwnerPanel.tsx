import { FormEvent, useEffect, useState } from 'react';
import { apiRequest, AuthenticatedUser } from '../lib/api';

export function OwnerPanel({ user, onLogout }: { user: AuthenticatedUser; onLogout: () => void }) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ owner: { full_name: string; phone: string | null } }>('/api/panels/owner')
      .then(({ owner }) => {
        setFullName(owner.full_name);
        setPhone(owner.phone || '');
      })
      .catch((loadError: Error) => setError(loadError.message))
      .finally(() => setLoading(false));
  }, []);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    try {
      await apiRequest('/api/panels/owner/profile', {
        method: 'PATCH',
        body: JSON.stringify({ full_name: fullName, phone }),
      });
      setNotice('Profile saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save profile.');
    }
  };

  return (
    <main className="min-h-screen bg-cream px-4 py-6 sm:px-6 sm:py-8 md:px-12">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-widest text-terracotta">Owner panel</p>
          <h1 className="font-serif text-4xl font-bold text-ink">College owner</h1>
          <p className="text-sm text-soft">{user.email}</p>
        </div>
        <button onClick={onLogout} className="rounded-lg border border-stone px-4 py-2 text-sm font-medium">Sign out</button>
      </header>
      <form onSubmit={saveProfile} className="stat-card max-w-lg space-y-4">
        <h2 className="font-serif text-xl font-bold">Your profile</h2>
        {loading && <p className="text-sm text-soft">Loading profile…</p>}
        <label className="block text-sm">Name
          <input required minLength={2} value={fullName} onChange={(event) => setFullName(event.target.value)} className="login-input mt-1" />
        </label>
        <label className="block text-sm">Phone
          <input value={phone} onChange={(event) => setPhone(event.target.value)} className="login-input mt-1" />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        {notice && <p role="status" className="text-sm text-green-700">{notice}</p>}
        <button disabled={loading} className="login-btn" type="submit">Save profile</button>
      </form>
    </main>
  );
}
