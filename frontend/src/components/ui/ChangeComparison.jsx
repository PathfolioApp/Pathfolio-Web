import React from 'react';

export const sectionLabels = {
  personal: 'Personal information', academic: 'Academic record', social: 'Social profiles',
  interests: 'Hobbies and passions', familyContext: 'Family context', achievements: 'Achievements',
  internships: 'Internships', projects: 'Projects'
};

export function ChangeComparison({ request }) {
  const label = path => path.map(field => typeof field === 'string' ? sectionLabels[field] || field : 'Entry').join(' / ');
  const render = entry => !entry.exists ? 'None' : typeof entry.value === 'string' ? entry.value || 'Empty' : JSON.stringify(entry.value, null, 2);
  return <div className="pf-change-comparison">
    {request.changes.map((change, index) => <div key={index}>
      <strong>{label(change.path)}</strong>
      <div className="pf-change-values"><div><b>Previous</b><pre>{render(change.before)}</pre></div><div><b>Proposed</b><pre>{render(change.after)}</pre></div></div>
    </div>)}
  </div>;
}
