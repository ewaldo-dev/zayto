# Zayto (ܙܰܝܬܳܐ)

[![License: GPL v3](https://img.shields.io/badge/License-GPLv3-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Platform-iOS%20%26%20Android-lightgrey.svg)](#tech-stack)
[![Offline-First](https://img.shields.io/badge/Offline--First-SQLite%20%2B%20Audio-brightgreen.svg)](#highlights)

A free, offline-first mobile app (Dutch learner UI) for learning **Surayt (Turoyo / Western Syriac)**. Built to bring the standardized *Šlomo Surayt* curriculum to smartphones with vocalized Serto and Latin dual-script rendering, verified textbook audio, and a calm, evidence-based learning flow.

Zayto has **no accounts, no ads, and no paywalls**. All learning progress stays on-device; optional error reports are handled via Sentry EU (see the privacy policy on the website).

**Availability:** Android is currently in closed testing; iOS is in preparation.

- [Website & download status](https://ewaldo-dev.github.io/zayto/download/)
- [Support & FAQ](https://ewaldo-dev.github.io/zayto/support/)
- [Privacy Policy (NL)](https://ewaldo-dev.github.io/zayto/privacy/) | [English](https://ewaldo-dev.github.io/zayto/en/privacy/)
- [Terms of Use (NL)](https://ewaldo-dev.github.io/zayto/voorwaarden/) | [English](https://ewaldo-dev.github.io/zayto/en/terms/)

<p align="center">
  <img src="docs/assets/play-store/phone-01-learning-path.png" width="240" alt="Zayto learning path overview" />
  <img src="docs/assets/play-store/phone-02-write-serto.png" width="240" alt="Zayto interactive Serto writing practice" />
  <img src="docs/assets/play-store/phone-05-story-gloss.png" width="240" alt="Zayto chapter story with word gloss" />
</p>

<p align="center"><em>The current app UI is in Dutch.</em></p>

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

After a fresh `git clone`, the compiled SQLite course database (`mobile/assets/database/surayt.db`) is already included so the app boots immediately. The MP3 pronunciation audio files are **not** stored in Git (`scraper/audio_cache/` is gitignored): Expo Go and web previews fall back to remote audio playback, while offline native release builds require local MP3 files in `scraper/audio_cache/` before running `npm run stage:audio` (Android) or `npm run stage:audio:ios` (iOS).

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
- [Architecture Decision Records](docs/decisions.md): Key technical decisions and trade-offs.
- [Contributing Guide](CONTRIBUTING.md) & [Agent Rules](AGENTS.md): Workflow, coding standards, Serto invariants, and verification gates.

## Attribution

- **Linguistic Corpus & Audio:** A substantial part of the vocabulary lists, dialogues, reading texts, translations, and audio recordings comes from [Šlomo Surayt](https://textbook.surayt.com), developed within the [Aramaic-Online Project (AOP)](https://www.geschkult.fu-berlin.de/e/semiarab/semitistik/forschung/abgeschlossene-forschungsprojekte/aramaic-online-project/aop.html) and the Surayt-Aramaic Online Project (SAOP) ([corpus.surayt.com](https://corpus.surayt.com)) led by **Prof. Dr. Shabo Talay**, **Freie Universität Berlin**, **Bar Hebraeus Verlag / [St. Ephrem Monastery](https://morephrem.com)**, and **project partners** (co-funded by the **Erasmus+** programme of the European Union). Used with written permission from Prof. Dr. Shabo Talay under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), or where CC BY 4.0 does not fully apply, under a free, non-exclusive licence granted solely to Zayto for non-commercial educational distribution via the Apple App Store and Google Play. **Changes:** the texts were adapted and restructured into interactive lessons, exercises, and chapter stories with Dutch translations and learning support, and the audio is bundled locally in native builds for offline use. Zayto follows the **AOP/SAOP orthographic and grammatical conventions**. Zayto is not affiliated with or endorsed by the licensors.
- **Fonts:** Google Noto Sans & Noto Sans Syriac Western ([SIL Open Font License 1.1](https://openfontlicense.org/)).

## License

The source code of Zayto is licensed under the [GNU General Public License v3.0 (GPL-3.0)](LICENSE), together with an **additional permission under GPLv3 section 7** for Apple App Store, Google Play Store, and similar digital distribution platforms. See [LICENSE-EXCEPTION.md](LICENSE-EXCEPTION.md) for the full exception and exclusions.

This license applies **exclusively** to the Zayto application source code and build scripts. It does **not** cover:

- **Šlomo Surayt course material** (`mobile/assets/database/surayt.db`, `scraper/surayt_seed.json`, `scraper/data/`, course texts, translations, and MP3 audio recordings), which remain covered by CC BY 4.0 or a separate written non-commercial educational permission granted solely to Zayto (not automatically transferable to forks or derivative projects).
- **Google Noto Fonts** (`Noto Sans` and `Noto Sans Syriac Western`), which are licensed under the SIL Open Font License 1.1 (OFL-1.1).
- **Zayto brand & marketing assets** (name, logos, app icons, `docs/assets/`, and `site/assets/` excluding `site/assets/fonts/`). All rights reserved.

By submitting a pull request to this repository, you agree that your code contributions are licensed under GPL-3.0 with the distribution exception in [LICENSE-EXCEPTION.md](LICENSE-EXCEPTION.md).
