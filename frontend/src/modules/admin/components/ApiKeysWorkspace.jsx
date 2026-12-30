import React, { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { apiUrl } from '../../../app/services/apiClient';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { EmptyState } from '../../../components/ui/EmptyState';
import { AdminModal as Modal } from './AdminDialogs';
import { adminApi } from '../adminApi';

const date = value => value ? new Date(value).toLocaleString() : 'Never';

export function ApiKeysWorkspace({ openDocs }) {
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [docs, setDocs] = useState(null);
  const [error, setError] = useState('');
  const [form, setForm] = useState(null);
  const [revoke, setRevoke] = useState(null);
  const [secret, setSecret] = useState('');
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      Promise.all([adminApi.personalKeys(search), adminApi.apiKeyDocs()]).then(([result, documentation]) => {
        if (active) { setData(result); setDocs(documentation); setError(''); }
      }).catch(failure => { if (active) setError(failure.message); });
    }, 160);
    return () => { active = false; clearTimeout(timer); };
  }, [search, revision]);

  async function run(action) {
    setSaving(true);
    setActionError('');
    try { await action(); setRevision(value => value + 1); }
    catch (failure) { setActionError(failure.message); }
    finally { setSaving(false); }
  }

  function add() {
    setForm({ name: '', expiresAt: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), scopes: [] });
    setActionError('');
  }

  async function copy() {
    try { await window.navigator.clipboard.writeText(secret); setCopied(true); }
    catch { setActionError('Copy the key from the field before closing this dialog.'); }
  }

  return <section className="pf-access-panel">
    <div className="pf-access-actions">
      <Button icon={KeyRound} onClick={add} disabled={!docs?.scopes.length}>Add API key</Button>
      <Button variant="secondary" onClick={openDocs}>API documentation</Button>
      {data && <span>{data.total} {data.total === 1 ? 'key' : 'keys'}</span>}
    </div>
    <label className="pf-access-search">Search API keys<input className="pf-admin-filter" type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
    {error ? <p role="alert">{error} <Button onClick={() => setRevision(value => value + 1)}>Try again</Button></p> : !data ? <p role="status">Loading keys…</p> :
      !data.keys.length ? <EmptyState icon={KeyRound} title={search ? 'No matching keys' : 'No API keys yet'} text={search ? 'Try a different name.' : 'Add a key to connect tools to your Pathfolio account.'} /> :
        <div className="pf-access-table-scroll" tabIndex={0} role="region" aria-label="API keys table"><table className="pf-access-table">
          <thead><tr>{['Name', 'Scopes', 'Status', 'Expires', 'Last used', 'Actions'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{data.keys.map(key => <tr key={key.id}>
            <th scope="row">{key.name}<small>{key.prefix}…</small></th>
            <td className="pf-key-scopes">{key.scopes.map(scope => <Badge size="sm" key={scope}>{scope}</Badge>)}</td>
            <td>{key.revokedAt ? 'Revoked' : new Date(key.expiresAt) <= new Date() ? 'Expired' : 'Active'}</td>
            <td>{date(key.expiresAt)}</td><td>{date(key.lastUsedAt)}</td>
            <td>{!key.revokedAt && <Button variant="secondary" onClick={() => { setActionError(''); setRevoke(key); }}>Revoke</Button>}</td>
          </tr>)}</tbody>
        </table></div>}
    <Modal isOpen={Boolean(form)} title="Add API key" onClose={() => setForm(null)}>
      {form && <form className="pf-access-form" onSubmit={event => {
        event.preventDefault();
        run(async () => {
          const result = await adminApi.createPersonalKey({ ...form, expiresAt: new Date(`${form.expiresAt}T23:59:59`).toISOString() });
          setCopied(false); setSecret(result.token); setForm(null);
        });
      }}>
        <label>Name<input className="pf-admin-filter" value={form.name} required maxLength={100} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        <label>Expiry date<input className="pf-admin-filter" type="date" required value={form.expiresAt} onChange={event => setForm({ ...form, expiresAt: event.target.value })} /></label>
        <fieldset><legend>Scopes</legend>
          {docs.scopes.map(scope => <label key={scope}><input type="checkbox" checked={form.scopes.includes(scope)}
            onChange={event => setForm({ ...form, scopes: event.target.checked ? [...form.scopes, scope] : form.scopes.filter(id => id !== scope) })} /> {scope}</label>)}
        </fieldset>
        <button type="button" className="pf-access-link" onClick={openDocs}>API documentation</button>
        {actionError && <p role="alert">{actionError}</p>}
        <Button type="submit" loading={saving} disabled={!form.scopes.length}>Create key</Button>
      </form>}
    </Modal>
    <Modal isOpen={Boolean(secret)} title="Copy your API key" onClose={() => { setSecret(''); setActionError(''); }}
      footer={<Button onClick={copy}>{copied ? 'Copied' : 'Copy key'}</Button>}>
      <p>This is the only time the full key is shown. Store it in a secure location.</p>
      <label className="pf-access-search">API key<input className="pf-admin-filter" readOnly value={secret} onFocus={event => event.target.select()} /></label>
      {actionError && <p role="alert">{actionError}</p>}
    </Modal>
    <Modal isOpen={Boolean(revoke)} title={`Revoke ${revoke?.name || 'API key'}?`} onClose={() => setRevoke(null)}
      footer={<Button variant="danger" loading={saving} onClick={() => run(async () => { await adminApi.revokePersonalKey(revoke.id); setRevoke(null); })}>Revoke key</Button>}>
      <p>Requests using this key will stop working immediately.</p>{actionError && <p role="alert">{actionError}</p>}
    </Modal>
  </section>;
}

export function ApiKeyDocumentation({ back }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    adminApi.apiKeyDocs().then(result => { if (active) { setData(result); setError(''); } })
      .catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [revision]);

  return <section className="pf-access-panel pf-key-docs">
    <div className="pf-access-actions"><Button variant="secondary" onClick={back}>Back to API keys</Button></div>
    <h2>API documentation</h2>
    <p>Send your personal API key in the <code>Authorization: Bearer</code> header. Each call applies the key’s scopes and your current permissions.</p>
    {error && <p role="alert">{error} <Button onClick={() => setRevision(value => value + 1)}>Try again</Button></p>}
    {!data && !error && <p role="status">Loading documentation…</p>}
    {data && <>
      <h3>Errors and rate limits</h3>
      <p>Each key can make {data.limit.requests} requests per {data.limit.windowSeconds} seconds. Responses include <code>RateLimit-Limit</code>, <code>RateLimit-Remaining</code> and <code>RateLimit-Reset</code>. After a 429 response, wait the number of seconds in <code>Retry-After</code>.</p>
      <dl><dt>401</dt><dd>Invalid, expired or revoked key.</dd><dt>403</dt><dd>Blocked account, missing scope or an endpoint outside the personal API.</dd><dt>429</dt><dd>Rate limit reached.</dd><dt>503</dt><dd>Service temporarily unavailable. Retry shortly.</dd></dl>
      <p>Errors use this JSON shape.</p><pre>{JSON.stringify({ success: false, message: 'Invalid, revoked, or expired API key.' }, null, 2)}</pre>
      {data.endpoints.map(endpoint => {
        const url = new URL(apiUrl(endpoint.path), window.location.origin);
        return <article className="pf-change-request" key={`${endpoint.method} ${endpoint.path}`}>
          <h3>{endpoint.title}</h3>
          <p><code>{endpoint.method} {endpoint.path}</code> · Scope <code>{endpoint.scope}</code></p>
          <p>{endpoint.parameters.length ? endpoint.parameters.join(', ') : 'No request parameters.'}</p>
          <h4>Example request</h4><pre>{`curl -H "Authorization: Bearer $PATHFOLIO_PERSONAL_API_KEY" "${url}"`}</pre>
          <h4>Example response</h4><pre>{JSON.stringify(endpoint.sample, null, 2)}</pre>
        </article>;
      })}
    </>}
  </section>;
}
