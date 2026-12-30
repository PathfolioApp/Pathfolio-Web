import React, { useState } from 'react';
import { asList, asRecord, identifier, text, type Data } from './api';
import { useRead, type useAction } from './data';
import { Fields, type FormField } from './forms';
import { useSession } from './session';
import { Action, Card, confirm, Row, Subheading } from './ui';
import { admin, go, type Workspace } from './staff';

type Mutation = ReturnType<typeof useAction<Data>>;
const editable: Partial<Record<Workspace, string>> = {
  jobs: 'job.update', 'recruiter-jobs': 'job.update', companies: 'company.manage',
  applications: 'application.manage', announcements: 'announcement.manage', users: 'user.update', rules: 'profile.lock.manage'
};

export function StaffActions({ name, item, path, edit, action, select, selected }: {
  name: Workspace; item: Data; path: string; edit: () => void; action: Mutation; select: () => void; selected: boolean;
}) {
  const { allowed, account } = useSession();
  const [review, setReview] = useState(false);
  const id = identifier(item.id);
  const target = path + '/' + id;
  const permission = editable[name];
  const canEdit = permission && allowed(permission);
  const link = (label: string, screen: string, selectedId = text(item.id)) =>
    <Action label={label} variant="secondary" onPress={() => go(screen, selectedId)} />;
  return <>
    <Row>
      {canEdit && <Action label={name === 'users' ? 'Change role' : 'Edit'} variant="secondary" onPress={edit} />}
      {name === 'students' && allowed('student.detail.view') && link('Student details', 'student-record')}
      {name === 'users' && <>
        {link('Account details', 'user-record')}
        {allowed('student.detail.view') && link('Student details', 'student-record')}
        {allowed('role.manage', 'user.view', 'user.update') && item.role !== 'admin' && item.id !== account?.id &&
          link('Permission overrides', 'overrides')}
        {allowed('user.block') && item.id !== account?.id && <Action label={item.blocked ? 'Unblock' : 'Block'} variant="secondary" onPress={() =>
          confirm(item.blocked ? 'Unblock account' : 'Block account', 'Change sign-in access for this user?',
            () => action.mutate({ path: `${admin}/users/${id}/block`, method: 'PATCH', body: { blocked: !item.blocked } }))} />}
        {allowed('user.delete') && item.id !== account?.id && <Action label="Delete account" variant="danger" onPress={() =>
          confirm('Delete account', 'Permanently delete this user?', () => action.mutate({ path: `${admin}/users/${id}`, method: 'DELETE' }))} />}
      </>}
      {name === 'jobs' && allowed('job.publish') && <>
        <Action label="Review" variant="secondary" onPress={() => setReview(value => !value)} />
        {['published', 'closed'].includes(text(item.status)) ?
          <Action label={item.status === 'published' ? 'Unpublish' : 'Reopen'} variant="secondary"
            onPress={() => action.mutate({ path: target + (item.status === 'published' ? '/unpublish' : '/reopen') })} /> :
          <Action label="Publish" onPress={() => action.mutate({ path: target + '/publish' })} />}
      </>}
      {name === 'recruiter-jobs' && <>
        {allowed('job.update') && ['draft', 'rejected', 'changes_requested'].includes(text(item.status)) && <>
          <Action label="Submit for review" onPress={() => action.mutate({ path: target + '/submit' })} />
          <Action label="Delete draft" variant="secondary" onPress={() => confirm('Delete draft', 'Delete this job post?',
            () => action.mutate({ path: target, method: 'DELETE' }))} />
        </>}
        {allowed('application.view') && link('View applicants', 'recruiter-applicants')}
      </>}
      {name === 'companies' && allowed('company.manage') && <Action label="Archive company" variant="secondary" onPress={() =>
        confirm('Archive company', 'Archive this company?', () => action.mutate({ path: target, method: 'DELETE' }))} />}
      {name === 'applications' && allowed('application.manage') && <Action label={selected ? 'Deselect' : 'Select for bulk update'} variant="secondary" onPress={select} />}
      {name === 'keys' && <Action label="Revoke key" variant="danger" onPress={() => confirm('Revoke key', 'Disable this API key?',
        () => action.mutate({ path: target, method: 'DELETE' }))} />}
      {name === 'candidates' && link('Open shared candidates', 'candidate-share')}
      {name === 'recruiter-drive-candidates' && link('Open candidate', 'drive-candidate', text(item.shareId || item.id))}
      {name === 'admin-drives' && link('Open engagement', 'admin-drive')}
      {name === 'recruiter-drives' && link('Open engagement', 'recruiter-drive')}
      {name === 'approvals' && ['pending', 'conflict'].includes(text(item.status)) &&
        <Action label="Review request" variant="secondary" onPress={() => setReview(value => !value)} />}
      {name === 'recommendations' && <Action label="Record decision" variant="secondary" onPress={() => setReview(value => !value)} />}
    </Row>
    {review && <Fields fields={[
      { key: 'decision', label: name === 'recommendations' ? 'Decision (accepted, overridden or ignored)' : 'Decision (approve or reject)', required: true },
      { key: 'note', label: 'Review note', multiline: true }
    ]} label="Save decision" busy={action.isPending} error={action.error}
      submit={({ decision, note }) => action.mutate(
        name === 'approvals' ? { path: path + '/review', body: { ids: [id], decision, note } } :
          name === 'recommendations' ? { path: target + '/decision', body: { decision, reason: note } } :
            { path: target + '/review', body: { decision, note } },
        { onSuccess: () => setReview(false) }
      )} />}
  </>;
}

