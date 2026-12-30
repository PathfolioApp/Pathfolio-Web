const profileEdits = require('../students/profileEdits');
const access = require('../access/accessStore');
const students = require('../students/studentStore');
const db = require('../../shared/db');

const limit = 25;
const departmentSql = "JSON_UNQUOTE(JSON_EXTRACT(s.academic,'$.department'))";
const batchSql = "JSON_UNQUOTE(JSON_EXTRACT(s.academic,'$.batchYear'))";
const nameSql = "JSON_UNQUOTE(JSON_EXTRACT(s.personal,'$.fullName'))";
const verificationSql = 's.email_verified_at IS NOT NULL';
const modeIndex = alias => `FIELD(${alias}.mode,'open','approval','locked')`;
const editModeSql = `COALESCE(s.profile_edit_mode,ur.mode,ELT(GREATEST(${modeIndex('dr')},${modeIndex('br')}),'open','approval','locked'),gr.mode,'open')`;
const rulesJoin = ` LEFT JOIN profile_edit_rules ur ON ur.scope='user' AND ur.subject=s.id AND ur.section='*'
  LEFT JOIN profile_edit_rules dr ON dr.scope='department' AND dr.subject=LOWER(TRIM(${departmentSql})) AND dr.section='*'
  LEFT JOIN profile_edit_rules br ON br.scope='batch' AND br.subject=LOWER(TRIM(${batchSql})) AND br.section='*'
  LEFT JOIN profile_edit_rules gr ON gr.scope='global' AND gr.subject='' AND gr.section='*'`;
const sorts = {
  name: [nameSql, 'ASC', user => user.personal?.fullName],
  newest: ['s.created_at', 'DESC', user => user.createdAt],
  seen: ['s.last_seen_at', 'DESC', user => user.lastSeenAt]
};
const clean = value => typeof value === 'string' ? value.trim().slice(0, 254) : '';
const text = value => String(value || '').toLowerCase();

