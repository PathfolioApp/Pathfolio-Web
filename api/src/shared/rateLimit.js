/**
 * Rate limiting middleware (zero-dependency, in-memory).
 *
 * Fixed-window counters per key (IP or IP+email), with a periodic sweep so
 * stale windows do not accumulate. Designed for the single-process Express
 * deployment; if the API ever scales horizontally, swap the store for Redis.
 *
 * Usage:
 *   const limiter = rateLimit({ windowMs: 60000, max: 10, keyBy: req => String(req.body?.email || '') });
 *   router.post('/login', limiter, handler);
 *
 * When the window is exceeded the middleware answers 429 with a JSON body
 * matching the API's error envelope, plus standard RateLimit headers.
 */
const log = require('./logger');
const clientIp = require('./clientIp');

const buckets = new Map(); // key -> { count, resetAt }
const MAX_BUCKETS = 50000;
let lastSweep = Date.now();
let nextLimiterId = 0;

function sweep(now, windowMs) {
  // Sweep at most once per window (or immediately when map grows large).
  if (buckets.size < MAX_BUCKETS && now - lastSweep < windowMs) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
  // Hard cap against high-cardinality IP/key floods within a single window.
  if (buckets.size >= MAX_BUCKETS) {
    const dropCount = Math.max(1, Math.floor(MAX_BUCKETS * 0.1));
    let dropped = 0;
    for (const key of buckets.keys()) {
      buckets.delete(key);
      if (++dropped >= dropCount) break;
    }
  }
}

/**
 * @param {object} options
 * @param {number} [options.windowMs=60000] Fixed-window length in milliseconds.
 * @param {number} [options.max=10] Max requests per window per key.
 * @param {string} [options.name] Optional human-readable limiter name for logs.
 * @param {(req: any) => string} [options.keyBy] Extra key material (e.g. email).
 * @param {string} [options.message='Too many requests...'] Rejection message.
 */
function rateLimit({ windowMs = 60_000, max = 10, name, keyBy, message = 'Too many requests. Please slow down and try again shortly.' } = {}) {
  const limiterId = ++nextLimiterId;
  const label = name ? String(name) : String(limiterId);
  return (req, res, next) => {
    const now = Date.now();
    sweep(now, windowMs);
    const ip = clientIp(req);
    const extra = keyBy ? String(keyBy(req) || '') : '';
    const key = `${limiterId}|${ip}|${extra}`;
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    const remaining = Math.max(max - bucket.count, 0);
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    res.setHeader('RateLimit-Limit', max);
    res.setHeader('RateLimit-Remaining', remaining);
    res.setHeader('RateLimit-Reset', retryAfter);
    if (bucket.count > max) {
      res.setHeader('Retry-After', retryAfter);
      log.rate.warn(`Rate limit ${label} exceeded (${bucket.count}/${max} in window)`);
      return res.status(429).json({ success: false, message });
    }
    return next();
  };
}

/** Test/dev helper: clear every counter. */
rateLimit.clear = () => buckets.clear();

module.exports = rateLimit;
