import React, { useState } from 'react';
import { router } from 'expo-router';
import { asList, asRecord, identifier, sharePdf, text, type Data } from './api';
import { useRead, useAction } from './data';
import { Fields } from './forms';
import { useSession } from './session';
import { Action, Body, Card, CardList, DetailCard, Facts, Field, labelFor, Loading, Notice, Page, Row, Subheading, Title } from './ui';
import { StaffActions, StaffEditor } from './staffActions';
import { Roles } from './permissions';

export const admin = '/api/admin';
export const recruiter = '/api/recruiter';
const specs = {
  overview: ['Overview', '/overview', '', ['portal.overview', 'user.view', 'job.view', 'company.view', 'application.view']],
  students: ['Student search', '/students', 'students', ['student.search']],
  companies: ['Companies', '/companies', 'companies', ['company.view']],
  jobs: ['Job posts', '/job-posts', 'jobPosts', ['job.view']],
  applications: ['Applications', '/applications', 'applications', ['application.view']],
  shares: ['Candidate shares', '/shares', 'shares', ['share.view']],
  users: ['Users', '/users/page', 'users', ['user.view']],
  roles: ['Roles and permissions', '/roles', 'roles', ['role.manage']],
  approvals: ['Profile approvals', '/profile-edit/requests', 'requests', ['profile.change.approve']],
  rules: ['Profile edit rules', '/profile-edit/rules', 'rules', ['profile.lock.manage']],
  keys: ['Personal API keys', '/api-keys', 'keys', ['apikey.manage']],
  jd: ['Job description analyser', '/jd/analyze', '', ['jd.analyze']],
  policy: ['Placement policy', '/placement-policy', '', ['policy.manage']],
  announcements: ['Announcements', '/announcements', 'items', ['announcement.manage']],
  logs: ['Audit log', '/logs', 'logs', ['audit.view']],
  'admin-drives': ['University recruitment', '/recruitment/engagements', 'engagements', ['recruitment.manage']],
  recommendations: ['Recruitment recommendations', '/recruitment/recommendations', 'recommendations', ['recruitment.manage']],
  'recruitment-settings': ['Recruitment settings', '/recruitment/settings', '', ['recruitment.manage']],
  'recruiter-overview': ['Hiring dashboard', '/overview', '', ['portal.overview']],
  'recruiter-jobs': ['My job posts', '/jobs', 'jobPosts', ['job.view']],
  candidates: ['Shared candidates', '/shared-candidates', 'shares', ['share.view']],
  'recruiter-drives': ['Recruitment inbox', '/recruitment/engagements', 'engagements', ['recruitment.participate']],
  'recruiter-drive-candidates': ['Recruitment candidates', '/recruitment/candidates', 'candidates', ['recruitment.participate']]
} as const;

export type Workspace = keyof typeof specs;
const recruiterWorkspaces = new Set<Workspace>(['recruiter-overview', 'recruiter-jobs', 'candidates', 'recruiter-drives', 'recruiter-drive-candidates']);
export const isStaffWorkspace = (name: string): name is Workspace => Object.hasOwn(specs, name);

export function go(name: string, id?: string) {
  router.push({ pathname: '/feature/[name]', params: { name, ...(id && { id }) } });
}

function usePortal(portal: 'admin' | 'recruiter') {
  const { account } = useSession();
  return portal === 'admin' ? account?.role?.portal === 'admin' : account?.role?.portal === 'recruiter' || account?.isAdmin;
}

export function StaffHome({ portal }: { portal: 'admin' | 'recruiter' }) {
  const permitted = usePortal(portal);
  const { allowed } = useSession();
  if (!permitted) return <Denied />;
  const available = (Object.keys(specs) as Workspace[]).filter(key => recruiterWorkspaces.has(key) === (portal === 'recruiter') && allowed(...specs[key][3]));
  return <Page title={portal === 'admin' ? 'Admin portal' : 'Recruiter portal'}>
    {available.length ? available.map(key => <Action key={key} label={specs[key][0]} variant="secondary" onPress={() => go(key)} />)
      : <Body>Your account has no assigned workspaces.</Body>}
  </Page>;
}

export function Denied() {
  return <Page title="Access restricted"><Body>Your account does not have access to this workspace.</Body></Page>;
}

export function StaffWorkspace({ name }: { name: Workspace }) {
  const staff = recruiterWorkspaces.has(name);
  const permitted = usePortal(staff ? 'recruiter' : 'admin');
  const { allowed } = useSession();
  if (!permitted || !allowed(...specs[name][3])) return <Denied />;
  if (name === 'roles') return <Roles />;
  return <WorkspaceView name={name} prefix={staff ? recruiter : admin} />;
}

