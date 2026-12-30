import React, { useState } from 'react';
import { asList, asRecord, identifier, text, type Data } from './api';
import { useAction, useRead } from './data';
import { Fields } from './forms';
import { useSession } from './session';
import { Action, Body, Card, confirm, Facts, Loading, Notice, Page, Row, Subheading } from './ui';
import { admin, recruiter, Denied, withoutEnvelope } from './staff';

const paths = {
  'user-record': [admin + '/users', 'Account details', 'user.view', 'admin'],
  'candidate-share': [recruiter + '/shared-candidates', 'Shared candidates', 'share.view', 'recruiter'],
  'drive-candidate': [recruiter + '/recruitment/shared-candidates', 'Recruitment candidate', 'recruitment.participate', 'recruiter'],
  'admin-drive': [admin + '/recruitment/engagements', 'Recruitment engagement', 'recruitment.manage', 'admin'],
  'recruiter-drive': [recruiter + '/recruitment/engagements', 'Recruitment engagement', 'recruitment.participate', 'recruiter'],
  'recruiter-applicants': [recruiter + '/jobs', 'Job applicants', 'application.view', 'recruiter']
} as const;

export const isStaffDetail = (name: string): name is keyof typeof paths => Object.hasOwn(paths, name);

export function StaffDetails({ name, id }: { name: keyof typeof paths; id: string }) {
  const [base, title, permission, portal] = paths[name];
  const { allowed, account } = useSession();
  const permitted = portal === 'admin' ? account?.role?.portal === 'admin' : account?.role?.portal === 'recruiter' || account?.isAdmin;
  const canLoad = permitted && allowed(permission);
  const path = `${base}/${identifier(id)}${name === 'recruiter-applicants' ? '/applications' : ''}`;
  const result = useRead<Data>(canLoad ? path : null);
  const [panel, setPanel] = useState('');
  const additional = useRead<Data>(canLoad && panel ? path + '/' + panel : null);
  const action = useAction<Data>();
  const drive = name === 'admin-drive' || name === 'recruiter-drive';
  const isAdmin = name === 'admin-drive';
  if (!canLoad) return <Denied />;
  return <Page title={title} refresh={() => void result.refetch()} refreshing={result.isRefetching}>
    <Notice error={result.error || action.error || additional.error} />{result.isLoading && <Loading />}
    {result.data && <Facts value={withoutEnvelope(result.data)} />}
    {drive && <Card><Subheading>Recruitment workflow</Subheading>
      <Row><Action label="Communication summary" variant="secondary" onPress={() => setPanel('summary')} />
        {isAdmin && allowed('student.search') && <Action label="Candidate matches" variant="secondary" onPress={() => setPanel('matches')} />}
        {isAdmin && <><Action label="Analyse role" variant="secondary" onPress={() => action.mutate({ path: path + '/analyze-role' })} />
          <Action label="Send proposal" onPress={() => confirm('Send proposal', 'Send the proposal to the selected recruiter?',
            () => action.mutate({ path: path + '/send' }))} /></>}
      </Row>
      {panel && <Facts value={withoutEnvelope(additional.data)} />}
      {action.data && <Facts value={withoutEnvelope(action.data)} />}
      <Fields fields={[{ key: 'message', label: 'Message', required: true, multiline: true }]} label="Send message"
        busy={action.isPending} submit={({ message }) => action.mutate({ path: path + '/messages', body: { body: message, message } })} />
      {isAdmin ? <Fields fields={[{ key: 'status', label: 'New recruitment status', required: true }, { key: 'note', label: 'Note' }]}
        label="Update status" busy={action.isPending} submit={body => action.mutate({ path: path + '/status', body })} /> :
        <Fields fields={[{ key: 'response', label: 'Response (accepted, rejected, reschedule_requested or under_discussion)', required: true },
          { key: 'message', label: 'Message', multiline: true }, { key: 'proposedStart', label: 'Proposed start date' }, { key: 'proposedEnd', label: 'Proposed end date' }]}
          label="Respond to proposal" busy={action.isPending} submit={body => action.mutate({ path: path + '/respond', body })} />}
    </Card>}
    {name === 'candidate-share' && allowed('share.feedback') && <Card><Subheading>Candidate feedback</Subheading>
      {asList(asRecord(result.data?.share).students).map(student => <Card key={text(student.id)}><Body>{text(student.fullName)}</Body>
        <Fields fields={[{ key: 'status', label: 'Status' }, { key: 'feedback', label: 'Feedback', multiline: true }]}
          label="Save feedback" busy={action.isPending} submit={body => action.mutate({ path: path + '/feedback',
            body: { ...body, studentId: student.id || student.studentId } })} /></Card>)}
    </Card>}
    {name === 'drive-candidate' && <Fields fields={[{ key: 'response', label: 'Candidate response', required: true }, { key: 'note', label: 'Feedback', multiline: true }]}
      label="Save feedback" busy={action.isPending} submit={body => action.mutate({ path: path + '/feedback', body })} />}
  </Page>;
}
