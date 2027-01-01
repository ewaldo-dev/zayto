# Architecture Decision Records (ADRs)

| ID | Decision | Status |
|---|---|---|
| ADR-001 | Offline-First SQLite (`expo-sqlite` Native + `sql.js` Web) with Drizzle ORM & OOP Repositories | Accepted |
| ADR-002 | JS `withTransactionSync` `content_version` UPSERT instead of `ATTACH DATABASE` | Accepted |
| ADR-003 | React Native `StyleSheet` + `SuryoyePalette` instead of NativeWind | Accepted |
| ADR-004 | Always `NotoSansSyriacWestern-Regular` + `padSertoText` (`\u2009`) + 1.45x/1.55x Scaling | Accepted |
| ADR-005 | 2-3 Letter Contextual Syllable Chunking (`buildSertoTileChunks`) with ZWJ | Accepted |
| ADR-006 | Conjunctive Exam Scoring (`>= 80%` Overall AND `>= 60%` per Pillar) | Accepted |
| ADR-007 | Defense-in-Depth Proctoring with 350ms Split-Screen Grace Window & Effort-Gated Retry | Accepted |
| ADR-008 | Hybrid SM-2/FSRS with Multi-Channel Mastery Gate & Local A/B Shadowing instead of ASR/ML | Scheduler superseded by ADR-024 |
| ADR-008b | Full 5-Part Dutch Textbook Pipeline, Acoustic Verification & Schema v2 | Accepted |
| ADR-009 | Unified Part 1 (Het Schrift: Pre-A1) Progression & 80% Placement Gate | Accepted |
| ADR-010 | Part 1 Phase Exam (Fasetoets 1), Script SRS Tracking & Single-Active-Card LearnPath | Accepted |
| ADR-011 | Android-Only Automated Device Verification | Accepted |
| ADR-012 | Cohesive Module Philosophy, File Size Tiers & Naming Conventions | Accepted |
| ADR-013 | Script Foundation First, Communicative Family-First Part 2 & SRS Core-Phrase Prioritization | Accepted |
| ADR-014 | Evidence-Based Feature Guardrails (Excluded Gamification & UX Anti-Patterns) | Accepted |
| ADR-015 | Phased Platform Rollout Order (`Android phones & tablets -> iPhone -> iPad`) | Accepted |
| ADR-016 | Stored `srs_cards.meaning_qualified` Flag instead of Log Table Scans | Accepted |
| ADR-017 | Precomputed `sentence_words`, `conversation`/`narrative`/`fragment` Taxonomy & 0-Unknown-Core Block D Gate | Accepted |
| ADR-018 | Remove CEFR Labels in Favor of Delen/Fasen and Lesson Order | Accepted |
| ADR-019 | Expo/RN-First, Incremental Reuse & Just-in-Time Shared UI Primitives | Accepted |
| ADR-020 | Uniform Shared UI Primitives & Anti-Snowflake Philosophy | Accepted |
| ADR-021 | Shared UI Subpackages, Exact Public Alias & App-Shell Error Isolation | Accepted |
| ADR-022 | Verified Progress File Export as Primary Backup, OS Backup as Best Effort | Accepted |
| ADR-023 | Local Practice Reminders as Dated Notifications | Accepted |
| ADR-024 | FSRS-5 Scheduling, Derived Mastery & One Active SRS Registry | Accepted |
| ADR-025 | Early Phase Exams & Derived Skipped Chapters | Accepted |
| ADR-026 | Chosen Daily Goal, Derived Streak with Rest Days & Feedback for Finished Steps | Accepted |
| ADR-027 | Chosen Pass Mark for Every Exam (65%, 75%, or 90%) | Accepted |

---

## ADR-001: Offline-First SQLite with Drizzle ORM & OOP Repositories
- **Context:** The app must work offline on mobile devices with 1,329+ words and relational SRS/exam tables while remaining fast to test in CI/local Jest without an emulator.
- **Decision:** Use `expo-sqlite` on native and `sql.js` on web/Jest, accessed exclusively through Drizzle ORM inside OOP repositories (`BaseRepository` subclasses in `mobile/src/core/db/repositories/`). Zero raw SQLite queries exist outside `client.ts`/`client.web.ts` bootstrap DDL.
- **Consequences:** Full compile-time type safety, zero manual row mappers, and fast offline repository integration tests (`Repositories.test.ts`). Trade-off: the web preview (`client.web.ts`) loads `sql-wasm.wasm` from the local app bundle and runs in-memory (non-persistent across reloads).

## ADR-002: JS `withTransactionSync` UPSERT instead of `ATTACH DATABASE`
- **Context:** Updating bundled `surayt.db` content on existing installs must preserve user SRS cards, streaks, and exam results.
- **Decision:** Read rows from a temporary imported seed DB (`surayt_seed_tmp.db`) and execute UPSERTs inside `db.withTransactionSync()` (`mobile/src/db/client.ts`) whenever `bundledVersion > localVersion`.
- **Consequences:** Eliminates Android/iOS path resolution failures encountered with SQLite `ATTACH DATABASE` while guaranteeing atomic, non-destructive content updates.

## ADR-003: React Native `StyleSheet` + `SuryoyePalette` instead of NativeWind
- **Context:** NativeWind v4 added Metro/Tailwind build overhead and CSS interop quirks while `className=` was unused across all screens.
- **Decision:** Remove NativeWind/Tailwind completely and standardize on React Native `StyleSheet.create` with typed theme tokens (`mobile/src/theme/colors.ts`, `typography.ts`).
- **Consequences:** Faster Metro builds on Expo SDK 58 / RN 0.88, fewer dependencies, and deterministic control over Syriac RTL text metrics.

## ADR-004: Always `NotoSansSyriacWestern-Regular` + `padSertoText` (`\u2009`)
- **Context:** `NotoSansSyriacWestern-Bold` collapses fine Serto loops and Zow'e vowel marks, and Android Skia clips cursive negative sidebearings at `<Text>` bounds.
- **Decision:** Force `NotoSansSyriacWestern-Regular` in `getSertoTextStyle()` (`SERTO_FONT_SCALE = 1.45`, `SERTO_LINE_HEIGHT_SCALE = 1.55`, `paddingHorizontal: 6`) and wrap displayed Serto text with Unicode Thin Spaces (`\u2009`) via `padSertoText()`.
- **Consequences:** Crisp, unclipped Serto glyphs across all Android and iOS viewports, with no accidental system Estrangelo fallback.

## ADR-005: 2-3 Letter Contextual Syllable Chunking (`buildSertoTileChunks`)
- **Context:** Long Serto words (5–9 letters) rendered as single-letter tiles caused tiny dot-like glyphs (e.g. isolated Yodh/Waw) and cramped multi-row grids.
- **Decision:** Keep 1-letter contextual tiles for short words (`<= 4` graphemes) and group longer words (`>= 5` graphemes) into 2-3 letter connected chunks using ZWJ (`\u200D`) respecting `SYRIAC_RIGHT_JOIN_ONLY`.
- **Consequences:** Readable, authentic cursive keycaps (`minWidth: 92, minHeight: 80`) that reinforce real Syriac syllable recognition.

## ADR-006: Conjunctive Exam Scoring (`>= 80%` Overall AND `>= 60%` per Pillar)
- **Status:** Still conjunctive, but the learner now chooses the pass mark (ADR-027).
- **Context:** Simple total-percentage pass thresholds allow learners to pass a chapter by guessing multiple-choice recognition questions while failing active production or Serto reading.
- **Decision:** Require both `totalPct >= 80%` and `>= 60%` on each of the 3 exam pillars (`serto_reading`, `listening`, `production`) in `evaluateExam()`.
- **Consequences:** Honest chapter mastery (`chapterState = "passed"`) and actionable per-pillar diagnostic end reports.

## ADR-007: Defense-in-Depth Proctoring & Effort-Gated Retry
- **Context:** Learners can attempt to bypass exams via app switching, split-screen lookups, force-closing to reroll questions, or manipulating device clocks to skip cooldowns.
- **Decision:** Persist active sessions per question in `exam_sessions` (force-close proof), apply `AppState` blur-shield + 2-strike background termination with live question replacement, enforce split-screen blocking with a 350ms grace window + `Keyboard.metrics()` check, add 2 extra distractor tiles in `SertoTileBuilder`, and gate retries behind a mandatory 5-question remediation session (`needsRemediation`).
- **Consequences:** Clock-manipulation-proof exam integrity without hostile UX or false positives when opening the software keyboard.

