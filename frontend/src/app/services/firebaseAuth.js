import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  signOut as firebaseSignOut
} from 'firebase/auth';

const EMAIL_LINK_STORAGE_KEY = 'pathfolio_email_link_address';

const firebaseConfig = {
  apiKey: (import.meta.env.VITE_FIREBASE_API_KEY || '').trim(),
  authDomain: (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim(),
  projectId: (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim(),
  appId: (import.meta.env.VITE_FIREBASE_APP_ID || '').trim()
};

export function isFirebaseAuthConfigured() {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.authDomain && firebaseConfig.projectId && firebaseConfig.appId);
}

export function isFirebaseEmailAuthEnabled() {
  return isFirebaseAuthConfigured() && String(import.meta.env.VITE_FIREBASE_EMAIL_AUTH || '').trim().toLowerCase() === 'true';
}

function getFirebaseAuth() {
  if (!isFirebaseAuthConfigured()) {
    throw new Error('Firebase authentication is not configured for this web app.');
  }
  const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  return getAuth(app);
}

export async function signInWithGoogle({ hostedDomain } = {}) {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  const params = { prompt: 'select_account' };
  if (hostedDomain) params.hd = hostedDomain;
  provider.setCustomParameters(params);
  const credential = await signInWithPopup(auth, provider);
  return credential.user.getIdToken(true);
}

export async function signInWithFirebaseEmail(email, password) {
  const auth = getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  if (!credential.user.emailVerified) {
    await sendEmailVerification(credential.user).catch(() => {});
    throw new Error('Verify your email address using the link sent to your inbox, then sign in again.');
  }
  return credential.user.getIdToken(true);
}

export async function signUpWithFirebaseEmail(email, password) {
  const auth = getFirebaseAuth();
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await sendEmailVerification(credential.user);
  return { email: credential.user.email, verificationSent: true };
}

export async function sendEmailSignInLink(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Enter a valid email address first.');
  }
  if (normalized === 'admin@kiit.ac.in') {
    throw new Error('This email address is reserved and cannot be used.');
  }
  try {
    const { apiUrl } = await import('./apiClient.js');
    const customRes = await fetch(apiUrl('/api/auth/email-link'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalized })
    });
    if (customRes.ok) {
      try { window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, normalized); } catch { /* ignore */ }
      return normalized;
    }
    if (customRes.status !== 503) {
      const err = await customRes.json().catch(() => ({}));
      throw new Error(err.message || 'Unable to send sign-in link.');
    }
  } catch (err) {
    if (err?.message && !/fetch|network/i.test(err.message)) {
      if (!/not configured/i.test(err.message)) throw err;
    }
  }
  const auth = getFirebaseAuth();
  const actionCodeSettings = {
    url: `${window.location.origin}/signin`,
    handleCodeInApp: true
  };
  await sendSignInLinkToEmail(auth, normalized, actionCodeSettings);
  try {
    window.localStorage.setItem(EMAIL_LINK_STORAGE_KEY, normalized);
  } catch { /* ignore storage errors */ }
  return normalized;
}

export function isEmailSignInLink(url = window.location.href) {
  if (!isFirebaseAuthConfigured()) return false;
  return isSignInWithEmailLink(getFirebaseAuth(), url);
}

export function getSavedEmailLinkAddress() {
  try {
    return window.localStorage.getItem(EMAIL_LINK_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export async function completeEmailSignInLink(emailOverride, url = window.location.href) {
  const auth = getFirebaseAuth();
  const email = String(emailOverride || getSavedEmailLinkAddress()).trim().toLowerCase();
  if (!email) {
    throw Object.assign(new Error('Enter your email address to complete sign-in.'), { code: 'email_required' });
  }
  const credential = await signInWithEmailLink(auth, email, url);
  try {
    window.localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
  } catch { /* ignore */ }
  return credential.user.getIdToken(true);
}

export async function signOutFirebase() {
  if (!isFirebaseAuthConfigured() || !getApps().length) return;
  await firebaseSignOut(getAuth(getApps()[0])).catch(() => {});
}
