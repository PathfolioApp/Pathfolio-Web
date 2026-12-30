import React, { useState } from 'react';
import { router } from 'expo-router';
import { asList, asRecord, identifier, sharePdf, text, type Data } from './api';
import { useRead, useAction } from './data';
import { pickPdf } from './files';
import { useSession } from './session';
import { Action, Body, Card, CardList, confirm, DetailCard, Facts, Field, labelFor, Loading, Notice, Page, Row, Subheading, Title } from './ui';
import { Fields } from './forms';
import { DEFAULT_SECTION_ORDER, getSavedLayout, normalizeExtractedData, printable } from '../../shared/resume/resumeDocument.mjs';

const base = '/api/resumes';
const templates = ['classic', 'modern', 'compact', 'technical', 'editorial'] as const;
type Template = (typeof templates)[number];

function openFeature(name: string, id?: string) {
  router.push({ pathname: '/feature/[name]', params: { name, ...(id && { id }) } });
}

export function Resumes() {
  const { allowed } = useSession();
  const list = useRead<unknown>(allowed('resume.view') ? base : null);
  const action = useAction<Data>();
  const [term, setTerm] = useState('');
  const [error, setError] = useState<unknown>(null);
  if (!allowed('resume.view')) return <Page title="Resumes"><Body>Your account does not have access to resumes.</Body></Page>;
  return <CardList items={asList(list.data).filter(item => `${text(item.filename)} ${text(item.category)}`.toLowerCase().includes(term.toLowerCase()))}
    keyFor={(item, index) => text(item.id, String(index))} loading={list.isLoading} refresh={() => void list.refetch()} refreshing={list.isRefetching}
    heading={<Card><Title>Resume library</Title><Field label="Search resumes" value={term} onChangeText={setTerm} />
      <Row>
        {allowed('resume.create') && <><Action label="New in Studio" onPress={() => openFeature('studio')} />
          <Action label="Upload PDF" variant="secondary" busy={action.isPending} onPress={() => {
            void pickPdf('file').then(body => { if (body) action.mutate({ path: base + '/upload', body }); }).catch(setError);
          }} />
          <Action label="Manage categories" variant="secondary" onPress={() => openFeature('resume-categories')} /></>}
        {allowed('resume.tailor') && <Action label="Tailor to a job" variant="secondary" onPress={() => openFeature('tailor')} />}
      </Row><Notice error={list.error || action.error || error} />
    </Card>}
    render={item => <Card><Subheading>{text(item.filename, 'Resume')}</Subheading>
      <Body muted>{[text(item.category), item.isDefault ? 'Primary resume' : ''].filter(Boolean).join(' · ')}</Body>
      <Action label="Resume details" variant="secondary" onPress={() => openFeature('resume', text(item.id))} />
    </Card>} />;
}

export function ResumeDetails({ id }: { id: string }) {
  const { token, allowed } = useSession();
  const list = useRead<unknown>(base);
  const action = useAction();
  const [problem, setProblem] = useState<unknown>(null);
  const target = asList(list.data).find(item => text(item.id) === id);
  const path = `${base}/${identifier(id)}`;
  if (!target) return <Page title="Resume"><Notice error={list.error} />{list.isLoading ? <Loading /> : <Body>Resume unavailable.</Body>}</Page>;
  return <Page title={text(target.filename, 'Resume')}>
    <Notice error={problem || action.error} />
    <Action label="Download PDF" onPress={() => void sharePdf(path + '/file?mode=download', text(target.filename), token).catch(setProblem)} />
    {allowed('resume.update') && <Card><Subheading>Manage resume</Subheading>
      <Row>
        <Action label="Open in Studio" onPress={() => openFeature('studio', id)} />
        <Action label="Analyse again" variant="secondary" busy={action.isPending} onPress={() => action.mutate({ path: path + '/analyze' })} />
        {!target.isDefault && <Action label="Set as primary" variant="secondary" onPress={() => action.mutate({ path: path + '/default', method: 'PUT' })} />}
        <Action label="Replace PDF" variant="secondary" onPress={() => void pickPdf('file').then(body => {
          if (body) action.mutate({ path: path + '/file', body, method: 'PUT' });
        }).catch(setProblem)} />
      </Row>
      <Fields fields={[
        { key: 'filename', label: 'Filename', required: true, initial: text(target.filename) },
        { key: 'category', label: 'Category', required: true, initial: text(target.category, 'General') },
        { key: 'tags', label: 'Tags separated by commas', initial: Array.isArray(target.tags) ? target.tags.join(', ') : '' }
      ]} label="Save resume details" busy={action.isPending} error={action.error} submit={values => {
        void (async () => {
          if (values.filename !== target.filename) await action.mutateAsync({ path: path + '/filename', method: 'PATCH', body: { filename: values.filename } });
          if (values.category !== target.category) await action.mutateAsync({ path: path + '/category', method: 'PATCH', body: { category: values.category } });
          await action.mutateAsync({ path: path + '/tags', method: 'PATCH', body: { tags: split(values.tags) } });
        })().catch(setProblem);
      }} />
    </Card>}
    <DetailCard title="Resume analysis" data={asRecord(target.analysis)} />
    <DetailCard title="Resume content" data={asRecord(target.extractedData)} />
    {allowed('resume.delete') && <Action label="Delete resume" variant="danger" onPress={() => confirm('Delete resume', 'Permanently delete this resume?',
      () => action.mutate({ path, method: 'DELETE' }, { onSuccess: () => router.back() }))} />}
  </Page>;
}

