const crypto = require('node:crypto');
const cloudinary = require('cloudinary').v2;
const config = require('../../config');

function badge(studentId, folder, nonce) {
  return crypto.createHmac('sha256', config.cloudinary.apiSecret)
    .update(JSON.stringify([studentId, folder, nonce])).digest('hex').slice(0, 24);
}

function sign(studentId, folder, pending) {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { timestamp, folder };
  if (pending) {
    const nonce = crypto.randomUUID();
    params.public_id = `approval-${nonce}-${badge(studentId, folder, nonce)}`;
    params.overwrite = false;
  }
  return { timestamp, folder, publicId: params.public_id, signature: cloudinary.utils.api_sign_request(params, config.cloudinary.apiSecret) };
}

function ownedId(value, studentId) {
  if (!config.cloudinary.configured || typeof value !== 'string' || !value.startsWith('https://res.cloudinary.com/')) return null;
  try {
    const url = new URL(value);
    const prefix = `/${config.cloudinary.cloudName}/image/upload/`;
    if (!url.pathname.startsWith(prefix)) return null;
    const path = decodeURIComponent(url.pathname.slice(prefix.length)).replace(/^v\d+\//, '');
    const match = path.match(/^(.*)\/(approval-([0-9a-f-]{36})-([0-9a-f]{24}))\.[a-z0-9]+$/i);
    if (!match || !['avatars', 'company-logos', 'projects'].some(folder => match[1] === `${config.cloudinary.uploadFolder}/${folder}`)) return null;
    if (match[4] !== badge(studentId, match[1], match[3])) return null;
    return `${match[1]}/${match[2]}`;
  } catch { return null; }
}

function collect(value, studentId) {
  if (value && typeof value === 'object') return Object.values(value).flatMap(item => collect(item, studentId));
  const id = ownedId(value, studentId);
  return id ? [id] : [];
}

async function remove(ids) {
  await Promise.all(ids.map(id => cloudinary.uploader.destroy(id, { invalidate: true })));
}

module.exports = { sign, collect, remove };