## ADR-008: Hybrid SM-2/FSRS with Multi-Channel Mastery Gate & Local A/B Shadowing
- **Status:** The scheduler and mastery rule are superseded by ADR-024. Local shadowing instead of ASR still holds.
- **Context:** No production-grade ASR model exists for Surayt (Turoyo), and cloud ML would break the offline-first architecture.
- **Decision:** Combine SM-2 easiness with FSRS-inspired difficulty/fluency modifiers (`srs.ts`), require passing `>= 3` distinct `SkillPillar` channels before `mastered` (`tracker.ts`), and implement speaking practice via local hold-to-record A/B audio comparison (`useShadowRecorder.ts` + `expo-audio`).
- **Consequences:** 100% offline-first, zero external API cost, and balanced reading, listening, and production retention.

---

## ADR-008b: Full 5-Part Dutch Textbook Pipeline, Acoustic Verification & Schema v2
- **Context:** The original scraper targeted legacy `/Level%20A/` pages and missed Alphabet I & II theory/letters/vowels, all Grammar & Culture sections (including Numbers `1.8.4` and Clock `1.8.5`), Part 2 (`2.1`–`2.8`), Part 3 Qëryono stories (`3.1`–`3.10`), Part 4 Surcofo verb paradigms (`4.1`–`4.12`), and Part 5 Kunoš mele. Furthermore, many scraped MP3 candidates across Latin/Serto columns had dead links or silent recordings, and extended Surayt letters lacked standalone letter-name MP3s.
- **Decision:**
  1. Replaced the legacy scraper (archived to gitignored `scraper/archive/`) with a modular 5-part Dutch crawler (`scraper/scrapers/full_course_scraper.py`) plus cached `ffmpeg` acoustic verification (`volumedetect` + `silencedetect`) picking verified-audible primary (`audio_url`) and fallback (`audio_alt_url`) recordings.
  2. Upgraded SQLite + Drizzle ORM non-destructively to Schema v2 (`PRAGMA user_version = 2`, `content_version = 4`) via idempotent `ensureSchemaV2()` and `withTransactionSync` UPSERTs, adding `alphabet_letters` (with explicit `audio_kind: "letter_name" | "example_word"` and `audio_example_label`), `alphabet_vowels`, `grammar_sections`, `culture_notes`, `reading_texts`, and `lesson_exercises` while preserving all user SRS/exam tables.
  3. Kept all 2,652 core offline MP3s (~114 MB) dynamically staged during Android builds via `scraper/bundle_offline_audio.py` (0 MB committed in Git) with `AlphabetRepository` and `StudyContentRepository` as 100% Drizzle ORM access layers.
- **Consequences:** Complete offline Dutch Surayt curriculum (24 chapters, 31 letters, 20 vowels, 10 Qëryono stories, 1,222 Surcofo verb forms) with zero user-progress loss on upgrade and transparent distinction between letter-name and example-word audio.

## ADR-009: Unified Part 1 (Het Schrift: Pre-A1) Progression & 80% Placement Gate
- **Status:** The 80% bar of the placement gate is replaced by the chosen pass mark (ADR-027).
- **Context:** Previously, the 5-lesson Serto script track sat outside `resolveLearningProgress()` as a small white card above a much larger red `Les 1: Alfabet I` hero card (`0/24` progress strip above 4 segments), creating two competing tracks, visual hierarchy inversion, naming overlap, and accidental bypassing of the script before vocabulary chapters.
- **Decision:**
  1. Promote *Het Schrift* into Part 1 (`Pre-A1`) inside `resolveLearningProgress()` (`kind: "script_lesson"`), gating upcoming regular chapters behind `script_phase_incomplete` for brand-new learners without retroactively locking learners who already started regular chapters.
  2. Replace the 1-tap `Overslaan` skip with an interactive 10-question placement check (`AlphabetPracticeScreen?mode=placement`, `>= 80%` threshold) accessible from both the Start hero card and the Learning Path.
  3. Shift display phase numbers (`getDisplayPhaseNumber(phase.id) => phase.id + 1`) so Part 2 (`Basis`, `A1`) through Part 3 (`Maatschappij`, `B2`) follow Part 1 cleanly while keeping internal `phase_1..phase_6` SQLite exam keys unchanged.
- **Consequences:** Single primary CTA on Start, matching phase-level segment progress (`0/5 lessen` or `passedChapters/totalChapters`), honest empty state on the Review tile, progressive greeting scaffolding (`latin_first` -> `serto_first`), and zero breaking SQLite migrations.
- **Superseded labels:** The CEFR labels (`Pre-A1`, `A1`, `B2`) mentioned above were removed in ADR-018; progression now uses Delen/Fasen and lesson order.

---

## ADR-010: Part 1 Phase Exam (Fasetoets 1), Script SRS Tracking & Single-Active-Card LearnPath
- **Status:** The pass marks are amended by ADR-027: the learner chooses the total, and lesson credit has its own fixed bar.
- **Context:** Even after ADR-009, Part 1 (*Het Schrift*) lacked a formal proctored phase exam, framed script lessons as quick `± 2-3 min` tasks with a collapsible onboarding header, allowed a light 10-question placement bypass, omitted individual SRS tracking for the 31 letters and 7 Zow'e vowels, and rendered two competing red active cards on `LearnPathScreen` whenever a learner already had progress in Part 2.
- **Decision:**
  1. Introduced **Fasetoets 1: Het Schrift** (`examKey: "phase_script"`, `examType: "script_phase"`) in `scriptExamEngine.ts` + `ScriptExamScreen.tsx` using the same proctoring (`useExamProctoring`), `exam_sessions` persistence, conjunctive scoring (`>= 80%` total and `>= 60%` across 4 pillars: `base_letters`, `joining_forms`, `variants`, `vowels`), and mandatory 5-mistake remediation as Part 2+ phase exams.
  2. Upgraded the placement check to a 24-question diagnostic exam (`/alphabet/exam?mode=placement`, 6 questions per pillar, `>= 80%` total and `>= 67%` per pillar) with partial per-block lesson credit. Learners now see both as one Fasetoets 1 (ADR-025).
  3. Extended `SrsItemType` non-destructively with `"letter" | "vowel"`, recording per-character attempts via `recordExerciseAttempt()`, isolating `getVocabularyBreakdown()` to `"word"`, and surfacing script mastery on the Progress screen (originally `ScriptMasteryCard`, later integrated into `ScriptInkMosaicSection` inside `PassportStageCard`).
  4. Unified `LearnPathScriptPhase` with `S1..S5` badges, round/item metadata (no minute labels), joining forms from Lesson 1, vocalized syllable decoding in Lesson 5, a closing `Fasetoets 1` medal row, `ScriptLessonActionModal`, a permanent post-pass anchor card, and a strict single-active-card invariant across Part 1 and Part 2.
- **Consequences:** Part 1 is now a true mastery-gated foundation with zero destructive SQLite migrations, honest character-level SRS retention, and visual/structural parity with all subsequent phases.

---

## ADR-011: Android-Only Automated Device Verification
- **Context:** The local macOS VM + Xcode iOS Simulator + SSH/Metro tunnel setup for automated iOS device verification proved too slow and fragile to maintain compared to testing directly on a physical iPhone.
- **Decision:** Removed `mobile/scripts/verify/ios-driver.mjs`, `verify:ios`, and the macOS/LAN Metro plumbing from `verify-devices.mjs` and `metro-manager.mjs`. The automated `verify:devices` / `verify:android` harness now targets Android emulators only; iOS layouts are verified manually on a physical iPhone.
- **Consequences:** Simpler, faster local verification without VM/SSH/firewall maintenance, while preserving all EAS iOS build/release configuration and `Platform.OS === "ios"` runtime code.

---

