import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Switch } from 'react-native';
import { asList, asRecord, identifier, text, type Data } from './api';
import { useAction, useRead } from './data';
import { Fields } from './forms';
import { useSession } from './session';
import { Action, Body, Card, confirm, Field, Loading, Notice, Page, Row, Subheading } from './ui';

const base = '/api/admin';

export function Roles({ id }: { id?: string }) {
  const { allowed, account } = useSession();
  const enabled = account?.role?.portal === 'admin' && allowed('role.manage', ...(id ? ['user.view', 'user.update'] : []));
  const catalog = useRead<Data>(enabled ? base + '/roles' : null);
  const override = useRead<Data>(enabled && id ? `${base}/users/${identifier(id)}/permissions` : null);
  const action = useAction<Data>();
  const [selection, setSelection] = useState<Data | null>(null);
  const [search, setSearch] = useState('');
  if (!enabled) return <Page title="Permissions"><Body>Your account cannot manage permissions here.</Body></Page>;
  const permissions = asList(catalog.data?.catalogue).filter(item => allowed(text(item.id)));
  const roleList = asList(catalog.data?.roles);
  const current = id ? asRecord(override.data?.overrides) : asRecord(selection);
  return <Page title={id ? 'Permission overrides' : 'Roles and permissions'}>
    <Notice error={catalog.error || override.error || action.error} />
    {(catalog.isLoading || override.isLoading) && <Loading />}
    {!id && !selection && <>
      <Action label="Create role" onPress={() => setSelection({ portal: 'student', permissions: [] })} />
      <Field label="Search roles" value={search} onChangeText={setSearch} />
      {roleList.filter(item => text(item.name).toLowerCase().includes(search.toLowerCase())).map(item =>
        <Card key={text(item.id)}><Subheading>{text(item.name)}</Subheading><Body muted>{text(item.portal)} · {Array.isArray(item.permissions) ? item.permissions.length : 0} permissions</Body>
          {item.id !== 'admin' && Array.isArray(item.permissions) && item.permissions.every(permission => allowed(text(permission))) &&
            <Row><Action label="Edit role" variant="secondary" onPress={() => setSelection(item)} />
              {!item.system && <Action label="Delete role" variant="danger" onPress={() => confirm('Delete role', 'Delete this role after its users have been reassigned?',
                () => action.mutate({ path: `${base}/roles/${identifier(item.id)}`, method: 'DELETE' }))} />}</Row>}
        </Card>)}
    </>}
    {(selection || (id && override.data)) && <PermissionEditor key={id || text(current.id, 'new')}
      permissions={permissions} data={current} override={Boolean(id)} busy={action.isPending}
      save={values => action.mutate({
        path: id ? `${base}/users/${identifier(id)}/permissions` : `${base}/roles${current.id ? '/' + identifier(current.id) : ''}`,
        method: id || current.id ? 'PATCH' : 'POST', body: values
      }, { onSuccess: () => { if (id) router.back(); else setSelection(null); } })} />}
    {selection && <Action label="Cancel" variant="secondary" onPress={() => setSelection(null)} />}
  </Page>;
}

function PermissionEditor({ permissions, data, override, busy, save }: {
  permissions: Data[]; data: Data; override: boolean; busy: boolean; save: (data: Data) => void;
}) {
  const initial = (key: string) => new Set(Array.isArray(data[key]) ? data[key].map(String) : []);
  const [granted, setGranted] = useState(() => initial(override ? 'grant' : 'permissions'));
  const [denied, setDenied] = useState(() => initial('deny'));
  const [term, setTerm] = useState('');
  const [group, setGroup] = useState('');
  const visible = useMemo(() => permissions.filter(item => (!group || item.group === group)
    && `${text(item.label)} ${text(item.id)}`.toLowerCase().includes(term.toLowerCase())), [permissions, group, term]);
  const groups = [...new Set(permissions.map(item => text(item.group)))];
  const payload = override ? { grant: [...granted], deny: [...denied] } : { permissions: [...granted] };
  function toggle(values: Set<string>, key: string, enabled: boolean) {
    const next = new Set(values);
    if (enabled) next.add(key); else next.delete(key);
    return next;
  }
  return <Card>
    <Field label="Search permissions" value={term} onChangeText={setTerm} />
    <Body>{granted.size} granted{override ? ` · ${denied.size} denied` : ''}</Body>
    <Row>{['', ...groups].map(key => <Action key={key} label={key || 'All'} variant={key === group ? 'primary' : 'secondary'} onPress={() => setGroup(key)} />)}</Row>
    {visible.map(item => {
      const key = text(item.id);
      return <Card key={key}><Body>{text(item.label)}</Body><Body muted>{key}</Body>
        {override ? <Row>
          <Action label="Inherit" variant={!granted.has(key) && !denied.has(key) ? 'primary' : 'secondary'} onPress={() => { setGranted(toggle(granted, key, false)); setDenied(toggle(denied, key, false)); }} />
          <Action label="Grant" variant={granted.has(key) ? 'primary' : 'secondary'} onPress={() => { setGranted(toggle(granted, key, true)); setDenied(toggle(denied, key, false)); }} />
          <Action label="Deny" variant={denied.has(key) ? 'primary' : 'secondary'} onPress={() => { setDenied(toggle(denied, key, true)); setGranted(toggle(granted, key, false)); }} />
        </Row> : <Switch accessibilityLabel={text(item.label)} value={granted.has(key)} onValueChange={enabled => setGranted(toggle(granted, key, enabled))} />}
      </Card>;
    })}
    {override ? <Action label="Save overrides" onPress={() => save(payload)} busy={busy} /> :
      <Fields fields={[{ key: 'name', label: 'Role name', required: true, initial: text(data.name) },
        { key: 'portal', label: 'Portal (student, recruiter or admin)', required: true, initial: text(data.portal, 'student') },
        { key: 'description', label: 'Description', initial: text(data.description) }]}
        label="Save role" busy={busy} submit={values => save({ ...values, ...payload, color: data.color })} />}
  </Card>;
}
