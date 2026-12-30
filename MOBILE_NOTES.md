# Pathfolio Android migration

The Android student portal is implemented in Flutter and Dart under `mobile/`. See [the Android README](mobile/README.md) for local setup, push configuration and release instructions.

| Area | Implementation |
| --- | --- |
| Student accounts | Pathfolio bearer sessions, secure storage, registration, verification, password recovery, forced password change and onboarding |
| Dashboard | Placement activity, campus announcements and notification inbox |
| Profile | Section editing, approval requests, profile photo, academic documents, project and internship PDFs, and public profile sharing |
| Placements | Opportunity search, saved searches, eligibility, application forms and application timelines |
| Resumes | PDF upload and sharing, categories, primary resume, analysis, tailoring and Resume Studio |
| Settings | Privacy, active sessions, account deletion and optional FCM notifications |
| Android release | GitHub Actions builds signed APK and AAB and can publish to the existing `android-latest` release |

The Firebase project has an Android registration for `in.potenfyr.pathfolio`. Direct FCM delivery uses a server-only runtime identity and keeps notifications tied to Pathfolio sessions. Existing Expo registrations can still receive backend delivery during the transition.

Production push requires the API deployment settings and a device test. Verified Android App Links require the site's asset association and production signing certificate fingerprint.
