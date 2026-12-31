<div align="center">

<img src="docs/assets/hero-banner.png" alt="Pathfolio: Student Lifecycle & Career Portal" width="100%" />

<br />

### *"Every student leaves college not just with a degree, but with a living record of who they became, and a clear, evidence-based view of where that record can take them next."*

<p>
  <a href="https://pathfolio.potenfyr.in"><img src="https://img.shields.io/badge/Web_Portal-Live-264E36?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Web Portal" /></a>
  <a href="https://github.com/PathfolioApp/Pathfolio-Web/releases/tag/android-latest"><img src="https://img.shields.io/badge/Android_APK-v1.0.3-4A7A5D?style=for-the-badge&logo=android&logoColor=white" alt="Android APK v1.0.3" /></a>
  <img src="https://img.shields.io/badge/React_18-Vite-18201C?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 18 + Vite" />
  <img src="https://img.shields.io/badge/Express-Node.js-18201C?style=for-the-badge&logo=nodedotjs&logoColor=339933" alt="Node.js + Express" />
  <img src="https://img.shields.io/badge/Flutter_3.38-Dart_3.10-18201C?style=for-the-badge&logo=flutter&logoColor=02569B" alt="Flutter" />
  <img src="https://img.shields.io/badge/License-MIT-5F6B65?style=for-the-badge" alt="MIT License" />
</p>

