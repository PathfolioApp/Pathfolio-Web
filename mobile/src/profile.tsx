import React, { useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import { asList, asRecord, identifier, sharePdf, text, type Data } from './api';
import { useAction, useRead } from './data';
import { pickPdf } from './files';
import { Fields, type FormField } from './forms';
import { useSession } from './session';
import { Action, Body, Card, confirm, DetailCard, Facts, labelFor, Loading, Notice, Page, Row, Subheading } from './ui';

const base = '/api/profile';
const sections = [
  ['personal', 'Personal information'], ['academic', 'Education and eligibility'], ['social', 'Social and portfolio links'],
  ['interests', 'Hobbies and passions'], ['achievements', 'Achievements'], ['internships', 'Internships'],
  ['projects', 'Projects'], ['familyContext', 'Family context']
] as const;
const fields: Record<string, string[]> = {
  personal: ['fullName', 'dateOfBirth', 'phone', 'headline', 'location'],
  academic: ['department', 'batchYear', 'degreeProgram', 'graduationYear', 'currentSemester', 'cgpa', 'activeBacklogs', 'historicalBacklogs', 'gapYears',
    'tenthSchool', 'tenthBoard', 'tenthYear', 'tenthPercentage', 'twelfthSchool', 'twelfthBoard', 'twelfthYear', 'twelfthStream', 'twelfthPercentage'],
  social: ['linkedin', 'links'],
  interests: ['hobbies', 'passions'],
  achievements: ['title', 'category', 'description', 'year'],
  internships: ['companyName', 'role', 'location', 'startDate', 'endDate', 'currentlyWorking', 'workMode', 'description', 'responsibilities', 'skills'],
  projects: ['projectName', 'projectType', 'startDate', 'endDate', 'currentlyWorking', 'featured', 'description', 'contributions', 'technologies', 'projectUrl', 'repoUrl'],
  familyContext: ['details', 'consentGiven']
};
const required = new Set(['fullName', 'dateOfBirth', 'title', 'projectName', 'companyName', 'role']);
const listKeys = new Set(['hobbies', 'passions', 'skills', 'technologies']);
const arraySections = new Set(['achievements', 'internships', 'projects']);

export default function ProfileScreen() {
  const { allowed, token } = useSession();
  const permitted = allowed('profile.view');
  const profile = useRead<Data>(permitted ? base : null);
  const state = useRead<Data>(permitted ? base + '/edit-state' : null);
  const action = useAction<Data>();
  const [editing, setEditing] = useState<{ section: string; item: Data } | null>(null);
  const [semester, setSemester] = useState<Data | null>(null);
  const [uploadError, setUploadError] = useState<unknown>(null);
  const student = asRecord(profile.data?.student);
  const pending = action.data?.pending || action.data?.status === 'pending';
  const modes = asRecord(state.data?.modes);

  function editable(section: string) {
    const state = modes[section];
    return allowed('profile.update') && (state === 'open' || state === 'approval' || asRecord(state).mode === 'open' || asRecord(state).mode === 'approval');
  }
  function download(path: string, name: string) { void sharePdf(path, name, token).catch(setUploadError); }
  async function upload(path: string, field: string, values?: Record<string, string>) {
    setUploadError(null);
    try {
      const body = await pickPdf(field, values);
      if (body) action.mutate({ path, body });
    } catch (error) { setUploadError(error); }
  }
  async function avatar() {
    try {
      const chosen = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
      if (chosen.canceled) return;
      const [asset] = chosen.assets;
      const signed = await action.mutateAsync({ path: base + '/uploads/signature', body: { folder: 'avatars' } });
      const options = signed;
      const cloud = text(options.cloudName);
      if (!cloud || !options.signature) throw new Error('Photo uploads are unavailable.');
      const form = new FormData();
      for (const [key, value] of Object.entries({ api_key: options.apiKey, timestamp: options.timestamp, signature: options.signature, folder: options.folder, public_id: options.publicId, overwrite: options.publicId ? 'false' : undefined })) {
        if (value) form.append(key, String(value));
      }
      form.append('file', { uri: asset.uri, type: asset.mimeType || 'image/jpeg', name: asset.fileName || 'avatar.jpg' } as unknown as Blob);
      const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, { method: 'POST', body: form });
      const result = await response.json();
      if (!response.ok || !result.secure_url) throw new Error(result.error?.message || 'Unable to upload the photo.');
      action.mutate({ path: base + '/avatar', body: { avatarUrl: result.secure_url } });
    } catch (error) { setUploadError(error); }
  }

  if (!permitted) return <Page title="Profile"><Body>Your account does not have access to profile information.</Body></Page>;
  return <Page title="My profile" refresh={() => { void profile.refetch(); void state.refetch(); }} refreshing={profile.isRefetching || state.isRefetching}>
    <Notice error={profile.error || state.error || action.error || uploadError} />
    {profile.isPending && <Loading />}
    {Boolean(pending) && <Card><Body>Change submitted for review.</Body></Card>}
    {editable('personal') && <Action label="Change profile photo" variant="secondary" busy={action.isPending} onPress={() => void avatar()} />}
    {sections.map(([key, title]) => {
      const entry = student[key];
      const collection = asList(entry);
      const edit = editable(key);
      return <Card key={key}><Subheading>{title}</Subheading>
        {arraySections.has(key) ? <>
          {!collection.length && <Body muted>No entries yet.</Body>}
          {collection.map(item => {
            const path = `${base}/${key}/${identifier(item.id)}`;
            const attachment = key === 'internships' ? 'certificate' : key === 'projects' ? 'document' : null;
            return <DetailCard key={text(item.id)} title={text(item.title || item.projectName || item.companyName, title)} data={item} onFile={download}>
              {edit && <Row>
                <Action label="Edit" variant="secondary" onPress={() => setEditing({ section: key, item })} />
                {attachment && <Action label={`Upload ${attachment}`} variant="secondary"
                  onPress={() => void upload(`${path}/${attachment}`, 'file')} />}
                {attachment && Boolean(item[attachment]) && <Action label={`Remove ${attachment}`} variant="secondary"
                  onPress={() => confirm('Remove PDF', 'Remove this attachment from your profile?', () => action.mutate({ path: `${path}/${attachment}`, method: 'DELETE' }))} />}
                <Action label="Remove" variant="secondary" onPress={() => confirm('Remove entry', 'Remove this entry from your profile?', () => action.mutate({ path, method: 'DELETE' }))} />
              </Row>}
            </DetailCard>;
          })}
          {edit && <Action label="Add entry" variant="secondary" onPress={() => setEditing({ section: key, item: {} })} />}
        </> : <>
          <Facts value={entry} onFile={download} />
          {edit && <Action label={`Edit ${title.toLowerCase()}`} variant="secondary" onPress={() => setEditing({ section: key, item: asRecord(entry) })} />}
          {edit && key === 'academic' && <Row>
            {['tenth_marksheet', 'twelfth_marksheet'].map((type, index) => <React.Fragment key={type}>
              <Action variant="secondary" label={`Upload ${index ? '12th' : '10th'} marksheet`}
                onPress={() => void upload(base + '/academic/documents/upload', 'file', { type })} />
              {Boolean(asRecord(entry)[index ? 'twelfthMarksheet' : 'tenthMarksheet']) && <Action variant="secondary" label={`Remove ${index ? '12th' : '10th'} marksheet`}
                onPress={() => confirm('Remove marksheet', 'Remove this marksheet from your profile?',
                  () => action.mutate({ path: `${base}/academic/documents/${type}`, method: 'DELETE' }))} />}
            </React.Fragment>)}
          </Row>}
          {edit && key === 'academic' && <Card><Subheading>Manage semesters</Subheading>
            <Action label="Add semester" variant="secondary" onPress={() => setSemester({})} />
            {asList(asRecord(entry).semesters).map(item => <Card key={text(item.id)}>
              <Body>Semester {text(item.semester)}</Body><Row>
                <Action label="Edit scores" variant="secondary" onPress={() => setSemester(item)} />
                <Action label="Upload transcript" variant="secondary" onPress={() => void upload(base + '/academic/documents/upload', 'file', { type: 'semester_transcript', semester: text(item.semester) })} />
                {Boolean(item.transcript) && <Action label="Remove transcript" variant="secondary" onPress={() => confirm('Remove transcript', 'Remove the transcript from this semester?', () => action.mutate({ path: `${base}/academic/documents/semester_transcript?semesterId=${identifier(item.id)}`, method: 'DELETE' }))} />}
                <Action label="Remove semester" variant="secondary" onPress={() => confirm('Remove semester', 'Remove this semester and its transcript?', () => action.mutate({ path: `${base}/academic/semesters/${identifier(item.id)}`, method: 'DELETE' }))} />
              </Row>
            </Card>)}
            {semester && <><Fields fields={['semester', 'sgpa', 'cgpa', 'academicYear'].map(field => ({ ...profileField(semester, field), required: field === 'semester', numeric: field !== 'academicYear' }))}
              label="Save semester" busy={action.isPending} error={action.error} submit={body => action.mutate({ path: base + '/academic/semesters', body }, { onSuccess: () => setSemester(null) })} />
              <Action label="Cancel" variant="secondary" onPress={() => setSemester(null)} /></>}
          </Card>}
        </>}
        {editing?.section === key && <Card><Subheading>{editing.item.id ? 'Edit entry' : title}</Subheading>
          <Fields fields={fields[key].map(field => profileField(editing.item, field))}
            label="Save changes" busy={action.isPending} error={action.error}
            submit={values => {
              const id = identifier(editing.item.id);
              const endpoint = key === 'familyContext' ? 'family-context' : key;
              const body = Object.fromEntries(Object.entries(values).map(([field, value]) => {
                if (['consentGiven', 'currentlyWorking', 'featured'].includes(field)) return [field, value.toLowerCase() === 'yes'];
                if (field === 'links') return [field, value.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
                  const [platform, ...address] = line.split(' ');
                  return { platform, url: address.join(' ').trim() };
                })];
                if (!listKeys.has(field)) return [field, value];
                const list = value.split(',').map(item => item.trim()).filter(Boolean);
                const previous = asList(editing.item[field]);
                return [field, key === 'interests' ? list.map(name => previous.find(entry => entry.name === name) ||
                  { name, proficiency: field === 'hobbies' ? 'beginner' : 'exploring' }) : list];
              }));
              action.mutate({ path: `${base}/${endpoint}${id ? '/' + id : ''}`,
                method: arraySections.has(key) && !id ? 'POST' : 'PATCH', body }, { onSuccess: () => setEditing(null) });
            }} />
          <Action label="Cancel" variant="secondary" onPress={() => setEditing(null)} />
        </Card>}
      </Card>;
    })}
    <Card><Subheading>Change requests</Subheading>
      {asList(state.data?.requests).map(item => <DetailCard key={text(item.id)} title={`${labelFor(text(item.section))} · ${text(item.status)}`} data={item}>
        {allowed('profile.update') && ['pending', 'rejected'].includes(text(item.status)) &&
          <Action label={item.status === 'pending' ? 'Withdraw' : 'Resubmit'} variant="secondary"
            onPress={() => action.mutate({ path: `${base}/change-requests/${identifier(item.id)}/${item.status === 'pending' ? 'withdraw' : 'resubmit'}` })} />}
      </DetailCard>)}
      {!asList(state.data?.requests).length && <Body muted>No change requests.</Body>}
    </Card>
  </Page>;
}

function profileField(item: Data, key: string): FormField {
  const entry = item[key];
  return {
    key, label: key === 'consentGiven' ? 'Consent to storing family context (yes or no)' : key === 'links' ? 'Social links (platform and URL, one per line)' : ['currentlyWorking', 'featured'].includes(key) ? labelFor(key) + ' (yes or no)' : labelFor(key),
    required: required.has(key), multiline: ['description', 'details', 'links', 'contributions', 'responsibilities'].includes(key),
    initial: key === 'links' ? asList(entry).map(link => `${text(link.platform, 'website')} ${text(link.url)}`).join('\n') : ['contributions', 'responsibilities'].includes(key) && Array.isArray(entry) ? entry.join('\n') : Array.isArray(entry) ? entry.map(value => text(asRecord(value).name || value)).join(', ') :
      typeof entry === 'boolean' ? (entry ? 'yes' : 'no') : text(entry)
  };
}
