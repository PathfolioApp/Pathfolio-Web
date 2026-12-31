import React, { createContext, useContext, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Bell, MessageCircle, Pin, Send, Trash2 } from 'lucide-react';
import { apiHeaders, apiUrl } from '../../../app/services/apiClient';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EditedBadge } from '../../../components/ui/EditedBadge';
import { EmptyState } from '../../../components/ui/EmptyState';
import './Announcements.css';

export const ALLOWED_REACTIONS = ['👍', '🎉', '❤️', '🔥', '👏'];
export const AnnouncementsContext = createContext(null);

async function request(path, options = {}) {
  const headers = { ...apiHeaders(), ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers };
  const response = await fetch(apiUrl('/api/announcements' + path), { credentials: 'include', ...options, headers });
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
      return { ...old, items: old.items.map(item => item.id === id ? { ...item, read: true } : item), unreadCount: Math.max(0, old.unreadCount - 1) };
    });
    setRevision(value => value + 1);
  }
  async function toggleReaction(id, emoji) {
    const result = await request(`/${id}/reactions`, { method: 'POST', body: JSON.stringify({ emoji }) });
    setData(old => old ? {
      ...old,
      items: old.items.map(item => item.id === id
        ? { ...item, reactionCounts: result.reactionCounts, myReactions: result.myReactions }
        : item)
    } : old);
  }
  function updateCommentCount(id, delta) {
    setData(old => old ? {
      ...old,
      items: old.items.map(item => item.id === id
        ? { ...item, commentCount: Math.max(0, (item.commentCount || 0) + delta) }
        : item)
    } : old);
  }
  return {
    data: enabled ? data : null,
    error,
    markRead,
    toggleReaction,
    updateCommentCount,
    retry: () => setRevision(value => value + 1)
  };
}

function SafeLink({ link }) {
  try {
    const url = new URL(link.url);
    if (['http:', 'https:'].includes(url.protocol)) return <a href={url.href} target="_blank" rel="noopener noreferrer">{link.label}</a>;
  } catch { /* malformed historical link */ }
  return null;
}

function CommentsSection({ item, onCountChange }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function toggleOpen() {
    const next = !open;
    setOpen(next);
    if (next && !comments.length) {
      setLoading(true);
      setErr('');
      try {
        const res = await request(`/${item.id}/comments`);
        setComments(res.comments || []);
      } catch (e) { setErr(e.message); }
      finally { setLoading(false); }
    }
  }

  async function submitComment(e) {
    e.preventDefault();
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    setErr('');
    try {
      const res = await request(`/${item.id}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
      setComments(prev => [...prev, res.comment]);
      setText('');
      onCountChange(1);
    } catch (e2) { setErr(e2.message); }
    finally { setBusy(false); }
  }

  async function removeComment(commentId) {
    setErr('');
    try {
      await request(`/${item.id}/comments/${commentId}`, { method: 'DELETE' });
      setComments(prev => prev.filter(c => c.id !== commentId));
      onCountChange(-1);
    } catch (e) { setErr(e.message); }
  }

  return <div className="pf-announcement-comments">
    <button type="button" className="pf-comment-toggle" onClick={toggleOpen} aria-expanded={open}>
      <MessageCircle size={15} />
      <span>{item.commentCount ? `${item.commentCount} ${item.commentCount === 1 ? 'comment' : 'comments'}` : 'Add comment'}</span>
    </button>
    {open && <div className="pf-comments-panel">
      {err && <p role="alert" className="pf-comment-error">{err}</p>}
      {loading && <p className="pf-comment-muted">Loading comments...</p>}
      {!loading && !comments.length && <p className="pf-comment-muted">No comments yet. Start the conversation.</p>}
      <div className="pf-comment-list">
        {comments.map(c => <div key={c.id} className="pf-comment-item">
          <div className="pf-comment-head">
            <strong>{c.authorName}</strong>
            <small>{new Date(c.createdAt).toLocaleDateString()}</small>
            {c.canDelete && <button type="button" className="pf-comment-del" aria-label="Delete comment" onClick={() => removeComment(c.id)}><Trash2 size={13} /></button>}
          </div>
          <p>{c.body}</p>
        </div>)}
      </div>
      <form className="pf-comment-form" onSubmit={submitComment}>
        <input
          type="text"
          maxLength={500}
          placeholder="Write a comment..."
          aria-label="Write a comment"
          value={text}
          onChange={e => setText(e.target.value)}
        />
        <Button type="submit" variant="secondary" loading={busy} disabled={!text.trim()}><Send size={14} /></Button>
      </form>
    </div>}
  </div>;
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
  async function react(id, emoji) {
    setError('');
    try { await feed.toggleReaction(id, emoji); }
    catch (failure) { setError(failure.message); }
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
    {!feed?.data && !feed?.error && <p role="status">Loading campus updates...</p>}
    {!!feed?.data && !items.length && <EmptyState icon={Bell} title="No updates yet" />}
    {items.map(item => {
      const counts = item.reactionCounts || {};
      const mine = item.myReactions || [];
      const emojis = item.allowedReactions || ALLOWED_REACTIONS;
      return <article key={item.id} id={`update-${item.id}`} className="pf-announcement">
        <div className="pf-announcement-meta">
          <Badge size="sm">{item.type === 'news' ? 'News' : 'Announcement'}</Badge>
          {item.pinned && <span><Pin size={14} /> Pinned</span>}
          {!item.read && <Badge size="sm" variant="success">Unread</Badge>}
          <time dateTime={item.publishAt}>{new Date(item.publishAt).toLocaleDateString()}</time>
          {item.edited && <EditedBadge createdAt={item.createdAt} updatedAt={item.updatedAt} minimumEditMs={0} />}
        </div>
        <h2>{item.title}</h2><p className="pf-announcement-body">{item.body}</p>
        {!!item.links.length && <ul>{item.links.map(link => <li key={link.url}><SafeLink link={link} /></li>)}</ul>}
        <div className="pf-announcement-reactions" role="group" aria-label="Reactions">
          {emojis.map(emoji => {
            const active = mine.includes(emoji);
            const count = counts[emoji] || 0;
            return <button
              key={emoji}
              type="button"
              className={`pf-react-pill${active ? ' active' : ''}`}
              aria-pressed={active}
              onClick={() => react(item.id, emoji)}
            >
              <span>{emoji}</span>
              {count > 0 && <small>{count}</small>}
            </button>;
          })}
          {!item.read && <Button variant="secondary" loading={busy === item.id} onClick={() => markRead(item.id)}>Mark as read</Button>}
        </div>
        <CommentsSection item={item} onCountChange={delta => feed.updateCommentCount(item.id, delta)} />
      </article>;
    })}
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
