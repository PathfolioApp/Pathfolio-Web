/**
 * Structured logger for PathfolioApp API.
 *
 * Text format (default):
 *   2026-10-22T00:00:00.123+05:30 [INFO ] [127.0.0.1] [req-id] [auth] Message
 * JSON format (LOG_FORMAT=json):
 *   {"ts":"...","level":"info","scope":"auth","ip":"...","requestId":"...","msg":"..."}
 */
const { AsyncLocalStorage } = require('node:async_hooks');
const crypto = require('node:crypto');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const requestContext = new AsyncLocalStorage();
const SENSITIVE_QUERY_KEYS = new Set(['token', 'magictoken', 'ticket', 'key', 'apikey', 'code', 'password', 'secret', 'session']);

const ignoredScopes = new Set(
  String(process.env.LOG_IGNORE || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)
);

const currentLevel = () => {
  const requested = String(process.env.LOG_LEVEL || '').toLowerCase();
  if (LEVELS[requested]) return LEVELS[requested];
  if (process.env.NODE_ENV === 'test') return LEVELS.warn;
  if (process.env.NODE_ENV === 'production') return LEVELS.info;
  return LEVELS.debug;
};

const useJson = () => String(process.env.LOG_FORMAT || '').toLowerCase() === 'json';

const useColors = () => {
  if (useJson() || process.env.NO_COLOR !== undefined) return false;
  if (process.env.FORCE_COLOR !== undefined) return process.env.FORCE_COLOR !== '0';
  return Boolean(process.stdout && process.stdout.isTTY);
};

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
  blue: '\x1b[34m',
  gray: '\x1b[90m'
};

const LEVEL_COLOR = {
  debug: ANSI.magenta,
  info: ANSI.green,
  warn: ANSI.yellow,
  error: ANSI.red
};

function colorize(text, ...codes) {
  if (!useColors()) return text;
  return `${codes.join('')}${text}${ANSI.reset}`;
}

function sanitizeText(value) {
  if (typeof value !== 'string') return value;
  // Prevent CR/LF and ANSI control-sequence log injection (CWE-117).
  return value.replace(/[\r\n\x1b]/g, ' ');
}

function redactUrl(rawUrl) {
  const text = String(rawUrl || '');
  const qIndex = text.indexOf('?');
  if (qIndex === -1) return sanitizeText(text);
  const pathPart = text.slice(0, qIndex);
  const queryPart = text.slice(qIndex + 1);
  const redacted = queryPart.split('&').map(pair => {
    const eq = pair.indexOf('=');
    if (eq === -1) return pair;
    const k = pair.slice(0, eq);
    return SENSITIVE_QUERY_KEYS.has(k.toLowerCase()) ? `${k}=[REDACTED]` : pair;
  }).join('&');
  return sanitizeText(`${pathPart}?${redacted}`);
}

function formatTime() {
  // Full ISO timestamp with explicit IST (+05:30) offset.
  return `${new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 23)}+05:30`;
}

function currentContext() {
  return requestContext.getStore() || { ip: '-', requestId: '-' };
}

function write(stream, level, scope, args) {
  const { ip, requestId } = currentContext();
  const safeArgs = args.map(sanitizeText);
  if (useJson()) {
    const msg = safeArgs.map(a => (typeof a === 'string' ? a : (() => { try { return JSON.stringify(a); } catch { return String(a); } })())).join(' ');
    stream(JSON.stringify({
      ts: formatTime(),
      level,
      scope: String(scope || 'app').toLowerCase(),
      ip: ip || '-',
      requestId: requestId || '-',
      msg
    }));
    return;
  }
  const timeTag = colorize(formatTime(), ANSI.gray);
  const ipTag = colorize(`[${ip || '-'}]`, ANSI.blue);
  const reqTag = requestId && requestId !== '-' ? colorize(`[${requestId}]`, ANSI.dim) : null;
  const typeTag = colorize(`[${level.toUpperCase().padEnd(5, ' ')}]`, ANSI.bold, LEVEL_COLOR[level] || ANSI.green);
  const sep = colorize('|', ANSI.gray);
  const scopePrefix = scope && scope !== 'app' ? colorize(`[${scope.toLowerCase()}]`, ANSI.cyan) : null;
  const parts = [timeTag, typeTag, ipTag];
  if (reqTag) parts.push(reqTag);
  parts.push(sep);
  if (scopePrefix) parts.push(scopePrefix);
  stream(...parts, ...safeArgs);
}

function makeScope(scope) {
  const emit = level => (...args) => {
    if (LEVELS[level] < currentLevel()) return;
    if (ignoredScopes.has(String(scope).toLowerCase())) return;
    const stream = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
    write(stream, level, scope, args);
  };
  return { debug: emit('debug'), info: emit('info'), warn: emit('warn'), error: emit('error') };
}

const log = makeScope('app');
log.scoped = makeScope;
log.redactUrl = redactUrl;
const clientIp = require('./clientIp');
log.runWithRequest = (req, fn) => {
  const ip = clientIp(req);
  const incoming = String(req.get?.('x-request-id') || '').trim();
  const requestId = /^[\w.-]{6,64}$/.test(incoming) ? incoming : crypto.randomUUID().slice(0, 8);
  req.requestId = requestId;
  return requestContext.run({ ip, requestId }, fn);
};

log.api = makeScope('api');
log.db = makeScope('db');
log.auth = makeScope('auth');
log.rate = makeScope('rate');
log.mail = makeScope('mail');
log.share = makeScope('share');
log.rt = makeScope('rt');
log.admin = makeScope('admin');
log.storage = makeScope('storage');
log.startup = makeScope('startup');

log.describeError = error => {
  if (!error) return 'unknown error';
  if (typeof error === 'string') return sanitizeText(error);
  const parts = [sanitizeText(error.message || String(error))];
  if (error.code && error.code !== error.message) parts.push(`code=${error.code}`);
  if (error.errno && error.errno !== error.code) parts.push(`errno=${error.errno}`);
  return parts.join(' ');
};

log.stack = error => {
  if (error && error.stack) {
    return String(error.stack).split('\n').slice(0, 4).map(sanitizeText);
  }
  return [log.describeError(error)];
};

module.exports = log;
