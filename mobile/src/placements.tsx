import React, { useState } from 'react';
import { Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { asList, asRecord, identifier, text, type Data } from './api';
import { useAction, useRead } from './data';
import { Fields } from './forms';
import { useSession } from './session';
import { Action, Body, Card, CardList, confirm, DetailCard, Facts, Field, Loading, Notice, Page, Row, Subheading, Title } from './ui';

const base = '/api/opportunities';

export default function Placements() {
  const { allowed } = useSession();
  const [tab, setTab] = useState('jobs');
  const [search, setSearch] = useState('');
  const [company, setCompany] = useState('');
  const [filters, setFilters] = useState(false);
  const [selected, setSelected] = useState<Data | null>(null);
  const enabled = allowed('opportunity.view');
  const jobs = useRead<Data>(enabled ? base : null);
  const applications = useRead<Data>(allowed('application.view') && tab === 'applications' ? base + '/mine' : null);
  const saved = useRead<Data>(enabled && tab === 'saved' ? base + '/saved-searches' : null);
  const action = useAction<Data>();
  const visible = asList(jobs.data?.jobPosts).filter(job =>
    `${text(job.title)} ${text(job.companyName)} ${text(job.description)}`.toLowerCase().includes(search.trim().toLowerCase())
    && text(job.companyName).toLowerCase().includes(company.trim().toLowerCase()));
  const query = tab === 'jobs' ? jobs : tab === 'applications' ? applications : saved;
  const items = tab === 'jobs' ? visible : tab === 'applications' ? asList(applications.data?.applications) : asList(saved.data?.savedSearches);
  if (!enabled) return <Page title="Placements"><Body>Your account does not have access to placements.</Body></Page>;
  return <>
    <CardList items={items} keyFor={(item, index) => text(item.id, String(index))} loading={query.isLoading}
      refresh={() => void query.refetch()} refreshing={query.isRefetching}
      heading={<Card><Title>Placements</Title>
        <Row><Action label="Opportunities" variant={tab === 'jobs' ? 'primary' : 'secondary'} onPress={() => setTab('jobs')} />
          {allowed('application.view') && <Action label="Applications" variant={tab === 'applications' ? 'primary' : 'secondary'} onPress={() => setTab('applications')} />}
          <Action label="Saved searches" variant={tab === 'saved' ? 'primary' : 'secondary'} onPress={() => setTab('saved')} /></Row>
        {tab === 'jobs' && <><Field label="Search opportunities" value={search} onChangeText={setSearch} />
          <Action label="Filters" variant="secondary" onPress={() => setFilters(true)} /></>}
        <Notice error={query.error || action.error} />
      </Card>}
      render={item => tab === 'jobs' ? <Card><Subheading>{text(item.title, 'Opportunity')}</Subheading>
        <Body muted>{[item.companyName, item.location, item.workMode].map(value => text(value)).filter(Boolean).join(' · ')}</Body>
        <Action label="View opportunity" variant="secondary" onPress={() => setSelected(item)} />
      </Card> : tab === 'applications' ? <Application item={item} /> : <Card>
        <Subheading>{text(item.name)}</Subheading>
        <Row><Action label="Run search" onPress={() => { const value = asRecord(item.query); setSearch(text(value.search || value.q)); setCompany(text(value.company)); setTab('jobs'); }} />
          <Action label="Remove" variant="secondary" onPress={() => confirm('Remove search', 'Delete this saved search?',
            () => action.mutate({ path: `${base}/saved-searches/${identifier(item.id)}`, method: 'DELETE' }))} /></Row>
      </Card>} />
    <Modal visible={filters} animationType="slide" onRequestClose={() => setFilters(false)}>
      <SafeAreaView style={{ flex: 1 }}><Page title="Opportunity filters">
        <Field label="Company" value={company} onChangeText={setCompany} />
        <Action label="Show opportunities" onPress={() => setFilters(false)} />
        <Action label="Clear filters" variant="secondary" onPress={() => { setCompany(''); setSearch(''); }} />
        <Fields fields={[{ key: 'name', label: 'Search name', required: true }]} label="Save this search" busy={action.isPending}
          error={action.error} submit={({ name }) => action.mutate({ path: base + '/saved-searches', body: { name, query: { search, company } } },
            { onSuccess: () => setFilters(false) })} />
      </Page></SafeAreaView>
    </Modal>
    {selected && <Job job={selected} close={() => setSelected(null)} />}
  </>;
}

function Application({ item }: { item: Data }) {
  const [open, setOpen] = useState(false);
  const timeline = useRead<Data>(open ? `${base}/mine/${identifier(item.id)}/timeline` : null);
  return <Card><Subheading>{text(asRecord(item.job).title, 'Application')}</Subheading>
    <Body>{text(item.status)}</Body><Action label={open ? 'Hide timeline' : 'View timeline'} variant="secondary" onPress={() => setOpen(value => !value)} />
    {open && <><Notice error={timeline.error} />{timeline.isPending ? <Loading /> : <Facts value={timeline.data?.timeline} />}</>}
  </Card>;
}

function Job({ job, close }: { job: Data; close: () => void }) {
  const { allowed } = useSession();
  const eligibility = useRead<Data>(`${base}/${identifier(job.id)}/eligibility`);
  const resumes = useRead<unknown>(allowed('resume.view') ? '/api/resumes' : null);
  const action = useAction<Data>();
  const [resumeId, setResume] = useState('');
  const form = asList(asRecord(job.applicationForm).fields);
  const library = asList(resumes.data);
  return <Modal visible animationType="slide" onRequestClose={close}>
    <SafeAreaView style={{ flex: 1 }}><Page title={text(job.title, 'Opportunity')}>
      <Action label="Close opportunity" variant="secondary" onPress={close} />
      <DetailCard title="Job information" data={job} />
      <Card><Subheading>Eligibility</Subheading><Notice error={eligibility.error} />
        {eligibility.isPending ? <Loading /> : <Facts value={eligibility.data?.eligibility || eligibility.data} />}</Card>
      {allowed('application.create') && <Card><Subheading>Apply with a resume</Subheading>
        <Row>{library.map(resume => <Action key={text(resume.id)} label={text(resume.filename)} variant={resumeId === text(resume.id) ? 'primary' : 'secondary'}
          onPress={() => setResume(text(resume.id))} />)}</Row>
        {library.length > 0 && !resumeId && <Body muted>Your primary resume will be used if you leave this blank.</Body>}
        {action.data ? <Body>Application submitted.</Body> : <Fields label="Submit application" busy={action.isPending} error={action.error}
          fields={form.map(field => ({ key: text(field.id), label: text(field.label), required: Boolean(field.required), multiline: field.type === 'textarea' }))}
          submit={answers => action.mutate({ path: `${base}/${identifier(job.id)}/applications`, body: { answers, ...(resumeId && { resumeId }) } })} />}
      </Card>}
    </Page></SafeAreaView>
  </Modal>;
}