const forms: Partial<Record<Workspace, FormField[]>> = {
  jobs: [
    { key: 'title', label: 'Job title', required: true }, { key: 'companyId', label: 'Company ID', required: true },
    { key: 'description', label: 'Job description', multiline: true, required: true }, { key: 'location', label: 'Location' },
    { key: 'workMode', label: 'Work mode' }, { key: 'employmentType', label: 'Employment type' },
    { key: 'salaryMin', label: 'Minimum compensation', numeric: true }, { key: 'salaryMax', label: 'Maximum compensation', numeric: true }, { key: 'applicationDeadline', label: 'Application deadline' },
    { key: 'minCgpa', label: 'Minimum CGPA', numeric: true }, { key: 'maxActiveBacklogs', label: 'Maximum active backlogs', numeric: true },
    { key: 'minTenthPercentage', label: 'Minimum 10th percentage', numeric: true }, { key: 'minTwelfthPercentage', label: 'Minimum 12th percentage', numeric: true },
    { key: 'requiredSkills', label: 'Required skills, comma separated' }, { key: 'allowedDepartments', label: 'Allowed departments, comma separated' },
    { key: 'allowedBatches', label: 'Allowed batches, comma separated' }, { key: 'applicationUrl', label: 'External application URL' }
  ],
  companies: [{ key: 'name', label: 'Company name', required: true }, { key: 'website', label: 'Website' },
    { key: 'industry', label: 'Industry' }, { key: 'description', label: 'Description', multiline: true },
    { key: 'contactName', label: 'Contact name' }, { key: 'contactEmail', label: 'Contact email' }],
  applications: [{ key: 'status', label: 'Application status', required: true }, { key: 'internalNote', label: 'Internal note', multiline: true }],
  announcements: [{ key: 'title', label: 'Title', required: true }, { key: 'body', label: 'Announcement', required: true, multiline: true },
    { key: 'type', label: 'Type (announcement or news)' }, { key: 'publishAt', label: 'Publish at (ISO date and time)' }, { key: 'expiresAt', label: 'Expires at (optional)' }],
  shares: [{ key: 'recruiterId', label: 'Recruiter ID', required: true }, { key: 'studentIds', label: 'Student IDs, comma separated', required: true },
    { key: 'jobPostId', label: 'Job post ID' }, { key: 'note', label: 'Note', multiline: true }],
  rules: [{ key: 'scope', label: 'Scope (global, department, batch or user)', required: true },
    { key: 'subject', label: 'Scope identifier' }, { key: 'section', label: 'Section or *', required: true }, { key: 'mode', label: 'Mode (open, approval, locked or inherit)', required: true }],
  keys: [{ key: 'name', label: 'Key name', required: true }, { key: 'scopes', label: 'Scopes, comma separated', required: true },
    { key: 'expiresInDays', label: 'Days until expiry (1–365)', numeric: true, required: true }],
  'admin-drives': [{ key: 'companyId', label: 'Company ID', required: true }, { key: 'title', label: 'Proposal title', required: true },
    { key: 'recruiterId', label: 'Recruiter ID' }, { key: 'jobDescription', label: 'Job description', multiline: true },
    { key: 'proposalNote', label: 'Proposal note', multiline: true }, { key: 'roles', label: 'Roles, comma separated' }]
};

