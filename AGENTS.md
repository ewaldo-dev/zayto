# AGENTS.md: Repository Engineering Rules

This file defines mandatory constraints for AI coding agents working in **Zayto** (`zayto`). Follow every rule below without exception. For deeper architectural diagrams and ADRs, read `docs/architecture.md` and `docs/decisions.md`.

## 1. Language & Style Policy
- **English only** for all code, comments, JSDoc, Python docstrings, developer logs (`console.*`, `logger.*`), error messages, test descriptions, `README.md`, and `docs/`.
- **Dutch only** for learner-facing app UI strings (buttons, headings, prompts, alerts, exam banners, pillar labels) and Dutch translations in `surayt.db`.
- **Strictly zero emojis** anywhere (UI, code, comments, docs, commits, or replies). Use `lucide-react-native` icons or custom SVGs (`LevelBadge`).
- **No middle dots (`·`, U+00B7) or em dashes (`—`, U+2014)** anywhere in code or app UI strings. Use colons (`:`) for hierarchical titles/labels, parentheses `(...)` for secondary metadata/CEFR/translations, arrows (`→`) for actions/progression, natural Dutch phrasing (`,`, `;`, `in`, `met`), or visual layout separation (pills, `lucide-react-native` icons, color contrast, stacked lines, or flex alignment).

## 2. Architecture, ORM & Dependencies
- **100% Drizzle ORM + OOP Repositories:** All application queries must go through Drizzle ORM inside `mobile/src/core/db/repositories/` (`BaseRepository` subclasses). Never call `getRawSqlite()` or write raw SQLite queries in screens, hooks, or engines; `getRawSqlite()` is restricted exclusively to `mobile/src/db/client.ts` and `client.web.ts` bootstrap/DDL.
- **Offline-First SQLite Single Source of Truth:** Store all persistent user state (XP, streaks, SRS cards, review logs, exam results, active exam sessions) in SQLite. Never reintroduce `react-native-mmkv` (fails silently in Expo Go). Keep `useAppStore` (Zustand) strictly for transient UI state and SQLite-hydrated stats.
- **Non-Destructive DB Upgrades:** Always sync bundled `surayt.db` updates via JS `withTransactionSync` UPSERTs (`content_version`), never via SQLite `ATTACH DATABASE`.
- **Feature-Based Structure:** Keep Expo Router files in `mobile/src/app/` as thin route wrappers (< 50 LOC) delegating to `mobile/src/features/`. Follow the sizing, line-width, and naming tiers in Section 5.
- **No NativeWind / Tailwind CSS:** Use React Native `StyleSheet.create` and `SuryoyePalette` (`mobile/src/theme/colors.ts`) exclusively.
- **No Cloud ASR or ML:** Keep pronunciation practice 100% offline via local hold-to-record A/B shadowing (`expo-audio` + `useShadowRecorder`).
- **Archive Legacy Python Scripts:** Do not permanently delete unused Python scraper/utility scripts without explicit user approval; move them to the gitignored `scraper/archive/` directory.