const createPermissions: Partial<Record<Workspace, string>> = {
  users: 'user.create', companies: 'company.manage', jobs: 'job.create', 'recruiter-jobs': 'job.create',
  shares: 'share.create', announcements: 'announcement.manage', keys: 'apikey.manage', rules: 'profile.lock.manage', 'admin-drives': 'recruitment.manage'
};
const searchable = new Set<Workspace>(['students', 'users', 'logs']);

function WorkspaceView({ name, prefix }: { name: Workspace; prefix: string }) {
  const [title, endpoint, property] = specs[name];
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [entity, setEntity] = useState('');
  const [before, setBefore] = useState('');
  const [page, setPage] = useState(1);
  const [edit, setEdit] = useState<Data | null>(null);
  const [showDocs, setShowDocs] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const { allowed, token } = useSession();
  const [error, setError] = useState<unknown>(null);
  const action = useAction<Data>();
  const path = prefix + endpoint;
  const filters = new URLSearchParams();
  if (searchable.has(name)) filters.set('search', search);
  if (['jobs', 'recruiter-jobs', 'approvals'].includes(name) && status) filters.set('status', status);
  if (name === 'students') { filters.set('offset', String((page - 1) * 25)); filters.set('limit', '25'); }
  if (name === 'users') { filters.set('page', String(page)); filters.set('limit', '25'); }
  if (name === 'logs') {
    if (status) filters.set('action', status);
    if (entity) filters.set('entityId', entity);
    if (before) filters.set('before', before);
  }
  const data = useRead<Data>(name === 'jd' ? null : `${path}${filters.toString() ? '?' + filters : ''}`);
  const docs = useRead<Data>(name === 'keys' && showDocs ? admin + '/api-keys/documentation' : null);
  const lookup = data.data?.[property];
  const result = asList(lookup);
  const items = searchable.has(name) ? result : result.filter(item => JSON.stringify(item).toLowerCase().includes(search.toLowerCase()));
  const canCreate = createPermissions[name];

  if (name === 'jd') return <Page title={title}><Card><Fields busy={action.isPending} error={action.error}
    fields={[{ key: 'jobDescription', label: 'Job description', min: 30, multiline: true }, { key: 'jobTitle', label: 'Role title' }]}
    label="Analyse job description" submit={body => action.mutate({ path, body })} /></Card>
    {action.data && <Facts value={withoutEnvelope(action.data)} />}</Page>;

  if (!property) {
    const settings = asRecord(data.data?.policy || data.data?.settings);
    const entries = Object.entries(settings).filter(([, value]) => ['boolean', 'number', 'string'].includes(typeof value));
    return <Page title={title} refresh={() => void data.refetch()} refreshing={data.isRefetching}>
      <Notice error={data.error || action.error} />{data.isLoading && <Loading />}
      {data.data && <Facts value={withoutEnvelope(data.data)} />}
      {entries.length > 0 && <Card><Subheading>Edit settings</Subheading><Fields
        fields={entries.map(([key, value]) => ({ key, label: labelFor(key), initial: String(value), numeric: typeof value === 'number' }))}
        label="Save settings" busy={action.isPending} submit={values => action.mutate({ path, method: 'PUT', body: {
          ...settings,
          ...Object.fromEntries(entries.map(([key, value]) => [key, typeof value === 'boolean' ? values[key] === 'true' : typeof value === 'number' ? Number(values[key]) : values[key]]))
        } })} /></Card>}
    </Page>;
  }

  return <CardList items={items} keyFor={(item, index) => text(item.id, String(index))}
    loading={data.isLoading} refresh={() => void data.refetch()} refreshing={data.isRefetching}
    heading={<Card><Title>{title}</Title><Notice error={data.error || action.error || error} />
      <Field label={name === 'logs' ? 'Search actor, event or record' : 'Search'} value={search} onChangeText={value => { setSearch(value); setPage(1); setBefore(''); }} />
      {name === 'logs' && <>
        <Field label="Action key" value={status} onChangeText={value => { setStatus(value); setBefore(''); }} />
        <Field label="Record ID" value={entity} onChangeText={value => { setEntity(value); setBefore(''); }} />
        <Row>{before && <Action label="Latest events" variant="secondary" onPress={() => setBefore('')} />}
          {items.length >= 60 && <Action label="Older events" variant="secondary" onPress={() => setBefore(text(items.at(-1)?.id))} />}</Row>
      </>}
      {['jobs', 'recruiter-jobs', 'approvals'].includes(name) && <Field label="Filter by status" value={status} onChangeText={setStatus} />}
      {['students', 'users'].includes(name) && <Row>
        <Action label="Previous page" variant="secondary" disabled={page === 1} onPress={() => setPage(value => value - 1)} />
        <Body>Page {page}</Body>
        <Action label="Next page" variant="secondary" disabled={!result.length || page * Number(data.data?.limit || 25) >= Number(data.data?.total)}
          onPress={() => setPage(value => value + 1)} />
      </Row>}
      {canCreate && allowed(canCreate) && <Action label={name === 'keys' ? 'Create API key' : 'Add record'} onPress={() => setEdit({})} />}
      {name === 'keys' && <>
        <Action label={showDocs ? 'Hide API documentation' : 'API documentation'} variant="secondary" onPress={() => setShowDocs(value => !value)} />
        {showDocs && <><Notice error={docs.error} /><Facts value={withoutEnvelope(docs.data)} /></>}
        {Boolean(action.data?.token) && <DetailCard title="New key" data={{ token: action.data?.token }} />}
      </>}
      {name === 'recommendations' && <Action label="Refresh recommendations" busy={action.isPending} onPress={() => action.mutate({ path: path + '/refresh' })} />}
      {name === 'applications' && allowed('application.manage') && selected.length > 0 &&
        <Fields fields={[{ key: 'status', label: 'New application status', required: true }, { key: 'internalNote', label: 'Internal note', multiline: true }]}
          label={`Update ${selected.length} selected`} busy={action.isPending}
          submit={body => action.mutate({ path: path + '/bulk', method: 'PATCH', body: { ...body, ids: selected } }, { onSuccess: () => setSelected([]) })} />}
      {edit && <StaffEditor name={name} record={edit} path={path} prefix={prefix} action={action} close={() => setEdit(null)} />}
    </Card>}
    render={item => {
      const id = text(item.id);
      const heading = text(item.title || item.fullName || item.name || item.companyName || item.action, 'Record');
      return <DetailCard title={name === 'logs' ? labelFor(text(item.action, 'Activity')) : heading} data={item}
        onFile={(file, filename) => void sharePdf(file, filename, token).catch(setError)}>
        {name === 'logs' ? <><Body>{[text(item.actorName), text(item.entityLabel), text(item.detail)].filter(Boolean).join(' · ')}</Body>
          <Body muted>{text(item.createdAt)}</Body></> :
          <StaffActions name={name} path={path} item={item} edit={() => setEdit(item)} action={action} selected={selected.includes(id)}
            select={() => setSelected(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id])} />}
      </DetailCard>;
    }} />;
}