## ADR-012: Cohesive Module Philosophy, File Size Tiers & Naming Conventions
- **Context:** While [AGENTS.md](../AGENTS.md) enforced a `< 1,000 LOC` CI ceiling in `check-architecture.mjs`, several screens, components, and scraper modules grew to 600-900+ LOC (`stats.tsx`, `DashboardHeroCard.tsx`, `ScriptLessonScreen.tsx`, `db_builder.py`) and feature sub-files used inconsistent `hooks/` vs `engine/` vs `model/` placement. Both 800+ LOC monoliths and over-fragmented < 40 LOC micro-files degrade AI agent and human maintainability.
- **Decision:** Standardize on cohesive medium-sized modules (150-400 LOC sweet spot, 400 LOC split trigger, 500 LOC review ceiling, `< 1,000 LOC` hard CI cap, `< 50 LOC` for non-layout routes, `< 600 LOC` for Python logic modules), 100-character line width (Prettier `printWidth: 100` and Ruff `line-length = 100`), pure data exemption when separated from UI/control flow, explicit role-based file naming (`*Screen`, `*Card/*Modal/*Sheet`, `use*Controller`, `*Model`, `*Repository`, `snake_case.py`), and zero barrel re-exports in `features/`. Keep `check-architecture.mjs` at `MAX_LINES = 1000` until existing outliers are refactored incrementally.
- **Consequences:** Predictable file discovery for AI agents and contributors, cleaner diffs, and uniform formatting across mobile and scraper codebases without breaking CI on legacy files.

---

## ADR-013: Script Foundation First, Communicative Family-First Part 2 & SRS Core-Phrase Prioritization
- **Context:** Auditing `surayt.db` showed that mirroring *Slomo Surayt*'s academic chapter order in Part 2 forced learners who had already completed Part 1 (*Het Schrift*) to grind through redundant Alphabet I/II phonetic illustration chapters (such as `ferdayso` "paradijs" at global word #7) before learning basic greetings (`slomo` at #81) or family words (`qasso`/`qasto` at #180). Additionally, 500+ spoken dialogues (e.g., `1.3.1` Hello, `1.4.5` Maryam & Tuma) and `D X.2` everyday phrase lists were missed or trapped in `lesson_exercises`, and `LessonRepository.getRoundData()` sorted new words alphabetically by stripped `word.id`.
- **Decision:**
  1. Kept Part 1 (*Het Schrift*: S1-S6 + Fasetoets 1, with the 24-question placement bypass) as the mandatory first foundation (`isScriptGateActive = true` when no Part 2 progress exists) so Serto literacy is never postponed indefinitely.
  2. Reordered Part 2 `lessons.order_index` into a communicative family-first spiral sequence while keeping all `lesson.id` keys unchanged to preserve user SRS/exam progress: Phase 1 (*Eerste gesprekken*) starts immediately after Part 1 with `lesson_03_slomo` (1), `lesson_04_iqartho` (2), `lesson_10_muklo` (3, with `maye` water and `lahmo` bread promoted from Part 2), and `lesson_06_bayto` (4), moving Alphabet I/II to `order_index` 35-36 (`priority_tier = 3`).
  3. Added non-destructive columns `words.priority_tier` (`1` = core spoken phrases & family words, `2` = standard, `3` = alphabet phonetic examples) and `lesson_words.order_index` (`1..99` for curated `D X.2` phrases, `100..180` for promoted core words), merged validated spoken dialogue lines + missing `D X.2` phrases + `5.1` Glossary linguistic metadata upgrades (`part_of_speech`, `gender`, `plural_lat`, `root_radicals`) via `scraper/processors/curriculum_enricher.py`.
  4. (The SRS review order is amended by ADR-024.) Updated `LessonRepository.getRoundData()` to sort by `priority_tier` + `lesson_words.order_index`, and updated `AnalyticsRepository.getDueReviewQueue()` and `getLearnedPracticeQueue()` to prioritize `priority_tier = 1` core spoken items in SRS reviews.
- **Consequences:** Learners master the Serto script first (or skip via placement exam), then immediately enter practical everyday family conversations with verified native audio, core phrases prioritized in SRS, and zero destructive SQLite migrations. Oversized core chapters (Begroeten, Familie, Eten, Thuis, Tijd, Bellen & gezondheid, Het lichaam, School, Kleding, Communicatie) are partitioned into short spiral lessons (20-35 items each, 47 lessons across 9 phases, `content_version = 18`) with zero lost words and stable `lesson.id` keys.

---

## ADR-014: Evidence-Based Feature Guardrails (Excluded Gamification & UX Anti-Patterns)
- **Context:** Gamification patterns that boost short-term taps (streak guilt, lives/hearts, leaderboards, countdown timers, loot boxes, dress-up shops, pet chores, harsh error cues, hollow praise, and demographic segmentation) frequently harm intrinsic motivation, increase extraneous cognitive load, and elevate language anxiety across age groups.
- **Decision:** Adopt [docs/feature-guardrails.md](feature-guardrails.md) as a mandatory product guardrail banning those 10 anti-patterns and steering new motivation features toward the 10 evidence-based positive alternatives (visible mastery tiers, forgiving daily goals, Focus mode, subtle post-task celebrations, cultural rewards, bounded 2-4 option choices, and non-punitive growth metaphors).
- **Consequences:** Keeps Zayto calm, respectful, and focused on real Surayt mastery during exercises while allowing rewarding, culturally grounded feedback after learning tasks.

---

## ADR-015: Phased Platform Rollout Order (`Android phones & tablets -> iPhone -> iPad`)
- **Context:** Originally `site/support/index.html` targeted Android smartphones first while `mobile/app.json` enabled `ios.supportsTablet: true` and `.github/workflows/release.yml` allowed automatic tag-triggered EAS iOS builds. After making the app compatible with Android 16 (API 36) large screens and verifying it on an Android tablet in Expo Go, Android tablet support was promoted to launch alongside Android phones.
- **Decision:** Align configuration, CI release triggers, and bilingual `site/` documentation to one explicit rollout order: (1) Android smartphones and Android tablets, (2) iPhone (iOS), (3) iPad. Keep `"orientation": "default"` and `ios.supportsTablet: false` in `mobile/app.json` (guarded by `appConfigPermissions.test.ts`), keep `ios-eas-release` as manual opt-in (`workflow_dispatch` with `build_ios: true`), keep responsive `maxWidth: 640` content constraints and rotation-safe exam proctoring (`classifyWindowResize`), and reflect this exact sequence on both NL and EN support pages.
- **Consequences:** Zero drift between store metadata, public documentation, and actual tested device targets. Native prebuild/AAB verification for the merged `AndroidManifest.xml` (no `android:screenOrientation="portrait"`) remains required before Play Store submission. iOS offline audio bundling (`withIosOfflineAudio.js`) remains prepared without blocking Android releases.

---

## ADR-016: Stored `srs_cards.meaning_qualified` Flag instead of Log Table Scans
- **Context:** Computing meaning-recall qualification by scanning `srs_review_logs` in JS caused full-table scans on every tab/queue/lesson read and regressed legacy zero-log learned cards back to "new" after a single `grammar_roots` write exercise.
- **Decision:** Store `meaning_qualified INTEGER NOT NULL DEFAULT 0` directly on `srs_cards`, run a one-time idempotent SQL backfill (`app_meta` key `srs_meaning_qualified_backfilled = '1'`) in both `client.ts` and `client.web.ts` (preserving legacy `repetitions >= 1` zero-log cards as `1`), and update the flag atomically inside `recordExerciseAttempt()` and `syncAndReconcileWords()`.
- **Consequences:** Eliminates unbounded `srs_review_logs` scans, guarantees legacy cards never lose learned status after writing practice, and keeps `AnalyticsRepository`, `LessonRepository`, and `WordRepository` fast at scale.

---

## ADR-017: Precomputed `sentence_words`, `conversation`/`narrative`/`fragment` Taxonomy & 0-Unknown-Core Block D Gate
- **Context:** Under the legacy `sentence_kind = 'dialogue'` catch-all (95.1% of rows) and 50% token-overlap threshold, learners in early chapters such as `lesson_06_bayto` (`order_index = 4`) received blind audio-only sentences from continuous third-person textbook stories (`1.6.1`, e.g., `s_u06_30303a16ba`) whose core lexical words live in `lesson_06b_wonen` (`order_index = 11`), unlocked by alphabet phonetic examples (`plan` in `lesson_01_olafbeth-1`) or parenthetical noise keys (`karyo(m.ev.)` -> `ev`). Sparse chapters (`< 4` short sentences) also triggered Tier 4 distractor widening to 13+ word sentences.
- **Decision:**
  1. Split `sentences.sentence_kind` into `conversation`, `narrative`, `fragment`, `title_audio`, `instruction`, and `empty_translation` in `scraper/processors/sentence_hygiene.py`, deduplicating MP3 filename and within-lesson Dutch duplicates and cleaning verified word typos (`content_version` bump).
  2. Added precomputed table `sentence_words(id, sentence_id, token_norm, word_id, is_core)` synced non-destructively in `client.ts` / `client.web.ts` (cleaning orphaned `srs_cards` when duplicate sentences are removed; since ADR-024 sentences have no cards). Leading Surayt articles (`u`, `i`, `an`, assimilated `a*`) are stripped before single-headword matching, `priority_tier = 3` alphabet examples are excluded, and unlinked core tokens emit `word_id IS NULL` sentinel rows.
  3. Enforced `order_index <= current`, `repetitions >= 2` for earlier-lesson words (plus a correct last answer, ADR-024), **0 unknown core words**, `conversation`-only eligibility, and strict `maxDeltaWords = 3` (no Tier 4) across both `lessonSession.ts` and `examEngine.ts`, paired with a calm context badge in `LessonScreen.tsx` and a short verdict in `AnswerVerdict.tsx` that adds only the Surayt sentence, in the preferred script and only after a mistake (never the translation or an audio button).
