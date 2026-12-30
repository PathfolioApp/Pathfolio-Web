import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import * as Sharing from 'expo-sharing';

const base = String(Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:5000').replace(/\/+$/, '');
const apiKey = process.env.EXPO_PUBLIC_API_KEY;

export type Data = Record<string, unknown>;
export type Account = {
  id: string;
  personal?: { fullName?: string; email?: string };
  role?: { id?: string; name?: string; portal?: 'admin' | 'student' | 'recruiter' };
  permissions?: string[];
  mustChangePassword?: boolean;
  onboarding?: { completed?: boolean };
  isAdmin?: boolean;
  isRecruiter?: boolean;
};

export type Session = { token?: string; student?: Account | null; data?: Account };
type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string, public readonly retryAfter?: string) {
    super(message);
  }
}

function apiUrl(path: string) {
  if (!path.startsWith('/api/') || path.startsWith('//')) throw new Error('Invalid Pathfolio API path.');
  return base + path;
}

function headers(token?: string | null) {
  return {
    'X-Client': 'mobile',
    ...(apiKey ? { 'X-API-Key': apiKey } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  };
}

export async function request<T>(path: string, options: {
  token?: string | null; method?: Method; body?: Data | FormData; signal?: AbortSignal;
} = {}): Promise<T> {
  const multipart = options.body instanceof FormData;
  const response = await fetch(apiUrl(path), {
    method: options.method || 'GET', credentials: 'omit',
    headers: { ...headers(options.token), ...(!multipart && { 'Content-Type': 'application/json' }) },
    signal: options.signal,
    body: options.body ? (multipart ? options.body as FormData : JSON.stringify(options.body)) : undefined
  }).catch(error => {
    if (options.signal?.aborted) throw error;
    throw new ApiError(0, 'Could not reach Pathfolio. Check your connection and try again.');
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const messages: Record<number, string> = {
      401: 'Sign in to continue.', 403: 'Your account does not have access to this action.',
      429: 'Too many requests. Try again shortly.', 503: 'Pathfolio is briefly unavailable. Try again shortly.'
    };
    throw new ApiError(response.status, result?.message || messages[response.status] || 'The request could not be completed.',
      result?.code, response.headers.get('Retry-After') || undefined);
  }
  if (result === null) throw new ApiError(502, 'Pathfolio returned an unexpected response.');
  return result as T;
}

export async function sharePdf(path: string, name: string, token: string | null, html?: string) {
  const filename = (name.replace(/[^a-z\d ._-]/gi, '_').replace(/\.pdf$/i, '') || 'Pathfolio') + '.pdf';
  const response = await fetch(apiUrl(path), {
    credentials: 'omit',
    method: html ? 'POST' : 'GET',
    headers: { ...headers(token), ...(html && { 'Content-Type': 'application/json' }) },
    body: html ? JSON.stringify({ html, filename }) : undefined
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data?.message || 'Unable to download the PDF.');
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (String.fromCharCode(...bytes.slice(0, 5)) !== '%PDF-') throw new Error('The server did not return a PDF.');
  const cacheName = `${Date.now()}-${filename}`;
  const file = new File(Paths.cache, cacheName);
  file.write(bytes);
  try {
    await Sharing.shareAsync(file.uri, { mimeType: 'application/pdf', dialogTitle: filename, UTI: 'com.adobe.pdf' });
  } finally {
    // Android receivers can open the shared FileProvider URI after the chooser closes.
    setTimeout(() => { if (file.exists) file.delete(); }, 15 * 60_000);
  }
}

export const minimumBuild = () => request<{ minimumBuild: number }>(`/api/mobile/version?platform=${Platform.OS}`);
export const androidDownload = 'https://github.com/PathfolioApp/Pathfolio-Web/releases/download/android-latest/Pathfolio.apk';

export function asRecord(value: unknown): Data {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Data : {};
}

export function asList(value: unknown): Data[] {
  return Array.isArray(value) ? value.map(asRecord) : [];
}

export function text(value: unknown, fallback = '') {
  return typeof value === 'string' || typeof value === 'number' ? String(value) : fallback;
}

export function identifier(value: unknown) {
  return encodeURIComponent(text(value));
}