[Portals](#-three-portals-one-platform) · [Showcase](#-product-showcase) · [Design System](DESIGN.md) · [Architecture](#-architecture--workflow) · [Quick Start](#-quick-start) · [Android App](#-android-app-mobile) · [API Reference](#-api-reference)

</div>

---

## ✨ Three Portals, One Platform

**PathfolioApp** is a modular Student Lifecycle & Career Portal (SLCP) built around three role-based portals (**Student**, **Recruiter**, and **Admin / T&P Cell**) sharing one authentication session, one calm editorial design system, and one REST API, alongside a native **Flutter Android companion app**.

| Portal | Audience | Core Capabilities |
| :--- | :--- | :--- |
| **Public & Onboarding** | Prospective Students | Landing experience, policy pages, and a 12-stage email-first registration & verification journey |
| **Student Portal** | Students (Web & Android) | Living story timeline, academic & internship dossier, multi-resume R2 manager, placement feed, and settings |
| **Recruiter Portal** | Hiring Partners | Invite-only onboarding, job-post submission (admin-moderated), and curated candidate shortlists with feedback |
| **Admin Portal (T&P)** | Placement Cell | Job approval & publishing, admin-only student search & filtering, recruiter candidate shares, users, companies, and JD analyser |

---

## 🎨 Studio Mockups

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/web-portal-mockup.jpg" alt="Pathfolio Web Student Portal & Resume Studio Mockup" width="100%" />
      <br />
      <sub><strong>Student Portal & ATS Resume Studio</strong> · Live A4 PDF preview & section editor</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/admin-recruiter-mockup.jpg" alt="Pathfolio Admin T&P & Recruiter Portals Mockup" width="100%" />
      <br />
      <sub><strong>Admin T&P & Recruiter Portals</strong> · Campus moderation & curated candidate shortlists</sub>
    </td>
  </tr>
</table>

<div align="center">
  <img src="docs/assets/mobile-showcase.jpg" alt="Pathfolio Android Companion Mockup" width="88%" />
  <br />
  <sub><strong>Pathfolio for Android</strong> · Student Dashboard, Placements, and Resume Studio</sub>
</div>

---

## 📸 Product Showcase

### Web Platform (`pathfolio.potenfyr.in`)

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/web-landing.png" alt="Pathfolio Web Landing Page" width="100%" />
      <br />
      <sub><strong>Public Landing & Living Record</strong> · Editorial typography & onboarding entry</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/web-signin.png" alt="Pathfolio Portal Sign-In" width="100%" />
      <br />
      <sub><strong>Portal-Aware Sign-In</strong> · Unified session authentication</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/web-student-dashboard.png" alt="Student Dashboard" width="100%" />
      <br />
      <sub><strong>Student Dashboard</strong> · Journey overview, milestones & profile checklist</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/web-student-resume-studio.png" alt="Resume Studio" width="100%" />
      <br />
      <sub><strong>Resume Studio</strong> · Multi-template ATS builder with live A4 PDF preview</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/web-admin-overview.png" alt="Admin T&P Overview" width="100%" />
      <br />
      <sub><strong>Admin T&P Portal</strong> · Campus metrics, job moderation & talent discovery</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/assets/screenshots/web-recruiter-overview.png" alt="Recruiter Hiring Dashboard" width="100%" />
      <br />
      <sub><strong>Recruiter Portal</strong> · Hiring dashboard, job submissions & shared candidates</sub>
    </td>
  </tr>
</table>

### Android App (`in.potenfyr.pathfolio`)

Built with Flutter 3.38.9, Dart 3.10, and Material 3 featuring a compact icon-only floating glass navigation dock, horizontal swipe transitions (`PageView`), **System / Light / Dark** modes with four editorial color palettes (**Forest**, **Monochrome**, **Midnight**, **Espresso**), smart email-first Sign-In, subtle **Holiday** app icon switcher, focus timers with Android 16 live status-bar promotion, **Shorebird OTA** readiness (`mobile/shorebird.yaml`), and full-stack **Announcements** with 5 emoji reactions (`👍`, `🎉`, `❤️`, `🔥`, `👏`), comments, push notifications, and admin targeting (pan-college, courses, departments, batches, roles, and roll number ranges).

<table>
  <tr>
    <td width="16.6%" align="center">
      <img src="docs/assets/screenshots/mobile-signin.png" alt="Android Sign-In" width="100%" />
      <br />
      <sub><strong>Sign In</strong></sub>
    </td>
    <td width="16.6%" align="center">
      <img src="docs/assets/screenshots/mobile-dashboard.png" alt="Android Dashboard" width="100%" />
      <br />
      <sub><strong>Dashboard</strong></sub>
    </td>
    <td width="16.6%" align="center">
      <img src="docs/assets/screenshots/mobile-placements.png" alt="Android Placements" width="100%" />
      <br />
      <sub><strong>Placements</strong></sub>
    </td>
    <td width="16.6%" align="center">
      <img src="docs/assets/screenshots/mobile-resumes.png" alt="Android Resumes" width="100%" />
      <br />
      <sub><strong>Resumes</strong></sub>
    </td>
    <td width="16.6%" align="center">
      <img src="docs/assets/screenshots/mobile-profile.png" alt="Android Profile" width="100%" />
      <br />
      <sub><strong>Profile</strong></sub>
    </td>
    <td width="16.6%" align="center">
      <img src="docs/assets/screenshots/mobile-more.png" alt="Android More" width="100%" />
      <br />
      <sub><strong>Workspace</strong></sub>
    </td>
  </tr>
</table>

<div align="center">
  <a href="https://github.com/PathfolioApp/Pathfolio-Web/releases/tag/android-latest">
    <img src="https://img.shields.io/badge/Download_Latest_APK-android--latest-264E36?style=for-the-badge&logo=android&logoColor=white" alt="Download Latest APK" />
  </a>
  <a href="mobile/README.md">
    <img src="https://img.shields.io/badge/Android_Docs-mobile%2FREADME.md-4A7A5D?style=for-the-badge&logo=flutter&logoColor=white" alt="Android Docs" />
  </a>
</div>

<details>
<summary><strong>🖼️ Full Screenshot Gallery (30 Screens across Web & Android)</strong></summary>

#### Student Portal (Web)
| View | View | View |
| :--- | :--- | :--- |
| ![Student Profile](docs/assets/screenshots/web-student-profile.png)<br><sub>Profile Dossier</sub> | ![Edit Profile](docs/assets/screenshots/web-student-profile-edit.png)<br><sub>Profile Editor</sub> | ![Story](docs/assets/screenshots/web-student-story.png)<br><sub>Living Story</sub> |
| ![Placements](docs/assets/screenshots/web-student-placements.png)<br><sub>Placement Portal</sub> | ![Resumes](docs/assets/screenshots/web-student-resumes.png)<br><sub>Resume Library</sub> | ![Announcements](docs/assets/screenshots/web-student-announcements.png)<br><sub>Announcements</sub> |
| ![Settings](docs/assets/screenshots/web-student-settings.png)<br><sub>Account & Privacy Settings</sub> | | |

#### Admin & Recruiter Portals (Web)
| View | View | View |
| :--- | :--- | :--- |
| ![Recruitment](docs/assets/screenshots/web-admin-recruitment.png)<br><sub>Admin · Recruitment</sub> | ![Companies](docs/assets/screenshots/web-admin-companies.png)<br><sub>Admin · Companies</sub> | ![Job Posts](docs/assets/screenshots/web-admin-jobs.png)<br><sub>Admin · Job Posts</sub> |
| ![Applications](docs/assets/screenshots/web-admin-applications.png)<br><sub>Admin · Applications</sub> | ![Student Search](docs/assets/screenshots/web-admin-students.png)<br><sub>Admin · Student Search</sub> | ![JD Analyser](docs/assets/screenshots/web-admin-jd.png)<br><sub>Admin · JD Analyser</sub> |
| ![Candidate Shares](docs/assets/screenshots/web-admin-shares.png)<br><sub>Admin · Candidate Shares</sub> | ![Users & Access](docs/assets/screenshots/web-admin-users.png)<br><sub>Admin · Users & Access</sub> | ![Admin Announcements](docs/assets/screenshots/web-admin-announcements.png)<br><sub>Admin · Announcements</sub> |
| ![Recruiter Jobs](docs/assets/screenshots/web-recruiter-jobs.png)<br><sub>Recruiter · My Job Posts</sub> | ![Shared Candidates](docs/assets/screenshots/web-recruiter-candidates.png)<br><sub>Recruiter · Shared Candidates</sub> | |

</details>

---

## 🧭 Architecture & Workflow

### Core Placement & Moderation Flow

Recruiters never search students directly; all student discovery is moderated by the T&P Admin cell and shared outward via curated shortlists.

```mermaid
flowchart LR
    R["Recruiter Portal"] -->|"1. Creates & submits job"| A["Admin T&P Portal"]
    A -->|"2. Approves & publishes"| S["Student Portal (Web & Android)"]
    S -->|"3. Discovers & applies"| A
    A -->|"4. Filters eligible candidates & shares shortlist"| R
```

- **Job lifecycle:** `draft → pending_approval → approved | rejected → published → closed`
- **Share lifecycle:** `shared → viewed → feedback`

### Technology Stack

| Layer | Stack & Key Choices |
| :--- | :--- |
| **Web Frontend** (`frontend/`) | React 18, Vite, React Router DOM 6, Lucide React, design-token CSS (`Newsreader` + `Plus Jakarta Sans`) |
| **Backend API** (`api/`) | Node.js, Express (CommonJS), modular domain architecture, MySQL (production) + volatile dev mode |
| **Android App** (`mobile/`) | Flutter 3.38.9, Dart 3.10, `flutter_secure_storage`, `app_links`, Firebase Cloud Messaging |
| **Storage & Infra** | Cloudflare R2 (resumes & academic PDFs), Cloudinary (avatars & logos), SMTP verification emails |

<details>
<summary><strong>📂 Repository Structure (Frontend, Backend, Mobile)</strong></summary>

```text
Pathfolio-Web/
├── package.json                     # Root workspace orchestration
├── README.md
├── docs/assets/                     # README graphics & screenshots
├── api/                             # Independent Express REST API
│   └── src/
│       ├── app.js                   # Express app: middleware + module mounting
│       ├── server.js                # Server bootstrap & lifecycle
│       ├── config/                  # Environment configuration
│       ├── modules/                 # Domain modules (business ownership)
│       │   ├── auth/                #   login, logout, sessions, me
│       │   ├── onboarding/          #   12-stage email-first registration & verification
│       │   ├── students/            #   profile dossier, academics, settings
│       │   ├── recruiters/          #   own job posts (submit for approval), shared candidates
│       │   ├── admin/               #   users, companies, job posts, JD analyser
│       │   ├── applications/        #   student-facing opportunities & apply
│       │   ├── resumes/             #   resume upload, tags, R2 storage
│       │   ├── notifications/       #   in-app notifications
│       │   └── preferences/         #   cookie / consent preferences
│       └── shared/                  # Cross-module infrastructure
│           ├── authenticate.js      #   session auth (cookie / bearer → req.student)
│           ├── requireAdmin.js      #   admin-only guard
│           ├── requireRecruiter.js  #   recruiter-or-admin guard
│           ├── errorHandler.js      #   centralized error handling
│           └── textMatch.js         #   JD/profile term matching
├── frontend/                        # React + Vite client
│   └── src/
│       ├── App.jsx                  # App shell: providers + router
│       ├── app/                     # AppRoutes, guards, AuthProvider, roles, services
│       ├── layouts/                 # PortalShell, Public, Auth, Student, Recruiter, Admin
│       ├── modules/                 # Feature modules by portal
│       ├── components/              # Shared UI primitives & public Header/Footer
│       ├── hooks/                   # Shared hooks (useDebounce)
│       └── styles/                  # tokens.css, global.css
└── mobile/                          # Flutter Android student portal
    ├── lib/                         # Dart app (API client, auth, placements, resumes, profile)
    ├── android/                     # Gradle, Firebase google-services.json, signing config
    ├── scripts/                     # Local fixture & release-android.ps1 automation
    └── test/                        # Flutter widget & session tests
```

</details>

---

## 🚀 Quick Start

### Prerequisites
- **Web & API**: Node.js `v18+`, npm `v9+`
- **Android**: JDK 17, Flutter `3.38.9`, Android SDK Platforms `35`/`36`

### 1. Install & Run Web + API

```bash
npm run install:all
npm run dev
```

- **Frontend (Vite)**: `http://localhost:5173` (proxies `/api` to the backend)
- **Backend API**: `http://localhost:5000` (runs in volatile in-memory mode if MySQL is not configured)

<details>
<summary><strong>⚙️ Additional Commands, Bootstrap Admin & Environment Variables</strong></summary>

#### Independent & Production Commands

```bash
npm run start:prod       # Production pipeline
npm run dev:api          # Backend, development (port 5000)
npm run start:api        # Backend, production mode
npm run dev:frontend     # Frontend, Vite dev server
npm run start:frontend   # Frontend, production preview
```

Smoke tests from `api/`: `npm run test:smoke` (onboarding/auth/profile) and `npm run test:tnp` (complete recruiter → admin → student → admin → recruiter workflow).

#### Bootstrap Administrator (`api/.env`)

```env
BOOTSTRAP_ADMIN_EMAIL=admin@kiit.ac.in
BOOTSTRAP_ADMIN_PASSWORD=use-a-strong-password-here
BOOTSTRAP_ADMIN_NAME=Pathfolio Administrator
```

After signing in through the Admin portal, the **Users** tab supports CSV bulk import (`fullName,email,password,role,department,batchYear,rollNumber`) and role switching.

#### Backend Environment Variables (`api/.env`)

| Variable | Purpose |
| :--- | :--- |
| `HOST`, `PORT`, `NODE_ENV` | API bind address (`0.0.0.0`), port (`5000`), and environment |
| `CLIENT_ORIGIN` | Allowed exact frontend origins, comma-separated, including scheme and port |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `USE_DATABASE` | MySQL connection (required in production) |
| `SESSION_SECRET` | Session secret for production hardening |
| `BOOTSTRAP_ADMIN_*` | Initial admin account credentials |
| `STRICT_EMAIL_VERIFICATION`, `EMAIL_VERIFICATION_TOKEN_TTL_MINUTES` | Time-limited verification email enforcement |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Server-only SMTP credentials for verification email |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_FOLDER` | Image/attachment storage |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT`, `R2_PUBLIC_URL` | Resume & document storage |

#### Frontend Environment Variables (`frontend/.env`)

| Variable | Purpose |
| :--- | :--- |
| `VITE_HOST`, `VITE_PORT` | Vite bind address and port |
| `VITE_API_BASE_URL` | API URL embedded in production bundle (keep empty for same-origin `/api/...`) |
| `VITE_API_PROXY_TARGET` | API target used by the Vite dev proxy |

</details>

---

## 📱 Android App (`mobile/`)

The Android student portal (`in.potenfyr.pathfolio`) runs against the Pathfolio REST API using opaque bearer tokens stored in Android-backed secure storage. See [mobile/README.md](mobile/README.md) for local emulator setup and Firebase push details.

### Automated Local Release

```powershell
# Bumps patch version, runs flutter analyze & test, builds & signs APK,
# verifies signature, commits pubspec.yaml, and publishes to android-v<version> & android-latest
.\mobile\scripts\release-android.ps1
```

GitHub Actions ([android.yml](.github/workflows/android.yml)) also builds signed APKs/AABs and preserves versioned releases (`android-v<version>`) alongside `android-latest`.

---

## 🔌 API Reference

All three web portals and the Android app share the same REST API surface (`pf_session` HTTP-only cookie on web; `Authorization: Bearer <token>` on mobile).

<details>
<summary><strong>📡 View All Endpoints & Module Authoring Guidelines</strong></summary>

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health status |
| `POST` | `/api/onboarding/check-email` | Institutional email format + duplicate detection; returns derived roll number |
| `POST` | `/api/onboarding/verify-roll-number` | Institutional roll verification |
| `POST` | `/api/onboarding/register` | Full payload validation with consent enforcement |
| `POST` | `/api/onboarding/verify-email` | Consumes verification token and creates the account |
| `POST` | `/api/auth/login` · `/api/auth/logout` | Session management |
| `GET` | `/api/auth/me` | Current session |
| `GET/PATCH` | `/api/profile/*` | Profile dossier sections (personal, DOB, interests, achievements, internships, academics) |
| `PATCH` | `/api/settings/security/password` | Password change |
| `GET` | `/api/notifications` | In-app notifications |
| `GET` | `/api/opportunities` | Published job posts (students) |
| `POST` | `/api/opportunities/:id/applications` | Apply to a role (deadline + eligibility + duplicate checks) |
| `GET/POST/PATCH/DELETE` | `/api/resumes/*` | Resume upload and management |
| `GET/POST/PATCH/DELETE` | `/api/recruiter/jobs/*` | Recruiter's own job posts |
| `POST` | `/api/recruiter/jobs/:id/submit` | Submit a draft/rejected job for admin approval |
| `GET` | `/api/recruiter/shared-candidates` | Candidate lists shared by admin (no student search) |
| `GET` | `/api/recruiter/shared-candidates/:id` | Open a share (marks viewed); whitelisted profile fields only |
| `POST` | `/api/recruiter/shared-candidates/:id/feedback` | Record per-student recruiter feedback |
| `GET` | `/api/admin/students` · `/api/admin/students/:id` | **Admin-only** student search/filtering and detail |
| `GET/POST` | `/api/admin/shares` | Share history / create a recruiter share |
| `GET` | `/api/admin/recruiters` | Recruiter directory for share targeting |
| `POST` | `/api/admin/job-posts/:id/review` · `/publish` · `/unpublish` · `/reopen` | **Admin-only** job moderation & lifecycle |
| `GET/POST/PATCH/DELETE` | `/api/admin/*` | Users, companies, job posts, applications, JD analysis |

### Adding a New Module
- **Backend**: Create `api/src/modules/<domain>/` with routes, controller/service, and protect with `shared/authenticate.js` + role guards. Mount in `api/src/app.js`.
- **Frontend**: Create `frontend/src/modules/<portal>/<feature>/`, register in `src/app/router/AppRoutes.jsx`, and add nav entry in `src/layouts/<Portal>Layout/`.
- **Boundaries**: Shared UI goes to `components/ui/` only when used by 2+ portals; reuse `styles/tokens.css` tokens.

</details>

---

## 📋 Scope & Roadmap

- [x] Public landing page, policy pages, and 12-stage email-first student onboarding
- [x] Invite-only recruiter onboarding, job moderation workflow, and admin-curated candidate shares
- [x] Student dossier, academics, internships, achievements, R2 resume studio, placements, and settings
- [x] Admin portal with student search/filtering, bulk user import, company management, and JD analyser
- [x] Native Flutter Android student app (`in.potenfyr.pathfolio`) with FCM push & automated release pipeline
- [ ] Career prediction & mentoring workflows
- [ ] Interview scheduling within the recruiter portal
- [ ] Institutional reports & analytics exports and full SSO / LDAP integration
