
# Zayto (ܙܰܝܬܳܐ)

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-iOS%20%26%20Android-lightgrey.svg)](#tech-stack)
[![Offline-First](https://img.shields.io/badge/Offline--First-SQLite%20%2B%20Audio-brightgreen.svg)](#highlights)

A free, offline-first mobile app (Dutch learner UI) for learning **Surayt (Turoyo / Western Syriac)**. Built to bring the standardized *Šlomo Surayt* curriculum to smartphones with vocalized Serto and Latin dual-script rendering, bundled textbook audio, and a calm, evidence-based learning flow.

Zayto has **no accounts, no ads, and no paywalls**. All progress stays on-device.

<!--
## Screenshots

Add 3-4 screenshots (e.g. Learning Path, Dual-Script Lesson, Chapter Story, Alphabet)
into `docs/assets/` and display them side by side:

<p align="center">
  <img src="docs/assets/leerpad.jpg" width="22%" alt="Learning path" />
  <img src="docs/assets/les.jpg" width="22%" alt="Dual-script lesson" />
  <img src="docs/assets/verhaal.jpg" width="22%" alt="Chapter story mode" />
  <img src="docs/assets/alfabet.jpg" width="22%" alt="Syriac Serto alphabet" />
</p>
-->

## Highlights

- **Authentic Dual-Script Rendering:** Vocalized Western Syriac (**Serto**) paired with standardized AOP/SAOP Latin orthography, with switchable display modes (Both, Serto only, Latin only).
- **Structured 3-Part Curriculum:**
  - **Part 1 (Het Schrift):** 6 script lessons and a Phase Exam covering all 31 letters (22 base letters + 9 phonetic variants), joining forms, and all 7 Zow'e vowels.
  - **Parts 2 & 3 (Basiscursus & Verdieping):** 45 learning-path chapters built on the *Šlomo Surayt* textbook.
  - **12 Chapter Stories:** Guided reading and listening narratives with tap-to-gloss vocabulary help, progressive friction, and Dutch comprehension checks.
- **100% Offline Audio & Database:** 618 bundled textbook MP3 recordings with pause/resume and variable playback speed (`0.75x` / `1.0x`), backed by a local SQLite database.
- **Calm, Evidence-Based Practice:** Hybrid SM-2/FSRS spaced repetition, active sentence building, hold-to-record A/B pronunciation shadowing, and proctored chapter/phase exams without timers or manipulative gamification.

## Project Structure

```text
zayto/
├── docs/                          # Technical documentation, UX guardrails & ADRs
├── mobile/                        # Expo / React Native app (iOS, Android & web preview)
│   ├── assets/
│   │   ├── database/surayt.db     # Pre-seeded SQLite curriculum database
│   │   └── fonts/                 # Noto Sans & Noto Sans Syriac Western (SIL OFL 1.1)
│   ├── scripts/                   # Architecture invariant checks & license codegen
│   ├── src/
│   │   ├── app/                   # Thin Expo Router routes
│   │   ├── core/                  # Drizzle ORM repositories, config & shared utils
│   │   ├── db/                    # Drizzle schema, native/web clients & sync
│   │   ├── engine/                # SRS, audio sequencing, linguistics, exams & sessions
│   │   ├── features/              # alphabet, chapter-story, dashboard, exam, feedback,
│   │   │                          # learning-path, lesson, reading, review, settings, stats
│   │   ├── components/            # Shared typography & exercise components
│   │   ├── hooks/                 # Cross-platform keyboard, audio & UI hooks
│   │   ├── store/                 # Zustand state hydrated from SQLite
│   │   └── theme/                 # SuryoyePalette WCAG AA tokens & Serto typography scale
│   └── tests/                     # Jest unit & in-memory sql.js Drizzle integration tests
├── scraper/                       # Python 3.11+ corpus pipeline, alignment & pytest suite
│   ├── core/                      # Shared async audio client
│   ├── processors/                # Unicode normalizer, hygiene & idempotent SQLite builder
│   ├── scrapers/                  # Playwright scraper & audio downloader
│   └── tests/                     # Isolated pytest unit & SQLite integration tests
└── site/                          # Static NL/EN landing, privacy, terms & support pages

```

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

* Node.js (LTS) & npm
* Python 3.11+ (only required for the `scraper/` data pipeline)
* Android Studio / Xcode (for native development builds)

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

* [Architecture](https://www.google.com/search?q=docs/architecture.md) — Layered feature structure, Drizzle ORM repositories, and module conventions.
* [Database & Pipeline](https://www.google.com/search?q=docs/database-and-pipeline.md) — SQLite ER schema, non-destructive `content_version` sync, and corpus pipeline.
* [Serto Typography & Linguistics](https://www.google.com/search?q=docs/serto-typography-and-linguistics.md) — Western Syriac normalization, Android Skia overhang fixes, and phonetic evaluation.
* [Exams & Anti-Cheat](https://www.google.com/search?q=docs/exams-and-anticheat.md) — Chapter/Phase exams, conjunctive scoring, proctoring state machine, and mastery gates.
* [Feature Guardrails](https://www.google.com/search?q=docs/feature-guardrails.md) — Evidence-based list of excluded gamification anti-patterns and calm UX principles.
* [DevOps & Releases](https://www.google.com/search?q=docs/devops-and-releases.md) — Branch protection, CI workflows, Android signing, and iOS release process.
* [Architecture Decision Records](https://www.google.com/search?q=docs/decisions.md) — Key technical decisions and trade-offs (ADR-001 to ADR-015).
* [Contributing Guide](CONTRIBUTING.md) & [Agent Rules](AGENTS.md) — Workflow, coding standards, Serto invariants, and verification gates.

## Attribution

* **Linguistic Corpus & Audio:** [Šlomo Surayt](https://textbook.surayt.com) by Prof. Dr. Shabo Talay and the Surayt-Aramaic Online Project (AOP/SAOP), Freie Universität Berlin (co-funded by Erasmus+). Used with written permission under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), or where not fully covered, under a free, non-exclusive licence for non-commercial educational distribution via the Apple App Store and Google Play. Changes: restructured into interactive lessons, exercises, and chapter stories with Dutch explanations and locally bundled offline audio.
* **Fonts:** Google Noto Sans & Noto Sans Syriac Western ([SIL Open Font License 1.1](https://openfontlicense.org/)).

## License

The source code of Zayto is licensed under the [GNU General Public License v3.0 (GPL-3.0)](https://www.google.com/search?q=LICENSE).

This license applies **only** to the Zayto application source code. It does **not** cover:

* **Šlomo Surayt course material** (`surayt.db`, course texts, translations, and bundled MP3 audio recordings), which remain covered by CC BY 4.0 or written permission from Prof. Dr. Shabo Talay / AOP/SAOP for non-commercial educational distribution.
* **Google Noto Fonts** (`Noto Sans` and `Noto Sans Syriac Western`), which are licensed under the SIL Open Font License 1.1 (OFL-1.1).

By submitting a pull request to this repository, external contributors grant permission for their contributions to be distributed as part of Zayto via the Apple App Store and Google Play Store.
