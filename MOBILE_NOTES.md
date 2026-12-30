# Pathfolio mobile implementation

## Open items

- The Android project and JavaScript bundle were generated. APK/AAB compilation, emulator installation, Maestro, Android back navigation, slow/offline recovery, uploads to disposable storage, and font scaling on-device remain unverified. This machine has no Java, Android SDK/emulator or Maestro configured. No signed build was generated or published in this session.
- Automatic approval rejected the command that would use the supplied credential against the external Firebase project. Firebase app registration, the Android client configuration, the separate Expo FCM credential, and real push delivery remain pending. The server-side registration, batching, dead-token and revoked-session logic were exercised locally with a mocked Expo response.
- Native feature parity remains partial. Profile photo editing, detailed interest controls, school and job pickers, story timeline polish, placement search criteria, announcement scheduling and audience editing, CSV import/export, nested company views, full recruitment proposal/candidate/resume workflows, and recruiter history need further native work. Resume Studio supports native sections and a structured preview. Template-faithful device preview, every web editor control, and a device comparison of the exported PDF remain open.
- MySQL migrations, remote SMTP, Cloudinary/R2 and the GitHub release job remain unverified. Use staging credentials for those checks. Expo push dispatch and receipt checks are process-local and require the long-running Express host for reliable delivery.

| Phase | Scope | Verification |
| --- | --- | --- |
| 0 | Web and API inventory | Static source inventory |
| 1 | Native session, push and minimum version | Loopback tests passed. Real push and MySQL pending. |
| 2 | Expo foundation | TypeScript, lint, form test, Android bundle and prebuild exercised. Emulator pending. |
| 3 | Student portal | Core screens implemented. Parity and on-device testing pending. |
| 4 | Recruiter portal | Core screens implemented. Recruitment parity and on-device testing pending. |
| 5 | Admin portal | Browser and API covered private records, audit details and custom-role access. Native parity pending. |
| 6 | Resume Studio and PDF | Shared formatter and API PDF tests passed. Native editor and visual parity unverified. |
| 7 | Device verification and release | Release prebuild and workflow YAML checked. Build, signing, upload and device flows pending. |

## Parity matrix

The evidence column distinguishes API or browser checks from the pending native device flows. The source inventory below is the pre-implementation baseline.

| Web feature | Permission | Endpoint | Native destination | Evidence |
| --- | --- | --- | --- | --- |
| Sign-in, sign-out, restore | Public/session | /api/auth/login, logout, me | Sign-in and app shell | Bearer login, restore and logout exercised over HTTP. Form validation tested in Jest. |
| Password recovery and forced change | Public/session | /api/auth/forgot-password, reset-password, change-password | Account | API tests exercised reset and temporary accounts. Native device flow pending. |
| Student and recruiter onboarding, verification, completion | Public | /api/onboarding | Registration | Pending |
| Dashboard and announcements | Session, announcement.view | /api/profile, /api/opportunities/stats, /api/announcements | Home | Pending |
| Profile, every section, files, edit modes and pending changes | profile.view, profile.update | /api/profile | Profile | Pending |
| Story and generation | story.view, story.generate | /api/story | More › Story | Pending |
| Placements, saved opportunities, applications, saved searches | opportunity.view, application.view, application.create | /api/opportunities, /api/profile | Placements | Pending |
| Resume library, upload, analysis, tailoring, Studio and PDF | resume.* | /api/resumes | Resumes | Pending |
| Public profile links and public viewer | profile.share, public link | /api/profile, /api/public-profile | Profile and public link | Pending |
| Notifications | notification.view, notification.update | /api/notifications | More › Notifications | Pending |
| Settings, privacy, sessions and account deletion | account.manage | /api/auth, /api/profile, /api/settings | More › Settings | Pending |
| Recruiter overview, job posts, shared candidates and recruitment | portal.overview, job.*, share.*, recruitment.participate | /api/recruiter | Recruiter portal | Pending |
| Admin overview, jobs, companies and applications | portal.overview, job.*, company.*, application.* | /api/admin | Admin portal | Pending |
| Admin users, roles, overrides, API key docs and profile approvals/edit rules | user.*, role.manage, apikey.manage, profile.change.approve, profile.lock.manage | /api/admin | Admin › Users and access | Pending |
| Admin student search/details, shares and JD analyser | student.search, student.detail.view, share.*, jd.analyze | /api/admin/students, /api/admin/students/:id/record, /api/admin/shares, /api/admin/jd/analyze | Admin › Students, Shares and JD | Browser and API covered private record access, resume listing, audit trail and restricted roles. Native device flow pending. |
| Admin recruitment, policy, announcements and audit | recruitment.manage, policy.manage, announcement.manage, audit.view | /api/admin | Admin portal | Pending |
| Landing, privacy, terms, cookies and fallback | Public | Static | Public screens | Pending |

## Implementation decisions

- Expo SDK 58 was the npm stable tag. SDK 59 was still marked next. Mobile runs independently from the existing web/API npm installs.
- The public record link stays on the web origin. Mobile uses existing Pathfolio email/password sessions and SecureStore. The device receives generic notification text.
- Admin student search stays compact. Opening the new record and its downloads requires `student.detail.view`. Last seen IP continues to require `user.view_ip`.
- The release workflow keeps build outputs on the runner and publishes APK, AAB and checksums as GitHub Release assets. The rolling tag is `android-latest`. The app and website use the named APK at that tag.
- This branch is local. The supplied prompt files remain unmodified.

## Verification run

