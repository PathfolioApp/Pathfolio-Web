import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, Pin } from 'lucide-react';
import { apiHeaders, apiUrl } from '../../../app/services/apiClient';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EditedBadge } from '../../../components/ui/EditedBadge';
import { EmptyState } from '../../../components/ui/EmptyState';
import './Announcements.css';

export const AnnouncementsContext = createContext(null);

async function request(path, options) {
  const response = await fetch(apiUrl('/api/announcements' + path), { credentials: 'include', headers: apiHeaders(), ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'Unable to load announcements.');
  return data;
}

export function useAnnouncementsFeed(enabled) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    async function refresh() {
      try {
        const result = await request('');
        if (active) { setData(result); setError(''); }
      } catch (failure) { if (active) setError(failure.message); }
    }
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener('focus', refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [enabled, revision]);
  async function markRead(id) {
    await request(`/${id}/read`, { method: 'PATCH' });
    setData(old => {
      if (!old?.items.some(item => item.id === id && !item.read)) return old;
      return { ...old, items: old.items.map(item => item.id === id ? { ...item, read: true } : item), unreadCount: old.unreadCount - 1 };
    });
    setRevision(value => value + 1);
  }
  return { data: enabled ? data : null, error, markRead, retry: () => setRevision(value => value + 1) };
}

function SafeLink({ link }) {
  try {
    const url = new URL(link.url);
    if (['http:', 'https:'].includes(url.protocol)) return <a href={url.href} target="_blank" rel="noopener noreferrer">{link.label}</a>;
  } catch { /* malformed historical link */ }
  return null;
}

export function AnnouncementsPage() {
  const feed = useContext(AnnouncementsContext);
  const { hash } = useLocation();
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  async function markRead(id) {
    setError('');
    setBusy(id);
    try { await feed.markRead(id); }
    catch (failure) { setError(failure.message); }
    finally { setBusy(''); }
  }
  useEffect(() => {
    if (hash.startsWith('#update-') && feed?.data) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [hash, feed?.data]);
  const items = (feed?.data?.items || []).filter(item => !filter || item.type === filter);
  return <div className="pf-announcements">
    <header><h1>Announcements</h1><p>Campus announcements and news.</p></header>
    <nav className="pf-announcement-filters" aria-label="Updates">
      {[['', 'All updates'], ['announcement', 'Announcements'], ['news', 'News']].map(([id, label]) =>
        <Button key={id} variant="secondary" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</Button>)}
    </nav>
    {error && <p role="alert">{error}</p>}
    {feed?.error && <p role="alert">{feed.error} <Button onClick={feed.retry}>Try again</Button></p>}
    {!feed?.data && !feed?.error && <p role="status">Loading campus updates…</p>}
    {!!feed?.data && !items.length && <EmptyState icon={Bell} title="No updates yet" />}
    {items.map(item => <article key={item.id} id={`update-${item.id}`} className="pf-announcement">
      <div className="pf-announcement-meta">
        <Badge size="sm">{item.type === 'news' ? 'News' : 'Announcement'}</Badge>
        {item.pinned && <span><Pin size={14} /> Pinned</span>}
        {!item.read && <Badge size="sm" variant="success">Unread</Badge>}
        <time dateTime={item.publishAt}>{new Date(item.publishAt).toLocaleDateString()}</time>
        {item.edited && <EditedBadge createdAt={item.createdAt} updatedAt={item.updatedAt} minimumEditMs={0} />}
      </div>
      <h2>{item.title}</h2><p className="pf-announcement-body">{item.body}</p>
      {!!item.links.length && <ul>{item.links.map(link => <li key={link.url}><SafeLink link={link} /></li>)}</ul>}
      {!item.read && <Button variant="secondary" loading={busy === item.id} onClick={() => markRead(item.id)}>Mark as read</Button>}
    </article>)}
  </div>;
}

export function AnnouncementsPreview() {
  const feed = useContext(AnnouncementsContext);
  if (!feed?.data?.items.length) return null;
  const latest = [...feed.data.items].sort((a, b) => b.publishAt.localeCompare(a.publishAt)).slice(0, 2);
  return <section className="pf-dash-card pf-announcement-preview" aria-labelledby="dashboard-announcement-title">
    <div className="pf-dash-section-heading"><h2 id="dashboard-announcement-title">Campus updates</h2><Link to="/announcements">View all</Link></div>
    {latest.map(item => <Link key={item.id} to={`/announcements#update-${item.id}`}>
      <strong>{item.title}</strong><small>{item.type === 'news' ? 'News' : 'Announcement'} · {new Date(item.publishAt).toLocaleDateString()}</small>
    </Link>)}
  </section>;
}
