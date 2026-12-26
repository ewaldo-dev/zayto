# Zayto (ܙܰܝܬܳܐ)

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-iOS%20%26%20Android-lightgrey.svg)](#tech-stack)
[![Offline-First](https://img.shields.io/badge/Offline--First-SQLite%20%2B%20Audio-brightgreen.svg)](#highlights)

A free, offline-first mobile app (Dutch learner UI) for learning **Surayt (Turoyo / Western Syriac)**. Built to bring the standardized *Šlomo Surayt* curriculum to smartphones with vocalized Serto and Latin dual-script rendering, verified textbook audio, and a calm, evidence-based learning flow.

Zayto has **no accounts, no ads, and no paywalls**. All learning progress stays on-device; optional error reports are handled via Sentry EU (see the privacy policy on the site).

## Highlights

- **Authentic Dual-Script Rendering:** Vocalized Western Syriac (**Serto**) paired with standardized AOP/SAOP Latin orthography, with switchable display modes (Both, Serto only, Latin only).
- **Structured 3-Part Curriculum:**
  - **Part 1 (Het Schrift):** Script lessons and a Phase Exam covering base letters, phonetic variants, joining forms, and Zow'e vowels.
  - **Parts 2 & 3 (Basiscursus & Verdieping):** Guided learning-path chapters built on the *Šlomo Surayt* textbook.
  - **Chapter Stories:** Reading and listening narratives with tap-to-gloss vocabulary help, progressive friction, and Dutch comprehension checks.
- **Offline Audio & Database:** Verified textbook MP3 recordings with pause/resume and variable playback speed (`0.75x` / `1.0x`), backed by a local SQLite database. Release builds stage audio offline into the app bundle, with remote fallback in Expo Go and web previews.
- **Calm, Evidence-Based Practice:** Hybrid SM-2/FSRS spaced repetition, active sentence building, hold-to-record A/B pronunciation shadowing, and proctored chapter/phase exams without timers or manipulative gamification.

## Project Structure

```text
zayto/
├── docs/      # Technical documentation, UX guardrails, legal notes & ADRs
├── mobile/    # Expo / React Native app (iOS, Android & web preview), scripts & Jest tests
├── scraper/   # Python 3.11+ corpus pipeline, audio tooling & isolated pytest suite
└── site/      # Static NL/EN landing, privacy, terms & support pages
```

See [Architecture](docs/architecture.md) for the full internal layering (`app/`, `core/`, `db/`, `engine/`, `features/`, `components/`, `hooks/`, `store/`, and `theme/`).

## Tech Stack

| Layer | Technology |
| --- | --- |
| Mobile Framework | Expo (SDK 58), React Native, React, Expo Router |
| Language & Styling | TypeScript, React Native `StyleSheet`, `SuryoyePalette` |
| Persistence & ORM | `expo-sqlite` (native), `sql.js` (web/tests), Drizzle ORM |
| State, Audio & UI | Zustand, `expo-audio`, `expo-web-browser`, `react-native-reanimated`, `lucide-react-native` |
| Mobile Testing | Jest, `jest-expo`, `@testing-library/react-native`, offline `sql.js` Drizzle fixtures |
| Data Pipeline & QA | Python 3.11+, Playwright, BeautifulSoup4, `httpx`, Pandas, `pytest`, `ruff` |

## Getting Started

### Prerequisites

- Node.js (LTS) & npm
- Python 3.11+ (only required for the `scraper/` data pipeline)
- Android Studio / Xcode (for native development builds)

### Mobile App

```bash
cd mobile
npm install
npm start                 # Start Expo Metro bundler
```

**Verification & Quality Checks:**

```bash
cd mobile
npm run check:arch        # Verify AGENTS.md architecture invariants
npm run licenses:check    # Verify open-source license data matches package.json & fonts
npm run lint              # ESLint check
npm run typecheck         # TypeScript check (tsc --noEmit)
npm test                  # Run all Jest unit & repository integration tests
```

### Data Pipeline (`scraper/`)

```bash
cd scraper

# Create and activate virtual environment
python -m venv .venv
source .venv/bin/activate          # macOS / Linux
# .\.venv\Scripts\Activate.ps1     # Windows PowerShell

pip install -r requirements.txt

# Run isolated test suite (never mutates mobile/assets/database/surayt.db)
pytest -v

# Rebuild the bundled SQLite database with a bumped content_version
python processors/db_builder.py --version <N>
```

## Documentation

Technical specifications, diagrams, and Architecture Decision Records live in `docs/`:

- [Architecture](docs/architecture.md): Layered feature structure, Drizzle ORM repositories, and module conventions.
- [Database & Pipeline](docs/database-and-pipeline.md): SQLite ER schema, non-destructive `content_version` sync, and corpus pipeline.
- [Serto Typography & Linguistics](docs/serto-typography-and-linguistics.md): Western Syriac normalization, Android Skia overhang fixes, and phonetic evaluation.
- [Exams & Anti-Cheat](docs/exams-and-anticheat.md): Chapter/Phase exams, conjunctive scoring, proctoring state machine, and mastery gates.
- [Feature Guardrails](docs/feature-guardrails.md): Evidence-based list of excluded gamification anti-patterns and calm UX principles.
- [DevOps & Releases](docs/devops-and-releases.md): Branch protection, CI workflows, Android signing, and iOS release process.
- [Multi-Device Testing](docs/multi-device-testing.md): Local Android and iOS emulator/simulator visual verification guide.
- [Architecture Decision Records](docs/decisions.md): Key technical decisions and trade-offs (ADR-001 to ADR-020).
- [Contributing Guide](CONTRIBUTING.md) & [Agent Rules](AGENTS.md): Workflow, coding standards, Serto invariants, and verification gates.

## Attribution

- **Linguistic Corpus & Audio:** [Šlomo Surayt](https://textbook.surayt.com) by Prof. Dr. Shabo Talay and the Surayt-Aramaic Online Project (AOP/SAOP), Freie Universität Berlin (co-funded by Erasmus+). Used with written permission under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), or where not fully covered, under a free, non-exclusive licence for non-commercial educational distribution via the Apple App Store and Google Play. Changes: restructured into interactive lessons, exercises, and chapter stories with Dutch explanations and locally bundled offline audio.
- **Fonts:** Google Noto Sans & Noto Sans Syriac Western ([SIL Open Font License 1.1](https://openfontlicense.org/)).

## License

The source code of Zayto is licensed under the [GNU General Public License v3.0 (GPL-3.0)](LICENSE).

This license applies **only** to the Zayto application source code. It does **not** cover:

- **Šlomo Surayt course material** (`surayt.db`, course texts, translations, and bundled MP3 audio recordings), which remain covered by CC BY 4.0 or written permission from Prof. Dr. Shabo Talay / AOP/SAOP for non-commercial educational distribution.
- **Google Noto Fonts** (`Noto Sans` and `Noto Sans Syriac Western`), which are licensed under the SIL Open Font License 1.1 (OFL-1.1).

By submitting a pull request to this repository, external contributors grant permission for their contributions to be distributed as part of Zayto via the Apple App Store and Google Play Store.
