# Pathfolio Design System (Web & Android)

Pathfolio uses a unified **Warm Academic & Calm Editorial** design language across both the React web portals (`frontend/`) and the Flutter Android companion app (`mobile/`). Every surface prioritizes readability, generous whitespace, low visual noise, and consistent semantic hierarchy.

---

## 1. Design Principles

1. **Calm Editorial Hierarchy**: Pair warm paper backgrounds (`#FBF9F5`) with crisp white content cards (`#FFFFFF`) and an editorial serif (`Newsreader`) for page titles, balanced by a clean sans-serif (`Inter`) for dense data and controls.
2. **Restrained Forest & Sage Accents**: Reserve deep forest green (`#264E36`) for primary actions and active identity, and soft sage (`#DCE8DF`, `#EBF3ED`, `#4A7A5D`) for selection states, pills, and subtle highlights.
3. **Copy & Punctuation Discipline**: Avoid em-dash filler in UI copy and documentation; use commas, parentheses, colons, or `·` / `-` separators, enforced by [check-copy.js](scripts/check-copy.js).
4. **Cross-Platform Parity**: Web (`tokens.css`) and Android (`ui.dart`) share identical color hexes, font families, and component roles so students move between desktop and mobile seamlessly.

---

## 2. Color Palette

### Surfaces & Neutrals

| Token / Role | Hex | Web (`tokens.css`) | Android (`ui.dart`) | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Paper** | `#FBF9F5` | `--bg-page` | `paper` | Root page and scaffold background |
| **Warm Paper** | `#F6F2EA` | `--bg-page-warm` | - | Secondary editorial bands |
| **Surface / Card** | `#FFFFFF` | `--bg-surface`, `--bg-card` | `Colors.white` | Cards, modals, inputs, navigation bar |
| **Subtle Surface** | `#F3EFE7` | `--bg-subtle` | - | Nested wells and secondary containers |
| **Tag Surface** | `#F1ECE3` | `--bg-tag` | - | Neutral chips and metadata tags |

### Forest & Sage Brand Accents

| Token / Role | Hex | Web (`tokens.css`) | Android (`ui.dart`) | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Forest Primary** | `#264E36` | `--color-primary`, `--text-link` | `forest` | Primary CTA buttons, brand mark, links |
| **Forest Hover** | `#1E3F2B` | `--color-primary-hover` | - | Button hover/pressed states |
| **Primary Light** | `#EBF3ED` | `--color-primary-light` | - | Active nav item fill, soft highlight |
| **Primary Subtle** | `#F2F7F3` | `--color-primary-subtle` | - | Tinted callouts and banners |
| **Sage** | `#4A7A5D` | `--color-sage` | - | Secondary accents and icons |
| **Sage Soft** | `#84A992` | `--color-sage-soft` | - | Muted decorative accents |
| **Sage Light** | `#DCE8DF` | `--color-sage-light` | `indicatorColor` | Active bottom-nav pill (`NavigationBar`) |

### Ink & Borders

| Token / Role | Hex | Web (`tokens.css`) | Android (`ui.dart`) | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Ink Primary** | `#18201C` | `--text-primary` | `ink` | Headings, primary body text |
| **Ink Secondary** | `#48544F` | `--text-secondary` | `muted` | Subtitles, card descriptions |
| **Ink Muted** | `#5F6B65` | `--text-muted` | - | Helper text, timestamps |
| **Ink Faint** | `#636E68` | `--text-faint` | - | Captions, placeholders |
| **Subtle Border** | `#E8E3D8` | `--border-subtle` | `border` | Card borders, section dividers |
| **Medium Border** | `#D8D2C4` | `--border-medium` | `#FFD8D2C4` | Input outlines (`OutlineInputBorder`) |
| **Soft Border** | `#EFEBE3` | `--border-soft` | - | Subtle inner hairlines |
| **Accent Border** | `#BBD2C1` | `--border-accent` | - | Highlighted cards, outlined buttons (`#C2CEC4` on mobile) |

### Dark Mode Palette (Android `PathfolioColors.dark` in `ui.dart`)

