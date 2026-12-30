import React, { useState } from 'react';

export function PermissionGroups({ catalogue, label = 'Permissions', activeCount, children, groupAction }) {
  const [search, setSearch] = useState('');
  const [group, setGroup] = useState('');
  const term = search.trim().toLowerCase();
  const groups = [...new Set(catalogue.map(item => item.group))];
  return <section className="pf-permission-groups" aria-label={label}>
    <div className="pf-permission-groups__filters">
      <label>Search permissions<input className="pf-admin-filter" type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
      <label>Permission group<select className="pf-admin-filter" value={group} onChange={event => setGroup(event.target.value)}>
        <option value="">All groups</option>
        {groups.map(name => <option key={name}>{name}</option>)}
      </select></label>
      <output>{activeCount}</output>
    </div>
    {groups.filter(name => !group || name === group).map(name => {
      const items = catalogue.filter(item => item.group === name && `${item.label} ${item.id}`.toLowerCase().includes(term));
      if (!items.length) return null;
      return <fieldset key={name}>
        <legend>{name}</legend>
        {groupAction?.(name, items)}
        {items.map(item => <div className="pf-permission-groups__item" key={item.id}>{children(item)}</div>)}
      </fieldset>;
    })}
    {term && !catalogue.some(item => (!group || group === item.group) && `${item.label} ${item.id}`.toLowerCase().includes(term)) &&
      <p role="status">No permissions match your search.</p>}
  </section>;
}
