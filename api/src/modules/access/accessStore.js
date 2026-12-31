const config = require('../../config');
const crypto = require('node:crypto');
const students = require('../students/studentStore');
const audit = require('../../shared/auditLog.service');
const { all, defaults, systemRoleId } = require('./permissions');

const parse = value => typeof value === 'string' ? JSON.parse(value) : value;
function fail(message, statusCode = 400) {
  throw Object.assign(new Error(message), { statusCode });
}
function permissionList(value) {
  if (!Array.isArray(value) || value.some(id => !all.includes(id))) fail('Invalid permissions.');
  return [...new Set(value)];
}
function mayGrant(actor, permissions) {
  if (!permissions.every(id => actor.permissions.includes(id))) fail('You can grant only permissions you hold.', 403);
}
const system = Object.fromEntries(Object.entries(defaults).map(([id, permissions]) => [id, {
  id, name: id[0].toUpperCase() + id.slice(1), slug: id, portal: id, permissions,
  color: { admin: '#6d4f91', student: '#386750', recruiter: '#385f85' }[id],
  description: '', system: true, createdAt: null
}]));

class AccessStore {
  roles = new Map();
  overrides = new Map();
  pendingMutation = Promise.resolve();

  get pool() { return students.pool; }

  async initialize() {
    if (!this.pool) return;
    await this.pool.query('CREATE TABLE IF NOT EXISTS access_roles (id VARCHAR(36) PRIMARY KEY, data JSON NOT NULL)');
    await this.pool.query('CREATE TABLE IF NOT EXISTS access_overrides (student_id CHAR(36) PRIMARY KEY, data JSON NOT NULL, FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE)');
  }

  async mutate(actor, permission, action) {
    const perform = async () => {
      const current = await this.resolve(await students.getStudentById(actor.id));
      if (!current || current.blocked || current.role?.portal !== 'admin' || !current.permissions.includes(permission)) {
        fail('Permission required.', 403);
      }
      return action(current);
    };
    const result = this.pendingMutation.then(() => this.pool ? this.withDatabaseLock(perform) : perform());
    this.pendingMutation = result.catch(() => {});
    return result;
  }

  async withDatabaseLock(perform) {
    const connection = await this.pool.getConnection();
    try {
      const [[{ acquired }]] = await connection.execute("SELECT GET_LOCK(CONCAT(LEFT(DATABASE(), 40), ':access-mutations'), 10) AS acquired");
      if (acquired !== 1) fail('Users & Access is busy. Try again.', 503);
      try {
        return await perform();
      } finally {
        await connection.query("SELECT RELEASE_LOCK(CONCAT(LEFT(DATABASE(), 40), ':access-mutations'))").catch(() => {});
      }
    } finally {
      connection.release();
    }
  }

  async role(id) {
    const value = this.pool
      ? parse((await this.pool.execute('SELECT data FROM access_roles WHERE id=?', [id]))[0][0]?.data)
      : this.roles.get(id);
    return id === 'admin' ? system.admin : value || (Object.hasOwn(system, id) ? system[id] : null);
  }

  async list() {
    const saved = this.pool
      ? (await this.pool.query('SELECT data FROM access_roles'))[0].map(row => parse(row.data))
      : [...this.roles.values()];
    return [...new Map([...Object.values(system), ...saved].map(role => [role.id, role])).values()];
  }

  async getOverrides(id) {
    const rows = this.pool && (await this.pool.execute('SELECT data FROM access_overrides WHERE student_id=?', [id]))[0];
    return (rows ? parse(rows[0]?.data) : this.overrides.get(id)) || { grant: [], deny: [] };
  }

  async resolve(user) {
    if (!user) return null;
    const [role, overrides] = await Promise.all([this.role(user.roleId || systemRoleId(user)), this.getOverrides(user.id)]);
    const effective = role?.id === 'admin' ? all : [...new Set([
      ...(role?.permissions || []), ...overrides.grant
    ])].filter(id => !overrides.deny.includes(id));
    const { lastSeenIp: _lastSeenIp, rolePortal: _rolePortal, passwordHash: _passwordHash, ...student } = user;
    return {
      ...student,
      isAdmin: role?.id === 'admin',
      isRecruiter: role?.id === 'recruiter',
      role: role ? { ...role, permissions: undefined } : null,
      permissions: effective
    };
  }

