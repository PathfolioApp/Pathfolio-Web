/**
 * Colorized browser logger for PathfolioApp Web.
 *
 * Format:
 *   [WEB] [2026-12-31 05:11:11.123] [INFO ] | [auth] Message
 */

const STYLES = {
  source: 'color:#0f766e;font-weight:700',
  time: 'color:#6b7280',
  sep: 'color:#9ca3af',
  scope: 'color:#0369a1;font-weight:600',
  debug: 'color:#9333ea;font-weight:700',
  info: 'color:#15803d;font-weight:700',
  warn: 'color:#b45309;font-weight:700',
  error: 'color:#b91c1c;font-weight:700'
};

function formatTime() {
  return new Date(Date.now() + 330 * 60 * 1000)
    .toISOString()
    .slice(5, 19)
    .replace('T', ' ');
}

const IS_DEV = Boolean(import.meta.env?.DEV);

function emit(level, scope, args) {
  // Suppress noisy debug/info logs in production builds; keep warn/error visible.
  if (!IS_DEV && (level === 'debug' || level === 'info')) return;
  const fn = level === 'error' ? console.error : level === 'warn' ? console.warn : console.log;
  const typeTag = `[${level.toUpperCase().padEnd(5, ' ')}]`;
  const scopeTag = scope ? ` [${scope}]` : '';
  fn(
    `%c[WEB]%c [${formatTime()}] %c${typeTag}%c |%c${scopeTag}`,
    STYLES.source,
    STYLES.time,
    STYLES[level] || STYLES.info,
    STYLES.sep,
    STYLES.scope,
    ...args
  );
}

function makeScope(scope) {
  return {
    debug: (...args) => emit('debug', scope, args),
    info: (...args) => emit('info', scope, args),
    warn: (...args) => emit('warn', scope, args),
    error: (...args) => emit('error', scope, args)
  };
}

export const webLog = {
  ...makeScope('app'),
  auth: makeScope('auth'),
  api: makeScope('api'),
  router: makeScope('router')
};