- **Consequences:** Learners never encounter unexplained story sentences or unlearned core words in blind listening questions, while `narrative` sentences remain cleanly preserved for Story Mode (Phase 3).

---

## ADR-018: Remove CEFR Labels in Favor of Delen/Fasen and Lesson Order
- **Context:** CEFR labels (`A1`, `A2`, `B1`, `B2`, `Pre-A1`) originated as historical textbook chapter groupings and suggest an official language assessment the app does not provide. Zayto's spiral curriculum already expresses progression through Delen, Fasen, and lesson `order_index`, so parallel CEFR labels created confusion without learner value across UI, exam subtitles, metadata, scraper data, bundled SQLite columns, and sync code.
- **Decision:**
  1. Removed `cefr_level` from `lessons`, `words`, and `sentences` in the bundled database, Drizzle schema, content sync UPSERTs, seed JSON, and scraper payloads. Existing local databases drop the legacy columns through idempotent `ensureLegacyCefrColumnsRemoved()` (`ALTER TABLE ... DROP COLUMN`, supported by bundled SQLite 3.53.3 and sql.js 3.54.1) before `syncBundledContentIfNeeded()`, while `content_version` bumps from 29 to 30.
  2. Replaced the dictionary CEFR comparison with lesson-order context based on each word's earliest active lesson via `lesson_words` (parked lessons with `course_part = 0` or `order_index >= 98` excluded) compared with the learner's active lesson: "Komt later" or "Komt later (Les X)", and "Extra woordenschat" for words without an active path lesson.
  3. Replaced `getExtraPoolByCefr` with `getExtraPoolForLesson`: active lessons in the same phase first, then a top-up from all remaining active lessons, deduplicated and excluding target-lesson words. Parked lessons and parked-only words never enter the pool; the `words.lesson_id` fallback only applies through `NOT EXISTS (SELECT 1 FROM lesson_words ...)` for words without junction rows.
  4. Removed CEFR from dashboard hero pills (showing the visible phase number `Fase 2` through `Fase 10` instead), Passport stages, Word of the Day, exam/session subtitles, learning-path metadata, script lesson definitions, and synthetic lesson rows. `LevelBadge` remains because it represents XP rank tiers, not CEFR.
- **Consequences:** CEFR is absent from learner-facing UI, app logic, curriculum metadata, scraper output, and fresh database schemas. Stable identifiers (`lesson.id`, `order_index`, `lesson_words` membership, `word.id`) and user progress tables remain untouched; the smallest same-phase distractor pool in the bundled data is 69 words (requirement: 40). Existing installs upgrade without data loss, and the bundled `surayt.db` differs from v29 only by the removed columns and `content_version = 30`.

---

## ADR-019: Expo/RN-First, Incremental Reuse & Just-in-Time Shared UI Primitives
- **Context:** Zayto mobile runs across iOS, Android (edge-to-edge native dev build), and web. To avoid reinventing platform primitives, accumulating parallel UI implementations, or introducing unnecessary native dependencies, new code needs clear rules on when to use built-in React Native/Expo APIs, when to reuse shared UI primitives, and where intentional platform-specific abstractions remain mandatory. These principles were originally triggered by the 2026-12-25 mobile code audit (now archived at [docs/completed/mobile-code-audit.md](completed/mobile-code-audit.md)) and apply permanently to all future work.
- **Decision:**
  1. **Expo & React Native first (for all new code):**
     - Check standard React patterns, built-in React Native APIs, and already-installed Expo SDK modules in `mobile/package.json` before writing custom wrappers or logic.
     - Do not introduce a new package when an installed Expo module suffices. Explicitly call out whenever a new package or module requires a native rebuild or dev build.
     - Keep intentional platform-specific custom code where built-in APIs fall short (for example, `useKeyboardHeight` instead of Android `KeyboardAvoidingView`, `useMicPermission` with `AppState` re-checks on return from OS settings, and the `window.Audio` web branch in `mobile/src/engine/audio.ts`).
  2. **Reuse & incremental cleanup (low/medium impact):**
     - Before building a new button, sheet, screen, or UI element, check `mobile/src/components/` and existing features first.
     - When an existing component serves the same functional role and the change is low-to-medium risk/impact, reuse or extend it (or extract a shared primitive under the Rule of Three) instead of adding an inline copy.
     - **No over-abstraction:** Do not merge components or screens that only look similar but carry different domain rules, and do not opportunistically refactor high-risk areas (exam/proctoring, Serto text primitives, learning-path phase sections).
  3. **Concrete UI & utility rules (current status):**
     - **Active shared primitives in `mobile/src/components/suryoye-ui/`:**
       - **Buttons:** Use `SuryoyeButton` (`variant`, `icon`, `disabled`, `loading`, `haptic`) for standard CTAs. Always use theme contrast tokens (`onPrimary`, `onOlive`, `onSaffron`, `onSuccess`, `onTerracotta`, `onError`), never hardcoded `#FFFFFF`.
       - **Progress bars:** Use `SmoothProgressBar` (`progressPct` with finite 0-100 clamping, `trackColor`, `fillColor`, `height`, `radius`, `style`) instead of inline `progressTrack`/`progressFill` views.
       - **Haptics:** Use `mobile/src/core/utils/hapticsUtils.ts` (`triggerSelectionHaptic`, `triggerImpactHaptic`, `triggerNotificationHaptic`); direct `expo-haptics` imports outside `hapticsUtils.ts` are blocked by `check-architecture.mjs`.
       - **Bottom sheets, top bars, bottom docks, empty states & 2.10 primitives:** Use `BottomSheet` (with `keyboardAware` for modal sheets containing a `TextInput`), `SheetHeader`, `SheetOptionRow`/`SheetActionRow`, `ScreenTopBar`, `BottomDock`, `EmptyStateView`, `AudioIconButton` (and `BoundAudioIconButton` in `mobile/src/components/audio/` for isolated per-item playback status, and `AudioPlaybackControls` there for the listen and slow pair; the slow pill reads "Langzaam afspelen", since a bare "0.75x" reads as the current speed), `Pill`, `SearchField`, `SegmentedControl`, and `WordListRow`.
       - **Tab headers & navigation cards:** Use `TabScreenHeader` for bottom-tab titles (the screen owns the horizontal gutter) and `NavRowCard` for pressable card rows that lead to another screen.
  4. **Native dev build & intentional keyboard architecture split:**
     - **Android dev build required (no Expo Go):** `react-native-keyboard-controller` is installed in `mobile/package.json` for native Android overlay-IME handling (`<KeyboardProvider>` in `mobile/src/app/_layout.tsx`). `expo-dev-client` was removed from the production dependencies so release bundles stay free of the generated `exp+zayto` scheme and dev-launcher stubs; local native dev builds run through `expo run:android`. Any new native module requires an explicit native rebuild / dev build callout.
     - **Intentional split by window model:**
       - **Root & bottom-tab search screens** (`DictionaryScreen`, `ReferenceLibraryPane`, `AlphabetHubScreen`): use `<KeyboardProvider>` + UI-thread `KeyboardScrollSpacer` (using `getTabBarHeight` from `mobile/src/theme/layout.ts`, the same helper that sizes the bottom bar in `AdaptiveTabBar`; its base constants are module-private) so the JS tab bar never lifts or flashes under the IME.
       - **Android `<Modal>` sheets** (`BottomSheet keyboardAware`, including `ReadingGlossarySheet` and `FeedbackSheetModal`): intentionally keep `useKeyboardHeight({ insideModal: true })` (with `collapsable={false}` on `rootRef` and `containerRef` and `onLayout` on `rootRef`), because Android `<Modal>` opens in a separate native Window outside the root `<KeyboardProvider>`. Both `BottomSheet` and `LevelUpModal` wrap `<Modal>` contents in a modal-local `<SafeAreaProvider>` and apply 4-sided safe-area insets (`top`, `bottom`, `left`, `right`) so Android 3-button navigation bars and landscape cutouts are read from the dialog window without double-counting `insets.bottom` when the keyboard is open. After a rotation with the keyboard open, the hook only resets its baseline from window dimensions that match the measured modal width, and measures again once `Dimensions` updates.
       - **Stack exercise & proctoring screens** (`LessonScreen`, `ReviewSessionScreen`, `ExamScreen`): keep one `useKeyboardHeight()` per screen and pass `isKeyboardVisible` to `PhoneticTypeInput`, `Keyboard.metrics()` (exam proctoring), and single-border `TextInput` focus states (`inputBorder`/`oliveText` with `underlineColorAndroid="transparent"`).
