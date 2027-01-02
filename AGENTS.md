# AGENTS.md: Repository Engineering Rules

Mandatory constraints for AI coding agents working in **Zayto** (`zayto`). Follow every rule without exception.

- **On-demand docs (do not read preemptively):**
  - Read `docs/architecture.md` and `docs/decisions.md` only when changing architecture, navigation structure, or DB schema.
  - Read `docs/feature-guardrails.md` only when designing a new feature or screen.
  - Read `docs/perf-protocol.md` only when asked to optimize performance or latency.

## 1. Language & Style Policy
- **English only:** All code, comments, JSDoc, Python docstrings, developer logs (`console.*`, `logger.*`), error messages, test descriptions, `README.md`, and `docs/`.
- **Dutch only:** All learner-facing UI strings (buttons, headings, prompts, alerts, exam banners, pillar labels) and Dutch translations in `surayt.db`.
- **Dutch sentence case only (no Title Case):** In Dutch UI strings, capitalize only the first word and true proper nouns (names, places, countries, languages, holidays, Roman numerals, abbreviations: `Surayt`, `Serto`, `Latijn`, `Tur Abdin`, `Berlijn`, `Kerstmis`, `II`, `A1`, `SRS`). Write `"Over je familie vertellen"` and `"Start les"`, never `"Over je Familie Vertellen"` or `"Start Les"`.
- **Zero emojis** anywhere (UI, code, comments, docs, commits, replies). Use `lucide-react-native` icons or custom SVGs (`LevelBadge`).
- **No middle dots (`·`, U+00B7) or em dashes (`—`, U+2014)** in code or app UI strings. Use colons (`:`), parentheses `(...)`, arrows (`→`), natural Dutch punctuation (`,`, `;`, `in`, `met`), or layout separation (pills, icons, contrast, stacked lines, flex alignment).

## 2. Architecture, ORM & Dependencies
- **100% Drizzle ORM + OOP Repositories:** Route all app queries through `BaseRepository` subclasses in `mobile/src/core/db/repositories/`. Never call `getRawSqlite()` or write raw SQLite in screens, hooks, or engines; `getRawSqlite()` is restricted to `mobile/src/db/client.ts` and `client.web.ts` bootstrap/DDL.
- **Offline-First SQLite Source of Truth:** Persist all user state (XP, streaks, SRS cards, review logs, exam results, active exam sessions) in SQLite. Never reintroduce `react-native-mmkv`. Keep `useAppStore` (Zustand) strictly for transient UI state and SQLite-hydrated stats.
- **Android Dev Build (No Expo Go):** Required by native modules; flag any new native dependency (see `ADR-019`).
- **Non-Destructive DB Upgrades:** Sync bundled `surayt.db` updates via JS `withTransactionSync` UPSERTs (`content_version`), never `ATTACH DATABASE`.
- **Styling:** No NativeWind or Tailwind CSS. Use `StyleSheet.create` and `SuryoyePalette` (`mobile/src/theme/colors.ts`) exclusively.
- **WCAG 2.1 AA Contrast Tokens:** Never use raw fill accents (`theme.saffron`, `theme.gold`, `theme.warning`) as text/icon `color`, or hardcoded `#FFFFFF`/`#231F1C`/low-alpha inks on solid fills. Use `*Text` (`>= 4.5:1`) for text and informative icons on neutral/soft surfaces, `goldBorder`/`saffronIndicator` (`>= 3.0:1`) for graphical indicators and borders, and `on*`/`on*Muted` inks on solid fills (enforced by `mobile/tests/unit/theme/colors.contrast.test.ts`).
- **Offline Audio:** No cloud ASR or ML. Keep pronunciation practice 100% offline via hold-to-record A/B shadowing (`expo-audio` + `useShadowRecorder`).
- **Archive Legacy Python Scripts:** Never permanently delete unused `scraper/` scripts without explicit user approval; move them to gitignored `scraper/archive/`.

