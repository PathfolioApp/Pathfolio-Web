/**
 * Structured, colorized logger for PathfolioApp API.
 *
 * Format:
 *   [API] [12-31 05:25:14] [127.0.0.1] [INFO ] | [auth] Message
 */
const { AsyncLocalStorage } = require('node:async_hooks');

const LEVELS = { debug: 10, info: 20, warn: 30, error: 40 };
const requestContext = new AsyncLocalStorage();

const ignoredScopes = new Set(
  String(process.env.LOG_IGNORE || '')
    .split(',')
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)
);

const currentLevel = () => {
  const requested = String(process.env.LOG_LEVEL || '').toLowerCase();
  if (LEVELS[requested]) return LEVELS[requested];
  return process.env.NODE_ENV === 'test' ? LEVELS.warn : LEVELS.debug;
};

const useColors = () => process.env.NO_COLOR === undefined && (process.stdout.isTTY || process.env.FORCE_COLOR !== '0');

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

function formatTime() {
  // MM-DD HH:mm:ss in IST (+05:30)
  return new Date(Date.now() + 330 * 60 * 1000)
    .toISOString()
    .slice(5, 19)
    .replace('T', ' ');
}

function currentIp() {
  const store = requestContext.getStore();
  return store?.ip || '-';
}

function write(stream, level, scope, args) {
  const sourceTag = colorize('[API]', ANSI.bold, ANSI.cyan);
  const timeTag = colorize(`[${formatTime()}]`, ANSI.gray);
  const ipTag = colorize(`[${currentIp()}]`, ANSI.blue);
  const typeTag = colorize(`[${level.toUpperCase().padEnd(5, ' ')}]`, ANSI.bold, LEVEL_COLOR[level] || ANSI.green);
  const sep = colorize('|', ANSI.gray);
  const scopePrefix = scope && scope !== 'app' ? colorize(`[${scope.toLowerCase()}]`, ANSI.cyan) : null;
  const parts = scopePrefix
    ? [sourceTag, timeTag, ipTag, typeTag, sep, scopePrefix, ...args]
    : [sourceTag, timeTag, ipTag, typeTag, sep, ...args];
  stream(...parts);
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
log.runWithRequest = (req, fn) => {
  const ip = String(req.ip || req.socket?.remoteAddress || '-').replace(/^::ffff:/, '');
  return requestContext.run({ ip }, fn);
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
  if (typeof error === 'string') return error;
  const parts = [error.message || String(error)];
  if (error.code && error.code !== error.message) parts.push(`code=${error.code}`);
  if (error.errno && error.errno !== error.code) parts.push(`errno=${error.errno}`);
  return parts.join(' ');
};

log.stack = error => {
  if (error && error.stack) {
    const firstLine = String(error.stack).split('\n')[0];
    return [firstLine, ...(String(error.stack).split('\n').slice(1, 4))];
  }
  return [log.describeError(error)];
};

module.exports = log;
