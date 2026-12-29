import { useState } from 'react';
import { CheckCircle2, Cloud, LogOut, Sparkles, X } from 'lucide-react';
import type { AuthState } from '../systems/useAuth';
import { fetchConnectionCheck, fetchIslandStatusEdgeFunction } from '../systems/photoGalleryService';

interface AccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  auth: AuthState;
  displayName: string;
}

export function AccountModal({ isOpen, onClose, auth, displayName }: AccountModalProps): React.ReactElement | null {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [checkResult, setCheckResult] = useState('');
  const [edgeResult, setEdgeResult] = useState('');

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    if (mode === 'signin') {
      await auth.signIn(email.trim(), password);
    } else {
      await auth.signUp(email.trim(), password, displayName);
    }
  };

  const handleRunCheck = async () => {
    setCheckResult('Checking database connection…');
    const res = await fetchConnectionCheck();
    setCheckResult(res.ok ? `✓ ${res.message}` : `• ${res.message}`);
  };

  const handleCallEdge = async () => {
    setEdgeResult('Calling island-status Edge Function…');
    const data = await fetchIslandStatusEdgeFunction();
    if (!data) {
      setEdgeResult('• Edge Function not deployed yet (will deploy after you approve push).');
      return;
    }
    const hrs = Math.floor(data.secondsUntilMidnightUtc / 3600);
    const mins = Math.floor((data.secondsUntilMidnightUtc % 3600) / 60);
    setEdgeResult(`✓ ${data.message} (${hrs}h ${mins}m to UTC midnight)`);
  };

  return (
    <div className="pb-overlay" role="dialog" aria-label="Supabase Account and Connection">
      <div className="pb-modal pb-modal--narrow">
        <div className="mp-header">
          <div className="mp-header-title">
            <Cloud size={17} />
            <span>Island Account</span>
          </div>
          <button type="button" className="mp-close-btn" onClick={onClose} aria-label="Close account modal">
            <X size={16} />
          </button>
        </div>

        {!auth.configured ? (
          <p className="mp-status-note is-error">
            Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.local to enable Auth, Storage, and Edge Functions.
          </p>
        ) : auth.user ? (
          <div className="mp-section">
            <div className="acct-signed-in">
              <CheckCircle2 size={18} className="acct-ok-icon" />
              <div>
                <strong>{auth.user.email}</strong>
                <small>Signed in · Shared Photo Gallery unlocked</small>
              </div>
            </div>
            <button type="button" className="mp-btn-secondary" onClick={() => void auth.signOut()}>
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <form className="mp-section" onSubmit={(e) => void handleSubmit(e)}>
            <div className="pb-tabs">
              <button
                type="button"
                className={`pb-tab ${mode === 'signin' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('signin');
                  auth.clearMessages();
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                className={`pb-tab ${mode === 'signup' ? 'is-active' : ''}`}
                onClick={() => {
                  setMode('signup');
                  auth.clearMessages();
                }}
              >
                Create Account
              </button>
            </div>
            <p className="mp-helper-note">
              You can always explore and play multiplayer as a guest. Sign in to save Photo Booth snapshots to your private Supabase gallery.
            </p>
            <input
              className="mp-input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <input
              className="mp-input"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 chars)"
            />
            <button type="submit" className="mp-btn-primary" disabled={auth.loading}>
              {auth.loading ? 'Please wait…' : mode === 'signin' ? 'Sign In' : 'Sign Up'}
            </button>
            {auth.error && <p className="mp-status-note is-error">{auth.error}</p>}
            {auth.notice && <p className="mp-status-note is-ok">{auth.notice}</p>}
          </form>
        )}

        {/* Live Supabase Project Checks */}
        {auth.configured && (
          <div className="mp-section acct-checks">
            <span className="mp-label">Supabase Project "New Year"</span>
            <div className="pb-action-row">
              <button type="button" className="mp-btn-secondary" onClick={() => void handleRunCheck()}>
                Test DB Row
              </button>
              <button type="button" className="mp-btn-secondary" onClick={() => void handleCallEdge()}>
                <Sparkles size={13} />
                <span>Test Edge Fn</span>
              </button>
            </div>
            {checkResult && <p className="mp-status-note">{checkResult}</p>}
            {edgeResult && <p className="mp-status-note">{edgeResult}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
