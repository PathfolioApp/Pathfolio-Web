import { homeFor } from '../../../app/config/roles';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { authApi } from '../../../app/services/authApi';
import {
  isFirebaseAuthConfigured,
  isFirebaseEmailAuthEnabled,
  signInWithGoogle,
  signInWithFirebaseEmail,
  isEmailSignInLink,
  getSavedEmailLinkAddress,
  completeEmailSignInLink
} from '../../../app/services/firebaseAuth';
import { webLog } from '../../../app/services/logger';
import { Footer } from '../../../components/layout/Footer';
import './AuthPages.css';

// Network/CORS failures arrive as browser TypeErrors or raw transport strings;
// they are never actionable for the user, so map them to friendly copy while
// keeping genuine API validation messages untouched.
const friendlyAuthError = err => {
  const raw = String(err?.message || '');
  if (/popup-closed-by-user/i.test(raw)) return 'Google sign-in was cancelled.';
  if (/invalid-action-code|expired-action-code/i.test(raw)) return 'This sign-in link is invalid or has expired. Request a new one.';
  if (/invalid-credential|wrong-password|user-not-found/i.test(raw)) return 'Invalid institutional email or password.';
  if (/failed to fetch|networkerror|load failed|origin .* is not allowed|err_name_not_resolved|err_connection/i.test(raw)) {
    return 'Cannot reach PathfolioApp right now. Check your connection and try again in a moment.';
  }
  return raw || 'Sign in failed. Please try again.';
};