## 3. Western Syriac (Serto) Typography & Keyboard Invariants
- **Always `NotoSansSyriacWestern-Regular`:** Never use `NotoSansSyriacWestern-Bold` (collapses fine Serto curves and Zow'e vowel marks). Maintain `SERTO_FONT_SCALE = 1.45` and `SERTO_LINE_HEIGHT_SCALE = 1.55`.
- **Prevent Android Clipping & Estrangelo Fallback:**
  - Always wrap displayed Serto text with `padSertoText()` (Unicode Thin Space `\u2009`) and keep `paddingHorizontal` + `includeFontPadding: true` on the `<Text>` element itself.
  - Never interpolate Serto directly inside a Latin `NotoSans` `<Text>` (Android falls back to system Estrangelo). Always use `DualScriptText` or a nested `<Text>` with `fontFamily: "NotoSansSyriacWestern-Regular"`.
  - Strip Syriac parenthetical annotations such as `(ܐܬܹ)` via `cleanSertoDisplay()`.
  - Use `buildSertoTileChunks()` (2–3 letter ZWJ chunks respecting `SYRIAC_RIGHT_JOIN_ONLY`) for words with `>= 5` graphemes.
- **Cross-Platform Keyboard UX:** Never rely on Android `KeyboardAvoidingView` (`behavior={undefined}`). Use `useKeyboardHeight()` (`Animated.View` `paddingBottom`), top-anchored typing layouts, short non-truncating placeholders, explicit focus borders, WCAG AA disabled button contrast, and `Keyboard.dismiss()` on submit (unless `keepKeyboardOpen` is true for consecutive exam typing questions).

## 4. Progression, Exams & Anti-Cheat Invariants
- **Honest Progression:** A word counts as learned only when `repetitions >= 1`; `mastered` requires `intervalDays >= 21`, `correctStreak >= 4`, and `>= 3` passed `SkillPillar` channels (`getPassedPillarsForItem`). A chapter is `passed` only after passing its Chapter Exam.
- **Conjunctive Exam Scoring:** Passing requires `totalPct >= 80%` AND `>= 60%` on every tested pillar (`serto_reading`, `listening`, `production`).
- **Proctoring & Effort-Gated Retry:** Persist active sessions per question in `exam_sessions`; preserve `AppState` blur-shield, 2-strike background termination with live question replacement, 350ms split-screen grace window + `Keyboard.metrics()`, 2 extra distractor tiles in `SertoTileBuilder`, and mandatory 5-question remediation (`needsRemediation`) on failure.

## 5. Module Philosophy, File Size, Line Length & Naming
- **Cohesive Medium-Sized Modules:** Target **150 to 400 LOC** per logic or UI module. Group code that shares one domain responsibility and changes together. Avoid both monolithic files (> 500 LOC) and artificial micro-files (< 40 LOC single-use helpers) or `index.ts` barrel re-exports in `features/` (keep `core/db/repositories/index.ts` as the sole singleton barrel).
- **Separate Pure Data from Logic & UI:** Keep static datasets, curriculum tables, and seed records in dedicated data/model files rather than inside screens or engines.
- **File Size Tiers (LOC):**
  - `mobile/src/app/**` routes: strictly `< 50 LOC` delegating to `mobile/src/features/` (`_layout.tsx` navigators `< 150 LOC`).
  - `*Screen.tsx`, UI components, hooks, engines, and repositories: target `150-350 LOC`; soft split trigger `> 400 LOC` (extract `use*Controller.ts`, `*Model.ts`, `*Mappers.ts`, or sub-components); review ceiling `500 LOC`; hard CI limit `< 1,000 LOC` (`check:arch`).
  - `scraper/` Python logic modules (`scrapers/`, `processors/`, CLI scripts): target `150-400 LOC`; ceiling `< 600 LOC` for new or refactored modules.
  - Pure data/seed/enrichment files (`*Curriculum.ts`, `*Presets.ts`, `scraper/data/*.py`): exempt from the `400 LOC` split trigger only when free of JSX and non-trivial control flow; split large datasets by unit or range (e.g., `stories_1_to_3.py`).
- **Line Length (Width):** Keep code lines at `<= 100` characters in both TypeScript (`mobile/.prettierrc.json` `printWidth: 100`) and Python (`scraper/pyproject.toml` `line-length = 100`). Keep Markdown lines concise and prefer tables, lists, and Mermaid diagrams over long prose blocks.
- **Naming & Placement Conventions:**
  - Feature directories: `mobile/src/features/<kebab-case>/` with `components/`, `hooks/`, `model/`, `engine/`, `sessions/` subfolders added only when multiple files of that role exist.
  - Routes (`mobile/src/app/`): `kebab-case` segments (`review-session.tsx`, `chapter-notes/[lessonId].tsx`) and Expo Router tokens (`index.tsx`, `_layout.tsx`, `[param].tsx`).
  - React components (`.tsx`): `PascalCase` matching the primary exported component and suffixed by role (`*Screen.tsx`, `*Card.tsx`, `*Modal.tsx`, `*Sheet.tsx`, `*View.tsx`, `*Bar.tsx`, `*Row.tsx`, `*Section.tsx`, `*List.tsx`).
  - Hooks: `camelCase` starting with `use` (`use<Domain>Controller.ts` for screen orchestration); place hooks under `hooks/`, not `engine/`.
  - Pure models & engines: `camelCase` (`<domain>Model.ts`, `<domain>Formatters.ts`, `<domain>Engine.ts`) with zero React/JSX imports.
  - Classes & Repositories: `PascalCase.ts` matching the exported class (`LessonRepository.ts`, `BaseQuizSession.ts`), with companion helpers in `camelCase` (`studyContentMappers.ts`, `studyContentTypes.ts`).
  - Tests: `mobile/tests/unit/<domain>/<Subject>.test.ts(x)`, `mobile/tests/integration/<layer>/<Subject>.test.ts`, and `scraper/tests/(unit|integration)/test_<module>.py`.
  - Python (`scraper/`): `snake_case.py` for modules and scripts, `PascalCase` for classes, `UPPER_SNAKE_CASE` for module constants.
  - **No vague filenames:** Never name files `utils.ts`, `helpers.ts`, `common.ts`, or `misc.py`; always prefix with domain or responsibility (e.g., `arrayUtils.ts`, `dom_helpers.py`, `url_security.py`).

## 6. Mandatory Verification Gate
Before completing any code change, run and verify all checks pass with zero errors:
```bash
cd mobile && npm run check:arch && npm run lint && npm run typecheck && npm test
cd scraper && .\.venv\Scripts\python.exe -m pytest -v
```
- **Formatting & Line-Width Verification on Touched Files:** Run `npx prettier --check <changed-files>` in `mobile/` and `.\.venv\Scripts\ruff.exe check <changed-files> && .\.venv\Scripts\ruff.exe format --check <changed-files>` in `scraper/` for files you modify (avoid running repo-wide `format:check` or un-scoped `ruff` as a blocking gate until legacy line-ending/style drift is resolved).
- Scraper tests must always use isolated `tmp_path` or `:memory:` SQLite fixtures and must **never** mutate `mobile/assets/database/surayt.db`.
- Keep documentation high-signal (diagram-heavy + ADRs in `docs/`); update `docs/decisions.md` whenever making a significant architectural decision.
- **Visual Device Verification (UI / Layout / Typography Changes):** When modifying screens, Serto typography, keyboard handling, or responsive layouts, run the Android visual verification harness (`cd mobile && npm run verify:devices -- --headless`, or `npm run verify:android`) and inspect the resulting PNG screenshots and `report.json` in `.verify/latest/` across Android Phone and Android Tablet. Check iOS layouts manually on a physical iPhone.
