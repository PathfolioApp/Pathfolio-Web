# Pathfolio Design System (Web & Android)

Pathfolio uses a unified **Warm Academic & Calm Editorial** design language across both the React web portals (`frontend/`) and the Flutter Android companion app (`mobile/`). Every surface prioritizes readability, generous whitespace, low visual noise, and consistent semantic hierarchy.

---

## 1. Design Principles

1. **Calm Editorial Hierarchy**: Pair warm paper backgrounds (`#FBF9F5`) with crisp white content cards (`#FFFFFF`) and an editorial serif (`Newsreader`) for page titles, balanced by a clean sans-serif (`Inter`) for dense data and controls.
2. **Restrained Forest & Sage Accents**: Reserve deep forest green (`#264E36`) for primary actions and active identity, and soft sage (`#DCE8DF`, `#EBF3ED`, `#4A7A5D`) for selection states, pills, and subtle highlights.
3. **Copy & Punctuation Discipline**: Avoid em-dash filler (`—`) in UI copy and documentation; use commas, parentheses, colons, or `·` / `-` separators, enforced by [check-copy.js](scripts/check-copy.js).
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

### Semantic Feedback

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

| Style Role | Font Family | Size | Line Height | Color |
| :--- | :--- | :--- | :--- | :--- |
| `headlineLarge` | `Newsreader` | `38sp` | `1.10` | `#18201C` |
| `headlineSmall` | `Newsreader` | `26sp` | `1.13` | `#18201C` |
| `bodyLarge` | `Inter` | `16sp` | `1.45` | `#18201C` |
| `bodyMedium` | `Inter` | `14sp` | `1.45` | `#48544F` |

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
- **Material 3 Theme (`pathfolioTheme()` in `ui.dart`)**: Seeded from `forest` (`#264E36`) with `#FBF9F5` scaffold background and white surface cards.
- **Bottom Navigation (`NavigationBar`)**: `72dp` white bar with `#DCE8DF` pill indicator across 5 primary destinations:
  1. **Home** (Dashboard, placement activity summary, campus announcements)
  2. **Placements** (Opportunities, Applications, Saved searches, Filters)
  3. **Resumes** (Resume library, Resume Studio, PDF upload, job tailoring)
  4. **Profile** (Personal info, education, links, interests, achievements, internships)
  5. **More** (Story, announcements, notifications, public profile sharing, settings & security)
- **Touch & Form Standards**: Minimum `48dp` button height (`minimumSize: Size(48, 48)`), `14dp` rounded white inputs (`#D8D2C4` border), and accessible semantic labels for screen readers.