export function Categories() {
  const list = useRead<unknown>(base + '/categories');
  const action = useAction();
  const { allowed } = useSession();
  return <Page title="Resume categories">
    <Notice error={list.error || action.error} />
    {Array.isArray(list.data) && list.data.map(value => {
      const name = text(asRecord(value).name || value);
      return <Card key={name}><Subheading>{name}</Subheading>
        {name !== 'General' && <>
          {allowed('resume.update') && <Fields fields={[{ key: 'name', label: 'New name', required: true, initial: name }]}
            label="Rename category" submit={body => action.mutate({ path: `${base}/categories/${identifier(name)}`, method: 'PATCH', body })} />}
          {allowed('resume.delete') && <Action label="Delete category" variant="secondary" onPress={() => confirm('Delete category', 'Remove this category?',
            () => action.mutate({ path: `${base}/categories/${identifier(name)}`, method: 'DELETE' }))} />}
        </>}
      </Card>;
    })}
    {allowed('resume.create') && <Card><Fields fields={[{ key: 'name', label: 'Category name', required: true }]} label="Add category"
      busy={action.isPending} submit={body => action.mutate({ path: base + '/categories', body })} /></Card>}
  </Page>;
}

export function Tailor() {
  const action = useAction<Data>();
  return <Page title="Tailor a resume"><Card><Fields fields={[
    { key: 'jobTitle', label: 'Job title' }, { key: 'company', label: 'Company' },
    { key: 'jobDescription', label: 'Job description', min: 40, multiline: true }
  ]} label="Generate tailored resume" busy={action.isPending} error={action.error}
    submit={body => action.mutate({ path: base + '/tailor', body }, { onSuccess: result => {
      const id = text(result.id || asRecord(result.resume).id);
      if (id) openFeature('resume', id);
    } })} /></Card>
    {action.data && <Body>Tailored resume saved to your library.</Body>}
  </Page>;
}

const itemFields: Record<string, string[]> = {
  experience: ['title', 'company', 'dates', 'location', 'description', 'bullets'],
  education: ['title', 'institution', 'dates', 'location', 'grade', 'description'],
  projects: ['title', 'dates', 'description', 'bullets', 'url', 'github'],
  certifications: ['title', 'issuer', 'dates', 'url', 'description'],
  achievements: ['title', 'dates', 'description', 'bullets'],
  leadership: ['title', 'company', 'dates', 'description', 'bullets'],
  additional: ['title', 'description'],
  coursework: ['title', 'description']
};
const personalFields = ['fullName', 'email', 'phone', 'headline', 'location', 'linkedin', 'github', 'portfolio'];
const skillFields = ['languages', 'frameworks', 'cloudDevOps', 'databasesTools', 'coreConcepts'];

export function Studio({ id }: { id?: string }) {
  const list = useRead<unknown>(id ? base : null);
  const profile = useRead<Data>(id ? null : '/api/profile');
  const target = asList(list.data).find(item => text(item.id) === id);
  if (id && list.isPending) return <Page title="Resume Studio"><Loading /></Page>;
  if (id && !target) return <Page title="Resume Studio"><Notice error={list.error || 'Resume unavailable.'} /></Page>;
  if (!id && profile.isLoading) return <Page title="Resume Studio"><Loading /></Page>;
  const student = asRecord(profile.data?.student);
  return <StudioEditor key={id || 'new'} id={id} initialName={text(target?.filename, 'Resume.pdf')}
    initial={asRecord(target?.extractedData || { personal: student.personal, projects: student.projects, experience: student.internships })} />;
}