- **Exceptions:**
  - `CelebrationModal` (full-screen level-up and streak screen) remains outside the generic `BottomSheet` shell while using the same modal-local `<SafeAreaProvider>` and 4-sided safe-area rule. `FeedbackSheetModal` uses `BottomSheet` (`keyboardAware`, `scrollable`, `dismissDisabled`).
  - Existing repository invariants remain unchanged: Serto typography (`NotoSansSyriacWestern-Regular`, `padSertoText`, `DualScriptText`, `MixedScriptText`), `useKeyboardHeight`, `useMicPermission`, offline web audio fallback, and exam/anti-cheat proctoring rules.
- **Consequences:** Features default to platform APIs and shared `@suryoye-ui` primitives instead of local copies, native dependency growth stays controlled with explicit dev-build visibility, and modal/tab/stack keyboard behavior stays predictable across Android, iOS, and web.

---

## ADR-020: Uniform Shared UI Primitives & Anti-Snowflake Philosophy
- **Context:** ADR-019 established Expo/RN-first reuse, incremental cleanup, and the shared `suryoye-ui` primitives. Later screens across Naslag, Exam, Les, Alfabet, Review, Woordenboek, and Instellingen still defended small visual exceptions (1-2px font, padding, or radius differences, subtle tint variants, and local `Pressable` buttons, chips, cards, or audio controls). Those exceptions cause style drift, duplicate maintenance, inconsistent accessibility and contrast fixes, and noisy diffs from AI coding agents that imitate nearby hand-rolled examples. The second shared UI audit ([docs/completed/mobile-code-audit-2.md](completed/mobile-code-audit-2.md), 2026-12-26) found roughly 30 hand-rolled chips, solid score badges, circular audio buttons, inline empty states, and repeated card, section, and notice shells that map to a small set of shared primitives.
- **Decision:**
  1. **No "special" screens (anti-snowflake):** All features (Naslag, Exam, Les, Alfabet, Review, Woordenboek, Instellingen) use the same shared UI building blocks from `mobile/src/components/suryoye-ui/` or documented feature-shared components. Light visual unification is explicitly desired when it removes custom code and increases maintainability; a 1-2px font, padding, or radius difference or a subtle tint variant is not a reason to keep local UI.
  2. **Remove exceptions instead of adding prop soup:** If a screen does not fit a shared primitive because of a small visual detail, the screen design moves toward the primitive, never the reverse. Do not add one-off booleans, variants, or `style`/`textStyle` escape hatches to reproduce legacy customization 1:1. Keep component APIs tight (guideline: `<= 6` props, limited fixed variants from the theme).
  3. **Mandatory decision tree for every UI change:**
     1. Reuse an existing primitive from `mobile/src/components/suryoye-ui/` or a shared feature component.
     2. If it is not a 1:1 fit, adapt the screen design to the existing primitive first.
     3. If a recurring UI pattern remains without a primitive, introduce or extend one shared primitive with a minimal, tight API (Rule of Three or heavy 2-place duplication, see [docs/completed/mobile-code-audit-2.md](completed/mobile-code-audit-2.md)).
     4. Local custom UI is allowed only for a real functional, accessibility, or domain reason, never a purely aesthetic preference.
  4. **Hard boundaries that stay separate:**
     - **Layer purity:** `mobile/src/components/suryoye-ui/` stays 100% pure UI: no imports from `engine/`, stores, or repositories.
     - **Domain and risk logic stays separate:** Complex session, proctoring, or domain containers (for example `ExamTopBar` vs `SessionTopBar`) remain separate components, but internally use the same shared UI primitives (`Pill`, `SuryoyeButton`, `AudioIconButton`, etc.).
     - **Quality gates are non-negotiable:** WCAG AA contrast in light and dark mode, `>= 44x44pt` effective touch targets (with vertical-only `hitSlop` in tight rows to prevent overlapping tap zones), 320dp wrap safety without truncation, and single-owner haptics.
- **Exceptions:**
  - The ADR-019 high-risk boundary still applies: do not opportunistically refactor exam/proctoring logic, Serto render primitives (`DualScriptText`, `MixedScriptText`, `padSertoText`), or learning-path phase sections.
    - Deliberate exception: the two shortcut cards above the rail in `LearnPathScriptPhase` (alphabet reference and Fasetoets 1) use `NavRowCard`. The rail and phase logic stay untouched.
  - Deliberate exception: `DashboardHeader` groups streak and level inside one shared `statusPill` capsule (matching the 44dp height and surface of `SettingsGearButton`) in the utility bar above the Surayt greeting, wrapping safely at 320dp and large font scales without a floating divider. Only there; every other status badge uses `Pill`.
  - Genuine functional or domain variations stay local: proctoring timers and strike UI in `ExamTopBar`, Serto typography and line-height invariants, reading/exam domain content inside sheets and detail modals, and transport controls whose icon semantics differ (`ReadingAudioBar` play/pause vs the speaker `AudioIconButton`).
- **Consequences:**
  - Accessibility, contrast, and interaction bugs are fixed once in shared primitives instead of per screen.
  - Learners see predictable, consistent UI across features, reducing cognitive load.
  - Diffs from coding agents become smaller and easier to review because changes touch shared primitives instead of copying local variants.
  - Deliberate trade-off: less pixel-specific customization per screen in exchange for faster delivery and lower maintenance cost.
  - [docs/completed/mobile-code-audit-2.md](completed/mobile-code-audit-2.md) provides the executable migration batches (Pill, AudioIconButton, SurfaceCard, SectionHeader, NoticeBox, ResultSummaryLayout, SessionTopBar, BottomDock, and others) that apply this ADR.

---

## ADR-021: Shared UI Subpackages, Exact Public Alias & App-Shell Error Isolation
- **Context:** The shared UI set in `mobile/src/components/suryoye-ui/` contained 24 components in one flat directory with no public barrel. Consumers reached into individual files with deep relative imports. `AppErrorView` and `RootErrorBoundary` also lived in the shared UI folder even though app-shell error handling must stay independent of any UI primitive.
- **Decision:**
  1. **Subpackages with direct internal imports:** Organize shared UI into `controls/`, `overlays/`, `feedback/`, `display/`, and `layout/` subfolders. Components inside these folders import each other directly and never through a barrel; internal infrastructure imports use the `@/...` source-root alias.
  2. **Single exact public alias:** Map `@suryoye-ui` in `mobile/tsconfig.json` (without `baseUrl`) and `mobile/jest.config.js` (`moduleNameMapper`) to `src/components/suryoye-ui/index.ts`. The root `index.ts` is the only barrel (no sub-barrels). Building blocks of one shared component (`ScrollOverflowHint`, `BottomSheetFrame`) stay out of the barrel; `SuryoyeUiPublicApi.test.ts` lists them and requires every other `.tsx` file to be exported. Consumers import only from `@suryoye-ui`, never from subpaths or bare `src/...`.
  3. **Error & shell overlay isolation outside the pure UI barrel:** Keep `AppErrorView` and `RootErrorBoundary` in `mobile/src/components/errors/` (using `SafeAreaInsetsContext` fallback without `@suryoye-ui`), and keep app-shell navigation (`AdaptiveTabBar`, `AdaptiveTabItem`), store/engine-bound overlays (`AudioErrorBanner`, `CelebrationModal`, `XpGainToast`), and controls bound to a user preference that several features share (`DailyGoalPicker`, in onboarding and Settings) in `mobile/src/components/shell/` so `suryoye-ui/` stays 100% pure UI per ADR-020. Note: `_layout.tsx` still transitively references `@suryoye-ui` through `CelebrationModal` (`LevelUpEmblem` + `SuryoyeButton`), so module-init isolation applies strictly to `components/errors/` rather than the entire `_layout.tsx` graph.
  4. **Test seams:** Tests may use `jest.mock` seams to canonical component files when isolating a dependency; otherwise they import through `@suryoye-ui`.
  5. **Automated boundary checks:** Extend `npm run check:arch` with AST-based boundary checks covering the exact-alias rule, bare `src/...` ban, sub-barrel ban, `index.ts` re-export validation, pure-UI dependency ban (`suryoye-ui` cannot import `engine/`, `store/`, `db/`, `core/db/`, `features/`, `app/`, other `components/*` folders, or `hooks/` except `hooks/useKeyboardHeight`), `components/errors/` isolation (including from `components/shell/`), file placement (only `index.ts` at the `suryoye-ui/` root, only the five known subfolders, and no `index.ts` in `features/`), and the back-import ban across `core/`, `engine/`, `store/`, `hooks/`, `theme/`, `db/`, and all `features/*/(engine|model|sessions)/` layers.
