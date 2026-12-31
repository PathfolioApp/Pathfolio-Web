import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Footer } from '../../../components/layout/Footer';
import './ChangelogPage.css';

const RELEASES = [
  {
    version: '0.14.0-alpha',
    tag: 'Android 1.0.14',
    summary: 'Themes, cleaner timers, live status bar updates, and admin targeting.',
    items: [
      'Added four selectable color themes on Android (Forest, Monochrome, Midnight, Espresso) that work across System, Light, and Dark modes.',
      'Removed the holiday app icon option to keep branding consistent.',
      'Cleaned up Focus Timer by removing the test notification row and adding a Clear session history action.',
      'Fixed Android 16 live status bar timer promotion using Notification.Builder and a quiet default importance channel.',
      'Added Shorebird configuration for future over-the-air Dart patches, with required update banners inside Home, Notifications, and Settings.',
      'Added admin announcement audience targeting for pan-college posts, courses, departments, batches, roles, and roll number ranges.',
      'Restored colored console output in the API logger even when running under non-TTY process managers.'
    ]
  },
  {
    version: '0.13.0-alpha',
    tag: 'Android 1.0.13',
    summary: 'Human-readable timelines and cleaner resume responses.',
    items: [
      'Mapped internal application timeline codes to readable titles on the API so values like application.created are never shown to students or recruiters.',
      'Stripped internal parser metadata (extractionMethod, sourceEvidence, confidence, modelUsed, provider, storage keys) from resume API responses.',
      'Replaced the raw timeline dump on Android with a styled timeline view and removed internal AI provider names from web resume tooltips.'
    ]
  },
  {
    version: '0.12.0-alpha',
    tag: 'Android 1.0.12',
    summary: 'Mobile UX overhaul, glass dock, email-first sign-in, and interactive announcements.',
    items: [
      'Rebuilt bottom navigation into a compact icon-only floating glass dock with smooth horizontal swipe navigation across primary tabs.',
      'Added fade transitions across pushed screens and redesigned Sign-In with an email-first flow following the system theme by default.',
      'Updated onboarding email verification with inline code entry and a resend button with a 60 second countdown.',
      'Simplified Placements tabs to All jobs, Applied, and Saved, and added time-aware Home greetings plus login welcome notifications.',
      'Added five emoji reactions, comments, and push notifications for announcements on both web and Android.',
      'Added focus timers, custom and job-linked deadline reminders, and background Android alerts.'
    ]
  },
  {
    version: '0.11.0-alpha',
    tag: 'Android 1.0.11',
    summary: 'Security hardening and mobile bug fixes.',
    items: [
      'Audited API entrypoints, shared helpers, feature modules, frontend, and mobile to fix IDOR, cookie leakage, mass assignment, XSS, and CSV injection issues.',
      'Fixed mobile PDF uploads, 5 minute magic link expiry, story summary display, double /api prefix bugs, and Android App Links.'
    ]
  },
  {
    version: '0.9.0-alpha',
    tag: 'Android 1.0.9',
    summary: 'Self-hosted SMTP magic links and auth hardening.',
    items: [
      'Replaced quota-limited Firebase email links with self-hosted SMTP magic links and branded HTML email templates.',
      'Blocked the reserved admin@kiit.ac.in address from auth, onboarding, and outbound email.',
      'Hardened proxy hop handling and X-Real-IP client IP resolution.'
    ]
  },
  {
    version: '0.7.0-alpha',
    tag: 'Android 1.0.7',
    summary: 'Mobile onboarding, Google Sign-In, and structured logging.',
    items: [
      'Added a 6 step mobile onboarding flow with stricter backend validation bounds.',
      'Added Firebase Auth (Google Sign-In restricted to kiit.ac.in and email/password fallback) on web and Android.',
      'Introduced colored structured API and web logging.'
    ]
  },
  {
    version: '0.5.0-alpha',
    tag: 'Android 1.0.3',
    summary: 'Flutter Android rebuild, unified PDF export, and campus modules.',
    items: [
      'Rebuilt the Android student app in Flutter 3 with secure bearer sessions, FCM push delivery, and release tooling.',
      'Unified Resume Studio preview and Puppeteer PDF export via a shared HTML generator.',
      'Added scheduled campus announcements, role-based Users and Access management, profile edit approvals, and personal API keys.'
    ]
  },
  {
    version: '0.3.0-alpha',
    tag: 'Web & API',
    summary: 'Live notifications, AI resume engine, and recruitment portal.',
    items: [
      'Added Server-Sent Events (SSE) live notifications, My Applications timeline and stats, and Gemini/Groq resume parsing and tailoring.',
      'Built the hybrid semantic JD analyzer for candidate matching using projects, internships, and skills.',
      'Added the Recruiter portal for candidate sharing and hiring history.'
    ]
  },
  {
    version: '0.1.0-alpha',
    tag: 'Initial Alpha',
    summary: 'First working release of Student, Recruiter, and Admin portals.',
    items: [
      'Built core student profiles, fast apply with resume snapshots, Resume Studio and PDF uploads, placement upgrade policy, and CSV exports.'
    ]
  }
];

export function ChangelogPage() {
  return (
    <div className="pf-changelog-page">
      <div className="container pf-changelog-inner">
        <Link to="/" className="pf-changelog-back">
          <ArrowLeft size={15} /> Back to home
        </Link>
        <header className="pf-changelog-header">
          <span className="pf-changelog-pill">Alpha releases</span>
          <h1>Changelog</h1>
          <p>Notable updates across the Pathfolio web portal, API, and Android app.</p>
        </header>

        <div className="pf-changelog-list">
          {RELEASES.map(release => (
            <article className="pf-changelog-card" key={release.version}>
              <div className="pf-changelog-card-head">
                <h2>{release.version}</h2>
                <span className="pf-changelog-tag">{release.tag}</span>
              </div>
              <p className="pf-changelog-summary">{release.summary}</p>
              <ul>
                {release.items.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </div>
      <Footer compact />
    </div>
  );
}
