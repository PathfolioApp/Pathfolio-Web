import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { authApi } from '../../../app/services/authApi';
import { useAuth } from '../../../app/providers/AuthProvider';
import { homeFor } from '../../../app/config/roles';
import './AuthPages.css';

export function SetPasswordPage({ temporary = false }) {
  const { student, loading, refresh, logout } = useAuth();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const token = new URLSearchParams(hash.slice(1)).get('token');
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (temporary && loading) return <p role="status">Loading your account…</p>;
  if (temporary && !student) return <Navigate to="/signin" replace />;
  if (temporary && !student.mustChangePassword) return <Navigate to={homeFor(student)} replace />;
  const available = temporary || Boolean(token);

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    setSaving(true);
    setError('');
    try {
      if (temporary) {
        await authApi.changePassword(current, password);
        const updated = await refresh();
        navigate(updated ? homeFor(updated) : '/signin', { replace: true });
      } else {
        await authApi.resetPassword(token, password);
        await refresh();
        navigate('/signin', { replace: true, state: { passwordReset: true } });
      }
    } catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  }

  async function signOut() {
    try { await logout(); navigate('/signin', { replace: true }); }
    catch (failure) { setError(failure.message); }
  }

  return <div className="pf-auth-shell"><main className="pf-auth-page">
    <form className="pf-auth-card" onSubmit={submit}>
      <Link to="/" className="pf-auth-brand">Pathfolio<span>App</span></Link>
      <h1>{temporary ? 'Change your temporary password' : 'Choose a new password'}</h1>
      {error && <p className="pf-auth-error" role="alert">{error}</p>}
      {available ? <>
        {temporary && <label>Temporary password<input type="password" autoComplete="current-password" value={current} required onChange={event => setCurrent(event.target.value)} /></label>}
        <label>New password<input type="password" autoComplete="new-password" required minLength={8} maxLength={1024} value={password} onChange={event => setPassword(event.target.value)} /></label>
        <label>Confirm password<input type="password" autoComplete="new-password" required minLength={8} maxLength={1024} value={confirm} onChange={event => setConfirm(event.target.value)} /></label>
        <button className="pf-auth-submit" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save password'}</button>
      </> : <p>This reset link is missing its token. <Link to="/forgot-password">Request another link</Link>.</p>}
      <p className="pf-auth-foot">{temporary ? <button type="button" className="pf-access-link" onClick={signOut}>Sign out</button> : <Link to="/signin">Back to sign in</Link>}</p>
    </form>
  </main></div>;
}
