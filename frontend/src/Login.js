import { useState } from 'react';

const ADMIN_PASSWORD = process.env.REACT_APP_ADMIN_PASSWORD || 'admin123';
const SESSION_KEY = 'hd_auth';

export function isAuthenticated() {
  return sessionStorage.getItem(SESSION_KEY) === 'true';
}

export function logout() {
  sessionStorage.removeItem(SESSION_KEY);
  window.location.reload();
}

export default function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = () => {
    setLoading(true);
    setTimeout(() => {
      if (password === ADMIN_PASSWORD) {
        sessionStorage.setItem(SESSION_KEY, 'true');
        onLogin();
      } else {
        setError('Incorrect password');
        setPassword('');
      }
      setLoading(false);
    }, 400);
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f8f8f7', fontFamily: "'Inter', sans-serif"
    }}>
      <div style={{
        background: '#fff', border: '1px solid rgba(0,0,0,0.08)', borderRadius: 12,
        padding: '36px 32px', width: 340, boxShadow: '0 4px 24px rgba(0,0,0,0.07)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
          <div style={{
            width: 34, height: 34, background: '#1a1a18', borderRadius: 8,
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 18v-6a9 9 0 0118 0v6M21 19a2 2 0 01-2 2h-1a2 2 0 01-2-2v-3a2 2 0 012-2h3zM3 19a2 2 0 002 2h1a2 2 0 002-2v-3a2 2 0 00-2-2H3z"/>
            </svg>
          </div>
          <span style={{ fontWeight: 600, fontSize: 15 }}>Support Desk</span>
        </div>

        <div style={{ marginBottom: 6, fontSize: 13, fontWeight: 600, color: '#6b6b68' }}>Password</div>
        <input
          type="password"
          placeholder="Enter password"
          value={password}
          onChange={e => { setPassword(e.target.value); setError(''); }}
          onKeyDown={e => e.key === 'Enter' && submit()}
          autoFocus
          style={{
            width: '100%', padding: '9px 12px', borderRadius: 8, fontSize: 14,
            border: `1px solid ${error ? '#dc2626' : 'rgba(0,0,0,0.14)'}`,
            fontFamily: 'inherit', outline: 'none', marginBottom: 8,
            background: '#f8f8f7', color: '#1a1a18', boxSizing: 'border-box'
          }}
        />
        {error && <div style={{ fontSize: 12, color: '#dc2626', marginBottom: 8 }}>{error}</div>}

        <button
          onClick={submit}
          disabled={loading || !password}
          style={{
            width: '100%', padding: '9px', borderRadius: 8, border: 'none',
            background: '#1a1a18', color: '#fff', fontSize: 14, fontWeight: 500,
            fontFamily: 'inherit', cursor: loading || !password ? 'not-allowed' : 'pointer',
            opacity: loading || !password ? 0.6 : 1, marginTop: 2
          }}
        >
          {loading ? 'Signing in…' : 'Sign in'}
        </button>
      </div>
    </div>
  );
}