export function SignInPage() {
  const location = useLocation();
  const { login, loginWithFirebase, loginWithEmailLink } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const portal = params.get('portal') || 'student';
  const portalLabel = portal === 'admin' ? 'Admin portal' : portal === 'recruiter' ? 'Recruiter portal' : 'Student portal';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [awaitingEmailForLink, setAwaitingEmailForLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const firebaseEnabled = isFirebaseAuthConfigured();
  const firebaseEmailEnabled = isFirebaseEmailAuthEnabled();

  useEffect(() => {
    const magicToken = params.get('magicToken');
    if (magicToken) {
      let active = true;
      window.history.replaceState({}, '', '/signin');
      setBusy(true);
      setError('');
      webLog.auth.info('Completing Pathfolio magic-link sign-in.');
      loginWithEmailLink(magicToken)
        .then(student => {
          if (!active) return;
          navigate(homeFor(student), { replace: true });
        })
        .catch(err => {
          if (!active) return;
          webLog.auth.error('Magic-link sign-in failed:', err?.message || err);
          setError(friendlyAuthError(err));
        })
        .finally(() => {
          if (active) setBusy(false);
        });
      return () => { active = false; };
    }
    if (!firebaseEnabled || !isEmailSignInLink(window.location.href)) return;
    const saved = getSavedEmailLinkAddress();
    if (!saved) {
      setAwaitingEmailForLink(true);
      setStatusMessage('Enter your email address below to finish signing in with your link.');
      return;
    }
    let active = true;
    setBusy(true);
    setError('');
    webLog.auth.info('Completing passwordless email-link sign-in.');
    completeEmailSignInLink(saved, window.location.href)
      .then(idToken => loginWithFirebase(idToken))
      .then(student => {
        if (!active) return;
        window.history.replaceState({}, '', '/signin');
        navigate(homeFor(student), { replace: true });
      })
      .catch(err => {
        if (!active) return;
        webLog.auth.error('Email-link sign-in failed:', err?.message || err);
        setError(friendlyAuthError(err));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => { active = false; };
  }, [firebaseEnabled, loginWithFirebase, loginWithEmailLink, navigate, params]);

  const submit = async e => {
    e.preventDefault();
    if (awaitingEmailForLink) {
      if (!email) return setError('Enter the email address you requested the link for.');
      setBusy(true);
      setError('');
      try {
        const idToken = await completeEmailSignInLink(email, window.location.href);
        const student = await loginWithFirebase(idToken);
        window.history.replaceState({}, '', '/signin');
        navigate(homeFor(student));
      } catch (err) {
        setError(friendlyAuthError(err));
      } finally {
        setBusy(false);
      }
      return;
    }

    if (!email || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      let student;
      if (firebaseEmailEnabled) {
        try {
          const idToken = await signInWithFirebaseEmail(email, password);
          student = await loginWithFirebase(idToken);
        } catch (fbErr) {
          if (/auth\/(user-not-found|invalid-credential|wrong-password)/i.test(String(fbErr?.code || fbErr?.message || ''))) {
            student = await login(email, password);
          } else {
            throw fbErr;
          }
        }
      } else {
        try {
          student = await login(email, password);
        } catch (err) {
          if (firebaseEnabled && /invalid institutional email or password/i.test(String(err?.message || ''))) {
            const idToken = await signInWithFirebaseEmail(email, password);
            student = await loginWithFirebase(idToken);
          } else {
            throw err;
          }
        }
      }
      navigate(homeFor(student));
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLink = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError('Enter your email address above, then click "Sign in with email link".');
      return;
    }
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      const data = await authApi.requestEmailLink(trimmed);
      webLog.auth.info('Passwordless sign-in link sent.');
      setStatusMessage(data.message || `We sent a sign-in link to ${trimmed}.`);
    } catch (err) {
      webLog.auth.error('Failed to send email sign-in link:', err?.message || err);
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    if (!firebaseEnabled) {
      webLog.auth.warn('Google Sign-In is unavailable in this deployment.');
      setError('Google Sign-In is currently unavailable. Please sign in with your email and password or request a sign-in link.');
      return;
    }
    setBusy(true);
    setError('');
    setStatusMessage('');
    try {
      webLog.auth.info('Starting Google Sign-In popup.');
      const idToken = await signInWithGoogle(portal === 'student' ? { hostedDomain: 'kiit.ac.in' } : {});
      const student = await loginWithFirebase(idToken);
      webLog.auth.info('Google Sign-In succeeded.');
      navigate(homeFor(student));
    } catch (err) {
      webLog.auth.error('Google Sign-In failed:', err?.message || err);
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pf-auth-shell">
      <main className="pf-auth-page">
        <form className="pf-auth-card" onSubmit={submit}>
          <Link to="/" className="pf-auth-brand">Pathfolio<span>App</span></Link>
          <p className="editorial-eyebrow">{portalLabel}</p>
          <h1>Welcome back.</h1>
          <p>{portal === 'student' ? 'Continue building your journey.' : `Sign in to the ${portalLabel.toLowerCase()}.`}</p>
          {location.state?.passwordReset && <p className="pf-auth-message" role="status">Password reset. Sign in with your new password.</p>}
          {statusMessage && <p className="pf-auth-message" role="status">{statusMessage}</p>}
          {error && <div className="pf-auth-error" role="alert">{error}</div>}
          <label>Email<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
          {!awaitingEmailForLink && (
            <>
              <label htmlFor="pf-signin-password">Password</label>
              <div className="pf-auth-password">
                <input id="pf-signin-password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
                <button type="button" aria-label={show ? 'Hide password' : 'Show password'} aria-pressed={show} onClick={() => setShow(!show)}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              <Link className="pf-auth-forgot" to="/forgot-password">Forgot password?</Link>
            </>
          )}
          <button className="pf-auth-submit" disabled={busy}>
            {busy ? 'Signing in…' : awaitingEmailForLink ? 'Complete sign-in' : 'Sign in'}
          </button>
          {!awaitingEmailForLink && (
            <>
              <div className="pf-auth-divider"><span>or</span></div>
              <button type="button" className="pf-auth-oauth" disabled={busy} onClick={handleGoogle}>
                Continue with Google
              </button>
              <button type="button" className="pf-auth-oauth" style={{ marginTop: 10 }} disabled={busy} onClick={handleEmailLink}>
                Sign in with email link
              </button>
            </>
          )}
          {portal === 'student' && <p className="pf-auth-foot">New to Pathfolio? <Link to="/onboarding">Begin your journey</Link></p>}
        </form>
      </main>
      <Footer />
    </div>
  );
}