- **Consequences:**
  - Consumer imports stay stable through a single alias while internal composition stays explicit, pure, and cycle-free.
  - Importing a pure primitive such as `Pill` or `SurfaceCard` no longer eagerly loads `suraytAudio`, `bundledAudioManifest.json`, or `useAppStore`; the Jest setup uses a global lightweight `lucide-react-native` mock.
  - `components/errors/` stays independent of shared UI internals and safe to load when `SafeAreaProvider` is absent.
  - CI enforces folder, alias, barrel, purity, and import-direction boundaries instead of relying on review discipline.

---

## ADR-022: Verified Progress File Export as Primary Backup, OS Backup as Best Effort
- **Context:** The app cannot observe whether Android Auto Backup or iCloud picked up its local snapshot, and iCloud does not restore a single reinstalled app. The old "Klaargezet" status read as "safe". GitHub betas are debug-signed, so testers must uninstall before installing a release-signed version.
- **Decision:**
  1. **Manual file first:** Export straight from SQLite and report "Opgeslagen" only after reading the file back. Android uses `ACTION_CREATE_DOCUMENT` through the local Expo module `mobile/modules/zayto-files/` (native rebuild required); iOS uses `Directory.pickDirectoryAsync`. No `expo-sharing`, because a share sheet cannot confirm where or whether a file was stored.
  2. **All-or-nothing import:** Validate, preview, write a verified safety copy, then restore in one strict transaction. Consents and device choices never come from a file.
  3. **Honest automatic copy:** Persist the signature of the last written snapshot and rewrite a stale file at startup. Never write a snapshot without learning progress. Move unreadable snapshots to `Documents/backup_local/`; leave snapshots from newer app versions untouched and pause automatic writes until the learner chooses. Copies moved aside stay restorable from the backup screen.
  4. **Linked file (Android):** The learner picks a place once; Zayto keeps persistable access to that single document and rewrites it at every save point (`linkedProgressFile.ts`). The stored signature changes only after a verified write, so interrupted writes repeat at the next save point or start. Every write waits for storage (`fsync`), because a full phone otherwise reports success first. A failed write puts the earlier content back, only a provably empty file is ever deleted, and provider calls time out after 20 seconds. After a timeout nothing is written anymore, and new work on a document that is still stuck fails at once instead of queueing. After lost access, save points pause for 15 minutes; app start, "Probeer opnieuw", and choosing a new file always try right away. Only one system picker can be open in the whole app, because Expo keeps a single callback per picker. The app being killed mid-write remains a gap until the next start. Empty progress never overwrites the file, and "Opnieuw beginnen" unlinks it: access is released only after the reset succeeded and any running write has finished. Not on iOS: Expo offers no lasting write access.
  5. **Save offer:** After a passed session that opened no other offer (ADR-023), normally the third, an optional full-screen offer (`saveOfferEngine.ts`, `saveOfferPolicy.ts`), chosen in `features/post-session/`, opens before the next script lesson or on return to the tabs, and then continues to that destination. Android links a file, iOS exports one. At most twice, never before an exam, after a failed lesson or exam (which also drops a waiting offer), or next to a level-up or review request. The offer counts as shown once it opens, so "Later", the Android back button, and closing the app all count as declining. A refused offer lapses until the next passed session, so it never appears on a later return from settings. An open level-up or streak screen is the one exception: it is a blocking modal, so settings cannot be reached from it, and closing it (button or back) opens the offer right away if the tabs are visible. If another screen was opened from outside, such as a deep link, the offer waits for the return to the tabs. The device copy switch lives here and in settings, no longer in onboarding.
  6. **No upload claims:** UI copy states only when the local copy was written.
- **Consequences:** Progress survives a signing change and moves between Android and iOS. Export files are unencrypted, as stated in the privacy policy. After a fresh start with new progress, the OS may still replace an older cloud copy. An Android backup agent that records reads is deferred.

---

