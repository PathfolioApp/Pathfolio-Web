import { PermissionGroups } from './PermissionGroups';
import { StudentRecord } from './StudentRecord';
import { can } from '../../../app/config/roles';
import { useAuth } from '../../../app/providers/AuthProvider';
import React, { useEffect, useState } from 'react';
import { Eye, UserRound, Ban, CheckCircle2, Trash2, Mail, UserPlus } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { AdminModal as Modal } from './AdminDialogs';
import { RowMenu } from '../../../components/ui/DataRow';
import { Badge, StatusBadge } from '../../../components/ui/Badge';
import { EmptyState } from '../../../components/ui/EmptyState';
import { adminApi } from '../adminApi';
import { FilePicker, downloadCsvFile, parseCsv, safeHref } from '../utils/adminHelpers';

export const editModes = { open: 'Open editing', approval: 'Approval required', locked: 'Locked' };
const date = value => value ? new Date(value).toLocaleDateString() : 'Never';
const initialFilters = { search: '', role: '', status: '', verified: '', mode: '', department: '', batch: '', sort: 'name', page: 1 };
const accountFields = [
  ['fullName', 'Full name'], ['email', 'Email', 'email'], ['password', 'Temporary password', 'password'],
  ['department', 'Department'], ['batchYear', 'Batch'], ['rollNumber', 'Roll number']
];

