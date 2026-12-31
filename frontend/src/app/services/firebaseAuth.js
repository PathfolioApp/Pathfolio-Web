import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut as firebaseSignOut
} from 'firebase/auth';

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

export async function signOutFirebase() {
  if (!isFirebaseAuthConfigured() || !getApps().length) return;
  await firebaseSignOut(getAuth(getApps()[0])).catch(() => {});
}