| Command or check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint`, `npm test -- --runInBand` in mobile | Passed. One Jest form test covered invalid and valid login input. |
| `npx expo export --platform android` in mobile | Passed. Metro emitted the Hermes bundle and assets. |
| `npx expo prebuild --platform android --clean --no-install` | Passed for development and release configuration. The release check used a placeholder HTTPS origin and confirmed the signing block, version code, and disabled cleartext traffic. |
| `npm run build` and `npm run check:copy` | Passed. |
| `npm --prefix frontend run lint` | Repository-wide lint reported existing failures in unrelated web files. |
| `node api/scripts/verify-async-safety.js` | Passed. All registered async handlers forwarded rejections. |
| Selected existing API and frontend tests with `node --test` | 154 passed and one MySQL-dependent test skipped. A final focused run of the mobile API, announcement, access and placement tests passed all 23. |
| Chrome against the volatile fixture API and Vite | Passed mobile/desktop download visibility check, student record and PDF delivery, audit detail, and limited-role control. The harness is `mobile/scripts/verify-web.cjs`. |
| Workflow and Maestro YAML parsing | Passed. GitHub Actions execution and the four Maestro device flows remain pending. |

## Source inventory

The inventory below records the router paths, navigation and dialog/form declarations, and API route registrations. Paths in module routers are relative to the mounts in api/src/app.js.

### Web routes

~~~text
60:<Routes>
62:<Route path="/" element={<LandingPage />} />
63:<Route path="/p/:token" element={<PublicProfilePage />} />
64:<Route path="/privacy" element={<PrivacyPolicyPage />} />
65:<Route path="/terms" element={<TermsPage />} />
66:<Route path="/cookies" element={<CookiePolicyPage />} />
69:<Route path="/signin" element={<GuestRoute><AuthLayout><SignInPage /></AuthLayout></GuestRoute>} />
72:<Route path="/login" element={<Navigate to="/signin" replace />} />
73:<Route path="/placements" element={<Navigate to="/placement" replace />} />
74:<Route path="/reset-password" element={<AuthLayout><SetPasswordPage /></AuthLayout>} />
75:<Route path="/change-password" element={<AuthLayout><SetPasswordPage key="temporary" temporary /></AuthLayout>} />
76:<Route path="/forgot-password" element={<GuestRoute><AuthLayout><ForgotPasswordPage /></AuthLayout></GuestRoute>} />
77:<Route path="/onboarding" element={<OnboardingRoute><OnboardingPage /></OnboardingRoute>} />
78:<Route path="/onboarding/pending-verification" element={<PendingVerificationPage />} />
79:<Route path="/onboarding/complete" element={<OnboardingCompleteRoute><CompletionPage /></OnboardingCompleteRoute>} />
82:<Route element={<RequireAuth><StudentLayout /></RequireAuth>}>
83:<Route path="/announcements" element={<RequirePermission permission="announcement.view"><AnnouncementsPage /></RequirePermission>} />
84:<Route path="/dashboard" element={<Suspense fallback={<LoadingScreen />}><DashboardPage /></Suspense>} />
85:<Route path="/story/demo" element={<Navigate to="/story" replace />} />
86:<Route path="/story" element={<RequirePermission permission="story.view"><Suspense fallback={<LoadingScreen />}><StoryPage /></Suspense></RequirePermission>} />
87:<Route path="/profile" element={<RequirePermission permission="profile.view"><Suspense fallback={<LoadingScreen />}><ProfilePage /></Suspense></RequirePermission>} />
88:<Route path="/profile/edit" element={<RequirePermission permission="profile.update"><Suspense fallback={<LoadingScreen />}><ProfileEditPage /></Suspense></RequirePermission>} />
89:<Route path="/profile/settings" element={<RequirePermission permission="account.manage"><Suspense fallback={<LoadingScreen />}><ProfileSettingsPage /></Suspense></RequirePermission>} />
90:<Route path="/settings" element={<RequirePermission permission="account.manage"><Suspense fallback={<LoadingScreen />}><SettingsPage /></Suspense></RequirePermission>} />
91:<Route path="/settings/security" element={<RequirePermission permission="account.manage"><Suspense fallback={<LoadingScreen />}><SecurityPageLazy /></Suspense></RequirePermission>} />
92:<Route path="/settings/privacy" element={<RequirePermission permission="account.manage"><Suspense fallback={<LoadingScreen />}><PrivacyPageLazy /></Suspense></RequirePermission>} />
93:<Route path="/placement" element={<RequirePermission permission="opportunity.view"><Suspense fallback={<LoadingScreen />}><PlacementPage /></Suspense></RequirePermission>} />
94:<Route path="/resume" element={<RequirePermission permission="resume.view"><Suspense fallback={<LoadingScreen />}><ResumePage /></Suspense></RequirePermission>} />
95:<Route path="/resumes" element={<RequirePermission permission="resume.view"><Suspense fallback={<LoadingScreen />}><ResumePage /></Suspense></RequirePermission>} />
96:<Route path="/resume/studio" element={<RequirePermission permission="resume.create"><Suspense fallback={<LoadingScreen />}><ResumeStudioPage /></Suspense></RequirePermission>} />
97:<Route path="/resume/:resumeId" element={<RequirePermission permission="resume.view"><Suspense fallback={<LoadingScreen />}><ResumeDetailsPage /></Suspense></RequirePermission>} />
98:<Route path="/resume/:resumeId/studio" element={<RequirePermission permission="resume.update"><Suspense fallback={<LoadingScreen />}><ResumeStudioPage /></Suspense></RequirePermission>} />
102:<Route path="/recruiter" element={<RequireRole role="recruiter"><RecruiterLayout /></RequireRole>}>
103:<Route index element={<Navigate to="/recruiter/overview" replace />} />
104:<Route path=":tab" element={<Suspense fallback={<LoadingScreen />}><RecruiterPage /></Suspense>} />
108:<Route path="/admin" element={<RequireRole role="admin"><AdminLayout /></RequireRole>}>
109:<Route index element={<Navigate to="/admin/overview" replace />} />
110:<Route path=":tab" element={<Suspense fallback={<LoadingScreen />}><AdminPage /></Suspense>} />
113:<Route path="*" element={loading ? null : <NotFoundPage />} />
~~~

### Staff tabs and dialogs

~~~text
frontend/src/modules/recruiter\RecruiterPage.jsx:65:useEffect(() => { if (tab === 'jobs') { loadJobs(); loadOverview(); } }, [tab, loadJobs, loadOverview]);
frontend/src/modules/recruiter\RecruiterPage.jsx:66:useEffect(() => { if (tab === 'jobs' && companies.length === 0) recruiterApi.companies().then(data => setCompanies(data.companies)).catch(() => setCompanies([])); }, [tab, companies.length]);
frontend/src/modules/recruiter\RecruiterPage.jsx:97:title={tab === 'overview' ? 'Your hiring dashboard' : SECTION_META[tab]}
frontend/src/modules/recruiter\RecruiterPage.jsx:98:count={tab === 'jobs' ? jobs.length : undefined}
frontend/src/modules/recruiter\RecruiterPage.jsx:100:action={tab === 'jobs' && (
frontend/src/modules/recruiter\RecruiterPage.jsx:108:{tab === 'overview' && overviewLoading && !overview && <p className="pf-recruiter-loading" role="status">Loading your hiring dashboard…</p>}
frontend/src/modules/recruiter\RecruiterPage.jsx:109:{tab === 'overview' && overviewError && <div className="pf-recruiter-error" role="alert">{overviewError} <button type="button" className="pf-btn pf-btn--secondary pf-btn--sm" onClick={loadOverview}>Try again</button></div>}
frontend/src/modules/recruiter\RecruiterPage.jsx:110:{tab === 'overview' && overview && (
frontend/src/modules/recruiter\RecruiterPage.jsx:129:{tab === 'jobs' && (
frontend/src/modules/recruiter\RecruiterPage.jsx:138:{tab === 'candidates' && <SharedCandidates />}
frontend/src/modules/recruiter\RecruiterPage.jsx:140:{tab === 'recruitment' && <RecruitmentInbox />}
frontend/src/modules/admin\AdminPage.jsx:78:const allowed = can(student, ...adminSections[tab]) || (tab === 'users' && (can(student, 'role.manage') || can(student, 'profile.lock.manage') || can(student, 'profile.change.approve') || can(student, 'apikey.manage')));
frontend/src/modules/admin\AdminPage.jsx:138:if (tab === 'applications') {
frontend/src/modules/admin\AdminPage.jsx:155:useEffect(() => { if ((tab === 'overview' || tab === 'applications') && mayLoadOverview) loadOverview(); }, [tab, mayLoadOverview]);
frontend/src/modules/admin\AdminPage.jsx:260:const headerCount = tab === 'jobs' ? jobs.length
frontend/src/modules/admin\AdminPage.jsx:261:: tab === 'companies' ? companies.length
frontend/src/modules/admin\AdminPage.jsx:262:: tab === 'applications' ? visibleApplications.length
frontend/src/modules/admin\AdminPage.jsx:264:const headerTitle = tab === 'overview' ? `Good to see you, ${student?.personal?.fullName?.split(' ')[0] || 'Admin'}.` : meta.label;
frontend/src/modules/admin\AdminPage.jsx:265:const headerSubtitle = tab === 'overview' ? 'Your campus, your hiring partners, and the next steps that matter.' : SECTION_DESCRIPTIONS[tab];
frontend/src/modules/admin\AdminPage.jsx:275:tab === 'jobs' && can(student, 'job.create') ? <button type="button" className="pf-btn pf-btn--primary pf-btn--md" onClick={openNewJob}><Plus size={16} /> New post</button>
frontend/src/modules/admin\AdminPage.jsx:276:: tab === 'companies' && can(student, 'company.manage') ? <button type="button" className="pf-btn pf-btn--primary pf-btn--md" onClick={openNewCompany}><Plus size={16} /> Add company</button>
frontend/src/modules/admin\AdminPage.jsx:277:: tab === 'overview' ? <button type="button" className="pf-btn pf-btn--secondary pf-btn--md" onClick={loadOverview} disabled={overviewLoading}><RefreshCw size={15} /> {overviewLoading ? 'Updating…' : 'Refresh overview'}</button> : undefined
frontend/src/modules/admin\AdminPage.jsx:282:{tab === 'overview' && overviewError && <div className="pf-admin-error" role="alert">{overviewError}<button type="button" className="pf-btn pf-btn--secondary pf-btn--sm" onClick={loadOverview} disabled={overviewLoading}>Try again</button></div>}
frontend/src/modules/admin\AdminPage.jsx:283:{tab === 'overview' && overviewLoading && !overview && <div className="pf-admin-loading" role="status">Loading your campus overview…</div>}
frontend/src/modules/admin\AdminPage.jsx:284:{tab === 'overview' && overview && (
frontend/src/modules/admin\AdminPage.jsx:309:{tab === 'companies' && (
frontend/src/modules/admin\AdminPage.jsx:333:{tab === 'jobs' && (
frontend/src/modules/admin\AdminPage.jsx:356:{tab === 'students' && <StudentSearchWorkspace jobs={jobs} />}
frontend/src/modules/admin\AdminPage.jsx:357:{tab === 'shares' && <SharesWorkspace />}
frontend/src/modules/admin\AdminPage.jsx:358:{tab === 'logs' && <LogsWorkspace />}
frontend/src/modules/admin\AdminPage.jsx:359:{tab === 'recruitment' && (
frontend/src/modules/admin\AdminPage.jsx:364:{tab === 'recruitment-settings' && <PlacementPolicyWorkspace />}
frontend/src/modules/admin\AdminPage.jsx:365:{tab === 'applications' && (
frontend/src/modules/admin\AdminPage.jsx:377:{tab === 'policy' && <PlacementPolicyWorkspace />}
frontend/src/modules/admin\AdminPage.jsx:378:{tab === 'users' && <UsersAccessWorkspace />}
frontend/src/modules/admin\AdminPage.jsx:379:{tab === 'announcements' && <AnnouncementsWorkspace />}
frontend/src/modules/admin\AdminPage.jsx:380:{tab === 'jd' && <JDWorkspace />}
frontend/src/modules/admin\components\UserWorkspace.jsx:226:<Modal isOpen={Boolean(accountForm)} title="Add user" onClose={() => setAccountForm(null)}>
frontend/src/modules/admin\components\UserWorkspace.jsx:227:{accountForm && <form className="pf-access-form" onSubmit={event => { event.preventDefault(); addUser(); }}>
frontend/src/modules/admin\components\UserWorkspace.jsx:235:<Modal isOpen={Boolean(bulk)} title={`Update ${selected.length} selected account${selected.length === 1 ? '' : 's'}`} onClose={() => setBulk('')}
frontend/src/modules/admin\components\UserWorkspace.jsx:241:<Modal isOpen={Boolean(overrides)} title={`Permission overrides for ${overrides?.name || ''}`} onClose={() => setOverrides(null)}
frontend/src/modules/admin\components\UserWorkspace.jsx:256:<Modal isOpen={!!viewingUser} onClose={() => setViewingUser(null)} title="User details" maxWidth={720}>
frontend/src/modules/admin\components\UserWorkspace.jsx:491:<Modal isOpen={!!confirmingBlock} onClose={() => setConfirmingBlock(null)} title={confirmingBlock?.blocked ? `Unblock ${confirmingBlock?.fullName}?` : `Block ${confirmingBlock?.fullName}?`}
frontend/src/modules/admin\components\UserWorkspace.jsx:499:<Modal isOpen={!!confirmingDelete} onClose={() => setConfirmingDelete(null)} title={`Delete ${confirmingDelete?.fullName}?`}
frontend/src/modules/admin\components\UserWorkspace.jsx:544:<Modal isOpen={open} onClose={close} title="Bulk add users"
frontend/src/modules/admin\components\StudentSearchWorkspace.jsx:274:<form
frontend/src/modules/admin\components\StudentSearchWorkspace.jsx:763:<Modal
frontend/src/modules/admin\components\RecruitmentWorkspace.jsx:124:<Modal
frontend/src/modules/admin\components\RecruitmentWorkspace.jsx:355:<Drawer isOpen={open} onClose={onClose} title="New recruitment proposal" width={560}>
frontend/src/modules/admin\components\RecruitmentWorkspace.jsx:356:<form className="pf-admin-form" onSubmit={create}>
frontend/src/modules/admin\components\RecruitmentWorkspace.jsx:514:<Modal isOpen onClose={onClose} title={engagement ? `${engagement.title} - ${engagement.companyName}` : 'Recruitment engagement'} maxWidth={860}>
frontend/src/modules/admin\components\RecruitmentWorkspace.jsx:558:<form className="pf-rec-respond" onSubmit={sendMessage}>
frontend/src/modules/admin\components\RecruitmentWorkspace.jsx:677:<StatusBadge status="draft" label={`access: ${share.accessLevel}`} />
frontend/src/modules/admin\components\UsersAccessWorkspace.jsx:44:{tabs.map(([id, label]) => <button type="button" key={id} aria-current={active === id ? 'page' : undefined} onClick={() => setParams({ access: id })}>{label}</button>)}
frontend/src/modules/admin\components\UsersAccessWorkspace.jsx:47:{active === 'users' && <UserWorkspace catalogue={roles?.catalogue || []} onSectionRule={id => setParams({ access: 'profile', user: id })} />}
frontend/src/modules/admin\components\UsersAccessWorkspace.jsx:49:? <ApiKeyDocumentation back={() => setParams({ access: 'keys' })} />
frontend/src/modules/admin\components\UsersAccessWorkspace.jsx:50:: <ApiKeysWorkspace openDocs={() => setParams({ access: 'keys', view: 'documentation' })} />)}
frontend/src/modules/admin\components\UsersAccessWorkspace.jsx:131:<Modal isOpen={Boolean(editor)} title={editor?.id ? 'Edit role' : 'Add role'} maxWidth={720} onClose={() => setEditor(null)}>
frontend/src/modules/admin\components\UsersAccessWorkspace.jsx:132:{editor && <form className="pf-access-form" onSubmit={event => { event.preventDefault(); submit(() => adminApi.saveRole(editor.id, editor)); }}>
frontend/src/modules/admin\components\UsersAccessWorkspace.jsx:152:<Modal isOpen={Boolean(deleting)} title={`Delete ${deleting?.name || 'role'}?`} onClose={() => setDeleting(null)}
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:98:].map(([id, label]) => <button key={id} type="button" className={tab === id ? 'is-active' : ''} onClick={() => setTab(id)}>{label}</button>)}
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:101:{tab === 'overview' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:122:{tab === 'recruitment' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:149:{tab === 'communication' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:153:{tab === 'roles' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:168:{tab === 'candidates' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:184:{tab === 'resumes' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:191:{tab === 'history' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:211:{tab === 'analytics' && (
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:316:<Modal isOpen onClose={onClose} title={detail ? detail.engagement.title : 'Engagement'} maxWidth={720}>
frontend/src/modules/admin\components\CompanyRelationshipPage.jsx:327:<p>access: {share.accessLevel} · {share.status}{share.companyResponse ? ` · company: ${share.companyResponse.replace(/_/g, ' ')}` : ''}</p>
frontend/src/modules/admin\components\ProfileReviewWorkspace.jsx:40:<form className="pf-access-filters" onSubmit={event => { event.preventDefault(); save(rule); }}>
frontend/src/modules/admin\components\LogsWorkspace.jsx:188:<form onSubmit={event => { event.preventDefault(); load(); }} className="pf-logs-filters__grow">
frontend/src/modules/admin\components\ApplicationWorkspace.jsx:856:<Modal
frontend/src/modules/admin\components\ApplicationWorkspace.jsx:1084:<Modal
frontend/src/modules/admin\components\ApplicationWorkspace.jsx:1199:<Modal
frontend/src/modules/admin\components\ApplicationWorkspace.jsx:1261:<Modal
frontend/src/modules/recruiter\components\RecruitmentInbox.jsx:249:<form className="pf-rec-respond" onSubmit={send}>
frontend/src/modules/recruiter\components\RecruitmentInbox.jsx:274:<p>{candidate.candidate.department || '-'} · access: {candidate.accessLevel} · status: {candidate.status}{candidate.companyResponse ? ` · your response: ${candidate.companyResponse.replace(/_/g, ' ')}` : ''}</p>
frontend/src/modules/recruiter\components\JobPostComposer.jsx:57:<Modal className="pf-recruiter-overlay" maxWidth="720px" isOpen={open} onClose={() => !saving && onClose()} title={isEditing ? `Edit ${job.title}` : 'Create a job post'}>
frontend/src/modules/recruiter\components\JobPostComposer.jsx:58:<form className="pf-recruiter-job-form" onSubmit={handleSubmit}>
frontend/src/modules/admin\components\AnnouncementsWorkspace.jsx:80:<Modal title={form?.id ? 'Edit campus update' : 'Create campus update'} isOpen={Boolean(form)} onClose={() => setForm(null)} maxWidth={700}>
frontend/src/modules/admin\components\AnnouncementsWorkspace.jsx:81:{form && <form className="pf-access-form" onSubmit={event => {
frontend/src/modules/admin\components\ApiKeysWorkspace.jsx:72:<Modal isOpen={Boolean(form)} title="Add API key" onClose={() => setForm(null)}>
frontend/src/modules/admin\components\ApiKeysWorkspace.jsx:73:{form && <form className="pf-access-form" onSubmit={event => {
frontend/src/modules/admin\components\ApiKeysWorkspace.jsx:91:<Modal isOpen={Boolean(secret)} title="Copy your API key" onClose={() => { setSecret(''); setActionError(''); }}
frontend/src/modules/admin\components\ApiKeysWorkspace.jsx:97:<Modal isOpen={Boolean(revoke)} title={`Revoke ${revoke?.name || 'API key'}?`} onClose={() => setRevoke(null)}
frontend/src/modules/admin\components\JDWorkspace.jsx:266:<form className="pf-admin-form pf-admin-jd-form" onSubmit={analyze}>
frontend/src/modules/admin\components\CompanyWorkspace.jsx:48:<Drawer
frontend/src/modules/admin\components\CompanyWorkspace.jsx:59:<form id="pf-admin-company-form" className="pf-admin-form" onSubmit={onSubmit}>
frontend/src/modules/admin\components\CompanyWorkspace.jsx:133:<Modal isOpen={open} onClose={close} title="Import companies from CSV"
frontend/src/modules/admin\components\AdminDialogs.jsx:7:return <Modal {...props} className={`pf-admin-overlay ${className}`} />;
frontend/src/modules/admin\components\AdminDialogs.jsx:10:return <Drawer {...props} className={`pf-admin-overlay ${className}`} />;
frontend/src/modules/admin\components\JobWorkspace.jsx:108:<Drawer
frontend/src/modules/admin\components\JobWorkspace.jsx:120:<form id="pf-admin-job-form" className="pf-admin-form" onSubmit={onSubmit}>
~~~

### Student and auth dialogs and forms

~~~text
frontend/src/modules/auth\pages\ForgotPasswordPage.jsx:2:export function ForgotPasswordPage() { const [email, setEmail] = useState(''); const [message, setMessage] = useState(''); const [error, setError] = useState(''); const submit = async e => { e.preventDefault(); setError(''); try { setMessage((await authApi.forgotPassword(email)).message); } catch (err) { setError(err.message); } }; return <div className="pf-auth-shell"><main className="pf-auth-page"><form className="pf-auth-card" onSubmit={submit}><Link to="/" className="pf-auth-brand">Pathfolio<span>App</span></Link><h1>Reset access.</h1><p>Enter your account email to request a password reset link.</p>{message && <div className="pf-auth-message">{message}</div>}{error && <div className="pf-auth-error" role="alert">{error}</div>}<label>Account email<input required type="email" value={email} onChange={e => setEmail(e.target.value)} /></label><button className="pf-auth-submit">Send reset link</button><p className="pf-auth-foot"><Link to="/signin">Back to sign in</Link></p></form></main><Footer /></div>; }
frontend/src/modules/auth\pages\SignInPage.jsx:22:return <div className="pf-auth-shell"><main className="pf-auth-page"><form className="pf-auth-card" onSubmit={submit}><Link to="/" className="pf-auth-brand">Pathfolio<span>App</span></Link><p className="editorial-eyebrow">{portalLabel}</p><h1>Welcome back.</h1><p>{portal === 'student' ? 'Continue building your journey.' : `Sign in to the ${portalLabel.toLowerCase()}.`}</p>{location.state?.passwordReset && <p className="pf-auth-message" role="status">Password reset. Sign in with your new password.</p>}{error && <div className="pf-auth-error" role="alert">{error}</div>}<label>Email<input type="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label><label>Password<div className="pf-auth-password"><input type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /><button type="button" aria-label="Show or hide password" onClick={() => setShow(!show)}>{show ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></label><Link className="pf-auth-forgot" to="/forgot-password">Forgot password?</Link><button className="pf-auth-submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>{portal === 'student' && <p className="pf-a …
frontend/src/modules/auth\pages\SetPasswordPage.jsx:50:<form className="pf-auth-card" onSubmit={submit}>
frontend/src/modules/auth\pages\CompletionPage.jsx:144:<Modal
frontend/src/components/ui\SignOutButton.jsx:69:<Modal
frontend/src/modules/student\settings\pages\SettingsPage.jsx:49:<Modal className="pf-settings-dialog" isOpen={confirming} onClose={() => !deleting && setConfirming(false)} title="Delete your account?" footer={<>
frontend/src/modules/student\settings\pages\SecurityPage.jsx:33:<form onSubmit={save} className="pf-settings-form">
frontend/src/components/ui\NotificationPanel.jsx:38:<Modal isOpen={confirming} onClose={()=>!clearing&&setConfirming(false)} title="Clear all notifications?" footer={<><Button variant="secondary" onClick={()=>setConfirming(false)} disabled={clearing}>Cancel</Button><Button onClick={clearAll} disabled={clearing}>{clearing?'Clearing...':'Clear all'}</Button></>}><p>This will permanently remove all of your notifications. This action cannot be undone.</p></Modal>
frontend/src/modules/student\profile\components\ProjectModal.jsx:330:<Modal className="pf-profile-edit-dialog"
frontend/src/modules/student\profile\components\ProjectModal.jsx:355:<form onSubmit={handleSubmit} className="pf-project-modal-body">
frontend/src/modules/student\profile\components\ProjectDetailModal.jsx:14:<Modal
frontend/src/modules/student\profile\components\InternshipModal.jsx:390:<Modal className="pf-profile-edit-dialog"
frontend/src/modules/student\profile\pages\ProfileEditPage.jsx:845:<Modal className="pf-profile-edit-dialog"
frontend/src/modules/student\profile\pages\ProfileEditPage.jsx:1352:<Modal className="pf-profile-edit-dialog" isOpen={isAddAchievementOpen} onClose={() => setIsAddAchievementOpen(false)} title="Add an achievement" footer={<><button type="button" className="pf-secondary" onClick={() => setIsAddAchievementOpen(false)}>Cancel</button><button type="button" className="pf-save" disabled={savingSection === 'achievements'} onClick={add}>{savingSection === 'achievements' ? 'Adding...' : 'Save achievement'}</button></>}>
frontend/src/modules/student\profile\components\InternshipDetailModal.jsx:12:<Modal
frontend/src/modules/student\resume\components\TailorJdModal.jsx:228:<form onSubmit={handleSubmit} className="pf-tailor-form">
frontend/src/modules/student\resume\ResumePage.jsx:520:<form onSubmit={createCategory}>
frontend/src/modules/student\resume\ResumePage.jsx:770:<form onSubmit={handleCategorySubmit} className="pf-library-modal-body">
frontend/src/modules/auth\onboarding\components\TagSelector.jsx:128:<form onSubmit={handleAddCustom} className="pf-tag-selector__custom-form">
frontend/src/modules/student\resume\ResumeDetailsPage.jsx:327:</section><aside className="pf-detail-side"><div className="pf-detail-side-card"><span className="pf-detail-side-label">Resume status</span><strong>{resume.isDefault ? 'Primary resume' : 'Secondary resume'}</strong><p>{resume.isDefault ? 'Used automatically when you apply to a role.' : 'Available for role-specific applications.'}</p>{!resume.isDefault && <button type="button" onClick={setPrimary} disabled={!canEditResume}><Star size={14} /> Set as primary</button>}</div><div className="pf-detail-side-card"><span className="pf-detail-side-label">Resume category</span><select value={resume.category || 'General'} onChange={handleCategoryChange} disabled={!canEditResume} className="pf-detail-category-select" aria-label="Change resume category">{categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}</select><p>Target specialization or domain for this resume.</p></div><div className="pf-detail-side-card"><span className="pf-detail-side-label">Role tags</span><div className="pf-detail-tag-list">{tags.map(tag => <span key={tag}>{tag}<button type="button" disabled={!canEditResume} onClick={() => saveTags(tags.filter(item => item !== tag))} aria-label={`Remove ${tag}`}>×</button></span>)}</div><form className="pf-d …
frontend/src/modules/student\placements\JobApplyModal.jsx:123:<Modal
frontend/src/modules/student\placements\JobApplyModal.jsx:152:<form id={formId} ref={formRef} className="pf-apply-modal-content" onSubmit={e => { e.preventDefault(); handleConfirmApply(); }}>
frontend/src/modules/student\resume\ResumeStudioPage.jsx:1474:<form onSubmit={handleRenameSubmit} className="pf-studio-rename-form">
frontend/src/modules/student\resume\ResumeStudioPage.jsx:2153:<form onSubmit={handleSaveAsSubmit} className="pf-studio-modal-body">
~~~

### API route and permission declarations

~~~text
api/src\app.js:92:app.use('/api/onboarding', onboardingRoutes);
api/src\app.js:93:app.use('/api/auth', authRoutes);
api/src\app.js:94:app.use('/api/profile', profileRoutes);
api/src\app.js:95:app.use('/api/public-profile', publicShareRoutes);
api/src\app.js:96:app.use('/api/story', storyRoutes);
api/src\app.js:97:app.use('/api/settings', settingsRoutes);
api/src\app.js:98:app.use('/api/notifications', notificationRoutes);
api/src\app.js:99:app.use('/api/preference', preferenceRoutes);
api/src\app.js:100:app.use('/api/resumes', resumeRoutes);
api/src\app.js:101:app.use('/api/admin', adminRoutes);
api/src\app.js:102:app.use('/api/admin/recruitment', recruitmentRoutes);
api/src\app.js:103:app.use('/api/recruiter', recruiterRoutes);
api/src\app.js:104:app.use('/api/recruiter/recruitment', recruiterRecruitmentRoutes);
api/src\app.js:105:app.use('/api/recruiter/recruitment', recruiterHistoryRoutes);
api/src\app.js:106:app.use('/api/opportunities', opportunityRoutes);
api/src\app.js:107:app.use('/api/announcements', announcementRoutes);
api/src\shared\rateLimit.js:10:*   router.post('/login', limiter, handler);
api/src\shared\asyncHandler.js:81:// `router.get('/x', h)` layers carry the handler chain in `route.stack`;
api/src\modules\recruiters\recruitmentHistory.routes.js:21:router.get('/history', requirePermission('recruitment.participate'), async (req, res) => {
api/src\modules\recruiters\recruitment.routes.js:20:router.get('/engagements', requirePermission('recruitment.participate'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruitment.routes.js:50:router.get('/engagements/:id', requirePermission('recruitment.participate'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruitment.routes.js:100:router.post('/engagements/:id/respond', requirePermission('recruitment.participate'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruitment.routes.js:105:router.post('/engagements/:id/messages', requirePermission('recruitment.participate'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruitment.routes.js:110:router.get('/engagements/:id/summary', requirePermission('recruitment.participate'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruitment.routes.js:116:router.post('/shares/:id/select-resume', requirePermission('recruitment.participate'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruitment.routes.js:130:router.get('/candidates', requirePermission('recruitment.participate'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruitment.routes.js:161:router.get('/shared-candidates/:shareId', requirePermission('recruitment.participate'), (req, res) => send(res, async () => recruitment.getShareForRecruiter(req.params.shareId, req.student.id)));
api/src\modules\recruiters\recruitment.routes.js:162:router.post('/shared-candidates/:shareId/feedback', requirePermission('recruitment.participate'), (req, res) => send(res, async () => ({ share: await recruitment.recordShareFeedback(req.params.shareId, req.student.id, req.body) })));
api/src\modules\students\profile.routes.js:12:router.get('/', requirePermission('profile.view'), c.get);
api/src\modules\students\profile.routes.js:13:router.patch('/personal', requirePermission('profile.update'), edits.handler('personal'));
api/src\modules\students\profile.routes.js:14:router.patch('/academic', requirePermission('profile.update'), edits.handler('academic'));
api/src\modules\students\profile.routes.js:15:router.patch('/interests', requirePermission('profile.update'), edits.handler('interests'));
api/src\modules\students\profile.routes.js:16:router.patch('/social', requirePermission('profile.update'), edits.handler('social'));
api/src\modules\students\profile.routes.js:17:router.patch('/family-context', requirePermission('profile.update'), edits.handler('familyContext'));
api/src\modules\students\profile.routes.js:18:router.get('/settings', requirePermission('profile.view'), c.get);
api/src\modules\students\profile.routes.js:19:router.patch('/settings', requirePermission('account.manage'), c.update('profileSettings'));
api/src\modules\students\profile.routes.js:22:router.post('/internships', requirePermission('profile.update'), edits.guard('internships'), internshipUpload, edits.handler('addInternship'));
api/src\modules\students\profile.routes.js:23:router.patch('/internships/:id', requirePermission('profile.update'), edits.guard('internships'), internshipUpload, edits.handler('editInternship'));
api/src\modules\students\profile.routes.js:24:router.delete('/internships/:id', requirePermission('profile.update'), edits.handler('deleteInternship'));
api/src\modules\students\profile.routes.js:25:router.post('/internships/:id/certificate', requirePermission('profile.update'), edits.guard('internships'), internshipUpload, edits.handler('uploadInternshipCertificate'));
api/src\modules\students\profile.routes.js:26:router.get('/internships/:id/certificate/file', requirePermission('profile.view'), c.getInternshipCertificateFile);
api/src\modules\students\profile.routes.js:27:router.delete('/internships/:id/certificate', requirePermission('profile.update'), edits.handler('deleteInternshipCertificate'));
api/src\modules\students\profile.routes.js:30:router.post('/projects', requirePermission('profile.update'), edits.guard('projects'), projectUpload, edits.handler('addProject'));
api/src\modules\students\profile.routes.js:31:router.patch('/projects/:id', requirePermission('profile.update'), edits.guard('projects'), projectUpload, edits.handler('editProject'));
api/src\modules\students\profile.routes.js:32:router.delete('/projects/:id', requirePermission('profile.update'), edits.handler('deleteProject'));
api/src\modules\students\profile.routes.js:33:router.post('/projects/:id/document', requirePermission('profile.update'), edits.guard('projects'), projectUpload, edits.handler('uploadProjectDocument'));
api/src\modules\students\profile.routes.js:34:router.get('/projects/:id/document/file', requirePermission('profile.view'), c.getProjectDocumentFile);
api/src\modules\students\profile.routes.js:35:router.delete('/projects/:id/document', requirePermission('profile.update'), edits.handler('deleteProjectDocument'));
api/src\modules\students\profile.routes.js:38:router.post('/achievements', requirePermission('profile.update'), edits.handler('addAchievement'));
api/src\modules\students\profile.routes.js:39:router.patch('/achievements/:id', requirePermission('profile.update'), edits.handler('editAchievement'));
api/src\modules\students\profile.routes.js:40:router.delete('/achievements/:id', requirePermission('profile.update'), edits.handler('deleteAchievement'));
api/src\modules\students\profile.routes.js:43:router.post('/avatar', requirePermission('profile.update'), edits.handler('avatar'));
api/src\modules\students\profile.routes.js:44:router.post('/uploads/signature', requirePermission('profile.update'), edits.guard(), c.uploadSignature);
api/src\modules\students\profile.routes.js:45:router.delete('/account', requirePermission('account.manage'), c.deleteAccount);
api/src\modules\students\profile.routes.js:48:router.post('/academic/documents/upload', requirePermission('profile.update'), edits.guard('academic'), academicUpload, edits.handler('uploadAcademicDocument'));
api/src\modules\students\profile.routes.js:49:router.get('/academic/documents/:docType/file', requirePermission('profile.view'), c.getAcademicDocumentFile);
api/src\modules\students\profile.routes.js:50:router.delete('/academic/documents/:docType', requirePermission('profile.update'), edits.handler('deleteAcademicDocument'));
api/src\modules\students\profile.routes.js:52:router.post('/academic/semesters', requirePermission('profile.update'), edits.guard('academic'), academicUpload, edits.handler('saveSemester'));
api/src\modules\students\profile.routes.js:53:router.delete('/academic/semesters/:semesterId', requirePermission('profile.update'), edits.handler('deleteSemester'));
api/src\modules\students\profile.routes.js:54:router.get('/academic/semesters/:semesterId/file', requirePermission('profile.view'), c.getSemesterTranscriptFile);
api/src\modules\students\profile.routes.js:56:router.get('/edit-state', requirePermission('profile.view'), async (req, res) => {
api/src\modules\students\profile.routes.js:63:router.post('/change-requests/:id/:decision', requirePermission('profile.update'), async (req, res) => {
api/src\modules\announcements\announcements.routes.js:8:router.get('/', async (req, res) => res.json({ success: true, ...await store.list(req.student) }));
api/src\modules\announcements\announcements.routes.js:9:router.patch('/:id/read', async (req, res) => {
api/src\modules\recruiters\recruiter.routes.js:21:router.get('/companies', requirePermission('company.view'), (req, res) => send(res, async () => ({ companies: await content.companies() })));
api/src\modules\recruiters\recruiter.routes.js:22:router.get('/overview', requirePermission('portal.overview'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruiter.routes.js:45:router.get('/jobs', requirePermission('job.view'), (req, res) => send(res, async () => ({ jobPosts: (await content.jobs(req.query.status)).filter(job => job.createdBy === req.student.id) })));
api/src\modules\recruiters\recruiter.routes.js:47:router.post('/jobs', requirePermission('job.create'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruiter.routes.js:54:router.patch('/jobs/:id', requirePermission('job.update'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruiter.routes.js:61:router.delete('/jobs/:id', requirePermission('job.update'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruiter.routes.js:68:router.post('/jobs/:id/submit', requirePermission('job.update'), (req, res) => send(res, async () => { await ownJob(req); return { jobPost: await content.submitJobForApproval(req.params.id, req.student.id) }; }));
api/src\modules\recruiters\recruiter.routes.js:71:router.get('/jobs/:id/applications', requirePermission('application.view'), (req, res) => send(res, async () => { await ownJob(req); return { applications: await content.applications(req.params.id) }; }));
api/src\modules\recruiters\recruiter.routes.js:77:router.get('/shared-candidates', requirePermission('share.view'), (req, res) => send(res, async () => {
api/src\modules\recruiters\recruiter.routes.js:114:router.get('/shared-candidates/:shareId', requirePermission('share.view'), (req, res) => send(res, async () => ({ share: await shares.getForRecruiter(req.params.shareId, req.student.id) })));
api/src\modules\recruiters\recruiter.routes.js:115:router.post('/shared-candidates/:shareId/feedback', requirePermission('share.feedback'), (req, res) => send(res, async () => ({ share: await shares.recordFeedback(req.params.shareId, req.student.id, req.body) })));
api/src\modules\applications\opportunity.routes.js:11:router.get('/', requirePermission('opportunity.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:20:router.get('/mine', requirePermission('application.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:50:router.get('/mine/:id/timeline', requirePermission('application.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:78:router.get('/:id/eligibility', requirePermission('opportunity.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:97:router.get('/stats', requirePermission('opportunity.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:146:router.get('/saved-searches', requirePermission('opportunity.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:155:router.post('/saved-searches', requirePermission('opportunity.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:174:router.delete('/saved-searches/:id', requirePermission('opportunity.view'), async (req, res) => {
api/src\modules\applications\opportunity.routes.js:186:router.post('/:id/applications', requirePermission('application.create'), async (req, res) => {
api/src\modules\students\settings.routes.js:2:const router = require('express').Router(); const auth = require('../../shared/authenticate'); const c = require('./profile.controller'); const studentStore = require('../students/studentStore'); const rateLimit = require('../../shared/rateLimit'); router.use(auth); router.patch('/security/password', requirePermission('account.manage'), c.changePassword); router.post('/security/sessions/revoke-all', requirePermission('account.manage'), rateLimit({ windowMs: 10 * 60_000, max: 5, message: 'Too many requests. Please wait a few minutes.' }), async (req, res) => { try { await studentStore.deleteSessionsForUser(req.student.id); res.clearCookie('pf_session', { path: '/' }).json({ success: true, message: 'You have been signed out of all devices.' }); } catch (e) { res.status(e.statusCode || 400).json({ success: false, message: e.message }); } }); router.get('/privacy', requirePermission('account.manage'), c.get); router.patch('/privacy', requirePermission('account.manage'), c.update('profileSettings')); module.exports = router;
api/src\modules\preferences\preference.routes.js:15:router.post('/', async (req, res) => {
api/src\modules\preferences\preference.routes.js:28:router.get('/', softAuthenticate, (req, res) => {
api/src\modules\students\publicShare.routes.js:69:router.get('/me', auth, requirePermission('profile.share'), async (req, res) => {
api/src\modules\students\publicShare.routes.js:91:router.post('/me', auth, requirePermission('profile.share'), async (req, res) => {
api/src\modules\students\publicShare.routes.js:122:router.patch('/me', auth, requirePermission('profile.share'), async (req, res) => {
api/src\modules\students\publicShare.routes.js:133:router.delete('/me', auth, requirePermission('profile.share'), async (req, res) => {
api/src\modules\students\publicShare.routes.js:156:router.get('/p/:token', async (req, res) => {
api/src\modules\admin\recruitment.routes.js:24:router.get('/recommendations', requirePermission('recruitment.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\recruitment.routes.js:61:router.post('/recommendations/refresh', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ recommendations: await recruitmentPriority.generateRecommendations({ actorId: req.student.id, persist: true }) })));
api/src\modules\admin\recruitment.routes.js:63:router.get('/recommendations/:id', requirePermission('recruitment.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\recruitment.routes.js:71:router.post('/recommendations/:id/decision', requirePermission('recruitment.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\recruitment.routes.js:102:router.get('/settings', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ settings: await recruitment.getRecruitmentSettings() })));
api/src\modules\admin\recruitment.routes.js:103:router.put('/settings', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ settings: await recruitment.updateRecruitmentSettings(req.body, req.student.id) })));
api/src\modules\admin\recruitment.routes.js:107:router.get('/engagements', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ engagements: await recruitment.listEngagementsWithMeta(req.query.companyId ? { companyId: req.query.companyId } : {}) })));
api/src\modules\admin\recruitment.routes.js:108:router.get('/engagements/:id', requirePermission('recruitment.manage'), (req, res) => send(res, async () => recruitment.getEngagementDetail(req.params.id)));
api/src\modules\admin\recruitment.routes.js:110:router.post('/engagements/preview-proposal', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ proposal: await recruitment.buildProposalPreview(req.body) })));
api/src\modules\admin\recruitment.routes.js:111:router.post('/engagements', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ engagement: await recruitment.createProposal(req.body, req.student.id) })));
api/src\modules\admin\recruitment.routes.js:112:router.post('/engagements/:id/send', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ ...await recruitment.sendProposal(req.params.id, req.student.id) })));
api/src\modules\admin\recruitment.routes.js:113:router.post('/engagements/:id/status', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ engagement: await recruitment.universityUpdateStatus(req.params.id, req.student.id, req.body) })));
api/src\modules\admin\recruitment.routes.js:115:router.patch('/engagements/:id', requirePermission('recruitment.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\recruitment.routes.js:133:router.delete('/engagements/:id', requirePermission('recruitment.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\recruitment.routes.js:143:router.get('/engagements/:id/messages', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ messages: await recruitment.getTimeline(req.params.id) })));
api/src\modules\admin\recruitment.routes.js:144:router.post('/engagements/:id/messages', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ message: await recruitment.postMessage(req.params.id, 'university', req.student.id, req.body) })));
api/src\modules\admin\recruitment.routes.js:145:router.get('/engagements/:id/summary', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ summary: await recruitment.summarizeCommunication(req.params.id) })));
api/src\modules\admin\recruitment.routes.js:149:router.post('/engagements/:id/analyze-role', requirePermission('recruitment.manage'), (req, res) => send(res, async () => recruitment.analyzeEngagementRole(req.params.id, req.student.id)));
api/src\modules\admin\recruitment.routes.js:150:router.get('/engagements/:id/matches', requirePermission('recruitment.manage', 'student.search'), (req, res) => send(res, async () => recruitment.matchCandidates(req.params.id, { limit: Number(req.query.limit) || 50 })));
api/src\modules\admin\recruitment.routes.js:151:router.get('/engagements/:id/resume-recommendation/:studentId', requirePermission('recruitment.manage', 'student.search'), (req, res) => send(res, async () => recruitment.recommendResumes(req.params.id, req.params.studentId)));
api/src\modules\admin\recruitment.routes.js:152:router.get('/engagements/:id/brief/:studentId', requirePermission('recruitment.manage', 'student.search'), (req, res) => send(res, async () => ({ brief: await recruitment.generateCandidateBrief(req.params.id, req.params.studentId, { resumeId: req.query.resumeId }) })));
api/src\modules\admin\recruitment.routes.js:156:router.get('/shares', requirePermission('recruitment.manage', 'share.view'), (req, res) => send(res, async () => ({ shares: await store.listShares(req.query.engagementId ? { engagementId: req.query.engagementId } : {}) })));
api/src\modules\admin\recruitment.routes.js:157:router.post('/shares', requirePermission('recruitment.manage', 'share.create'), (req, res) => send(res, async () => ({ share: await recruitment.shareCandidate(req.body, req.student.id) })));
api/src\modules\admin\recruitment.routes.js:158:router.post('/shares/:id/approve-resume', requirePermission('recruitment.manage', 'share.create'), (req, res) => send(res, async () => {
api/src\modules\admin\recruitment.routes.js:162:router.post('/shares/:id/revoke', requirePermission('recruitment.manage', 'share.create'), (req, res) => send(res, async () => ({ share: await recruitment.revokeShare(req.params.id, req.student.id, req.body.reason) })));
api/src\modules\admin\recruitment.routes.js:175:router.post('/tailor-bulk', requirePermission('recruitment.manage', 'student.search', 'resume.tailor'), (req, res) => send(res, async () => {
api/src\modules\admin\recruitment.routes.js:233:router.get('/pipeline', requirePermission('recruitment.manage'), (req, res) => send(res, async () => ({ stages: recruitment.PIPELINE_STAGES })));
api/src\modules\admin\recruitment.routes.js:234:router.get('/dashboard', requirePermission('recruitment.manage'), (req, res) => send(res, async () => recruitment.getDashboard()));
api/src\modules\auth\auth.routes.js:31:router.post('/login', loginLimiter, async (req, res) => {
api/src\modules\auth\auth.routes.js:41:router.post('/logout', async (req, res) => {
api/src\modules\auth\auth.routes.js:47:router.get('/me', async (req, res) => {
api/src\modules\auth\auth.routes.js:53:router.post('/forgot-password', forgotLimiter, async (req, res) => {
api/src\modules\auth\auth.routes.js:60:router.post('/reset-password', resetLimiter, async (req, res) => {
api/src\modules\auth\auth.routes.js:65:router.post('/change-password', authenticate, passwordLimiter, async (req, res, next) => {
api/src\modules\auth\auth.routes.js:73:router.get('/sessions', authenticate, requirePermission('account.manage'), async (req, res) => {
api/src\modules\auth\auth.routes.js:77:router.delete('/sessions/:id', authenticate, requirePermission('account.manage'), async (req, res) => {
api/src\modules\students\story.routes.js:18:router.get('/me/summary', requirePermission('story.view'), async (req, res) => {
api/src\modules\students\story.routes.js:22:router.post('/me/summary', requirePermission('story.generate'), async (req, res) => {
api/src\modules\onboarding\onboarding.routes.js:14:router.post('/check-email', checkLimiter, (req, res, next) => onboardingController.checkEmail(req, res, next));
api/src\modules\onboarding\onboarding.routes.js:17:router.post('/verify-roll-number', (req, res, next) => onboardingController.verifyRollNumber(req, res, next));
api/src\modules\onboarding\onboarding.routes.js:20:router.post('/register', registerLimiter, (req, res, next) => onboardingController.register(req, res, next));
api/src\modules\onboarding\onboarding.routes.js:23:router.post('/verify-email', (req, res, next) => onboardingController.verifyEmail(req, res, next));
api/src\modules\onboarding\onboarding.routes.js:26:router.post('/complete', auth, requirePermission('onboarding.complete'), (req, res, next) => onboardingController.complete(req, res, next));
api/src\modules\notifications\notification.routes.js:8:router.get('/stream',sseKeyGate,auth, requirePermission('notification.view'),(req,res)=>{res.setHeader('Content-Type','text/event-stream');res.setHeader('Cache-Control','no-cache, no-transform');res.setHeader('Connection','keep-alive');res.setHeader('X-Accel-Buffering','no');res.flushHeaders();res.write(': connected\n\n');const unsubscribe=bus.subscribe(req.student.id,res);const keepAlive=setInterval(()=>{try{res.write(': ping\n\n');}catch{/* handled by close */}},25_000);req.on('close',()=>{clearInterval(keepAlive);unsubscribe();});});
api/src\modules\notifications\notification.routes.js:10:router.get('/', requirePermission('notification.view'),async(req,res,next)=>{try{await announcements.publishDue();const notifications=await store.getNotifications(req.student.id);res.json({success:true,notifications,unreadCount:notifications.filter(n=>!n.isRead).length});}catch(e){next(e)}});
api/src\modules\notifications\notification.routes.js:11:router.patch('/:id/read', requirePermission('notification.update'),async(req,res,next)=>{try{const notifications=await store.markNotificationRead(req.student.id,req.params.id);res.json({success:true,notifications,unreadCount:notifications.filter(n=>!n.isRead).length});}catch(e){next(e)}});
api/src\modules\notifications\notification.routes.js:12:router.patch('/read-all', requirePermission('notification.update'),async(req,res,next)=>{try{const notifications=await store.markAllNotificationsRead(req.student.id);res.json({success:true,notifications,unreadCount:notifications.filter(n=>!n.isRead).length});}catch(e){next(e)}});
api/src\modules\notifications\notification.routes.js:13:router.delete('/', requirePermission('notification.update'),async(req,res,next)=>{try{const notifications=await store.clearNotifications(req.student.id);res.json({success:true,notifications,unreadCount:0});}catch(e){next(e)}});
api/src\modules\resumes\resume.routes.js:17:router.get('/', requirePermission('resume.view'), controller.list);
api/src\modules\resumes\resume.routes.js:18:router.get('/categories', requirePermission('resume.view'), controller.listCategories);
api/src\modules\resumes\resume.routes.js:19:router.post('/categories', requirePermission('resume.create'), controller.createCategory);
api/src\modules\resumes\resume.routes.js:20:router.patch('/categories/:name', requirePermission('resume.update'), controller.renameCategory);
api/src\modules\resumes\resume.routes.js:21:router.delete('/categories/:name', requirePermission('resume.delete'), controller.deleteCategory);
api/src\modules\resumes\resume.routes.js:22:router.post('/upload', requirePermission('resume.create'), uploadLimiter, resumeUpload, controller.upload);
api/src\modules\resumes\resume.routes.js:23:router.post('/studio', requirePermission('resume.create'), uploadLimiter, controller.createStudioResume);
api/src\modules\resumes\resume.routes.js:24:router.post('/tailor', requirePermission('resume.tailor'), aiLimiter, controller.tailor);
api/src\modules\resumes\resume.routes.js:25:router.post('/export-pdf', requirePermission('resume.export'), pdfLimiter, exportPdf);
api/src\modules\resumes\resume.routes.js:26:router.put('/:resumeId/file', requirePermission('resume.update'), uploadLimiter, resumeUpload, controller.replace);
api/src\modules\resumes\resume.routes.js:27:router.get('/:resumeId/file', requirePermission('resume.view'), (req, res, next) => req.query.mode === 'download' ? pdfLimiter(req, res, next) : next(), controller.getFile);
api/src\modules\resumes\resume.routes.js:28:router.patch('/:resumeId/tags', requirePermission('resume.update'), controller.updateTags);
api/src\modules\resumes\resume.routes.js:29:router.patch('/:resumeId/filename', requirePermission('resume.update'), controller.rename);
api/src\modules\resumes\resume.routes.js:30:router.patch('/:resumeId/category', requirePermission('resume.update'), controller.updateCategory);
api/src\modules\resumes\resume.routes.js:31:router.patch('/:resumeId/extracted', requirePermission('resume.update'), controller.updateExtractedData);
api/src\modules\resumes\resume.routes.js:32:router.post('/:resumeId/analyze', requirePermission('resume.update'), aiLimiter, controller.analyze);
api/src\modules\resumes\resume.routes.js:33:router.post('/:resumeId/reparse', requirePermission('resume.update'), aiLimiter, controller.analyze);
api/src\modules\resumes\resume.routes.js:34:router.put('/:resumeId/default', requirePermission('resume.update'), controller.setDefault);
api/src\modules\resumes\resume.routes.js:35:router.delete('/:resumeId', requirePermission('resume.delete'), controller.remove);
api/src\modules\admin\admin.routes.js:29:router.get('/me', requirePermission('portal.overview'), (req, res) => {
api/src\modules\admin\admin.routes.js:33:router.get('/users', requirePermission('user.view'), (req, res) => send(res, async () => ({ users: await users.list() })));
api/src\modules\admin\admin.routes.js:34:router.get('/users/overview', requirePermission('user.view'), (req, res) => send(res, async () => ({ overview: await users.overview() })));
api/src\modules\admin\admin.routes.js:35:router.get('/users/page', requirePermission('user.view'), (req, res) => send(res, () => directory.pageUsers(req.query, req.student.permissions.includes('user.view_ip'))));
api/src\modules\admin\admin.routes.js:36:router.get('/users/export', requirePermission('user.view'), async (req, res) => {
api/src\modules\admin\admin.routes.js:40:router.get('/users/assignable-roles', (req, res, next) => {
api/src\modules\admin\admin.routes.js:47:router.patch('/users/bulk', (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:74:router.get('/users/:id', requirePermission('user.view'), (req, res) => send(res, async () => ({ user: await users.getDetail(req.params.id, req.student.permissions.includes('user.view_ip')) })));
api/src\modules\admin\admin.routes.js:75:router.get('/overview', requirePermission('portal.overview', 'user.view', 'job.view', 'company.view', 'application.view'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:94:router.post('/users', requirePermission('user.create'), (req, res) => send(res, async () => ({ user: await access.mutate(req.student, 'user.create', actor => users.create(req.body, { actor })) })));
api/src\modules\admin\admin.routes.js:95:router.post('/users/import', requirePermission('user.create'), (req, res) => send(res, async () => ({ summary: await access.mutate(req.student, 'user.create', actor => users.importRows(req.body.rows, actor)) })));
api/src\modules\admin\admin.routes.js:96:router.patch('/users/:id/role', requirePermission('user.update'), (req, res) => send(res, async () => ({ user: await access.mutate(req.student, 'user.update', actor => users.setRole(req.params.id, req.body.role, actor)) })));
api/src\modules\admin\admin.routes.js:97:router.patch('/users/:id/block', requirePermission('user.block'), (req, res) => send(res, async () => ({ user: await access.mutate(req.student, 'user.block', actor => users.setBlocked(req.params.id, Boolean(req.body.blocked), actor.id)) })));
api/src\modules\admin\admin.routes.js:98:router.delete('/users/:id', requirePermission('user.delete'), (req, res) => send(res, async () => ({ deleted: await access.mutate(req.student, 'user.delete', actor => users.deleteAccount(req.params.id, actor.id)) })));
api/src\modules\admin\admin.routes.js:100:router.post('/uploads/signature', requirePermission('upload.sign'), (req, res) => {
api/src\modules\admin\admin.routes.js:109:router.get('/companies', requirePermission('company.view'), (req, res) => send(res, async () => ({ companies: await content.companies() })));
api/src\modules\admin\admin.routes.js:110:router.post('/companies/import', requirePermission('company.manage'), (req, res) => send(res, async () => ({ summary: await content.importCompanies(req.body.rows, req.student.id) })));
api/src\modules\admin\admin.routes.js:111:router.post('/companies', requirePermission('company.manage'), (req, res) => send(res, async () => ({ company: await content.createCompany(req.body, req.student.id) })));
api/src\modules\admin\admin.routes.js:112:router.patch('/companies/:id', requirePermission('company.manage'), (req, res) => send(res, async () => ({ company: await content.updateCompany(req.params.id, req.body) })));
api/src\modules\admin\admin.routes.js:113:router.delete('/companies/:id', requirePermission('company.manage'), (req, res) => send(res, async () => ({ company: await content.archiveCompany(req.params.id) })));
api/src\modules\admin\admin.routes.js:118:router.get('/job-posts', requirePermission('job.view'), (req, res) => send(res, async () => ({ jobPosts: await content.jobs(req.query.status) })));
api/src\modules\admin\admin.routes.js:119:router.post('/job-posts', requirePermission('job.create'), (req, res) => send(res, async () => ({ jobPost: await content.createJob(req.body, req.student.id) })));
api/src\modules\admin\admin.routes.js:120:router.patch('/job-posts/:id', requirePermission('job.update'), (req, res) => send(res, async () => ({ jobPost: await content.updateJob(req.params.id, req.body, { editorId: req.student.id }) })));
api/src\modules\admin\admin.routes.js:121:router.get('/job-posts/:id', requirePermission('job.view'), (req, res) => send(res, async () => ({ jobPost: await content.getJobPost(req.params.id) })));
api/src\modules\admin\admin.routes.js:123:router.post('/job-posts/:id/review', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.reviewJob(req.params.id, req.student.id, { decision: req.body.decision, note: req.body.note }) })));
api/src\modules\admin\admin.routes.js:125:router.post('/job-posts/:id/publish', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.publishJob(req.params.id, req.student.id) })));
api/src\modules\admin\admin.routes.js:126:router.post('/job-posts/:id/unpublish', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.unpublishJob(req.params.id) })));
api/src\modules\admin\admin.routes.js:127:router.post('/job-posts/:id/reopen', requirePermission('job.publish'), (req, res) => send(res, async () => ({ jobPost: await content.reopenJob(req.params.id) })));
api/src\modules\admin\admin.routes.js:128:router.post('/jd/analyze', requirePermission('jd.analyze'), jdLimiter, (req, res) => send(res, async () => jdAnalyzer.analyze(req.body)));
api/src\modules\admin\admin.routes.js:129:router.get('/applications', requirePermission('application.view'), (req, res) => send(res, async () => ({ applications: await content.applications(req.query.jobPostId) })));
api/src\modules\admin\admin.routes.js:130:router.patch('/applications/bulk', requirePermission('application.manage'), (req, res) => send(res, async () => ({ result: await content.updateApplicationsBulk(req.body.ids, req.body) })));
api/src\modules\admin\admin.routes.js:131:router.patch('/applications/:id', requirePermission('application.manage'), (req, res) => send(res, async () => ({ application: await content.updateApplication(req.params.id, req.body) })));
api/src\modules\admin\admin.routes.js:136:router.get('/placement-policy', requirePermission('policy.manage'), (req, res) => send(res, async () => ({ policy: await placementPolicy.getPolicy() })));
api/src\modules\admin\admin.routes.js:137:router.put('/placement-policy', requirePermission('policy.manage'), (req, res) => send(res, async () => ({ policy: await placementPolicy.updatePolicy(req.body, req.student.id) })));
api/src\modules\admin\admin.routes.js:143:router.get('/students', requirePermission('student.search'), (req, res) => send(res, async () => studentSearch.search(req.query)));
api/src\modules\admin\admin.routes.js:144:router.get('/students/:id', requirePermission('student.search'), (req, res) => send(res, async () => ({ student: await studentSearch.getStudentDetail(req.params.id) })));
api/src\modules\admin\admin.routes.js:149:router.get('/shares', requirePermission('share.view'), (req, res) => send(res, async () => ({ shares: await shares.listForAdmin() })));
api/src\modules\admin\admin.routes.js:150:router.post('/shares', requirePermission('share.create'), (req, res) => send(res, async () => ({ share: await shares.createShare({ ...req.body, createdBy: req.student.id }) })));
api/src\modules\admin\admin.routes.js:151:router.get('/recruiters', requirePermission('share.create'), (req, res) => send(res, async () => ({ recruiters: await users.list().then(list => list.filter(user => user.rolePortal === 'recruiter')) })));
api/src\modules\admin\admin.routes.js:154:router.get('/logs', requirePermission('audit.view'), (req, res) => send(res, async () => ({ logs: await auditLog.list(req.query), actions: await auditLog.actions() })));
api/src\modules\admin\admin.routes.js:156:router.get('/roles', requirePermission('role.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:162:router.post('/roles', requirePermission('role.manage'), (req, res) => send(res, async () => ({ role: await access.mutate(req.student, 'role.manage', actor => access.writeRole(actor, null, req.body)) })));
api/src\modules\admin\admin.routes.js:163:router.patch('/roles/:id', requirePermission('role.manage'), (req, res) => send(res, async () => ({ role: await access.mutate(req.student, 'role.manage', actor => access.writeRole(actor, req.params.id, req.body)) })));
api/src\modules\admin\admin.routes.js:164:router.delete('/roles/:id', requirePermission('role.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:168:router.get('/users/:id/permissions', requirePermission('role.manage', 'user.view'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:173:router.patch('/users/:id/permissions', requirePermission('role.manage', 'user.update'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:183:router.get('/profile-edit/rules', requirePermission('profile.lock.manage'), (req, res) => send(res, async () => ({ rules: await edits.listRules(), sections: edits.sections })));
api/src\modules\admin\admin.routes.js:184:router.put('/profile-edit/rules', requirePermission('profile.lock.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:188:router.get('/profile-edit/requests', requirePermission('profile.change.approve'), (req, res) => send(res, async () => ({ requests: await edits.list({ status: req.query.status || 'pending' }) })));
api/src\modules\admin\admin.routes.js:189:router.post('/profile-edit/requests/review', requirePermission('profile.change.approve'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:201:router.get('/api-keys', requirePermission('apikey.manage'), (req, res) => send(res, () => personalKeys.list(req.student.id, req.query.search)));
api/src\modules\admin\admin.routes.js:202:router.get('/api-keys/documentation', requirePermission('apikey.manage'), (req, res) => send(res, async () => ({
api/src\modules\admin\admin.routes.js:206:router.post('/api-keys', requirePermission('apikey.manage'), (req, res) => {
api/src\modules\admin\admin.routes.js:210:router.delete('/api-keys/:id', requirePermission('apikey.manage'), (req, res) => send(res, async () => {
api/src\modules\admin\admin.routes.js:215:router.get('/announcements', requirePermission('announcement.manage'), (req, res) => send(res, async () => ({
api/src\modules\admin\admin.routes.js:218:router.post('/announcements', requirePermission('announcement.manage'), (req, res) => send(res, async () => ({
api/src\modules\admin\admin.routes.js:221:router.patch('/announcements/:id', requirePermission('announcement.manage'), (req, res) => send(res, async () => ({
~~~
