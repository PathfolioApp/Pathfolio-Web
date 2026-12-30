import { ApiKeyDocumentation, ApiKeysWorkspace } from './ApiKeysWorkspace';
import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { can } from '../../../app/config/roles';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { RowMenu } from '../../../components/ui/DataRow';
import { AdminModal as Modal } from './AdminDialogs';
import { adminApi } from '../adminApi';
import { ProfileReviewWorkspace } from './ProfileReviewWorkspace';
import { UserWorkspace } from './UserWorkspace';
import './UsersAccessWorkspace.css';

export function UsersAccessWorkspace() {
  const { student } = useAuth();
  const [params, setParams] = useSearchParams();
  const [roles, setRoles] = useState(null);
  const [rolesError, setRolesError] = useState('');
  const [revision, setRevision] = useState(0);
  const mayManageRoles = can(student, 'role.manage');
  const mayViewUsers = can(student, 'user.view');
  const tabs = [
    ...(mayViewUsers ? [['overview', 'Overview'], ['users', 'Users']] : []),
    ...(mayManageRoles ? [['roles', 'Roles']] : []),
    ...(can(student, 'apikey.manage') ? [['keys', 'API keys']] : []),
    ...(can(student, 'profile.lock.manage') || can(student, 'profile.change.approve') ? [['profile', 'Profile editing']] : [])
  ];
  const active = tabs.some(([id]) => id === params.get('access')) ? params.get('access') : mayViewUsers ? 'users' : tabs[0]?.[0];

  useEffect(() => {
    if (!mayManageRoles) return;
    let current = true;
    adminApi.roles().then(data => {
      if (current) { setRoles(data); setRolesError(''); }
    }).catch(error => { if (current) setRolesError(error.message); });
    return () => { current = false; };
  }, [mayManageRoles, revision]);

  return <>
    <nav className="pf-access-tabs" aria-label="Users and Access">
      {tabs.map(([id, label]) => <button type="button" key={id} aria-current={active === id ? 'page' : undefined} onClick={() => setParams({ access: id })}>{label}</button>)}
    </nav>
    {active === 'overview' && <UsersOverview />}
    {active === 'users' && <UserWorkspace catalogue={roles?.catalogue || []} onSectionRule={id => setParams({ access: 'profile', user: id })} />}
    {active === 'keys' && (params.get('view') === 'documentation'
      ? <ApiKeyDocumentation back={() => setParams({ access: 'keys' })} />
      : <ApiKeysWorkspace openDocs={() => setParams({ access: 'keys', view: 'documentation' })} />)}
    {active === 'profile' && <ProfileReviewWorkspace key={params.get('user') || 'rules'} userId={params.get('user') || ''} />}
    {active === 'roles' && <RolesWorkspace data={roles} error={rolesError} actor={student} reload={() => setRevision(value => value + 1)} />}
  </>;
}

function UsersOverview() {
  const [overview, setOverview] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    adminApi.usersOverview().then(data => {
      if (active) { setOverview(data.overview); setError(''); }
    }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [revision]);
  if (error) return <p role="alert">{error} <Button onClick={() => setRevision(value => value + 1)}>Try again</Button></p>;
  if (!overview) return <p role="status">Loading account overview…</p>;
  return <dl className="pf-access-totals">
    {[['total', 'Accounts'], ['students', 'Students'], ['recruiters', 'Recruiters'], ['admins', 'Administrators'], ['blocked', 'Blocked'], ['recentSignups', 'Joined this week']].map(([key, label]) =>
      <div key={key}><dt>{label}</dt><dd>{overview[key]}</dd></div>)}
  </dl>;
}

const newRole = { name: '', description: '', portal: 'student', color: '#386750', permissions: [] };