| Token / Role | Hex | Usage |
| :--- | :--- | :--- |
| **Paper** | `#0E1411` | Root scaffold background (deep warm pine-slate) |
| **Surface / Card** | `#161E1A` | Elevated cards, grouped lists, dialogs, inputs |
| **Subtle Surface** | `#1C2621` | Nested wells, timer tracks, segmented picker track |
| **Tag Surface** | `#222E28` | Neutral chips and metadata badges |
| **Border / Strong** | `#26332C` / `#35463D` | Card hairlines, input borders |
| **Ink Primary / Muted / Faint** | `#F0ECE3` / `#A7B4AC` / `#7D8A83` | Warm ivory headings, secondary copy, labels |
| **Primary Accent** | `#6CA682` | Active icons, focus ring, primary buttons |
| **Primary Container** | `#1F3A2C` (`#CDE5D5` text) | Active dock pill, selected filter pills, icon wells |
| **Glass Dock** | `rgba(22, 30, 26, 0.78)` | Translucent floating navigation dock with `18px` blur and `rgba(255,255,255,0.15)` border |
| **Semantic Success / Warning / Error** | `#6BC48D` / `#E7AD56` / `#E67B7B` | Soft-tinted pills and status banners on `#162C20` / `#2C2214` / `#2D1818` |

### Semantic Feedback (Light)

| State | Text / Icon | Background | Border |
| :--- | :--- | :--- | :--- |
| **Success / Eligible** | `#286F45` | `#EAF7ED` | `#B7E0C0` |
| **Warning / Pending** | `#995B00` | `#FCF4E9` | - |
| **Error / Rejected** | `#A83232` | `#FDF1F1` | `#F3C3C3` |

---

## 3. Typography

Both platforms pair **Newsreader** (editorial serif) for display headings with **Inter** (sans-serif) for UI copy and controls.

### Web (`frontend/src/styles/tokens.css`)
- `--font-serif`: `'Newsreader', Georgia, 'Times New Roman', serif`
- `--font-sans`: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif`

### Android (`mobile/pubspec.yaml` & `mobile/lib/ui.dart`)
Bundled font assets: `Inter_400Regular.ttf`, `Inter_600SemiBold.ttf`, and `Newsreader_500Medium.ttf`.

| Style Role | Font Family | Size | Line Height | Color (Light / Dark) |
| :--- | :--- | :--- | :--- | :--- |
| `headlineLarge` | `Newsreader` | `27sp` | `1.15` | `#18201C` / `#F0ECE3` |
| `headlineMedium` | `Newsreader` | `22sp` | `1.18` | `#18201C` / `#F0ECE3` |
| `headlineSmall` | `Newsreader` | `18sp` | `1.22` | `#18201C` / `#F0ECE3` |
| `titleMedium` | `Inter` | `14.5sp` | `1.30` | `#18201C` / `#F0ECE3` |
| `bodyLarge` | `Inter` | `14.5sp` | `1.45` | `#18201C` / `#F0ECE3` |
| `bodyMedium` | `Inter` | `13sp` | `1.45` | `#4E5B55` / `#A7B4AC` |
| `labelLarge` | `Inter` | `13sp` | `1.20` | `#18201C` / `#F0ECE3` |

---

## 4. Layout, Spacing & Elevation

### Spacing Scale (Web)
`--space-xs: 4px` · `--space-sm: 8px` · `--space-md: 16px` · `--space-lg: 24px` · `--space-xl: 32px` · `--space-2xl: 48px` · `--space-3xl: 64px`

### Border Radii

| Scale | Web (`tokens.css`) | Android (`ui.dart`) | Typical Component |
| :--- | :--- | :--- | :--- |
| `sm` | `6px` | - | Compact badges, inline tags |
| `md` | `10px` | - | Small buttons, table rows |
| `lg` | `14px` | `14px` | Text inputs, standard cards |
| `xl` | `20px` | - | Feature panels, modals |
| `2xl` | `26px` | - | Hero showcase cards |
| `full` | `9999px` | Stadium / Pill | Primary CTA pills, filter chips |