export function UserWorkspace({ catalogue, onSectionRule }) {
  const { student } = useAuth();
  const [record, setRecord] = useState(null);
  const [filters, setFilters] = useState(initialFilters);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [bulk, setBulk] = useState('');
  const [bulkValue, setBulkValue] = useState('');
  const [assignable, setAssignable] = useState([]);
  const [accountForm, setAccountForm] = useState(null);
  const [overrides, setOverrides] = useState(null);
  const [importOpen, setImportOpen] = useState(false);

  const mayCreate = can(student, 'user.create');
  const mayUpdate = can(student, 'user.update');
  const mayBlock = can(student, 'user.block');
  const mayDelete = can(student, 'user.delete');
  const maySetMode = can(student, 'profile.lock.manage');
  const mayOverride = mayUpdate && can(student, 'role.manage');
  const mayAssign = mayCreate || mayUpdate;
  const adminId = student.id;
  const reload = () => setRevision(value => value + 1);
  const updateFilter = (key, value) => {
    setSelected([]);
    setFilters(old => ({ ...old, [key]: value, page: key === 'page' ? value : 1 }));
  };

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setLoadError('');
      try {
        const data = await adminApi.usersPage(filters);
        if (active) {
          setResult(data);
          if (!data.users.length && data.page > 1 && data.total) setFilters(old => ({ ...old, page: Math.ceil(data.total / data.limit) }));
        }
      } catch (error) {
        if (active) setLoadError(error.message);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);
    return () => { active = false; clearTimeout(timer); };
  }, [filters, revision]);

  useEffect(() => {
    if (!mayAssign) return;
    let active = true;
    adminApi.assignableRoles().then(({ roles }) => { if (active) setAssignable(roles); })
      .catch(() => { if (active) setAssignable([]); });
    return () => { active = false; };
  }, [mayAssign, revision]);

  const [viewingUser, setViewingUser] = useState(null);
  const [viewingDetail, setViewingDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [confirmingBlock, setConfirmingBlock] = useState(null);
  const [confirmingDelete, setConfirmingDelete] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionMessage, setActionMessage] = useState('');

  const openDetails = async user => {
    setViewingUser(user);
    setViewingDetail(null);
    setDetailError('');
    setDetailLoading(true);
    try {
      const data = await adminApi.userDetail(user.id);
      setViewingDetail(data.user || null);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const runAction = async action => {
    setActionError(''); setActionMessage(''); setSaving(true);
    try { await action(); } catch (err) { setActionError(err.message); }
    finally { setSaving(false); setConfirmingBlock(null); setConfirmingDelete(null); setViewingUser(null); }
  };

  const toggleBlock = user => runAction(async () => {
    await adminApi.setUserBlocked(user.id, !user.blocked);
    setActionMessage(user.blocked ? `${user.fullName} can sign in again.` : `${user.fullName} has been blocked from the platform.`);
    await reload();
  });

  const removeUser = user => runAction(async () => {
    await adminApi.deleteUser(user.id);
    setActionMessage(`${user.fullName}'s account has been permanently deleted.`);
    await reload();
  });

  const openBulk = (action, id) => {
    if (id) setSelected([id]);
    setBulk(action);
    setBulkValue('');
  };
  const runBulk = () => runAction(async () => {
    const response = await adminApi.bulkUsers({ ids: selected, action: bulk, role: bulkValue, mode: bulkValue === 'inherit' ? null : bulkValue });
    setActionMessage(`${response.succeeded} updated.`);
    if (response.failures.length) setActionError(response.failures.map(({ id, message }) =>
      `${result?.users.find(user => user.id === id)?.fullName || id}: ${message}`).join(' '));
    setBulk('');
    setSelected([]);
    reload();
  });
  const addUser = () => runAction(async () => {
    await adminApi.createUser(accountForm);
    setAccountForm(null);
    reload();
  });
  const exportUsers = () => runAction(async () => downloadCsvFile('pathfolio-users.csv', await adminApi.exportUsers(filters)));
  const openOverrides = user => runAction(async () => {
    const { overrides: choices } = await adminApi.overrides(user.id);
    setOverrides({ ...choices, id: user.id, name: user.fullName });
  });
  const saveOverrides = () => runAction(async () => {
    await adminApi.saveOverrides(overrides.id, { grant: overrides.grant, deny: overrides.deny });
    setOverrides(null);
    setActionMessage('Permission overrides saved.');
  });
  const toggleSelected = id => setSelected(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
  const visibleUsers = result?.users || [];
  const roleOptions = assignable.map(role => <option key={role.id} value={role.id}>{role.name}</option>);
  const select = (name, label, choices) => (
    <label>{label}<select className="pf-admin-filter" value={filters[name]} onChange={event => updateFilter(name, event.target.value)}>
      {choices.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </select></label>
  );
  return (
    <>
      {actionError && <div className="pf-admin-error" role="alert">{actionError}</div>}
      {actionMessage && <div className="pf-admin-success" role="status">{actionMessage}</div>}
      <section className="pf-access-panel">
        <div className="pf-access-actions">
          {mayCreate && <Button icon={UserPlus} onClick={() => setAccountForm({ role: assignable.find(role => role.id === 'student')?.id || assignable[0]?.id || '' })}>Add user</Button>}
          {mayCreate && <Button variant="secondary" onClick={() => setImportOpen(true)}>Import CSV</Button>}
          <Button variant="secondary" onClick={exportUsers}>Export CSV</Button>
        </div>
        <label className="pf-access-search">Search users<input className="pf-admin-filter" type="search" placeholder="Name, email, roll number or role" value={filters.search} onChange={event => updateFilter('search', event.target.value)} /></label>
        <div className="pf-access-filters">
          {select('role', 'Role', [['', 'All roles'], ...(result?.roles || []).map(role => [role.id, role.name])])}
          {select('status', 'Status', [['', 'Any status'], ['active', 'Active'], ['blocked', 'Blocked']])}
          {select('verified', 'Email verification', [['', 'Any'], ['yes', 'Verified'], ['no', 'Unverified']])}
          {select('mode', 'Edit mode', [['', 'Any mode'], ...Object.entries(editModes)])}
          {[['department', 'Department'], ['batch', 'Batch']].map(([key, label]) =>
            <label key={key}>{label}<input className="pf-admin-filter" value={filters[key]} onChange={event => updateFilter(key, event.target.value)} /></label>)}
          {select('sort', 'Sort by', [['name', 'Name'], ['newest', 'Newest'], ['seen', 'Last seen']])}
        </div>
        {!!selected.length && <div className="pf-access-actions" aria-label="Bulk actions">
          <span>{selected.length} selected</span>
          {mayUpdate && <Button variant="secondary" onClick={() => openBulk('role')}>Change role</Button>}
          {maySetMode && <Button variant="secondary" onClick={() => openBulk('editMode')}>Set edit mode</Button>}
          {mayBlock && <><Button variant="secondary" onClick={() => openBulk('block')}>Block</Button><Button variant="secondary" onClick={() => openBulk('unblock')}>Unblock</Button></>}
        </div>}
        {loading ? <p role="status">Loading users...</p> : loadError ? <div role="alert">{loadError} <Button onClick={reload}>Try again</Button></div> : !visibleUsers.length ? (
          <EmptyState icon={UserRound} title="No users found" text="Adjust the filters or add a user." />
        ) : <div className="pf-access-table-scroll" tabIndex={0} role="region" aria-label="Users table">
          <table className="pf-access-table">
            <thead><tr><th scope="col"><input type="checkbox" aria-label="Select all users on this page" checked={visibleUsers.every(user => selected.includes(user.id))} onChange={() => setSelected(visibleUsers.every(user => selected.includes(user.id)) ? [] : visibleUsers.map(user => user.id))} /></th>
              {['User', 'Role', 'Status', 'Edit mode', 'Department / batch', 'Last seen', 'Created', 'Actions'].map(label => <th key={label} scope="col">{label}</th>)}
            </tr></thead>
            <tbody>{visibleUsers.map(user => {
              const manageable = user.id !== adminId && (user.role !== 'admin' || student.isAdmin);
              return <tr key={user.id}>
                <td><input type="checkbox" aria-label={`Select ${user.fullName}`} checked={selected.includes(user.id)} onChange={() => toggleSelected(user.id)} /></td>
                <th scope="row"><div className="pf-access-person">
                  {user.avatarUrl ? <img className="pf-admin-user-avatar" src={user.avatarUrl} alt="" /> : <span className="pf-admin-user-avatar pf-admin-user-avatar--fallback"><UserRound size={16} /></span>}
                  <div><button className="pf-access-link" type="button" onClick={() => openDetails(user)}>{user.fullName}</button><small>{user.email}</small></div>
                </div></th>
                <td><Badge size="sm"><span className="pf-access-dot" style={{ backgroundColor: user.roleColor }} />{user.roleName}</Badge></td>
                <td><span className={`pf-access-dot ${user.blocked ? 'is-blocked' : 'is-active'}`} />{user.blocked ? 'Blocked' : 'Active'}<small>{user.emailVerified ? 'Verified email' : 'Unverified email'}</small></td>
                <td>{editModes[user.editMode]}</td><td>{user.department || 'Unspecified'}<small>{user.batchYear}</small></td>
                <td>{date(user.lastSeenAt)}{user.lastSeenIp && <small>{user.lastSeenIp}</small>}</td><td>{date(user.createdAt)}</td>
                <td><RowMenu label={`Actions for ${user.fullName}`} items={[
                  { label: 'Details', icon: Eye, onSelect: () => openDetails(user) },
                  ...(manageable && mayUpdate ? [{ label: 'Change role', onSelect: () => openBulk('role', user.id) }] : []),
                  ...(maySetMode ? [
                    { label: 'Set edit mode', onSelect: () => openBulk('editMode', user.id) },
                    { label: 'Set section rule', onSelect: () => onSectionRule(user.id) }
                  ] : []),
                  ...(manageable && user.role !== 'admin' && mayOverride ? [{ label: 'Permission overrides', onSelect: () => openOverrides(user) }] : []),
                  ...(manageable && mayBlock ? [{ label: user.blocked ? 'Unblock' : 'Block', icon: user.blocked ? CheckCircle2 : Ban, onSelect: () => setConfirmingBlock(user) }] : []),
                  ...(manageable && mayDelete ? [{ label: 'Delete', icon: Trash2, onSelect: () => setConfirmingDelete(user), danger: true }] : [])
                ]} /></td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
        {!!result?.total && <nav className="pf-access-actions" aria-label="User pages">
          <Button variant="secondary" disabled={filters.page <= 1} onClick={() => updateFilter('page', filters.page - 1)}>Previous</Button>
          <span>Page {result.page} of {Math.ceil(result.total / result.limit)} · {result.total} users</span>
          <Button variant="secondary" disabled={filters.page * result.limit >= result.total} onClick={() => updateFilter('page', filters.page + 1)}>Next</Button>
        </nav>}
      </section>

      <UserImportModal open={importOpen} onClose={() => setImportOpen(false)} saving={saving} reload={reload} />
      <Modal isOpen={Boolean(accountForm)} title="Add user" onClose={() => setAccountForm(null)}>
        {accountForm && <form className="pf-access-form" onSubmit={event => { event.preventDefault(); addUser(); }}>
          {accountFields.map(([key, label, type]) => <label key={key}>{label}<input className="pf-admin-filter" type={type || 'text'} required={['fullName', 'email', 'password'].includes(key)} minLength={key === 'password' ? 8 : undefined}
            value={accountForm[key] || ''} onChange={event => setAccountForm({ ...accountForm, [key]: event.target.value })} /></label>)}
          <label>Role<select className="pf-admin-filter" value={accountForm.role} required onChange={event => setAccountForm({ ...accountForm, role: event.target.value })}><option value="">Choose a role</option>{roleOptions}</select></label>
          {actionError && <p role="alert">{actionError}</p>}
          <Button type="submit" loading={saving}>Create account</Button>
        </form>}
      </Modal>
      <Modal isOpen={Boolean(bulk)} title={`Update ${selected.length} selected account${selected.length === 1 ? '' : 's'}`} onClose={() => setBulk('')}
        footer={<Button loading={saving} disabled={['role', 'editMode'].includes(bulk) && !bulkValue} onClick={runBulk}>Apply</Button>}>
        {bulk === 'role' ? <label>Role<select className="pf-admin-filter" value={bulkValue} onChange={event => setBulkValue(event.target.value)}><option value="">Choose a role</option>{roleOptions}</select></label>
          : bulk === 'editMode' ? <label>Edit mode<select className="pf-admin-filter" value={bulkValue} onChange={event => setBulkValue(event.target.value)}><option value="">Choose a mode</option><option value="inherit">Use inherited rules</option>{Object.entries(editModes).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
            : <p>{bulk === 'block' ? 'Selected users will be signed out.' : 'Selected users will regain access.'}</p>}
      </Modal>
      <Modal isOpen={Boolean(overrides)} title={`Permission overrides for ${overrides?.name || ''}`} onClose={() => setOverrides(null)}
        footer={<Button loading={saving} onClick={saveOverrides}>Save overrides</Button>}>
        {overrides && <div className="pf-access-form">
          <p>A deny takes precedence over a grant.</p>
          <PermissionGroups catalogue={catalogue.filter(item => can(student, item.id))}
            activeCount={`${overrides.grant.length} granted · ${overrides.deny.length} denied`}>
            {item => <label><span>{item.label}<small>{item.id}</small></span><select className="pf-admin-filter" value={overrides.deny.includes(item.id) ? 'deny' : overrides.grant.includes(item.id) ? 'grant' : ''}
              onChange={event => {
                const value = event.target.value;
                setOverrides(old => ({ ...old, grant: value === 'grant' ? [...old.grant, item.id] : old.grant.filter(id => id !== item.id), deny: value === 'deny' ? [...old.deny, item.id] : old.deny.filter(id => id !== item.id) }));
              }}><option value="">Inherit from role</option><option value="grant">Grant</option><option value="deny">Deny</option></select></label>
            }
          </PermissionGroups>
          {actionError && <p role="alert">{actionError}</p>}
        </div>}
      </Modal>

      {record && <StudentRecord account={record} onClose={() => setRecord(null)} />}
      <Modal isOpen={!!viewingUser} onClose={() => setViewingUser(null)} title="User details" maxWidth={720}>
        {viewingUser && (
          <div className="pf-admin-user-details">
            <div className="pf-admin-user-details-head">
              {viewingUser.avatarUrl ? <img className="pf-admin-user-details-avatar" src={viewingUser.avatarUrl} alt="" /> : <span className="pf-admin-user-details-avatar pf-admin-user-details-avatar--fallback"><UserRound size={22} /></span>}
              <div><h3>{viewingUser.fullName}</h3><p className="pf-admin-eyebrow">{viewingUser.role} · joined {viewingUser.createdAt ? new Date(viewingUser.createdAt).toLocaleDateString() : 'recently'}</p></div>
            </div>

            {can(student, 'student.detail.view') && <Button variant="secondary" onClick={() => { setRecord(viewingUser); setViewingUser(null); }}>View full student record</Button>}
            {detailLoading && <p className="pf-admin-help">Loading full record…</p>}
            {detailError && <div className="pf-admin-error" role="alert">{detailError}</div>}

            {viewingDetail && (
              <>
                {viewingDetail.headline && <p className="pf-user-dossier__headline">{viewingDetail.headline}</p>}

                <div className="pf-rec-facts">
                  <div className="pf-rec-fact"><b>{viewingDetail.cgpa ?? '-'}</b><span>CGPA</span></div>
                  <div className="pf-rec-fact"><b>{viewingDetail.applicationsCount}</b><span>applications</span></div>
                  <div className="pf-rec-fact"><b>{viewingDetail.selectedCount}</b><span>selected/offers</span></div>
                  <div className="pf-rec-fact"><b>{viewingDetail.resumeCount}</b><span>resumes{viewingDetail.defaultResume ? ` · default set` : ''}</span></div>
                  <div className="pf-rec-fact"><b>{viewingDetail.recruiterActivity.length}</b><span>recruiter shares</span></div>
                  {viewingDetail.publicProfileEnabled && <div className="pf-rec-fact"><b>{viewingDetail.publicProfileViews}</b><span>public profile views</span></div>}
                </div>

                <dl>
                  <dt>Email</dt><dd>{viewingDetail.email}</dd>
                  <dt>Phone</dt><dd>{viewingDetail.phone || 'Not provided'}</dd>
                  <dt>Roll number</dt><dd>{viewingDetail.rollNumber || 'Not specified'}</dd>
                  <dt>Department</dt><dd>{viewingDetail.department || 'Not specified'}</dd>
                  <dt>Batch</dt><dd>{viewingDetail.batchYear || 'Not specified'}</dd>
                  <dt>CGPA</dt><dd>{viewingDetail.cgpa ?? 'Not on record'}</dd>
                  {viewingDetail.activeBacklogs !== null && <dt>Active backlogs</dt>}
                  {viewingDetail.activeBacklogs !== null && <dd>{viewingDetail.activeBacklogs}</dd>}
                  {viewingDetail.tenthPercentage !== null && <dt>10th score</dt>}
                  {viewingDetail.tenthPercentage !== null && <dd>{viewingDetail.tenthPercentage}%</dd>}
                  {viewingDetail.twelfthPercentage !== null && <dt>12th score</dt>}
                  {viewingDetail.twelfthPercentage !== null && <dd>{viewingDetail.twelfthPercentage}%</dd>}
                  <dt>Resumes</dt><dd>{viewingDetail.resumeCount ? `${viewingDetail.resumeCount} (${viewingDetail.resumeCategories.join(', ') || 'uncategorised'})` : 'None uploaded'}</dd>
                  <dt>Status</dt><dd>{viewingDetail.blocked ? 'Blocked' : 'Active'} · onboarding {viewingDetail.onboardingCompleted ? 'completed' : 'in progress'}</dd>
                  {safeHref(viewingDetail.social?.linkedin) && <dt>LinkedIn</dt>}
                  {safeHref(viewingDetail.social?.linkedin) && <dd><a href={safeHref(viewingDetail.social.linkedin)} target="_blank" rel="noopener noreferrer">{viewingDetail.social.linkedin}</a></dd>}
                </dl>

                {viewingDetail.topSkills.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Skills &amp; interests</p>
                    <div className="pf-rec-chiprow">{viewingDetail.topSkills.map((skill, index) => <span key={index}>{skill}</span>)}</div>
                  </div>
                )}

                {viewingDetail.applicationHistory.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Placement &amp; application history</p>
                    {viewingDetail.applicationHistory.map(application => (
                      <div className="pf-user-dossier__row" key={application.id}>
                        <div>
                          <b>{application.jobTitle}</b>
                          <span>{application.companyName}{application.companyName ? ' · ' : ''}applied {application.appliedAt ? new Date(application.appliedAt).toLocaleDateString() : '-'}</span>
                        </div>
                        <StatusBadge status={application.status} />
                      </div>
                    ))}
                  </div>
                )}

                {viewingDetail.recruiterActivity.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Shared with companies</p>
                    {viewingDetail.recruiterActivity.map(entry => (
                      <div className="pf-user-dossier__row" key={entry.shareId}>
                        <div>
                          <b>{entry.jobTitle || 'Candidate shortlist'}</b>
                          <span>
                            shared {entry.sharedAt ? new Date(entry.sharedAt).toLocaleDateString() : '-'}
                            {entry.viewedAt ? ` · viewed by company ${new Date(entry.viewedAt).toLocaleDateString()}` : ' · not yet viewed'}
                            {entry.feedback ? ` · feedback: ${entry.feedback.status || 'note'}` : ''}
                          </span>
                          {entry.feedback?.note && <span className="pf-user-dossier__note">"{entry.feedback.note}"</span>}
                        </div>
                        <StatusBadge status={entry.status} />
                      </div>
                    ))}
                  </div>
                )}

                {(viewingDetail.recentProjects.length > 0 || viewingDetail.recentInternships.length > 0 || viewingDetail.recentAchievements.length > 0) && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Recent portfolio activity</p>
                    {viewingDetail.recentInternships.map((internship, index) => (
                      <div className="pf-user-dossier__row" key={`i-${index}`}>
                        <div><b>{internship.role}</b><span>{internship.company}{internship.currentlyWorking ? ' · ongoing' : ''}</span></div>
                      </div>
                    ))}
                    {viewingDetail.recentProjects.map((project, index) => (
                      <div className="pf-user-dossier__row" key={`p-${index}`}>
                        <div><b>{project.name}</b><span>{project.technologies.join(', ')}</span></div>
                      </div>
                    ))}
                    {viewingDetail.recentAchievements.map((achievement, index) => (
                      <div className="pf-user-dossier__row" key={`a-${index}`}>
                        <div><b>{achievement.title}</b><span>{achievement.category}{achievement.year ? ` · ${achievement.year}` : ''}</span></div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Full record: everything the student entered */}
                {(viewingDetail.semesterRecords?.length > 0 || viewingDetail.documentsOnFile?.tenthMarksheet || viewingDetail.documentsOnFile?.twelfthMarksheet) && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Academic record</p>
                    {viewingDetail.documentsOnFile?.tenthMarksheet && <p className="pf-user-dossier__plain">10th marksheet on file</p>}
                    {viewingDetail.documentsOnFile?.twelfthMarksheet && <p className="pf-user-dossier__plain">12th marksheet on file</p>}
                    {viewingDetail.semesterRecords.map(semester => (
                      <div className="pf-user-dossier__row" key={semester.id}>
                        <div><b>Semester {semester.semester}</b><span>{semester.academicYear || 'year not recorded'}</span></div>
                        <span className="pf-user-dossier__score">SGPA {semester.sgpa ?? '-'}{semester.hasTranscript ? ' · transcript' : ''}</span>
                      </div>
                    ))}
                  </div>
                )}

                {(viewingDetail.structuredInterests?.passions?.length > 0 || viewingDetail.structuredInterests?.hobbies?.length > 0) && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Interests in detail</p>
                    {['passions', 'hobbies'].map(group => viewingDetail.structuredInterests[group]?.map((interest, index) => (
                      <div className="pf-user-dossier__row" key={`${group}-${index}`}>
                        <div><b>{interest.name}</b>{interest.reason && <span>{interest.reason}</span>}</div>
                        {interest.proficiency && <span className="pf-user-dossier__score">{interest.proficiency}</span>}
                      </div>
                    )))}
                  </div>
                )}

                {viewingDetail.allInternships?.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">All internships &amp; experience</p>
                    {viewingDetail.allInternships.map(internship => (
                      <div className="pf-user-dossier__row" key={internship.id || internship.role}>
                        <div>
                          <b>{internship.role} at {internship.company}</b>
                          <span>{[internship.location, internship.workMode, internship.startDate, internship.currentlyWorking ? 'ongoing' : internship.endDate].filter(Boolean).join(' · ')}</span>
                          {internship.skills?.length > 0 && <span>{internship.skills.join(', ')}</span>}
                          {internship.description && <span className="pf-user-dossier__note">{internship.description}</span>}
                          {internship.responsibilities?.map((item, index) => <span key={index}>- {item}</span>)}
                          {internship.hasCertificate && <span className="pf-user-dossier__doc">Certificate on file</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {viewingDetail.allProjects?.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">All projects</p>
                    {viewingDetail.allProjects.map(project => (
                      <div className="pf-user-dossier__row" key={project.id || project.name}>
                        <div>
                          <b>{project.name}{project.featured ? ' ★' : ''}</b>
                          <span>{[project.type, project.startDate, project.currentlyWorking ? 'ongoing' : project.endDate].filter(Boolean).join(' · ')}</span>
                          {project.technologies?.length > 0 && <span>{project.technologies.join(', ')}</span>}
                          {project.description && <span className="pf-user-dossier__note">{project.description}</span>}
                          {project.contributions?.map((item, index) => <span key={index}>- {item}</span>)}
                          <span className="pf-user-dossier__links">
                            {project.projectUrl && safeHref(project.projectUrl) && <a href={safeHref(project.projectUrl)} target="_blank" rel="noopener noreferrer">live</a>}
                            {project.repoUrl && safeHref(project.repoUrl) && <a href={safeHref(project.repoUrl)} target="_blank" rel="noopener noreferrer">repo</a>}
                            {project.hasDocument && <span>document on file</span>}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {viewingDetail.allAchievements?.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">All achievements</p>
                    {viewingDetail.allAchievements.map(achievement => (
                      <div className="pf-user-dossier__row" key={achievement.id || achievement.title}>
                        <div>
                          <b>{achievement.title}</b>
                          <span>{[achievement.category, achievement.year].filter(Boolean).join(' · ')}</span>
                          {achievement.description && <span className="pf-user-dossier__note">{achievement.description}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {viewingDetail.resumeList?.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Resume library</p>
                    {viewingDetail.resumeList.map(resume => (
                      <div className="pf-user-dossier__row" key={resume.id}>
                        <div>
                          <b>{resume.filename}{resume.isDefault ? ' · default' : ''}</b>
                          <span>{resume.category}{resume.tags?.length ? ` · ${resume.tags.join(', ')}` : ''} · uploaded {resume.uploadedAt ? new Date(resume.uploadedAt).toLocaleDateString() : '-'}</span>
                        </div>
                        {resume.analysisScore !== null && resume.analysisScore !== undefined && <span className="pf-user-dossier__score">{resume.analysisScore}%</span>}
                      </div>
                    ))}
                  </div>
                )}

                {viewingDetail.familyContext?.recorded && (
                  <div className="pf-user-dossier__section pf-user-dossier__section--sensitive">
                    <p className="pf-rec-why__title">Family context (consent {viewingDetail.familyContext.consentGiven ? 'given' : 'not recorded'})</p>
                    <p className="pf-user-dossier__note">{viewingDetail.familyContext.details}</p>
                  </div>
                )}

                {viewingDetail.social?.links?.length > 0 && (
                  <div className="pf-user-dossier__section">
                    <p className="pf-rec-why__title">Links</p>
                    <div className="pf-user-dossier__links">
                      {viewingDetail.social.linkedin && safeHref(viewingDetail.social.linkedin) && <a href={safeHref(viewingDetail.social.linkedin)} target="_blank" rel="noopener noreferrer">LinkedIn</a>}
                      {viewingDetail.social.links.map((link, index) => {
                        const raw = typeof link === 'string' ? link : link?.url;
                        const href = safeHref(raw);
                        return href ? <a key={index} href={href} target="_blank" rel="noopener noreferrer">{String(raw).replace(/^https?:\/\//, '').slice(0, 40)}</a> : null;
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
            {!detailLoading && !viewingDetail && !detailError && (
              <dl>
                <dt>Email</dt><dd>{viewingUser.email}</dd>
                <dt>Phone</dt><dd>{viewingUser.phone || '-'}</dd>
                <dt>Roll number</dt><dd>{viewingUser.rollNumber || 'Not specified'}</dd>
                <dt>Department</dt><dd>{viewingUser.department || 'Not specified'}</dd>
                <dt>Batch</dt><dd>{viewingUser.batchYear || 'Not specified'}</dd>
              </dl>
            )}
            {viewingUser.email && <a className="pf-admin-user-mail" href={`mailto:${viewingUser.email}`}><Mail size={15} />Email {viewingUser.fullName.split(' ')[0]}</a>}
          </div>
        )}
      </Modal>

      <Modal isOpen={!!confirmingBlock} onClose={() => setConfirmingBlock(null)} title={confirmingBlock?.blocked ? `Unblock ${confirmingBlock?.fullName}?` : `Block ${confirmingBlock?.fullName}?`}
        footer={<>
          <Button variant="secondary" onClick={() => setConfirmingBlock(null)}>Cancel</Button>
          <Button variant={confirmingBlock?.blocked ? 'primary' : 'danger'} loading={saving} onClick={() => toggleBlock(confirmingBlock)}>{confirmingBlock?.blocked ? 'Unblock user' : 'Block user'}</Button>
        </>}>
        <p>{confirmingBlock?.blocked ? 'They will be able to sign in and use the platform again immediately.' : 'They will be signed out and unable to sign in until unblocked. Their profile and applications are preserved.'}</p>
      </Modal>

      <Modal isOpen={!!confirmingDelete} onClose={() => setConfirmingDelete(null)} title={`Delete ${confirmingDelete?.fullName}?`}
        footer={<>
          <Button variant="secondary" onClick={() => setConfirmingDelete(null)}>Cancel</Button>
          <Button variant="danger" loading={saving} onClick={() => removeUser(confirmingDelete)}>Delete permanently</Button>
        </>}>
        <p>This permanently removes {confirmingDelete?.fullName}'s account, profile, achievements, and applications. This action cannot be undone.</p>
      </Modal>
    </>
  );
}

/** CSV bulk import for users, opened from the page header "Import CSV" button. */
export function UserImportModal({ open, saving, reload, onClose }) {
  const [userImportRows, setUserImportRows] = useState([]);
  const [userImportErrors, setUserImportErrors] = useState([]);
  const [userImportSummary, setUserImportSummary] = useState(null);

  const readUserImport = event => {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new window.FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result || ''));
      const errors = rows.flatMap((row, index) => (!row.fullname || !row.email || !row.password ? [{ row: index + 2, message: 'fullName, email, and password are required.' }] : []));
      setUserImportRows(rows); setUserImportErrors(errors); setUserImportSummary(null);
    };
    reader.readAsText(file);
  };

  const importUsers = async () => {
    if (!userImportRows.length || userImportErrors.length) return;
    try {
      const result = await adminApi.importUsers(userImportRows);
      setUserImportSummary(result.summary); setUserImportRows([]);
      await reload?.();
    } catch (error) { setUserImportErrors([{ row: 'Import', message: error.message }]); }
  };

  const downloadTemplate = () => downloadCsvFile(
    'pathfolio-users-template.csv',
    'fullName,email,password,role,department,batchYear,rollNumber\nExample Student,2024CS101@kiit.ac.in,change-me-123,student,Computer Science,2028,2024CS101\nExample Recruiter,recruiter@company.com,change-me-123,recruiter,Recruitment,Operations,\n'
  );

  const close = () => { setUserImportRows([]); setUserImportErrors([]); setUserImportSummary(null); onClose(); };

  return (
    <Modal isOpen={open} onClose={close} title="Bulk add users"
      footer={<>
        <Button variant="ghost" onClick={close} disabled={saving}>Close</Button>
        <Button loading={saving} disabled={userImportRows.length === 0 || userImportErrors.length > 0} icon={UserPlus} onClick={importUsers}>Import {userImportRows.length} users</Button>
      </>}>
      <p className="pf-admin-import-copy">Import accounts in one CSV using the role ID. Users must change their temporary password at first sign-in.</p>
      <div className="pf-admin-import-actions">
        <FilePicker accept=".csv,text/csv" onFile={readUserImport}>Choose CSV file</FilePicker>
        <Button variant="secondary" size="sm" onClick={downloadTemplate}>Download template</Button>
      </div>
      {userImportRows.length > 0 && (
        <div className="pf-admin-import-preview">
          <strong>Preview: {userImportRows.length} rows</strong>
          {userImportRows.slice(0, 5).map((row, index) => <span key={index}>{row.fullname} · {row.email} · {row.role || 'student'}</span>)}
        </div>
      )}
      {userImportErrors.length > 0 && <div className="pf-admin-import-errors">{userImportErrors.map((item, index) => <span key={index}>Row {item.row}: {item.message}</span>)}</div>}
      {userImportSummary && <div className="pf-admin-import-summary"><b>Imported {userImportSummary.imported}</b><span>{userImportSummary.errors.length} validation errors</span>{userImportSummary.errors.map(item => <span key={item.row}>Row {item.row}: {item.message}</span>)}</div>}
    </Modal>
  );
}
