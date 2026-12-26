# Contributing to Zayto

Thank you for contributing to **Zayto**. This guide covers practical setup, architectural conventions, testing, and documentation standards. For the concise checklist of hard engineering invariants (also enforced by AI coding agents), see [AGENTS.md](AGENTS.md).

## 1. Local Setup

### Mobile App (`mobile/`)
Requires **Node 20+** (tested on Node 24) and Expo Go (SDK 58) on your phone or an emulator.
```bash
cd mobile
npm install
npm start            # Starts Expo Metro bundler (use --clear after config changes)
```

### Scraper & Data Pipeline (`scraper/`)
Requires **Python 3.11+** (`3.11.15` in `.venv`) and `ffmpeg` on `PATH` for audio silence audits.
```bash
cd scraper
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

## 2. Code Organization, Naming & File Size Conventions

- **Cohesive Medium-Sized Modules (150-400 LOC):** Keep related logic together in focused modules of 150-400 lines. Avoid both 800+ line monoliths and scattered micro-files (< 40 lines for single-use helpers) or `index.ts` barrel files inside `features/`.
- **Thin Expo Router Routes:** Keep files in `mobile/src/app/` minimal (< 50 lines, or < 150 lines for `_layout.tsx` navigators). Place feature screens, hooks, models, and sub-components under `mobile/src/features/<kebab-case>/`.
- **When to Split (> 400 LOC trigger, 500 LOC review ceiling, < 1,000 LOC hard CI limit):** Extract screen orchestration into `hooks/use*Controller.ts`, pure calculations/view-models into `model/*Model.ts`, static datasets into dedicated data modules, and visual blocks into focused `*Card.tsx`, `*Modal.tsx`, or `*Sheet.tsx` components.
- **Line Width (100 chars):** Format TypeScript/JS with Prettier (`printWidth: 100` in `mobile/.prettierrc.json`) and Python with Ruff (`line-length = 100` in `scraper/pyproject.toml`).
- **Drizzle ORM + OOP Repositories:** Add new queries to the appropriate repository class in `mobile/src/core/db/repositories/` extending `BaseRepository`. Do not write raw SQLite queries in UI components or engines.
- **OOP Sessions:** Extend `BaseQuizSession<TStep>` (`mobile/src/features/quiz/sessions/BaseQuizSession.ts`) when adding new practice or review modes.
- **Styling:** Use React Native `StyleSheet.create` with tokens from `useSuryoyeTheme()` (`mobile/src/theme/colors.ts`). NativeWind/Tailwind is intentionally not used (see [ADR-003](docs/decisions.md)).

### Naming Reference

| Layer | Pattern | Examples |
|---|---|---|
| Feature folders & routes | `kebab-case` | `features/learning-path/`, `app/review-session.tsx` |
| Screens & UI components | `PascalCase` + role suffix | `DashboardScreen.tsx`, `LetterDetailModal.tsx` |
| Hooks & controllers | `use<Domain><Role>.ts` | `useLessonController.ts`, `useKeyboardHeight.ts` |
| Pure models & engines | `camelCase` (no JSX) | `readingTextModel.ts`, `examEngine.ts` |
| Classes & repositories | `PascalCase.ts` | `LessonRepository.ts`, `BaseQuizSession.ts` |
| Python modules & scripts | `snake_case.py` | `db_builder.py`, `dom_helpers.py` |
| Avoid vague names | Always add domain prefix | Use `arrayUtils.ts`, never `utils.ts` or `helpers.ts` |

## 3. Language & UI Policy

| Area | Language |
|---|---|
| Source code, comments, JSDoc, Python docstrings, logs, test titles, `README.md`, `docs/` | **English** |
| Learner-facing UI text (labels, buttons, alerts, banners) and `surayt.db` Dutch translations | **Dutch** |

- **No emojis** anywhere in the UI, source code, or documentation. Use `lucide-react-native` icons or custom SVGs.

## 4. Working with Western Syriac (Serto) & Database Content

- **Typography Checklist:** Always render Serto via `DualScriptText` or `NotoSansSyriacWestern-Regular` wrapped in `padSertoText()` with `paddingHorizontal` and `includeFontPadding: true`. Never use `NotoSansSyriacWestern-Bold` and never interpolate Serto inside a Latin `NotoSans` `<Text>`. See [Serto Typography & Linguistics](docs/serto-typography-and-linguistics.md).
- **Updating `surayt.db`:** Always bump `--version` when rebuilding the bundled SQLite database so existing installs trigger the non-destructive `content_version` UPSERT without losing user SRS or exam progress:
  ```bash
  cd scraper
  python processors/db_builder.py --version <NEXT_VERSION>
  python verify_audio.py
  python audit_silence.py
  ```
- **Archiving Old Scripts:** Place retired Python scripts in the gitignored `scraper/archive/` directory rather than deleting them silently.

## 5. Testing & Verification

GitHub Actions CI (`ci.yml`) runs the full verification gate automatically on pull requests and pushes to `main`, and `autofix.yml` automatically applies ESLint, Prettier, and Ruff fixes on same-repo PRs.

To reproduce checks locally when debugging:
```bash
# 1. Mobile architecture guard, ESLint, Prettier, TypeScript & Jest
cd mobile && npm run check:arch && npm run lint && npm run format:check && npm run typecheck && npm test -- --ci

# 2. Scraper Ruff lint, format check & pytest suite (isolated tmp_path SQLite fixtures)
cd scraper && .\.venv\Scripts\ruff.exe check . && .\.venv\Scripts\ruff.exe format --check . && .\.venv\Scripts\python.exe -m pytest -v
```

- Place pure unit tests in `mobile/tests/unit/<domain>/<Subject>.test.ts(x)`, Drizzle repository tests in `mobile/tests/integration/<layer>/<Subject>.test.ts` (using `createTestDrizzleDb()`), and scraper tests in `scraper/tests/(unit|integration)/test_<module>.py`.
- Never write tests that mutate `mobile/assets/database/surayt.db` directly.

## 6. Documentation & ADRs

- Keep documentation **diagram-first and zero-slop**: prefer Mermaid flowcharts, ER diagrams, class diagrams, and `stateDiagram-v2` over file-by-file prose summaries.
- When making a significant architectural, UX, or pedagogical trade-off, add a short ADR (*Context -> Decision -> Consequences*) to [docs/decisions.md](docs/decisions.md).

## 7. License & Contribution Terms

By submitting a pull request or other contribution to Zayto, you agree that your code is licensed under the **GNU General Public License v3.0 (GPL-3.0)** together with the additional distribution exception in [LICENSE-EXCEPTION.md](LICENSE-EXCEPTION.md), allowing Zayto to be distributed via both the Google Play Store and the Apple App Store.

Bug fixes, UI improvements, and technical pull requests are welcome. Changes to the language data (`surayt.db`, lessons, translations, and audio recordings) are only accepted when based on verified *Šlomo Surayt* sources.
