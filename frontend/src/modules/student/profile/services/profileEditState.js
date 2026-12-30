import { createContext, useEffect, useState } from 'react';
import { profileApi } from './profileApi';

export const ProfileEditPolicy = createContext(null);

export function useProfileEditState() {
  const [state, setState] = useState(null);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    profileApi.editState().then(data => {
      if (active) { setState(data); setError(''); }
    }).catch(failure => { if (active) setError(failure.message); });
    return () => { active = false; };
  }, [revision]);
  useEffect(() => {
    const update = () => setRevision(value => value + 1);
    window.addEventListener('pathfolio:profile-change', update);
    return () => window.removeEventListener('pathfolio:profile-change', update);
  }, []);
  return { state, error, reload: () => setRevision(value => value + 1) };
}

export function editSectionFor(id) {
  if (['schooling', 'semesters', 'eligibility', 'academic'].includes(id)) return 'academic';
  if (id === 'internships-section') return 'internships';
  if (id === 'projects-section') return 'projects';
  return id || 'familyContext';
}
