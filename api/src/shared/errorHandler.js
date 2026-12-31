const log = require('./logger');
const { isTransientDbError } = require('./db');

function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const errorObj = err && typeof err === 'object' ? err : new Error(String(err ?? 'Unknown error'));
  // A recycled MySQL socket is a transport hiccup, not a bug and not a client
  // fault. 503 tells the caller to retry, where a 500 would read as a broken
  // endpoint. Only for socket-level codes - SQL errors (ER_*) keep their own
  // status and stay 500.
  const transientDb = isTransientDbError(errorObj);
  const rawStatus = Number(errorObj.statusCode ?? errorObj.status);
  const validStatus = Number.isInteger(rawStatus) && rawStatus >= 400 && rawStatus <= 599 ? rawStatus : 500;
  const statusCode = transientDb ? 503 : validStatus;

  // Never log raw body content that could contain sensitive family context;
  // log only metadata: route, method, status, and the driver error code if any.
  const isServerError = statusCode >= 500;
  const entry = `${req.method} ${req.path} -> ${statusCode}: ${log.describeError(errorObj)}`;

  if (transientDb) {
    // Expected under load / flaky network: one line, no stack, no alert noise.
    log.db.warn(`Recoverable database transport failure: ${entry}`);
  } else if (isServerError) {
    // Unexpected: keep a short stack trace for debugging.
    log.api.error(entry);
    if (errorObj.stack) {
      log.stack(errorObj).forEach(line => log.api.error(`  ${line}`));
    }
  } else {
    // Expected client/domain errors (validation, 404, authz): one line, no stack.
    log.api.warn(entry);
  }

  const isDev = process.env.NODE_ENV === 'development';
  const message = transientDb
    ? 'The service is briefly unreachable. Please retry in a moment.'
    : statusCode < 500
      // Curated domain errors (validation, authz, not-found) keep their copy.
      ? (errorObj.type === 'entity.parse.failed' ? 'Invalid JSON request body.' : (errorObj.message || 'The request could not be completed.'))
      // Unexpected 5xx: details stay in the log; internals never reach the UI.
      : (isDev ? (errorObj.message || 'An unexpected error occurred on the server.') : 'An unexpected error occurred on the server. Please try again.');
  res.status(statusCode).json({
    success: false,
    message,
    ...(req.requestId ? { requestId: req.requestId } : {}),
    ...(isDev ? { stack: errorObj.stack } : {})
  });
}

module.exports = errorHandler;
