import React, { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { can } from '../../../app/config/roles';
import { Button } from '../../../components/ui/Button';
import { ChangeComparison, sectionLabels } from '../../../components/ui/ChangeComparison';
import { editModes } from './UserWorkspace';
import { adminApi } from '../adminApi';

export function ProfileReviewWorkspace({ userId }) {
  const { student } = useAuth();
  return <div className="pf-access-panel">
    {can(student, 'profile.lock.manage') && <ProfileRules userId={userId} />}
    {can(student, 'profile.change.approve') && <ReviewQueue />}
  </div>;
}

const initialRule = { scope: 'global', subject: '', section: '*', mode: 'approval' };

function ProfileRules({ userId }) {
  const [rule, setRule] = useState(userId ? { ...initialRule, scope: 'user', subject: userId } : initialRule);
  const [rules, setRules] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    adminApi.profileRules().then(data => { if (active) setRules(data.rules); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [revision]);
  async function save(next) {
    setSaving(true);
    setError('');
    try { setRules((await adminApi.saveProfileRule(next)).rules); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  }
  return <section className="pf-access-panel">
    <h2>Edit rules</h2>
    <form className="pf-access-filters" onSubmit={event => { event.preventDefault(); save(rule); }}>
      <label>Applies to<select className="pf-admin-filter" value={rule.scope} onChange={event => setRule({ ...rule, scope: event.target.value, subject: '' })}>
        {[['global', 'Everyone'], ['department', 'Department'], ['batch', 'Batch'], ['user', 'User']].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      {rule.scope !== 'global' && <label>{rule.scope === 'user' ? 'User ID' : rule.scope === 'department' ? 'Department' : 'Batch'}<input className="pf-admin-filter" required value={rule.subject} onChange={event => setRule({ ...rule, subject: event.target.value })} /></label>}
      <label>Section<select className="pf-admin-filter" value={rule.section} onChange={event => setRule({ ...rule, section: event.target.value })}>
        <option value="*">All sections</option>{Object.entries(sectionLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      <label>Mode<select className="pf-admin-filter" value={rule.mode} onChange={event => setRule({ ...rule, mode: event.target.value })}>
        {Object.entries(editModes).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select></label>
      <Button type="submit" loading={saving}>Save rule</Button>
    </form>
    {error && <p role="alert">{error} <Button variant="secondary" onClick={() => { setError(''); setRevision(value => value + 1); }}>Try again</Button></p>}
    {!rules && !error && <p role="status">Loading rules…</p>}
    {rules?.length === 0 && <p>No edit rules have been set.</p>}
    {!!rules?.length && <div className="pf-access-table-scroll"><table className="pf-access-table">
      <thead><tr>{['Scope', 'Subject', 'Section', 'Mode', 'Actions'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
      <tbody>{rules.map(item => <tr key={JSON.stringify([item.scope, item.subject, item.section])}>
        <td>{item.scope}</td><td>{item.subject || 'Everyone'}</td><td>{sectionLabels[item.section] || 'All sections'}</td><td>{editModes[item.mode]}</td>
        <td><Button variant="secondary" disabled={saving} onClick={() => save({ ...item, mode: null })}>Remove rule</Button></td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}

function ReviewQueue() {
  const [status, setStatus] = useState('pending');
  const [requests, setRequests] = useState(null);
  const [selected, setSelected] = useState([]);
  const [note, setNote] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    adminApi.profileRequests(status).then(data => { if (active) setRequests(data.requests); })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [status, revision]);
  async function review(ids, decision) {
    setSaving(true);
    setError('');
    try {
      const result = await adminApi.reviewProfileRequests({ ids, decision, note });
      setFeedback(`${result.succeeded} requests updated. ${result.failures.map(item => item.message).join(' ')}`);
      setSelected([]);
      setRevision(value => value + 1);
    } catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  }
  return <section className="pf-access-panel">
    <h2>Change requests</h2>
    <div className="pf-access-filters">
      <label>Status<select className="pf-admin-filter" value={status} onChange={event => { setRequests(null); setError(''); setSelected([]); setStatus(event.target.value); }}>
        {['pending', 'conflict', 'approved', 'rejected', 'withdrawn'].map(value => <option key={value} value={value}>{value}</option>)}
      </select></label>
      {['pending', 'conflict'].includes(status) && <label>Review note<input className="pf-admin-filter" value={note} onChange={event => setNote(event.target.value)} placeholder="Required when rejecting" /></label>}
      {status === 'pending' && <Button loading={saving} disabled={!selected.length} onClick={() => review(selected, 'approve')}>Approve selected</Button>}
    </div>
    {error && <p role="alert">{error} <Button variant="secondary" onClick={() => { setError(''); setRevision(value => value + 1); }}>Try again</Button></p>}
    {feedback && <p role="status">{feedback}</p>}
    {!requests && !error && <p role="status">Loading requests…</p>}
    {requests?.length === 0 && <p>No {status} requests.</p>}
    {requests?.map(request => <article key={request.id} className="pf-change-request">
      {status === 'pending' && <label><input type="checkbox" checked={selected.includes(request.id)} onChange={() => setSelected(ids => ids.includes(request.id) ? ids.filter(id => id !== request.id) : [...ids, request.id])} /> Select request</label>}
      <details>
        <summary>{request.studentName || request.studentId} · {sectionLabels[request.section]} · {request.action} · {new Date(request.createdAt).toLocaleDateString()}</summary>
        <ChangeComparison request={request} />
        {request.note && <p>{request.note}</p>}
        <div className="pf-access-actions">
          {status === 'pending' && <Button loading={saving} onClick={() => review([request.id], 'approve')}>Approve</Button>}
          {['pending', 'conflict'].includes(status) && <Button variant="secondary" loading={saving} disabled={!note.trim()} onClick={() => review([request.id], 'reject')}>Reject</Button>}
        </div>
      </details>
    </article>)}
  </section>;
}