## 3. Western Syriac (Serto) Typography & Keyboard Invariants
- **Font & Scale:** Always use `NotoSansSyriacWestern-Regular`, never `-Bold` (collapses Serto curves and Zow'e vowel marks). Keep `SERTO_FONT_SCALE = 1.45` and `SERTO_LINE_HEIGHT_SCALE = 1.55`.
- **Prevent Android Clipping & Estrangelo Fallback:**
  - Wrap displayed Serto text with `padSertoText()` (`\u2009`) and keep `paddingHorizontal` + `includeFontPadding: true` on `<Text>`.
  - Never interpolate Serto inside a Latin `NotoSans` `<Text>` (triggers system Estrangelo fallback). Use `DualScriptText` or a nested `<Text>` with `fontFamily: "NotoSansSyriacWestern-Regular"`.
  - Strip Syriac parenthetical annotations like `(ܐܬܹ)` via `cleanSertoDisplay()`.
  - Use `buildSertoTileChunks()` (2-3 letter ZWJ chunks respecting `SYRIAC_RIGHT_JOIN_ONLY`) for words with `>= 5` graphemes.
- **Cross-Platform Keyboard UX:** Never rely on Android `KeyboardAvoidingView` (`behavior={undefined}`). Follow the window-model split in `ADR-019` (`KeyboardProvider` + `KeyboardScrollSpacer` on tabs vs. `useKeyboardHeight` for `<Modal>`/stack screens), with single-border focus states, WCAG AA disabled buttons, and `Keyboard.dismiss()` on submit (except `keepKeyboardOpen` in exams).

## 4. Curriculum, Progression, Exams & Anti-Cheat Invariants
- **Script Gate & Family-First Part 2:** Part 1 (*Het Schrift*: S1-S6 + Fasetoets 1, skippable by passing Fasetoets 1 early) is mandatory (`isScriptGateActive = true` without prior Part 2 progress). Part 2 (*Eerste gesprekken*) begins directly with everyday family Surayt (`lesson_03_slomo` -> `lesson_04_iqartho` -> `lesson_10_muklo` -> `lesson_06_bayto`); active Part 2 chapters span `order_index` 1-34 (full path 1-45), while Alphabet I/II phonetic chapters are parked off the main path at `order_index` 98-99 (`priority_tier = 3`).
- **Script Beside Speaking (ADR-028):** `scriptTrack` of the path picks the rules. `LEARNING_PATH` (`"first"`) is the released path and must not change; `RENEWED_LEARNING_PATH` (`"beside"`, 57 chapters) is used once its chapters are in the database, so never call `getLearningPath()` while a module loads. On `"beside"` there is no script gate, word and letter rounds take turns (`scriptScheduleModel.ts`), exams are mixed with learned letters only (`examScriptMode`), rounds follow only `lesson_words.order_index`, and Serto shows per word once `isSertoOpen()` is true. Never book `serto_reading` for a closed word: adapt steps with `adaptStepsToScript()`, and respect `latinOnly`. Take every text about the script exam from `getScriptWording()`.
- **Round & SRS Ordering:** Never sort lesson rounds alphabetically by `word.id`. Order words and `D X.2` chunks by `words.priority_tier` (`1` = core spoken/family, `2` = standard chapter vocab, `3` = alphabet phonetic examples) and `lesson_words.order_index`. Prioritize `priority_tier = 1` in the SRS due queue (`selectDueItems`); within a tier it goes by forgetting rate, and 20% of a round is reserved for the lowest recall chance in any tier. Early practice takes the lowest recall chance first, words answered today last, and uses the tier only to break ties (ADR-024).
- **Honest Progression (ADR-024):** Learned requires `repetitions >= 1` (and `meaningQualified` for words); a lapse never resets `repetitions`. Mastery is derived on read with `deriveMasteryStatus()` and never stored: FSRS stability `>= 21` days, recall chance `>= 85%` now, and `SkillPillar` channels passed since the last lapse: 3 for words, 2 for base script letters, 1 for script variants and vowels (`srsItemPolicy.ts`). A strong memory that misses a pillar is `almost_mastered`.
- **SRS Planning (ADR-024):** Only the first answer on an item per local day (`scheduled`) plans its next review. Retries never change planning, response time is only logged, and automatic ratings stop at Good (3). A chapter is `passed` only after passing its Chapter Exam.
- **Skipping Ahead (ADR-025):** The phase exam of the current phase is always open once Part 1 is done, and so is Fasetoets 1: 24 questions with script lessons left, 20 after all six (`ScriptExamEntryScreen`). Never show a separate placement exam in the UI. Except for Fasetoets 1, which books letter and vowel cards, a phase exam changes the place in the course, never knowledge: no SRS cards, pillars, review logs, or `sentence_practice`, only XP, daily activity, and the result. `skipped` is derived (chapter not passed, phase exam passed) and never stored; only `chapter_resumed_<lessonId>` in `study_milestones` records a restart. Screens read `displayStatus`, never their own booleans.
- **Start Point (ADR-029):** On a path with `previousPath` the learner can start later. `before_start` is derived like `skipped`; use `isChapterLeftBehind()` for "passed the phase exam or starts after it", never a check of your own. `learning_start_point` is written only by `LearningStartRepository`, and nothing reads or writes it while `previousPath` is `null`.
- **Goal, Streak & Feedback (ADR-026):** The streak and its rest days are derived with `deriveStreak()` and never stored; one correct answer or one finished round keeps it, whatever the daily goal. Step sounds only go through `useAnswerFeedback`, session ends through `endSession`: `correct`/`wrong` when the app judged the answer, `completion` when it did not, nothing per exam question. The olive figure only celebrates an earned result (`isEarnedResult`: at least half of the first tries right, or a passed exam or script lesson), never while the learner reads or answers. One exception: the streak screen (`StreakMomentView`), once per local day over a practice result, also shows it calm after a weak round.
- **Conjunctive Exam Scoring:** Passing requires enough correct answers in total AND on every tested pillar (`serto_reading`, `listening`, `production`). The learner chooses the pass mark (`examLevelOptions.ts`, ADR-027), which also applies to script lessons and early-exam lesson credit: 65%, 75% (default), or 90% in total; every pillar needs at least half on every level. Compare whole counts with `getRequiredCorrect()` and `getRequiredPillarCorrect()`, never rounded percentages, and show the level of the attempt, never the current setting.
- **Proctoring & Retry:** Persist active sessions per question in `exam_sessions`. Preserve `AppState` blur-shield, 2-strike background termination with live question replacement, 350ms split-screen grace window + `Keyboard.metrics()`, 2 extra distractor tiles in `SertoTileBuilder`, and mandatory 5-question remediation (`needsRemediation`) on failure.

## 5. Module Sizing, Formatting & Naming
- **Cohesive Modules:** Target **150-400 LOC** per logic/UI file. Separate pure data/seed files from logic and UI. Avoid monolithic files (`> 500 LOC`), micro-files (`< 40 LOC`), and `index.ts` barrels in `features/` (keep `core/db/repositories/index.ts` as the sole singleton barrel).
- **File Size Limits:**
  - `mobile/src/app/**` routes: `< 50 LOC` thin wrappers delegating to `mobile/src/features/` (`_layout.tsx` `< 150 LOC`).
  - Mobile screens, components, hooks, engines, repositories: target `150-350 LOC`; soft split `> 400 LOC` (`use*Controller.ts`, `*Model.ts`, `*Mappers.ts`, sub-components); review ceiling `500 LOC`; CI hard cap `< 1,000 LOC` (`check:arch`).
  - Tests (`mobile/tests/**`, `scraper/tests/**`): soft ceiling `800 LOC`; hard cap `< 1,000 LOC` (split by concern with a shared domain harness; `check:arch` does not yet scan test dirs).
  - `scraper/` Python logic: target `150-400 LOC`; ceiling `< 600 LOC`.
  - Pure data files (`*Curriculum.ts`, `*Presets.ts`, `scraper/data/*.py`): exempt from `400 LOC` if free of JSX and non-trivial control flow; split large datasets by unit/range (e.g., `stories_1_to_3.py`).
- **Line Width:** `<= 100` chars (Prettier/Ruff enforced). Keep Markdown concise (prefer tables/lists over prose).
- **Naming & Placement:**
  - Feature dirs: `mobile/src/features/<kebab-case>/` (add `components/`, `hooks/`, `model/`, `engine/`, `sessions/` only when multiple files of that role exist).
  - Routes: `kebab-case` (`review-session.tsx`, `chapter-story/[id].tsx`) + Expo tokens (`index.tsx`, `_layout.tsx`, `[param].tsx`).
  - Components (`.tsx`): `PascalCase` + role suffix (`*Screen`, `*Card`, `*Modal`, `*Sheet`, `*View`, `*Bar`, `*Row`, `*Section`, `*List`).
  - Hooks: `camelCase` `use*` (`use<Domain>Controller.ts`), placed under `hooks/`, not `engine/`.
  - Models/engines: `camelCase` (`<domain>Model.ts`, `<domain>Formatters.ts`, `<domain>Engine.ts`), zero React/JSX imports.
  - Classes/Repos: `PascalCase.ts` matching export (`LessonRepository.ts`, `BaseQuizSession.ts`), helpers in `camelCase` (`studyContentMappers.ts`).
  - Tests: `mobile/tests/unit/<domain>/<Subject>.test.ts(x)`, `mobile/tests/integration/<layer>/<Subject>.test.ts`, `scraper/tests/(unit|integration)/test_<module>.py`.
  - Python: `snake_case.py` modules, `PascalCase` classes, `UPPER_SNAKE_CASE` constants.
  - **No vague names:** Never create `utils.ts`, `helpers.ts`, `common.ts`, or `misc.py`; always prefix with domain (`arrayUtils.ts`, `dom_helpers.py`, `url_security.py`).

## 6. Verification Policy (CI-Owned)
GitHub Actions (`ci.yml` + `autofix.yml`) owns lint, formatting, architecture checks, and full test suites on PRs to `main`. Keep local agent checks minimal:
- **During work / per commit (agent):** Run only targeted tests for new or modified logic (e.g., `npx jest <spec-path> --watchAll=false` in `mobile/`, or `.\.venv\Scripts\python.exe -m pytest <test-path> -q --tb=short` in `scraper/`).
- **Once at the end of a code task (agent):** Run `npm run typecheck` **once** after all commits are done (never after every commit; skip entirely on doc-only tasks).
- **Never run by default (CI-owned via `ci.yml` + `autofix.yml`):** `npm run lint`, `npm run format:check` / `npx prettier --check`, `npm run check:arch`, `ruff check`, `ruff format --check`, and full `npm test` / `pytest` suites, unless the user explicitly asks to reproduce or fix a failing CI check.

* **DB safety in tests:** Scraper tests must use `tmp_path` or `:memory:` SQLite fixtures and never mutate `mobile/assets/database/surayt.db`.
* **Docs & ADRs:** Update `docs/decisions.md` only for significant architectural decisions.
* **GitHub Pages & Legal Parity (`site/`):** Bilingual `site/` (NL/EN overview, support FAQ, privacy policy, terms of use) must match actual app behavior 1-to-1.
  * **Legal/privacy changes (update immediately):** If you add, change, or remove permissions, data storage, privacy/telemetry controls, or third-party services, update the matching NL/EN privacy policy and terms of use in `site/` in the same change.
  * **Other feature/UI changes (flag only):** Do not edit `site/` overview/FAQ during routine feature work unless requested; list the required `site/` updates at the end of your reply.
  * Keep internal follow-up TODOs in `docs/`, never in public HTML comments.
* **Open-source licenses (`licensesData.ts`):** Whenever you add, upgrade, or remove a runtime dependency in `mobile/package.json` `dependencies` or a bundled font/asset in `mobile/assets/`, update `mobile/src/features/settings/model/licensesData.ts` in the same change. Verify the actual license, copyright line(s), and any `NOTICE` file in `node_modules/` (or font metadata) instead of assuming MIT, omit version numbers, avoid hard 80-char line wraps inside paragraphs, and keep `mobile/tests/unit/settings/AboutAndLicenses.test.tsx` passing.
* **Visual Device Verification (Opt-in Only):** Run `cd mobile && npm run verify:devices -- --headless` (or `npm run verify:android`) and inspect `.verify/latest/` PNGs/`report.json` **only when explicitly requested by the user or during a pre-release visual audit**. For seeded progress, Maestro routes, and storage failures on a disposable emulator (same opt-in rule), follow `.claude/skills/device-test/SKILL.md`.

## 7. Simplicity & UI Rules
- **Minimal, clear code:** Write the smallest readable solution. Replace/delete dead code instead of bolting on layers (archive unused `scraper/` scripts per Section 2). No speculative wrappers or config flags.
- **Zayto UI principles (apply when building or modifying screens/flows):**
  - **Navigation & CTA (Jakob's, Hick's & Fitts's Laws):** Use standard platform navigation patterns; one clear primary CTA per screen with generous tap targets in the bottom thumb zone (or near focus on web).
  - **Visual hierarchy (Von Restorff & Aesthetic-Usability Effects):** Keep a calm, neutral `SuryoyePalette` base with consistent spacing, clear typography, and strong contrast so the primary CTA stands out with one accent color; avoid competing badges or colors.
  - **Responsiveness & forms (Doherty Threshold, Miller's Law & Goal-Gradient Effect):** Trigger feedback under 400ms (optimistic UI, skeletons, instant transitions). Chunk multi-field forms into short progressive steps with visible early progress.
  - **Milestones (Peak-End Rule):** End key flows (onboarding, reviews, passed exams) with a clear, rewarding confirmation state using `lucide-react-native` icons or `LevelBadge`, never a bare `"OK"` dialog.
  - **Wrapping & Anti-Truncation (320px + font scaling):** Never put `numberOfLines={1}` on variable titles, prompts, or KPI labels competing with inline badges, icons, or actions. Give flex text columns `minWidth: 0` and `<Text>` elements beside icons explicit `flexShrink: 1`; add `flexWrap: "wrap"` on metadata/header/footer rows, align multi-line rows with `alignItems: "flex-start"`, and move wide badges onto a dedicated metadata line instead of squeezing the title column.

### Mobile Reuse & Platform-First Rules (ADR-019, ADR-020)
Read `ADR-019` and `ADR-020` in `docs/decisions.md` before adding UI primitives, native dependencies, or keyboard handling.
- **Expo & RN first:** Reuse installed APIs/modules before adding packages; flag native rebuild requirements.
- **Reuse before duplicating:** Prefer existing `mobile/src/components/suryoye-ui/` primitives and `mobile/src/core/utils/hapticsUtils.ts` (direct `expo-haptics` blocked by `check:arch`), and avoid touching high-risk areas (exam/proctoring, Serto text primitives, learning-path phase sections).
- **No hand-rolled UI copies (ADR-020):** Never copy existing hand-rolled `Pressable` buttons, chips, cards, notices, or audio controls from older screens as a template; compose from the shared primitives and follow the ADR-020 decision tree (reuse -> adapt the screen -> extend one primitive -> local only for a real functional, accessibility, or domain reason).
- **No escape hatches:** Do not add one-off props, booleans, custom variants, or `style`/`textStyle` overrides to preserve a 1-2px visual difference; move the screen to the shared component and drop the exception instead. Keep new shared APIs tight (guideline `<= 6` props, theme-backed variants).
- **Keep layers and risk boundaries:** `mobile/src/components/suryoye-ui/` stays pure UI (no imports from `engine/`, stores, or repositories); domain containers such as `ExamTopBar` vs `SessionTopBar` stay separate but use the shared primitives internally.
- **Non-negotiable quality gates:** WCAG AA contrast in light and dark mode, `>= 44x44pt` effective touch targets (vertical-only `hitSlop` in tight chip rows), 320dp wrap safety without truncation, and single-owner haptics.

# 8. Performance & Optimization Protocol

Apply these rules whenever asked to optimize code, reduce latency, or hit a performance target:
- **Benchmark first, benchmark after:** Measure baseline execution time (and memory if relevant) on a realistic workload before editing. Re-run the exact benchmark after every change and report the before/after speedup factor.
- **Never touch the tests:** Do not modify, weaken, mock out, or skip existing tests to pass optimizations.
- **Prove the lower bound before giving up:** Never claim a target (e.g., 10x-100x speedup) is impossible from intuition. Calculate or empirically prove the theoretical floor (I/O, SQLite query floor, memory bandwidth, minimum bytes read).
- **Eliminate work before micro-optimizing:** If the current design cannot hit the floor, redesign to skip unnecessary parsing, allocations, or abstractions rather than tuning the loop.