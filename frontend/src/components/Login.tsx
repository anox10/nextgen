import { useState, FormEvent } from 'react';
import { apiRequest, AuthenticatedUser, setAuthToken } from '../lib/api';

interface LoginProps {
  onLogin: (user: AuthenticatedUser) => void;
}

export default function Login({ onLogin }: LoginProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'bad' | ''; message: string }>({ type: '', message: '' });
  const [loading, setLoading] = useState(false);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus({ type: '', message: '' });
    setLoading(true);

    try {
      const { token, user } = await apiRequest<{ token: string; user: AuthenticatedUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setAuthToken(token);
      setStatus({ type: 'ok', message: `Signed in as ${user.role}.` });
      onLogin(user);
    } catch (error) {
      setStatus({
        type: 'bad',
        message: error instanceof Error ? error.message : 'Unable to sign in. Please try again.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--cream)] flex">
      {/* Left Panel - Branding */}
      <aside className="login-panel" aria-hidden="false">
        <div className="absolute inset-0" aria-hidden="true">
          <div className="absolute right-[-140px] top-1/2 w-[560px] h-[560px] -translate-y-[62%] pointer-events-none">
            <span className="absolute inset-0 border-[1.5px] border-terracotta/30 rounded-[32%]"></span>
            <span className="absolute inset-[60px] border-[1.5px] border-terracotta/30 rounded-[32%]"></span>
            <span className="absolute inset-[120px] border-[1.5px] border-terracotta/30 rounded-[32%]"></span>
            <span className="absolute inset-[180px] bg-terracotta/30 rounded-[32%]"></span>
          </div>
        </div>

        <div className="relative z-10 w-full max-w-[340px] mx-auto mb-auto">
          <svg viewBox="0 0 360 300" className="w-full h-auto mb-8" aria-hidden="true" focusable="false">
            <circle cx="58" cy="62" r="34" fill="#F0BE00" opacity=".55" />
            <circle cx="34" cy="176" r="9" fill="#1F9D55" opacity=".55" />
            <circle cx="330" cy="40" r="6" fill="#0B4A2B" opacity=".45" />
            <path d="M14 130q16-20 32 0t32 0" fill="none" stroke="#0B4A2B" stroke-width="4" stroke-linecap="round" opacity=".4" />
            <path d="M120 100v42q60 32 120 0v-42l-60 26z" fill="#1F9D55" />
            <polygon points="180,34 292,80 180,126 68,80" fill="#0B4A2B" />
            <line x1="292" y1="80" x2="292" y2="134" stroke="#F0BE00" stroke-width="4" stroke-linecap="round" />
            <circle cx="292" cy="142" r="8" fill="#F0BE00" />
            <rect x="100" y="176" width="170" height="28" rx="6" fill="#1F9D55" />
            <rect x="116" y="186" width="138" height="3" rx="1.5" fill="#FFF3B8" opacity=".6" />
            <rect x="70" y="204" width="220" height="32" rx="6" fill="#F0BE00" />
            <rect x="88" y="216" width="184" height="3" rx="1.5" fill="#0B4A2B" opacity=".4" />
            <rect x="84" y="236" width="200" height="36" rx="6" fill="#0B4A2B" />
            <rect x="102" y="250" width="164" height="3" rx="1.5" fill="#FFF3B8" opacity=".5" />
            <g transform="translate(322 206) rotate(18)">
              <rect x="-9" y="-70" width="18" height="100" rx="3" fill="#F0BE00" />
              <rect x="-9" y="-70" width="18" height="14" rx="3" fill="#1F9D55" />
              <polygon points="-9,30 9,30 0,54" fill="#FFF3B8" />
              <polygon points="-3.5,43 3.5,43 0,54" fill="#0B4A2B" />
            </g>
          </svg>

          <div>
            <h2 className="text-[clamp(30px,3.4vw,46px)] leading-[1.08] tracking-[-0.02em] font-medium max-w-[14ch] mb-4">
              Pick up right where you left off.
            </h2>
            <p className="opacity-80 max-w-[34ch]">
              Your classes, notes and study groups are waiting.
            </p>
          </div>
        </div>
      </aside>

      {/* Right Panel - Login Form */}
      <main className="login-main">
        <div className="login-card">
          <h1 className="text-4xl font-bold tracking-[-0.02em] leading-[1.15] mb-2 text-[var(--dark)]">Sign in</h1>
          <p className="text-[var(--muted)] mb-8">Welcome back. Enter your details to continue.</p>

          {/* Password Form */}
          <form onSubmit={handlePasswordSubmit} noValidate className="space-y-5">
            <div className="login-field">
              <label htmlFor="email" className="login-label">Email</label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`login-input ${status.type === 'bad' && 'error' || ''}`}
              />
            </div>
            <div className="login-field">
              <label htmlFor="pw" className="login-label">Password</label>
              <input
                id="pw"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`login-input ${status.type === 'bad' && 'error' || ''}`}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="login-btn"
            >
              {loading && (
                <span className="w-4 h-4 border-2.5 border-current border-r-transparent rounded-full animate-spin" aria-hidden="true"></span>
              )}
              <span id="gl">{loading ? 'Signing in' : 'Sign in'}</span>
            </button>
          </form>

          {/* Status Message - shown once at bottom */}
          {status.message && (
            <div
              id="st"
              role="status"
              aria-live="polite"
              className={`login-status ${status.type === 'ok' ? 'ok' : 'bad'}`}
            >
              {status.message}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}