  async writeRole(actor, id, input) {
    const data = input && typeof input === 'object' ? input : {};
    const old = id && await this.role(id);
    if (id && !old) fail('Role not found.', 404);
    if (id === 'admin') fail('Admin always has full access.');
    const name = old?.system ? old.name : String(data.name || '').trim();
    const portal = old?.portal || data.portal;
    if (!name || name.length > 80 || !Object.hasOwn(defaults, portal)) fail('Provide a role name and valid portal.');
    const slug = old?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!slug || (await this.list()).some(role => role.slug === slug && role.id !== id)) fail('A role with this name already exists.');
    const permissions = permissionList(data.permissions);
    mayGrant(actor, permissions);
    if (old) mayGrant(actor, old.permissions);
    const role = {
      id: id || crypto.randomUUID(), name, slug, portal, permissions, system: Boolean(old?.system),
      description: String(data.description || '').trim().slice(0, 500),
      color: /^#[\da-f]{6}$/i.test(data.color) ? data.color : '#386750',
      createdAt: old?.createdAt ?? (old?.system ? null : new Date().toISOString())
    };
    if (this.pool) await this.pool.execute('INSERT INTO access_roles (id,data) VALUES (?,?) ON DUPLICATE KEY UPDATE data=VALUES(data)', [role.id, JSON.stringify(role)]);
    else this.roles.set(role.id, role);
    await this.log(actor, old ? 'role.save' : 'role.create', 'role', role.id, role.name,
      old ? 'Updated role settings.' : 'Created a role.', { portal, before: old?.permissions || [], after: permissions });
    return role;
  }

  async deleteRole(actor, id) {
    const role = await this.role(id);
    if (!role) fail('Role not found.', 404);
    if (role.system) fail('System roles cannot be deleted.');
    mayGrant(actor, role.permissions);
    const assigned = this.pool
      ? (await this.pool.execute('SELECT id FROM students WHERE role_id=? LIMIT 1', [id]))[0].length
      : [...students.students.values()].some(user => user.roleId === id);
    if (assigned) fail('Reassign users before deleting this role.', 409);
    if (this.pool) await this.pool.execute('DELETE FROM access_roles WHERE id=?', [id]);
    else this.roles.delete(id);
    await this.log(actor, 'role.delete', 'role', id, role.name);
  }

  async assignable(actor, id) {
    const role = await this.role(id);
    if (!role) fail('Role not found.', 404);
    mayGrant(actor, role.permissions);
    if (id === 'admin' && !actor.isAdmin) fail('Only an administrator can assign this role.', 403);
    return role;
  }

  async assign(actor, user, id) {
    if (actor.id === user.id) fail('You cannot change your own role.', 403);
    if (id !== 'admin') await this.protectAdministrator(user, actor.isAdmin);
    const role = await this.assignable(actor, id);
    const current = await this.resolve(user);
    mayGrant(actor, current.permissions);
    mayGrant(actor, (await this.getOverrides(user.id)).grant);
    await students.setStudentRole(user.id, role.id, role.portal);
    await this.log(actor, 'user.role', 'user', user.id, user.personal?.email, 'Changed the assigned role.',
      { before: current.role?.name || null, after: role.name, roleId: role.id });
    return role;
  }

  async protectAdministrator(user, actingAdmin) {
    if (systemRoleId(user) !== 'admin') return;
    if (!actingAdmin) fail("Only an administrator can change another administrator's access.", 403);
    if (config.bootstrapAdminEmail && user.personal?.email?.toLowerCase() === config.bootstrapAdminEmail) {
      fail('The bootstrap administrator is protected.', 403);
    }
    if (user.blocked) return;
    const others = this.pool
      ? (await this.pool.execute('SELECT id FROM students WHERE is_admin=TRUE AND blocked=FALSE AND id<>? LIMIT 1', [user.id]))[0].length
      : [...students.students.values()].some(item => item.id !== user.id && item.isAdmin && !item.blocked);
    if (!others) fail('The last active administrator is protected.', 403);
  }

  async setOverrides(actor, user, input) {
    if (actor.id === user.id || user.isAdmin) fail("This account's permissions are protected.", 403);
    const data = input && typeof input === 'object' ? input : {};
    const overrides = { grant: permissionList(data.grant), deny: permissionList(data.deny) };
    mayGrant(actor, [...overrides.grant, ...overrides.deny, ...(await this.resolve(user)).permissions]);
    const previous = await this.getOverrides(user.id);
    mayGrant(actor, previous.grant);
    if (this.pool) await this.pool.execute('INSERT INTO access_overrides (student_id,data) VALUES (?,?) ON DUPLICATE KEY UPDATE data=VALUES(data)', [user.id, JSON.stringify(overrides)]);
    else this.overrides.set(user.id, overrides);
    await this.log(actor, 'user.permissions', 'user', user.id, user.personal?.email, 'Updated permission overrides.',
      { before: previous, after: overrides });
    return overrides;
  }

  async log(actor, action, entityType, entityId, entityLabel, detail, context) {
    await audit.record({ actorId: actor.id, actorName: actor.personal?.fullName, action, entityType, entityId, entityLabel, detail, context });
  }
}

module.exports = new AccessStore();
