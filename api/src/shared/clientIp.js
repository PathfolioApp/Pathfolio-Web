const net = require('node:net');
const config = require('../config');

function normalizeIp(value) {
  return String(value || '').trim().replace(/^::ffff:/i, '');
}

function clientIp(req) {
  if (!req) return '-';
  if (config.trustProxyHops > 0) {
    const realIp = normalizeIp(req.get?.('x-real-ip') || req.headers?.['x-real-ip']);
    if (realIp && net.isIP(realIp)) return realIp;
  }
  const fallback = normalizeIp(req.ip || req.socket?.remoteAddress);
  return fallback || '-';
}

module.exports = clientIp;