function StudioEditor({ id, initial, initialName }: { id?: string; initial: Data; initialName: string }) {
  const { allowed, token } = useSession();
  const action = useAction<Data>();
  const [content, setContent] = useState<Data>(() => ({ ...initial, ...normalizeExtractedData(initial) }));
  const layout = getSavedLayout(initial);
  const [template, setTemplate] = useState<Template>(templates.includes(layout?.template as Template) ? layout?.template as Template : 'classic');
  const [compact, setCompact] = useState(Boolean(layout?.isCompact));
  const [condense, setCondense] = useState(Boolean(layout?.condenseDesc));
  const [order, setOrder] = useState<string[]>(Array.isArray(initial.sectionOrder) ? initial.sectionOrder.map(String) : [...DEFAULT_SECTION_ORDER]);
  const [filename, setFilename] = useState(initialName);
  const [section, setSection] = useState('personal');
  const [problem, setProblem] = useState<unknown>(null);
  const [savedId, setSavedId] = useState(id);
  const [saved, setSaved] = useState(false);
  const document = { ...content, sectionOrder: order, studioLayout: { version: 1, template, isCompact: compact, condenseDesc: condense } };
  const indexed = asList(content[section]);
  const groups = ['personal', 'summary', ...new Set([...order, ...Object.keys(itemFields), 'skills'])].filter(Boolean);
  function update(key: string, value: unknown) {
    setContent(previous => ({ ...previous, [key]: value }));
    setSaved(false);
  }
  function save() {
    action.mutate(savedId ? { path: `${base}/${identifier(savedId)}/extracted`, method: 'PATCH', body: { extractedData: document } }
      : { path: base + '/studio', body: { filename, extractedData: document } }, {
      onSuccess: result => { setSavedId(savedId || text(result.id)); setSaved(true); }
    });
  }
  return <Page title="Resume Studio">
    <Notice error={problem || action.error} />
    <Card><Field label="Resume file name" value={filename} onChangeText={setFilename} editable={!savedId} />
      <Row>{templates.map(value => <Action key={value} label={labelFor(value)} variant={template === value ? 'primary' : 'secondary'} onPress={() => setTemplate(value)} />)}</Row>
      <Row><Action label={compact ? 'Compact layout on' : 'Compact layout off'} variant="secondary" onPress={() => setCompact(value => !value)} />
        <Action label={condense ? 'Condense descriptions on' : 'Condense descriptions off'} variant="secondary" onPress={() => setCondense(value => !value)} /></Row>
      <Row>{groups.map(key => <Action key={key} label={labelFor(key)} variant={section === key ? 'primary' : 'secondary'} onPress={() => setSection(key)} />)}
        <Action label="Preview" variant={section === 'preview' ? 'primary' : 'secondary'} onPress={() => setSection('preview')} />
        <Action label="Section order" variant={section === 'order' ? 'primary' : 'secondary'} onPress={() => setSection('order')} />
      </Row>
    </Card>
    <Card><Subheading>{labelFor(section)}</Subheading>
      {section === 'preview' && <>
        <Subheading>{text(asRecord(content.personal).fullName, 'Your name')}</Subheading>
        <Body muted>{text(asRecord(content.personal).headline)}</Body>
        <Facts value={content.summary} />
        {order.map(key => content[key] ? <Card key={key}><Subheading>{labelFor(key)}</Subheading><Facts value={content[key]} /></Card> : null)}
      </>}
      {section === 'order' && order.map((key, index) => <Row key={key}><Body>{labelFor(key)}</Body>
        <Action label="Move up" variant="secondary" disabled={index === 0} onPress={() => setOrder(previous => {
          const next = [...previous]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next;
        })} /></Row>)}
      {section === 'summary' && <Field label="Professional summary" multiline value={text(content.summary)} onChangeText={value => update('summary', value)} />}
      {section === 'personal' && personalFields.map(key => <Field key={key} label={labelFor(key)} value={text(asRecord(content.personal)[key])}
        onChangeText={value => update('personal', { ...asRecord(content.personal), [key]: value })} />)}
      {section === 'skills' && skillFields.map(key => <DelimitedField key={key} label={labelFor(key)} value={asRecord(content.skills)[key]}
        update={values => update('skills', { ...asRecord(content.skills), [key]: values, raw: [] })} />)}
      {(section in itemFields || (indexed.length > 0 && section !== 'skills')) && <>
        {indexed.map((entry, index) => <Card key={index}>
          {(itemFields[section] || ['title', 'description']).map(key => key === 'bullets' ? <DelimitedField key={key} label="Bullets (one per line)"
            newline value={entry[key]} update={value => update(section, indexed.map((item, position) => position === index ? { ...item, [key]: value } : item))} /> :
            <Field key={key} label={labelFor(key)} value={text(entry[key])} multiline={key === 'description'}
              onChangeText={value => update(section, indexed.map((item, position) => position === index ? { ...item, [key]: value } : item))} />)}
          <Action label="Remove entry" variant="secondary" onPress={() => update(section, indexed.filter((_, position) => position !== index))} />
        </Card>)}
        <Action label="Add entry" variant="secondary" onPress={() => update(section, [...indexed, {}])} />
      </>}
    </Card>
    {saved && <Body>Resume saved.</Body>}
    {(savedId ? allowed('resume.update') : allowed('resume.create')) && <Action label="Save resume" onPress={save} busy={action.isPending} />}
    {allowed('resume.export') && <Action label="Export PDF" variant="secondary" onPress={() => {
      const printableData = normalizeExtractedData(document);
      void sharePdf(base + '/export-pdf', filename, token, printable(printableData, template, compact, filename, condense, false)).catch(setProblem);
    }} />}
  </Page>;
}

function DelimitedField({ label, value, newline, update }: { label: string; value: unknown; newline?: boolean; update: (values: string[]) => void }) {
  const [entry, setEntry] = useState(Array.isArray(value) ? value.join(newline ? '\n' : ', ') : '');
  return <Field label={label} value={entry} multiline={newline} onChangeText={input => {
    setEntry(input); update(split(input, newline ? '\n' : ','));
  }} />;
}

function split(value: string, separator = ',') {
  return value.split(separator).map(item => item.trim()).filter(Boolean);
}