## ADR-023: Local Practice Reminders as Dated Notifications
- **Context:** Learners asked for gentle reminders, but Zayto has no server and stays offline. A repeating notification cannot change its text, skip a day with practice, or stop by itself.
- **Decision:**
  1. **Dated triggers, 14 days ahead:** `reminderPlanModel.ts` plans separate local notifications and `reminderSync.ts` rebuilds them at app start, on return to the app, after a session, when the app goes to the background, and when the choice, daily goal, or speaking mode changes. Reminders stop after 14 days without opening the app.
  2. **The daily goal silences today (ADR-026):** Today drops out of the plan once its XP reaches the chosen goal. From half the goal on, the reminder of today says how much is left (`formatDailyGoalProgressNl`), with a calm text that rotates per day; below that, and on later days, the usual texts stay. At most one reminder a day, never about a missed day or the streak: when the learner changes the time after today's earlier time passed, the rest of that day stays quiet (`quietDateIso`). The app cannot see whether Android showed the earlier one, so a passed time counts as used. Practice without XP, such as rereading a story or a dictionary recording, does not silence it.
  3. **Updates without gaps:** IDs hold the trigger time (`practice-reminder-<ms>`). A sync cancels only prefixed IDs outside the new plan and schedules the plan over the rest. An unchanged plan makes no native calls; the in-memory copy is stored only after every reminder was scheduled. Android may deliver up to an hour late, so today stays in the plan after its time until the goal is reached. Such a passed time is never scheduled again, not even with a new text, because Expo then removes it. It is cancelled when it names an amount of XP that is no longer right. Delivered reminders are cleared when the app opens.
  4. **No exact alarms, push, or badges:** `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, the FCM receive permission, `AD_ID`, and launcher badge permissions are blocked in `app.json`. Never block `RECEIVE_BOOT_COMPLETED`, which restores the schedule after a restart. Delivery can be later than the chosen time, so copy says "rond 20:30". Only `reminderService.ts` imports `expo-notifications`; it never requests a push token.
  5. **Choice and OS permission are separate:** SQLite keeps the choice, the device decides delivery. When the OS or the Android channel blocks reminders, settings say so and the schedule returns with the permission.
  6. **One offer per session:** `features/post-session/` alone knows every offer, so `backup` and `reminders` never import each other. `claimPostSessionOffer()` takes the first one due on leaving the result: the pass mark (ADR-027), the reminder, then the save offer (ADR-022). The others wait for the next passed session. After the first practice day's session, which opens with the streak screen (ADR-026), only the reminder is offered. `isReminderOfferDue()` holds every condition. Reminders that the OS blocks are not offered and do not count as shown. The offer counts as shown once it opens. A second and last one needs 7 days and 3 distinct active days after the first. A choice or a refused OS prompt ends it.
  7. **Taps never interrupt or start an exam:** The destination is resolved at the tap: due reviews, the next lesson, otherwise the learning path. An open session, onboarding, or "Welkom terug" stays in place.
  8. **Time zone refresh:** Hermes caches the time zone and expects the app to report changes; React Native 0.88 never does. The Android module `modules/zayto-time-zone` calls `resetTimezoneCache()`. `localTimeZone.ts` triggers it when the app opens or closes, and `syncReminders()` and `syncUserStatsFromDb()` repeat it, so no listener order can bring the old day back. After a trip west the newest practice day can be tomorrow; the streak counts that day and skips anything later. Never reload the app for this: it would end an open lesson or exam. Remove the module once React Native does this itself.
- **Consequences:** Adds native code, so a new development build is required. On iOS the module is missing, so after a trip the old time zone probably stays until the app restarts (not tested). After a forced stop on Android no reminder arrives until the app is opened again. Reopening the app from Recents in the task of that first start, also right after installing, makes Android 15 send `BOOT_COMPLETED` again; Expo then drops a reminder of today that is due but not yet delivered. The choice stays on the device and is not part of the backup.

---

## ADR-024: FSRS-5 Scheduling, Derived Mastery & One Active SRS Registry
- **Context:** The SM-2 variant from ADR-008 stored stability and difficulty without using them, ignored elapsed time, and weighed response time twice, which held back careful Serto readers. A retry within a session overwrote the plan after a mistake, an old lucky guess counted as a skill pillar forever, and a lapsed word could drop out of every queue because its `repetitions` went back to 0.
- **Decision:**
  1. **Pure FSRS-5 (`fsrs5.ts`):** The 19 default weights sit in one object, checked against `ts-fsrs@4.7.1`. Retention is 0.95 for letters and vowels and 0.90 for words (`srsItemPolicy.ts`). Intervals run from 1 to 365 days and follow the plain formula; `ts-fsrs` also forces Hard below Good, so its intervals at 0.95 differ. No runtime dependency (ADR-019).
  2. **Three automatic grades:** Wrong is 1, correct with help (hint, manual replay, or a repeated writing check) is 2, otherwise 3. Easy is never automatic. Response time is only logged, because it also reflects word length and reading skill.
  3. **One planning answer per day:** The first answer on an item per local day is `scheduled`. Later ones are `extra_practice`: a mistake is no lapse, but brings the item back tomorrow. Extra answers prove pillars but never change stability or difficulty, and a correct one never moves the due date, except that an item answered today is never due again before tomorrow. The FSRS-5 same-day formula that ZAY-92 asked for is left out on purpose: it multiplies stability by about 1.4 a day whatever its size, so two correct answers a day took a vowel to a 365-day interval in two weeks (stability 1053, against 33 with one answer a day). A `retry` never changes planning; a correct one only marks a new item as learned.
  4. **Mastery is derived on read (`srsMastery.ts`):** Stability of at least 21 days, a recall chance of at least 85%, and enough valid pillars. A lapse clears every pillar of an item, an extra mistake only its own. With a missing pillar the item is `almost_mastered` and the next review targets that pillar. When audio cannot play (silent mode or no recording), a meaning question replaces listening, so mastery cannot deadlock. Speaking is never required.
  5. **`repetitions` counts correct answers and survives a lapse.** The dialogue gate of ADR-017 therefore skips earlier-lesson words whose last answer was wrong.
  6. **Due order (`srsQueue.ts`, amends ADR-013):** Tier first, then the highest loss of recall chance per day. That order keeps passing over long forgotten items, so 20% of a round goes to the lowest recall chance in any tier. Rounding makes this 2 of 10, but 1 of 2 or 3. `reviewBatchBuilder.ts` then spreads items that share a lesson, root, or base letter; this changes the order, never the selection. An item is due from the start of its local due day (`dueOn`), and intervals count calendar days, so practising a little earlier each day loses no day.
     - **Early practice:** lowest recall chance first; words answered today only fill places that are left.
     - **Difficult words:** learned words with a past mistake and fewer than three correct answers in a row, shortest streak first and then the highest FSRS difficulty. Repeating a word right after the mistake does not clear it: a lapsed word stays until its next planned review succeeds, and a word missed in extra practice until its one-day interval is over. Weak characters in the statistics, lesson refreshers, and exam word selection follow the same rule (`srsStruggle.ts`).
     - **Script exams:** syllable questions count for the score and can add a vowel to the remediation set after a miss. They test several signs at once, so they are not booked on a vowel card and, as in script lessons, earn no XP per answer.
  7. **One registry:** `srs_cards` with `archived_at` instead of a second table. Counters, queues, lesson progress, and story and dialogue gates share the predicates in `srsCardQueries.ts`. Startup, content sync, restore, and dev seeds share the statements in `srsMaintenanceQueries.ts`. Sentences have no cards; `sentence_practice` keeps what fallback retirement needs, also for sentences that content updates removed. Studied words that a content update removes stay in `words` and stay reviewable, so only cards whose content is really gone are archived.
  8. **Lossless migration (`srsSchemaBootstrap.ts`):** Stability is derived from the old interval at the retention of the item type and the due dates of visible cards do not move, so there is no review peak. Difficulty starts neutral at 5.28. A failed run rolls back and repeats on the next start, and skips cards that already have a planned FSRS review.
     Cards with correct answers but `repetitions` 0 were hidden by the old model. Every start and
     every restore brings them back, because a lapse in an older app version hides a card again.
     Overdue words come back ten per day, core words first; letters and vowels were never hidden
     from review and keep their date. A word whose meaning the logs prove also gets
     `meaning_qualified` back. A second group on the same day is not counted with the first, so
     in rare cases up to twenty words return on one day.
     Startup imports the bundled database only after the probe succeeds and finds no lessons. A
     locked or busy file shows the retry screen. A damaged file is renamed (never deleted), the
     bundled database takes its place, and the progress file is restored.
  9. **Backups stay version 1 (ADR-022):** New fields are optional and `srsModel: "fsrs5"` marks converted files; files without it are converted on restore. A backup keeps the latest log per item, pillar, result, and attempt type, without retries or memory states. The full audit trail stays on the device.
- **Consequences:** Words return after about 3, 11, 35, and 101 days when answered well; letters after 1, 3, 6, and 12. After the update learners can see fewer mastered words, because old mistakes now count, and more mastered letters and vowels: 21 days of stability is a 10-day interval at 95% retention, where the old rule asked for 21 days and four correct answers in a row. FSRS-6 with per-user weights may fit better, but needs review logs that only exist from now on. SRS changes need a test on a build with real progress before release.

---

## ADR-025: Early Phase Exams & Derived Skipped Chapters
- **Status:** The pass mark of an early exam follows the chosen level (ADR-027).
- **Context:** Advanced learners had to repeat chapters they already knew, because a phase exam opened only after every chapter of the phase was passed. Opening it early must not fake knowledge or hide what was skipped.
- **Decision:**
  1. **An exam changes where you are, never what you know.** A phase exam books XP and an active day (`recordPhaseExamActivity`) and stores its result. It touches no SRS card, pillar, review log, or `sentence_practice`, passed or not. Chapter exams stay practice and still do. Remediation is normal practice too.
  2. **Skipped is derived, never stored:** a chapter is skipped when it is not passed and its phase exam is. A passed chapter always wins. The one stored fact is `chapter_resumed_<lessonId>` in `study_milestones`, written right before the first answer in a skipped chapter. Deriving it from words is impossible, because chapters share words.
  3. **One status per chapter:** `displayStatus` in `learningProgressModel.ts`. Passed, skipped, and resumed exclude each other and add up to the total of a passed phase. Skipped and resumed chapters never lock, never count as pending exams, and never become the next action. Tapping a skipped chapter never starts its exam directly: with every word learned the learner chooses between refreshing and the exam.
  4. **Consequences before the clock:** an early exam opens a start screen first (`ExamEntryScreen.tsx`), and so does a repeat of any passed exam. A failed repeat keeps the earlier result and asks for no remediation. Locks point to the phase exam that is open now, or to its open remediation.
  5. **Other questions each attempt:** without earlier practice the "weakest words" were the same every time. Each chapter now has an equal share and walks through its own words in a fixed mixed order.
  6. **Fasetoets 1 is one always-open exam** (replaces the separate placement exam of ADR-010). `ScriptExamEntryScreen.tsx` picks the version: with lessons left the 24-question one, after a start screen; with all lessons done the 20-question one. Failing early asks for no remediation and ticks off the lessons of every passed pillar (`SCRIPT_PILLAR_LESSON_IDS`). A repeat after passing also starts on that screen, and failing it keeps Part 2 open, also for older skipped progress without a result. Unlike the other phase exams it always books its answers on letter and vowel cards, and those cards come back in the review, also after passing early.
  7. **Ordinary lessons check skipped words.** At most 2 unanswered words of skipped chapters per normal round (`SkippedCheckRepository`), in the mixed block and never last, with distractors from their own chapter. A setting turns it off. One correct answer of four choices proves too little, so a word is learned after two correct answers on different local days: the first one writes no card, log, or XP. A wrong answer is booked at once, explained, and retried; after a correct retry it leaves today's mistakes (ADR-024). Checks do not count in the round score, and a checked word does not prove that its chapter was started. The answers live in `app_meta` (`skipped_word_check`, in the backup). From 3 misses that are at least half of the checked words of a chapter, the path marks it "aangeraden" for as long as it is skipped. Nothing is locked.
- **Consequences:** No schema or backup version change, and older progress skips nothing on update. A chapter added later to a phase that was already passed shows as skipped. "Course completed" means every phase exam is passed, so screens show the counts instead of claiming that all chapters are done. If a phase exam is passed while a lesson round of that phase is still open, the restart is recorded in the next round.

---

## ADR-026: Chosen Daily Goal, Derived Streak with Rest Days & Feedback for Finished Steps
- **Context:** Everyone had the same goal of 100 XP, one missed day ended a streak, and answers had no sound. ZAY-9 asks for retention and direct feedback without guilt, loss, or pressure (ADR-014).
- **Decision:**
  1. **The learner chooses the goal:** 30, 60, or 100 XP (`dailyGoalOptions.ts`), 30 by default, in a step of its own in onboarding and in Settings. The goal and the streak are separate: one correct answer or one finished round keeps the streak; wrong answers alone do not, also in an exam. Start shows the goal from 0 XP on, as a neutral count. Rereading a chapter story counts as a round.
  2. **The streak is derived, never stored:** `deriveStreak()` in `streakModel.ts` reads it from the active days. Every five practised days earn a rest day, at most two, and a rest day covers a missed day by itself. There is no migration or backup change, and no existing streak gets shorter.
  3. **XP follows correct answers:** the round bonus of a lesson and of a review is 15 XP times the share of right first tries (`resolveRoundBonusXp`), and a round without graded questions gets all 15, because a fixed bonus reached the calm goal without knowing anything. A library story gives 25 XP once.
  4. **One cue per finished step (`feedbackCueModel.ts`):** `correct` rises at 3, 5, and 8 in a row, `wrong` is one soft low tone, and `completion-1` to `-4` closes a step the app did not judge, such as speaking. It must never sound like `correct`. Silent checks and drawings in a session share its run, so the climb covers every judged exercise. The tap that ends a session gives only the session end. Skips, exam questions, and silent practice stay silent; a speaking step saved for later is a skip.
  5. **A cue never sounds through a voice:** `playCue` refuses while a word, a recording, or the learner's own clip is active, and a word waits for the core of a cue. An answer stops the word that still plays. `useAnswerFeedback` is the only place with these rules for steps, `endSession` for practice. `signalSessionEnd` alone is for a failed exam, whose level-up waits. One exception: marking a library story as read calls `playCue` directly, because the story audio plays on.
  6. **Sound effects start off on iPhone,** because an app cannot read the mute switch there. Sounds are made by `generate-feedback-sounds.py`; the README beside them holds the rules for new files.
  7. **Animation only for something earned:** the olive figure (`OliveCelebration`, `LevelUpEmblem`) appears for an earned result and a new level, never while the learner reads or answers. Earned means a passed exam or script lesson, or a round with at least half of the first tries right or without graded questions (`isEarnedResult`). A speaking catch-up round is earned once at least one card was spoken. The model that finishes a lesson or script lesson decides this once, for the sound and the summary alike. Another finished round gets a calm leaf, a light tap, and honest words, while XP, streak, and a level-up still count. Result screens always keep room above the hero for the olive (`resolveOliveRoom`). It takes at most about two seconds, never moves or blocks the button, plays its sound accents on the same times, and shows its end pose with reduced motion.
     - **One exception, the streak screen (`StreakMomentView`, ZAY-119):** once per local day, over a practice result, the olive helps today's leaf of an olive branch open. It may appear calm after a weak round too, but it laughs and leaves fly only for an earned one. It lasts up to 3 seconds on a first day, a return, and a milestone, and under 2 seconds on other days; "Doorgaan" works after 300 ms. The order is always level-up, streak, result, and then at most one offer (ADR-023). The first two share one native modal (`CelebrationModal`), because iOS can refuse a second one while the first closes. The olive on the result below then rests in its end pose. An exam never opens it; the next practice does. Only the date it was last shown is stored (`streak_moment_shown_on`), never the streak.
  8. **Short finish lines are visual only:** a new lesson shows words known from earlier chapters (not from skipped ones), or else the exact size of its first round from `selectLessonRound`, which also picks the words of the round itself, and a long phase shows blocks of at most four chapters. Locks and exams still follow the phase.
- **Consequences:** The rules live in pure models with tests, and older progress needs no conversion. Trade-offs: 30 XP is close to what one short round gives, so it rewards showing up more than effort, which guardrail 8 warns about. Eleven short sounds are loaded while sound effects are on. Android can leave a clip that fits in its audio buffer (at most 750 ms) silent on its first play, so every file lasts at least 850 ms, with silence at the end. How the sounds and animations feel needs a real phone: tests cover only their timing and overlap.

---

## ADR-027: Chosen Pass Mark for Every Exam (65%, 75%, or 90%)
- **Context:** A tester kept missing the fixed 80% of ADR-006 and got stuck. ZAY-104 asks for a choice in onboarding that is easy to change later, without easier questions.
- **Decision:**
  1. **One setting for every exam (`examLevelOptions.ts`):** `examLevel` sets the total: `lenient` (65%), `normal` (75%, the default), or `strict` (90%). On every level each tested pillar also needs at least half, rounded up. It covers chapter exams, phase exams, and both versions of Fasetoets 1. The questions stay the same.
  2. **Counts decide, never rounded percentages:** `getRequiredCorrect()` and `getRequiredPillarCorrect()` turn a percentage into a whole number of correct answers. The evaluators and the UI use the same helpers, so a promise and a result cannot differ. Totals are 8, 9, or 11 of 12; 13, 15, or 18 of 20; and 16, 18, or 22 of 24.
  3. **The level belongs to the attempt:** `exam_sessions.exam_level` fixes it at the start. A result always shows that level, and a new choice counts from the next attempt. A session from before this column counts as `normal`.
  4. **The strictest pass stays:** `exam_results.passed_level` holds the strictest level passed. It is null for a pass from before this ADR, which was at 80%, so only a `strict` pass replaces null. Passed always stays passed.
  5. **Lesson credit is separate from passing:** the early Fasetoets 1 ticks off lessons at a fixed 4 of 6 per section, at every level, while 3 of 6 is enough to pass. On a failed early exam a section only turns green when its lessons are done; 3 of 6 stays neutral ("Nog niet afgevinkt") and less is always red.
  6. **Where it is offered:** as the last onboarding step for readers, who go straight to Fasetoets 1; for everyone else once, after a passed session that follows the first passed script lesson, so not on top of the first streak screen; and always in Settings. `exam_level_offer_closed` in `app_meta` is written with the choice of a reader, also when that stays `normal`, or just before the offer opens. Skipping onboarding does not write it. From that first passed lesson until the offer opens the row says `0` (waiting), so it is not lost when the app closes. Learners who already passed a lesson, have an exam result, or chose another level are not asked. There is also a quiet button on a failed result from the second stored attempt on. The button is absent on a repeat, at `lenient`, and after a failed early Fasetoets 1, which stores no attempt. The 5-question remediation stays mandatory.
  7. **One rule and one reason:** the minimum per pillar was 50% at `lenient` and 60% on the other levels. A learner failed with exactly 75% and could not tell why, so it became "at least half" everywhere. `examResultModel.ts` names the reason of a failed exam in one or two sentences, and the total and every section show their own result.
- **Consequences:** Existing learners move from 80% to 75% and keep every result. Backups stay version 1: both fields are optional, a missing or invalid setting keeps the local one, and an unknown passed level becomes null. At `lenient` someone who knows part of the script passes the early Fasetoets 1 more often and skips Part 1; those lessons stay on the path and mistakes return in the review. Half per pillar makes `normal` slightly easier (3 of 6 instead of 4). At `strict` one result changes: 18 of 20 on a phase exam with both mistakes among the 4 reading questions now passes. `lenient` stays the same, and stored results are not recalculated. No study was found that compares these exact marks, so they sit in one file and can change after testing.
