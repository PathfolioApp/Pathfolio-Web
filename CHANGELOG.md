# Changelog

PathfolioApp is currently in **alpha**. This file tracks notable changes across the web portal, backend API, and Android app using alpha version numbers.

## 0.14.0-alpha (Android 1.0.14)

- Added four selectable color themes in the Android app (**Forest**, **Monochrome**, **Midnight**, **Espresso**) that work with System, Light, and Dark modes.
- Removed the holiday app icon variant to keep the launcher branding simple and consistent.
- Cleaned up the Focus Timer screen by removing the test notification row and adding a working **Clear session history** action.
- Fixed Android 16 live status bar timer promotion by building the ongoing notification with `Notification.Builder` and a quiet default importance channel.
- Added Shorebird configuration (`mobile/shorebird.yaml`) for future over-the-air Dart patches, and kept required update banners visible inside Home, Notifications, and Settings.
- Added admin announcement audience targeting for pan-college posts, courses/programs, departments, batches, roles, and roll number ranges across both the API and admin portal.
- Restored colored console output in the API logger (`[API] [MM-DD HH:mm:ss] [ip] [INFO ] | [api]`) even when running behind non-TTY process managers.

## 0.13.0-alpha (Android 1.0.13)

- Humanized application timeline events on the API (`Application submitted`, `Status updated`, `Shortlisted for next round`, etc.) so internal action codes like `application.created` are never shown to students or recruiters.
- Stripped internal resume parser fields (`extractionMethod`, `sourceEvidence`, `confidence`, `parserReady`, `modelUsed`, `provider`, storage keys) from API responses sent to web and mobile clients.
- Replaced the raw timeline list on Android with a structured timeline view and removed internal provider names from web resume tooltips.

## 0.12.0-alpha (Android 1.0.12)

- Rebuilt the Android navigation bar into a compact icon-only floating glass dock with horizontal swipe navigation (`PageView`) between Home, Placements, Resumes, Profile, and More.
- Added smooth fade transitions across all pushed screens in the mobile app.
- Redesigned the Sign-In screen from scratch with an email-first flow that detects existing accounts versus new students and follows the device system theme by default.
- Updated onboarding email verification with an inline verification code field and a resend button with a 60 second countdown timer.
- Added a time-aware greeting on the Home screen, moved the theme toggle out of the top app bar into More and Settings, and added welcome notifications on fresh sign-in.
- Simplified Placements tabs to **All jobs**, **Applied**, and **Saved**.
- Added full-stack announcement reactions (5 predefined emojis), comments, and real title/snippet push notifications on both web and Android.
- Added focus timers, custom and job-linked deadline reminders, and background Android timer alerts.

## 0.11.0-alpha (Android 1.0.11)

- Completed a full security and reliability audit across API entrypoints, shared helpers, feature modules, frontend, and mobile.
- Fixed IDOR, auth proxy cookie leakage, mass assignment, PII logging, XSS, and CSV injection issues, and brought frontend ESLint errors down to zero.
- Fixed mobile PDF uploads, 5 minute magic link expiry, story summary rendering, double `/api` prefix bugs, and Android App Links (`assetlinks.json`).

## 0.9.0-alpha (Android 1.0.9)

- Replaced quota-limited Firebase email links with self-hosted SMTP magic links and branded HTML email templates.
- Blocked the reserved `admin@kiit.ac.in` address from auth, onboarding, and outbound email flows.
- Hardened `TRUST_PROXY_HOPS` and `X-Real-IP` client IP resolution.

## 0.7.0-alpha (Android 1.0.7)

- Added a 6 step mobile onboarding flow with stricter backend field bounds.
- Added Firebase Auth (Google Sign-In with `kiit.ac.in` domain filter and email/password fallback) for both web and Android.
- Added colored structured `[API]` and `[WEB]` logging.

## 0.5.0-alpha (Android 1.0.3)

- Rebuilt the Android student app in Flutter 3 with secure bearer session storage, Firebase Cloud Messaging push notifications, and automated GitHub release scripts.
- Unified Resume Studio preview and Puppeteer PDF export via a shared HTML generator (`shared/resume/resumeDocument.mjs`).
- Added scheduled campus announcements and news, role-based Users and Access management, profile edit approval workflows, and personal API keys.

## 0.3.0-alpha

- Added live notifications via Server-Sent Events (SSE), My Applications timeline and stats, and a 3 tier AI engine (Gemini and Groq) for resume parsing and tailoring.
- Built the hybrid semantic JD analyzer for matching students against job descriptions using projects, internships, and skills.
- Added the Recruitment workspace and recruiter portal for candidate sharing and hiring history.

## 0.1.0-alpha

- Initial full-stack release with Student, Recruiter, and Admin portals.
- Implemented student profiles (personal, academic, projects, internships, achievements, social links), internal fast apply with resume snapshots, Resume Studio and PDF uploads, placement upgrade policy, and CSV exports.