### Shadows & Motion (Web)
- `--shadow-sm`: `0 1px 2px rgba(24, 32, 28, 0.035)`
- `--shadow-card`: `0 2px 10px rgba(24, 32, 28, 0.035), 0 1px 2px rgba(24, 32, 28, 0.02)`
- `--shadow-md`: `0 6px 20px rgba(24, 32, 28, 0.05)`
- `--shadow-lg`: `0 16px 40px rgba(24, 32, 28, 0.07)`
- Easing curve: `cubic-bezier(0.16, 1, 0.3, 1)` (`150ms` fast, `240ms` base, `360ms` smooth)

---

## 5. Platform Architecture & Components

### Web (`frontend/src/`)
- **Shell (`PortalShell.jsx`)**: Persistent left sidebar (`240px+`) with portal-specific navigation, top utility bar (notifications bell + avatar menu), and bottom portal switcher for authorized Recruiter/Admin accounts.
- **Role Layouts**:
  - `StudentLayout`: Dashboard, My Profile, Story, Placement Portal, Resumes, Announcements, Settings.
  - `RecruiterLayout`: Overview, My job posts, Shared candidates, Recruitment.
  - `AdminLayout`: Overview, Recruitment, Companies, Job posts, Applications, Student search, JD analyser, Candidate shares, Placement policy, Users & Access, Announcements, Logs.
- **Shared Primitives (`components/ui/`)**: `Button`, `Badge`, `Modal`, `StatCard` / `OverviewCards`, `NotificationPanel`, `AvatarEditor`, `ConsentBanner`.

### Android (`mobile/lib/`)
- **Material 3 Theme (`pathfolioTheme()` & `pathfolioDarkTheme()` in `ui.dart`)**: Theme extension `PathfolioColors` powers full **System / Light / Dark** modes persisted via `ThemeController` (`FlutterSecureStorage`).
- **Floating Glass Navigation Dock (`FloatingGlassDock` in `ui.dart`)**: `64dp` capsule floating above the bottom safe area (`margin: 14dp sides, 12dp bottom`), `BackdropFilter` blur (`sigmaX/Y: 18`), translucent tint (`#CBFBF9F5` light / `#C8161E1A` dark), hairline border, soft elevation shadow, and `extendBody: true` so content smoothly scrolls behind it across 5 destinations:
  1. **Home** (Dashboard hero 4-metric bar, quick actions, live focus timer & next deadline, campus announcements, profile readiness)
  2. **Placements** (Horizontal filter pills: Opportunities, Applications, Saved bookmarks, Searches; company monogram cards with deadline badges)
  3. **Resumes** (Search, primary Studio/Upload actions, Tailor/Categories row, category pill bar, quick share cards)
  4. **Profile** (Compact identity header with roll/CGPA pills & copy email, single grouped `SectionGroup` for all 8 sections)
  5. **More** (Theme mode picker, Focus timer & deadlines hub, My story, workspace links, settings & security)
- **Focus Timer & Deadline Notifications (`timers.dart` + `PathfolioTimerReceiver.kt`)**: Built-in Pomodoro / prep timer (`5m`, `15m`, `25m`, `45m`, `60m`) with circular progress ring, session logs, custom & job-linked deadline countdown reminders, and native Android `AlarmManager` notifications (`pathfolio_timers` channel).
- **Updated Screenshots**: Light and dark mode captures stored in `docs/assets/screenshots/mobile-*.png` (`mobile-signin.png`, `mobile-dashboard.png`, `mobile-dashboard-dark.png`, `mobile-placements.png`, `mobile-placements-dark.png`, `mobile-resumes.png`, `mobile-profile.png`, `mobile-more.png`, `mobile-more-dark.png`, `mobile-timers.png`).
- **Touch & Form Standards**: Accessible `48dp` minimum hit width / `44dp` visual button height with padded tap target, `12dp` rounded inputs with password visibility toggles, `EmptyState` cards with actions, and compact `StatusBadge` pills.