export function StaffEditor({ name, record, path, prefix, action, close }: {
  name: Workspace; record: Data; path: string; prefix: string; action: Mutation; close: () => void;
}) {
  const { allowed } = useSession();
  const id = identifier(record.id);
  const [company, setCompany] = useState(text(record.companyId));
  const [role, setRole] = useState(text(record.roleId || record.role, 'student'));
  const companies = useRead<Data>(['jobs', 'recruiter-jobs', 'admin-drives'].includes(name) && allowed('company.view') ? prefix + '/companies' : null);
  const roles = useRead<Data>(name === 'users' ? admin + '/users/assignable-roles' : null);
  const fields = name === 'users' ? (id ? [] : [
    { key: 'fullName', label: 'Full name', required: true }, { key: 'email', label: 'Email', email: true, required: true },
    { key: 'password', label: 'Temporary password', secret: true, min: 8 }, { key: 'rollNumber', label: 'Roll number' },
    { key: 'department', label: 'Department' }, { key: 'batchYear', label: 'Batch year' }
  ]) : forms[name === 'recruiter-jobs' ? 'jobs' : name] || [];
  return <Card><Subheading>{id ? 'Edit record' : 'Add record'}</Subheading>
    <Row>{asList(companies.data?.companies).map(item => <Action key={text(item.id)} label={text(item.name)} variant={text(item.id) === company ? 'primary' : 'secondary'}
      onPress={() => setCompany(text(item.id))} />)}</Row>
    {name === 'users' && <Row>{asList(roles.data?.roles).map(item => <Action key={text(item.id)} label={text(item.name)} variant={text(item.id) === role ? 'primary' : 'secondary'}
      onPress={() => setRole(text(item.id))} />)}</Row>}
    <Fields fields={fields.map(field => ({ ...field, initial: field.key === 'companyId' ? company : initialField(record[field.key] ?? asRecord(record.eligibility)[field.key]) }))}
      label="Save" busy={action.isPending} error={action.error}
      submit={values => {
        const body: Data = { ...values };
        let target = id ? `${path}/${id}` : path;
        let method: 'POST' | 'PUT' | 'PATCH' = id ? 'PATCH' : 'POST';
        if (name === 'users') {
          body.role = role;
          target = id ? `${admin}/users/${id}/role` : admin + '/users';
        }
        if (name === 'keys') {
          body.scopes = csv(values.scopes);
          const days = Number(values.expiresInDays);
          const date = new Date(Date.now() + (Number.isFinite(days) ? days : 0) * 86400000);
          body.expiresAt = Number.isFinite(+date) ? date.toISOString() : '';
        }
        if (name === 'shares') body.studentIds = csv(values.studentIds);
        if (name === 'rules') { target = path; method = 'PUT'; }
        if (name === 'admin-drives') body.roles = csv(values.roles);
        if (name === 'announcements') {
          body.audience = record.audience || { everyone: true };
          body.type ||= 'announcement';
          if (!values.publishAt) delete body.publishAt;
          if (!values.expiresAt) delete body.expiresAt;
        }
        if (name === 'jobs' || name === 'recruiter-jobs') {
          body.requiredSkills = csv(values.requiredSkills);
          body.eligibility = { ...asRecord(record.eligibility), allowedDepartments: csv(values.allowedDepartments), allowedBatches: csv(values.allowedBatches),
            ...Object.fromEntries(['minCgpa', 'minTenthPercentage', 'minTwelfthPercentage', 'maxActiveBacklogs']
              .map(key => [key, values[key] === '' ? '' : Number(values[key])])) };
        }
        action.mutate({ path: target, method, body }, { onSuccess: close });
      }} />
    <Action label="Cancel" variant="secondary" onPress={close} />
  </Card>;
}

function initialField(value: unknown) { return Array.isArray(value) ? value.join(', ') : text(value); }

function csv(value: string) { return value.split(',').map(entry => entry.trim()).filter(Boolean); }