export function withoutEnvelope(data: unknown) {
  const { success, ...rest } = asRecord(data);
  return rest;
}

export function StudentRecord({ id }: { id: string }) {
  const portal = usePortal('admin');
  const { allowed, token } = useSession();
  const enabled = portal && allowed('student.detail.view');
  const result = useRead<Data>(enabled ? `${admin}/students/${identifier(id)}/record` : null);
  const [error, setError] = useState<unknown>(null);
  if (!enabled) return <Denied />;
  const student = asRecord(result.data?.record);
  const groups = [
    ['personal', 'Personal information'], ['academic', 'Education and documents'], ['interests', 'Skills and interests'],
    ['achievements', 'Achievements'], ['internships', 'Internships'], ['projects', 'Projects'], ['social', 'Social links'],
    ['familyContext', 'Family context'], ['resumes', 'Resumes'], ['resumeCategories', 'Resume categories'], ['profileChangeRequests', 'Profile change requests'],
    ['applications', 'Applications'], ['recruiterActivity', 'Recruiter shares and feedback'], ['recruitmentActivity', 'Recruitment activity'], ['account', 'Account and permissions'],
    ['activity', 'Onboarding and activity'], ['preferences', 'Preferences']
  ];
  return <Page title={text(student.fullName, 'Student details')} refresh={() => void result.refetch()} refreshing={result.isRefetching}>
    <Notice error={result.error || error} />{result.isLoading && <Loading />}
    {result.data && <>
      <Body muted>{[student.rollNumber, student.department, student.batchYear].map(value => text(value)).filter(Boolean).join(' · ')}</Body>
      {groups.map(([key, label]) => <DetailCard key={key} title={label}
        data={Array.isArray(student[key]) ? { records: student[key] } : asRecord(student[key])}
        onFile={(path, name) => void sharePdf(path, name, token).catch(setError)} />)}
    </>}
  </Page>;
}
