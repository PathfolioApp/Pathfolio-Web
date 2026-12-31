const net = require('node:net');
const config = require('../config');

function normalizeIp(value) {
  return String(value || '').trim().replace(/^::ffff:/i, '');
}

function clientIp(req) {
  if (!req) return '-';
  // Prefer Express's req.ip, which respects configured trustProxyHops and
  // resists spoofed X-Real-IP headers on proxies that do not overwrite them.
  const expressIp = normalizeIp(req.ip);
  if (expressIp && net.isIP(expressIp)) return expressIp;
  if (config.trustProxyHops > 0) {
    const realIp = normalizeIp(req.get?.('x-real-ip') || req.headers?.['x-real-ip']);
    if (realIp && net.isIP(realIp)) return realIp;
  }
  const fallback = normalizeIp(req.socket?.remoteAddress);
  return fallback || '-';
}

module.exports = clientIp;
