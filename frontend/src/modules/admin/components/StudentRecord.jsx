import React, { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { apiHeaders, apiUrl } from '../../../app/services/apiClient';
import { adminApi } from '../adminApi';
import { AdminModal } from './AdminDialogs';
import './StudentRecord.css';

const sections = [
  ['personal', 'Personal information'],
  ['academic', 'Education and documents'],
  ['interests', 'Skills and interests'],
  ['achievements', 'Achievements'],
  ['internships', 'Internships and certificates'],
  ['projects', 'Projects and documents'],
  ['social', 'Social and portfolio links'],
  ['familyContext', 'Family context'],
  ['resumes', 'Resumes'],
  ['resumeCategories', 'Resume categories'],
  ['profileChangeRequests', 'Profile change requests'],
  ['applications', 'Applications'],
  ['recruiterActivity', 'Recruiter shares and feedback'],
  ['recruitmentActivity', 'Recruitment activity'],
  ['account', 'Account and permissions'],
  ['preferences', 'Profile settings'],
  ['activity', 'Onboarding and activity']
];

const label = key => key.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').replace(/^./, char => char.toUpperCase());
const present = value => value !== undefined && value !== null && value !== ''
  && (typeof value !== 'object' || Object.keys(value).length > 0);

function FileButton({ path, filename }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function download() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(apiUrl(path), { credentials: 'include', headers: apiHeaders() });
      if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || 'The file could not be downloaded.');
      const address = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = address;
      link.download = filename || 'Pathfolio-document.pdf';
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(address), 1000);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <><Button size="sm" variant="secondary" loading={busy} onClick={download}>Download {filename || 'PDF'}</Button>
    {error && <p role="alert">{error}</p>}</>;
}

function RecordValue({ value }) {
  if (Array.isArray(value)) return <ul className="pf-record-list">{value.filter(present).map((entry, index) => <li key={entry?.id || index}><RecordValue value={entry} /></li>)}</ul>;
  if (typeof value === 'object' && value !== null) return <dl className="pf-record-fields">
    {Object.entries(value).filter(([key, entry]) => !['fileUrl', 'downloadUrl', 'avatarUrl'].includes(key) && present(entry))
      .map(([key, entry]) => <div key={key}><dt>{label(key)}</dt><dd><RecordValue value={entry} /></dd></div>)}
    {value.downloadUrl?.startsWith('/api/admin/students/') && <div><dt>File</dt><dd><FileButton path={value.downloadUrl} filename={value.filename || value.fileName} /></dd></div>}
  </dl>;
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && /^https?:\/\//i.test(value)) return <a href={value} target="_blank" rel="noreferrer">{value}</a>;
  return String(value ?? '');
}

export function StudentRecord({ account, onClose }) {
  const [state, setState] = useState({});
  const [revision, setRevision] = useState(0);
  const id = account?.id;
  useEffect(() => {
    if (!id) return;
    const controller = new window.AbortController();
    adminApi.studentRecord(id, controller.signal).then(({ record }) => setState({ id, record }))
      .catch(error => { if (error.name !== 'AbortError') setState({ id, error: error.message }); });
    return () => controller.abort();
  }, [id, revision]);

  const record = state.id === id ? state.record : null;
  const error = state.id === id ? state.error : null;
  return <AdminModal isOpen={Boolean(account)} onClose={onClose} title="Student details" maxWidth={850}>
    {error && <p role="alert">{error} <Button size="sm" onClick={() => { setState({}); setRevision(value => value + 1); }}>Try again</Button></p>}
    {!error && !record && <p role="status">Loading student record…</p>}
    {record && <div className="pf-student-record">
      <div className="pf-student-record__head">
        {record.avatarUrl && <img src={record.avatarUrl} alt="" />}
        <div><h3>{record.fullName}</h3><p>{[record.rollNumber, record.department, record.batchYear].filter(Boolean).join(' · ')}</p></div>
      </div>
      {sections.map(([key, title]) => <details key={key} open={key === 'personal'}>
        <summary>{title}{Array.isArray(record[key]) ? ` (${record[key].length})` : ''}</summary>
        {present(record[key]) ? <RecordValue value={record[key]} /> : <p>No information recorded.</p>}
      </details>)}
    </div>}
  </AdminModal>;
}