async function pageUsers(filters, includeIp) {
  const roles = await access.list();
  const roleMap = new Map(roles.map(role => [role.id, role]));
  const page = Math.min(1000000, Math.max(1, Number.parseInt(filters.page, 10) || 1));
  const offset = (page - 1) * limit;
  const [field, order, valueOf] = Object.hasOwn(sorts, filters.sort) ? sorts[filters.sort] : sorts.name;
  const [search, role, status, verified, mode, department, batch] = [
    filters.search, filters.role, filters.status, filters.verified, filters.mode, filters.department, filters.batch
  ].map(clean);
  const matchesRoleName = roles.filter(item => text(item.name).includes(text(search))).map(item => item.id);
  let rows;
  let total;
  if (students.pool) {
    const conditions = [];
    const params = [];
    if (search) {
      const roleMatch = matchesRoleName.length ? ` OR s.role_id IN (${matchesRoleName.map(() => '?').join(',')})` : '';
      conditions.push(`(INSTR(LOWER(CONCAT_WS(' ',${nameSql},s.email,s.roll_number)),?)>0${roleMatch})`);
      params.push(text(search), ...matchesRoleName);
    }
    for (const [column, value] of [
      ['s.role_id', role], ['s.blocked', status === 'blocked' ? 1 : status === 'active' ? 0 : ''],
      [`(${verificationSql})`, verified === 'yes' ? 1 : verified === 'no' ? 0 : ''],
      [editModeSql, mode], [departmentSql, department], [batchSql, batch]
    ]) {
      if (value === '') continue;
      conditions.push(`${column}=?`);
      params.push(value);
    }
    const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
    const [[{ count }]] = await db.withRetry(() => students.pool.execute(`SELECT COUNT(*) AS count FROM students s${rulesJoin}${where}`, params));
    const [results] = await db.withRetry(() => students.pool.execute(
      `SELECT s.id,s.email,s.roll_number,s.personal,s.academic,s.role_id,s.created_at,s.last_seen_at,s.email_verified_at,s.blocked,${editModeSql} AS edit_mode${includeIp ? ',s.last_seen_ip' : ''}
       FROM students s${rulesJoin}${where} ORDER BY ${field} ${order},s.id LIMIT ${limit} OFFSET ${offset}`, params
    ));
    const parse = value => typeof value === 'string' ? JSON.parse(value) : value;
    rows = results.map(row => ({
      id: row.id, personal: parse(row.personal), academic: parse(row.academic), rollNumber: row.roll_number,
      roleId: row.role_id, blocked: Boolean(row.blocked), profileEditMode: row.edit_mode,
      createdAt: row.created_at, lastSeenAt: row.last_seen_at, lastSeenIp: row.last_seen_ip, emailVerifiedAt: row.email_verified_at
    }));
    total = Number(count);
  } else {
    const rules = await profileEdits.listRules();
    const modes = ['open', 'approval', 'locked'];
    const rule = (scope, subject) => rules.find(item => item.scope === scope && item.subject === subject && item.section === '*')?.mode;
    const users = [...students.students.values()].map(user => ({
      ...user, profileEditMode: user.profileEditMode || rule('user', user.id) || modes[Math.max(
        modes.indexOf(rule('department', text(user.academic?.department).trim())),
        modes.indexOf(rule('batch', text(user.academic?.batchYear).trim()))
      )] || rule('global', '') || 'open'
    }));
    const matches = users.filter(user =>
      (!search || text([user.personal?.fullName, user.personal?.email, user.rollNumber].join(' ')).includes(text(search)) || matchesRoleName.includes(user.roleId)) &&
      (!role || user.roleId === role) &&
      (!status || Boolean(user.blocked) === (status === 'blocked')) &&
      (!verified || Boolean(user.emailVerifiedAt) === (verified === 'yes')) &&
      (!mode || (user.profileEditMode || 'open') === mode) &&
      (!department || text(user.academic?.department) === text(department)) &&
      (!batch || text(user.academic?.batchYear) === text(batch))
    );
    matches.sort((a, b) => text(valueOf(a)).localeCompare(text(valueOf(b))) * (order === 'ASC' ? 1 : -1) || a.id.localeCompare(b.id));
    total = matches.length;
    rows = matches.slice(offset, offset + limit);
  }
  return {
    page, limit, total, roles: roles.map(({ id, name, color }) => ({ id, name, color })),
    users: rows.map(user => ({
      id: user.id, fullName: user.personal?.fullName || '', avatarUrl: user.personal?.avatarUrl || '',
      email: user.personal?.email || '', rollNumber: user.rollNumber, department: user.academic?.department || '',
      batchYear: user.academic?.batchYear || '', role: user.roleId, roleName: roleMap.get(user.roleId)?.name || user.roleId,
      roleColor: roleMap.get(user.roleId)?.color, blocked: Boolean(user.blocked), editMode: user.profileEditMode || 'open',
      emailVerified: Boolean(user.emailVerifiedAt), createdAt: user.createdAt, lastSeenAt: user.lastSeenAt || null,
      ...(includeIp ? { lastSeenIp: user.lastSeenIp || null } : {})
    }))
  };
}

const columns = ['fullName', 'email', 'rollNumber', 'roleName', 'blocked', 'editMode', 'department', 'batchYear', 'emailVerified', 'lastSeenAt', 'createdAt'];
function csvRow(values) {
  return values.map(value => {
    const cell = value instanceof Date ? value.toISOString() : String(value ?? '');
    const safe = /^[\s\u0000-\u001f]*[=+\-@]/u.test(cell) ? "'" + cell : cell;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(',') + '\r\n';
}
async function exportUsers(filters) {
  const chunks = [csvRow(columns)];
  for (let page = 1; ; page++) {
    const result = await pageUsers({ ...filters, page }, false);
    chunks.push(...result.users.map(user => csvRow(columns.map(column => user[column]))));
    if (page * result.limit >= result.total) return chunks.join('');
  }
}

module.exports = { pageUsers, exportUsers };