function RolesWorkspace({ data, error, actor, reload }) {
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const groups = useMemo(() => {
    const grouped = new Map();
    for (const permission of data?.catalogue || []) {
      if (!grouped.has(permission.group)) grouped.set(permission.group, []);
      grouped.get(permission.group).push(permission);
    }
    return [...grouped];
  }, [data]);
  if (error) return <p role="alert">{error} <Button onClick={reload}>Try again</Button></p>;
  if (!data) return <p role="status">Loading roles…</p>;
  const roles = data.roles.filter(role => `${role.name} ${role.slug}`.toLowerCase().includes(search.trim().toLowerCase()));
  function toggle(ids, checked) {
    setEditor(role => ({
      ...role, permissions: checked ? [...new Set([...role.permissions, ...ids])] : role.permissions.filter(id => !ids.includes(id))
    }));
  }
  async function submit(action) {
    setBusy(true);
    setActionError('');
    try {
      await action();
      setEditor(null);
      setDeleting(null);
      reload();
    } catch (failure) { setActionError(failure.message); }
    finally { setBusy(false); }
  }
  return <section className="pf-access-panel">
    <div className="pf-access-actions"><Button onClick={() => { setEditor(newRole); setActionError(''); }}>Add role</Button><span>{roles.length} roles</span></div>
    <label className="pf-access-search">Search roles<input className="pf-admin-filter" type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
    {!roles.length ? <EmptyState title="No roles found" text="Try searching by name." /> :
      <div className="pf-access-table-scroll" tabIndex={0} role="region" aria-label="Roles table"><table className="pf-access-table">
        <thead><tr>{['Role', 'Badge', 'Permissions', 'Users', 'Created', 'Actions'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{roles.map(role => {
          const edit = role.id !== 'admin' && role.permissions.every(permission => can(actor, permission));
          return <tr key={role.id}>
            <th scope="row"><div className="pf-access-person"><Shield size={18} /><div>{role.name}<small>{role.slug}</small></div></div>
              <div className="pf-access-role-tags">{actor.role?.id === role.id && <Badge size="sm">Your role</Badge>}{role.id === 'admin' && <Badge size="sm">Full access</Badge>}{role.id === 'student' && <Badge size="sm">Registration default</Badge>}</div>
            </th>
            <td><Badge size="sm"><span className="pf-access-dot" style={{ backgroundColor: role.color }} />{role.name}</Badge></td>
            <td>{role.permissions.length}</td><td>{role.usersCount}</td><td>{role.createdAt ? new Date(role.createdAt).toLocaleDateString() : 'System role'}</td>
            <td><RowMenu label={`Actions for ${role.name}`} items={edit ? [
              { label: 'Edit role', onSelect: () => { setEditor(role); setActionError(''); } },
              ...(!role.system ? [{ label: 'Delete role', danger: true, onSelect: () => { setDeleting(role); setActionError(''); } }] : [])
            ] : []} /></td>
          </tr>;
        })}</tbody>
      </table></div>}
    <Modal isOpen={Boolean(editor)} title={editor?.id ? 'Edit role' : 'Add role'} maxWidth={720} onClose={() => setEditor(null)}>
      {editor && <form className="pf-access-form" onSubmit={event => { event.preventDefault(); submit(() => adminApi.saveRole(editor.id, editor)); }}>
        <label>Role name<input className="pf-admin-filter" required disabled={editor.system} value={editor.name} onChange={event => setEditor({ ...editor, name: event.target.value })} /></label>
        <label>Description<input className="pf-admin-filter" value={editor.description} onChange={event => setEditor({ ...editor, description: event.target.value })} /></label>
        <label>Base portal<select className="pf-admin-filter" disabled={Boolean(editor.id)} value={editor.portal} onChange={event => setEditor({ ...editor, portal: event.target.value })}>
          {['student', 'recruiter', 'admin'].map(portal => <option key={portal} value={portal}>{portal}</option>)}
        </select></label>
        <label>Badge colour<input type="color" value={editor.color} onChange={event => setEditor({ ...editor, color: event.target.value })} /></label>
        {groups.map(([name, items]) => {
          const ids = items.filter(item => can(actor, item.id)).map(item => item.id);
          if (!ids.length) return null;
          return <fieldset key={name}>
            <legend>{name}</legend>
            <label><input type="checkbox" checked={ids.every(id => editor.permissions.includes(id))} onChange={event => toggle(ids, event.target.checked)} /> Select all in {name}</label>
            {items.filter(item => ids.includes(item.id)).map(item => <label key={item.id}><input type="checkbox" checked={editor.permissions.includes(item.id)} onChange={event => toggle([item.id], event.target.checked)} /> {item.label}</label>)}
          </fieldset>;
        })}
        {actionError && <p role="alert">{actionError}</p>}
        <Button type="submit" loading={busy}>Save role</Button>
      </form>}
    </Modal>
    <Modal isOpen={Boolean(deleting)} title={`Delete ${deleting?.name || 'role'}?`} onClose={() => setDeleting(null)}
      footer={<Button variant="danger" loading={busy} onClick={() => submit(() => adminApi.deleteRole(deleting.id))}>Delete role</Button>}>
      <p>Reassign all users with this role before deleting it.</p>{actionError && <p role="alert">{actionError}</p>}
    </Modal>
  </section>;
}
