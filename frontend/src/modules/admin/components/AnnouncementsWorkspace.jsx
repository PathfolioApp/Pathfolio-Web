import React, { useEffect, useState } from 'react';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { EditedBadge } from '../../../components/ui/EditedBadge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { RowMenu } from '../../../components/ui/DataRow';
import { AdminModal as Modal } from './AdminDialogs';
import { adminApi } from '../adminApi';

const localDate = value => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(+date - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const blank = {
  title: '', body: '', type: 'announcement', publishAt: '', expiresAt: '', pinned: false, archived: false,
  audience: { everyone: true, departments: [], batches: [], courses: [], roles: [], rollRanges: [] }, links: []
};
const statusOf = item => item.archived ? 'Archived' : new Date(item.publishAt) > new Date() ? 'Scheduled' :
  item.expiresAt && new Date(item.expiresAt) <= new Date() ? 'Expired' : 'Published';
const split = value => value.split(',').map(part => part.trim()).filter(Boolean);

export function AnnouncementsWorkspace() {
  const [data, setData] = useState(null);
  const [revision, setRevision] = useState(0);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    adminApi.announcements().then(result => { if (active) { setData(result); setError(''); } })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [revision]);

  function open(item) {
    setActionError('');
    setForm({
      ...item, publishAt: localDate(item.publishAt), expiresAt: localDate(item.expiresAt),
      departmentText: (item.audience.departments || []).join(', '),
      batchText: (item.audience.batches || []).join(', '),
      courseText: (item.audience.courses || []).join(', '),
      rollRanges: Array.isArray(item.audience.rollRanges) ? item.audience.rollRanges : []
    });
  }
  async function save(id, values) {
    setBusy(true);
    setActionError('');
    try {
      await adminApi.saveAnnouncement(id, values);
      setForm(null);
      setRevision(value => value + 1);
    } catch (failure) { setActionError(failure.message); }
    finally { setBusy(false); }
  }
  function updateLink(index, property, value) {
    setForm({ ...form, links: form.links.map((link, position) => position === index ? { ...link, [property]: value } : link) });
  }
  return <section className="pf-access-panel">
    <div className="pf-access-actions"><Button onClick={() => open(blank)}>Create update</Button></div>
    {error && <p role="alert">{error} <Button onClick={() => setRevision(value => value + 1)}>Try again</Button></p>}
    {actionError && !form && <p role="alert">{actionError}</p>}
    {!data && !error && <p role="status">Loading announcements…</p>}
    {data?.items.length === 0 && <EmptyState title="No announcements yet" text="Create an announcement or news item for your campus." />}
    {Boolean(data?.items.length) && <div className="pf-access-table-scroll" tabIndex={0} role="region" aria-label="Announcements table">
      <table className="pf-access-table">
        <thead><tr>{['Title', 'Type', 'Audience', 'Status', 'Publish time', 'Actions'].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{data.items.map(item => <tr key={item.id}>
          <th scope="row">{item.title}{item.pinned && <small>Pinned</small>}{item.edited && <small><EditedBadge createdAt={item.createdAt} updatedAt={item.updatedAt} minimumEditMs={0} /></small>}</th>
          <td>{item.type === 'news' ? 'News' : 'Announcement'}</td>
          <td>{item.audience.everyone ? 'Pan-college (Everyone)' : [
            ...(item.audience.roles || []).map(id => data.roles.find(role => role.id === id)?.name || id),
            ...(item.audience.courses || []),
            ...(item.audience.departments || []),
            ...(item.audience.batches || []),
            ...(item.audience.rollRanges || []).map(r => `${r.from || '*'}-${r.to || '*'}`)
          ].join(', ')}</td>
          <td><Badge>{statusOf(item)}</Badge></td><td>{new Date(item.publishAt).toLocaleString()}</td>
          <td><RowMenu label={`Actions for ${item.title}`} items={[
            { label: 'Edit', onSelect: () => open(item) },
            { label: item.pinned ? 'Unpin' : 'Pin', disabled: busy, onSelect: () => save(item.id, { pinned: !item.pinned }) },
            { label: item.archived ? 'Restore' : 'Archive', disabled: busy, onSelect: () => save(item.id, { archived: !item.archived }) }
          ]} /></td>
        </tr>)}</tbody>
      </table>
    </div>}
    <Modal title={form?.id ? 'Edit campus update' : 'Create campus update'} isOpen={Boolean(form)} onClose={() => setForm(null)} maxWidth={700}>
      {form && <form className="pf-access-form" onSubmit={event => {
        event.preventDefault();
        save(form.id, {
          ...form, publishAt: form.publishAt ? new Date(form.publishAt).toISOString() : '',
          expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : '',
          audience: {
            ...form.audience,
            departments: split(form.departmentText),
            batches: split(form.batchText),
            courses: split(form.courseText),
            rollRanges: (form.rollRanges || []).filter(r => (r.from || '').trim() || (r.to || '').trim())
          }
        });
      }}>
        <label>Title<input className="pf-admin-filter" required maxLength={150} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></label>
        <label>Type<select className="pf-admin-filter" value={form.type} onChange={event => setForm({ ...form, type: event.target.value })}><option value="announcement">Announcement</option><option value="news">News</option></select></label>
        <label>Message<textarea className="pf-admin-filter" required rows={6} maxLength={15000} value={form.body} onChange={event => setForm({ ...form, body: event.target.value })} /></label>
        <fieldset><legend>Audience</legend>
          <label><input type="checkbox" checked={form.audience.everyone} onChange={event => setForm({ ...form, audience: { ...form.audience, everyone: event.target.checked } })} /> Pan-college (Everyone)</label>
          {!form.audience.everyone && <>
            {data?.roles.map(role => <label key={role.id}><input type="checkbox" checked={form.audience.roles.includes(role.id)} onChange={event => setForm({
              ...form, audience: { ...form.audience, roles: event.target.checked ? [...form.audience.roles, role.id] : form.audience.roles.filter(id => id !== role.id) }
            })} /> {role.name}</label>)}
            <label>Courses / Programs (e.g. B.Tech, M.Tech, MBA), comma-separated<input className="pf-admin-filter" value={form.courseText || ''} onChange={event => setForm({ ...form, courseText: event.target.value })} /></label>
            <label>Departments, separated by commas<input className="pf-admin-filter" value={form.departmentText} onChange={event => setForm({ ...form, departmentText: event.target.value })} /></label>
            <label>Batches, separated by commas<input className="pf-admin-filter" value={form.batchText} onChange={event => setForm({ ...form, batchText: event.target.value })} /></label>
            <div style={{ display: 'grid', gap: '8px', marginTop: '6px' }}>
              <strong style={{ fontSize: '0.88rem' }}>Roll number ranges</strong>
              {(form.rollRanges || []).map((range, idx) => <div className="pf-access-filters" key={idx}>
                <label>From roll<input className="pf-admin-filter" placeholder="22051000" value={range.from || ''} onChange={event => setForm({
                  ...form, rollRanges: form.rollRanges.map((r, i) => i === idx ? { ...r, from: event.target.value } : r)
                })} /></label>
                <label>To roll<input className="pf-admin-filter" placeholder="22051999" value={range.to || ''} onChange={event => setForm({
                  ...form, rollRanges: form.rollRanges.map((r, i) => i === idx ? { ...r, to: event.target.value } : r)
                })} /></label>
                <Button variant="secondary" type="button" onClick={() => setForm({
                  ...form, rollRanges: form.rollRanges.filter((_, i) => i !== idx)
                })}>Remove</Button>
              </div>)}
              <div>
                <Button variant="secondary" type="button" disabled={(form.rollRanges || []).length >= 20} onClick={() => setForm({
                  ...form, rollRanges: [...(form.rollRanges || []), { from: '', to: '' }]
                })}>Add roll range</Button>
              </div>
            </div>
          </>}
        </fieldset>
        <label>Publish time (leave blank to publish now)<input className="pf-admin-filter" type="datetime-local" value={form.publishAt} onChange={event => setForm({ ...form, publishAt: event.target.value })} /></label>
        <label>Expiry (optional)<input className="pf-admin-filter" type="datetime-local" value={form.expiresAt} onChange={event => setForm({ ...form, expiresAt: event.target.value })} /></label>
        <label><input type="checkbox" checked={form.pinned} onChange={event => setForm({ ...form, pinned: event.target.checked })} /> Pin this update</label>
        <fieldset><legend>Links</legend>
          {form.links.map((link, index) => <div className="pf-access-filters" key={index}>
            <label>Label<input className="pf-admin-filter" value={link.label} onChange={event => updateLink(index, 'label', event.target.value)} /></label>
            <label>URL<input className="pf-admin-filter" type="url" required value={link.url} onChange={event => updateLink(index, 'url', event.target.value)} /></label>
            <Button variant="secondary" type="button" onClick={() => setForm({ ...form, links: form.links.filter((_, position) => position !== index) })}>Remove link</Button>
          </div>)}
          <Button variant="secondary" type="button" disabled={form.links.length >= 10} onClick={() => setForm({ ...form, links: [...form.links, { label: '', url: '' }] })}>Add link</Button>
        </fieldset>
        {actionError && <p role="alert">{actionError}</p>}
        <Button type="submit" loading={busy}>{form.id ? 'Save changes' : form.publishAt ? 'Save update' : 'Publish'}</Button>
      </form>}
    </Modal>
  </section>;
}
