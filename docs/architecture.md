# System Architecture

Zayto is structured as a **layered, feature-oriented Expo Router application** backed by **Drizzle ORM OOP Repositories** and an **OOP Quiz Session hierarchy**. Route files under `mobile/src/app/` are thin wrappers that delegate to feature screens under `mobile/src/features/`.

## Layered Component Flow

```mermaid
flowchart TD
    Routes["Expo Router Routes (src/app/)"] --> Features["Feature Screens & Hooks (src/features/)"]
    Features --> SharedUI["Shared Quiz & Typography UI (QuizOptionList, DualScriptText, SertoTileBuilder)"]
    Features --> Sessions["OOP Quiz Sessions (BaseQuizSession & Subclasses)"]
    Features --> Engines["Domain Engines (srs, levels, tracker, examEngine, suraytLinguistics)"]
    Features --> Store["Zustand Store (useAppStore - UI & Hydrated Stats)"]
    Engines --> Repos["Drizzle ORM OOP Repositories (src/core/db/repositories/)"]
    Features --> Repos
    Repos --> Drizzle["Drizzle ORM (src/db/schema.ts)"]
    Drizzle --> NativeDB["Native: expo-sqlite (Persistent, Offline-First)"]
    Drizzle --> WebDB["Web / Jest: sql.js (In-Memory WASM)"]
```

### Shared UI (`@suryoye-ui`)

`mobile/src/components/suryoye-ui/` is the shared pure-UI component set, organized into `controls/`, `overlays/`, `feedback/`, `display/`, and `layout/` (exported from the single root `index.ts` barrel, no sub-barrels).

- **Consumer imports:** All consumers import from the exact alias `@suryoye-ui`, mapped in `mobile/tsconfig.json` (no `baseUrl`) and `mobile/jest.config.js` (`moduleNameMapper`) to `src/components/suryoye-ui/index.ts`. Subpath imports (`@suryoye-ui/...`) and bare `src/...` paths are not allowed.
- **Internal imports:** Components inside `suryoye-ui/` import each other directly by relative path and never through the root barrel. Internal infrastructure imports (for example theme or haptics utilities) use the `@/...` source-root alias.
- **App-shell overlay & error isolation:** `mobile/src/components/shell/` (`AudioErrorBanner`, `CelebrationModal`, `XpGainToast`) holds store/engine-connected global overlays, and `DailyGoalPicker` for onboarding and Settings, outside `@suryoye-ui` so pure UI primitives stay 100% pure (ADR-020). `mobile/src/components/errors/` (`AppErrorView`, `RootErrorBoundary`) is error infrastructure intentionally kept outside the barrel with `SafeAreaInsetsContext` fallback.
- **Developer-only seeding:** `mobile/src/dev/` (`DevSeedRepository`, presets, env parsers, row builders) is lazy-loaded behind `if (__DEV__)` so release bundles omit it and `core/db/repositories/` remains 100% production code.
- **Enforcement:** `npm run check:arch` runs AST-based boundary checks over these rules: lower-layer modules (`core/`, `engine/`, `store/`, `hooks/`, `theme/`, `db/`, `components/errors/`, and all `features/*/(engine|model|sessions)/`) cannot import shared UI; `suryoye-ui/` cannot import `engine/`, `store/`, `db/`, `core/db/`, or `features/`; `index.ts` may only re-export concrete non-index files inside `suryoye-ui/`; and outside `suryoye-ui/` only the exact `@suryoye-ui` alias is accepted.

## Drizzle ORM OOP Repository Layer

All application database queries run through type-safe Drizzle ORM repositories extending `BaseRepository` (`mobile/src/core/db/repositories/BaseRepository.ts`). `BaseRepository` accepts an optional injected `SuraytDrizzleDb` instance so integration tests run against an offline in-memory `sql.js` database without mocking SQL strings.

```mermaid
classDiagram
    class BaseRepository {
        <<abstract>>
        -injectedDb?: SuraytDrizzleDb
        #db: SuraytDrizzleDb
        +constructor(db?: SuraytDrizzleDb)
    }
    class LessonRepository {
        +getById(lessonId) LessonRow | null
        +getByPhaseRange(minOrder, maxOrder) LessonRow[]
        +getLatestLessonIdForPhase(minOrder, maxOrder) string
        +getAllWithProgress() LessonWithProgress[]
        +getWordsOrderedByWeakness(lessonIds) WordRow[]
        +getDialogueSentencesForLessons(lessonIds, limit) SentenceRow[]
        +getRoundData(lessonId, batchSize) LessonRoundData | null
        +getRefreshWords(lessonId, limit) RefreshWordsResult
    }
    class WordRepository {
        +getByIds(wordIds) WordRow[]
        +getForLesson(lessonId) WordRow[]
        +getDistractorPool(limit) WordRow[]
        +getExtraPoolForLesson(excludeLessonId, phaseRange, limit) WordRow[]
        +getSpiralReviewWords(maxOrderIndex, limit) WordRow[]
        +getWordOfTheDay(date) WordRow | null
        +searchDictionary(query, categoryFilter, limit) WordRow[]
    }
    class ExamRepository {
        +getResult(examKey) ExamResultRow | null
        +getAllResults() Record~string, ExamResultRow~
        +recordOutcome(params) ExamResultRow
        +clearRemediation(examKey) void
        +getActiveSession(examKey) PersistedExamSession | null
        +saveActiveSession(session) void
        +clearActiveSession(examKey) void
    }
    class AnalyticsRepository {
        +getDueReviewQueue(limit, nowMs) DueReviewCard[]
        +getVocabularyBreakdown(nowMs) VocabularyBreakdown
        +getStruggleWords(limit) StruggleWordItem[]
        +getYearlyActivityHeatmap(daysCount) HeatmapDayCell[]
    }

    BaseRepository <|-- LessonRepository
    BaseRepository <|-- WordRepository
    BaseRepository <|-- ExamRepository
    BaseRepository <|-- AnalyticsRepository
```

All application queries go directly through the repository singletons exported by `mobile/src/core/db/repositories/index.ts`.

## OOP Quiz Session Hierarchy

Lesson rounds, completed-chapter refresh sessions, post-exam remediation, and SRS review queues share a single step model (`LessonStep`) built through `BaseQuizSession<TStep>` (`mobile/src/features/quiz/sessions/BaseQuizSession.ts`).

```mermaid
classDiagram
    class BaseQuizSession~TStep~ {
        <<abstract>>
        #steps: TStep[]
        +getSteps() TStep[]
        +totalSteps: number
        +getProgressPercent(currentIndex, isAnswered) number
    }
    class LessonQuizSession {
        +constructor(batchWords, distractorPool, dialogueSentences)
    }
    class RefreshQuizSession {
        +constructor(words, distractorPool)
    }
    class RemediationQuizSession {
        +constructor(missedWords, distractorPool)
    }
    class ReviewQuizSession {
        +constructor(dueCards, distractorPool)
    }

    BaseQuizSession <|-- LessonQuizSession
    BaseQuizSession <|-- RefreshQuizSession
    BaseQuizSession <|-- RemediationQuizSession
    BaseQuizSession <|-- ReviewQuizSession
```

## Learning Path Definition

`mobile/src/engine/learningPathDefinition.ts` is the only place that lists phases, parts, and the chapter after which each story opens. Code reads it through `getLearningPath()` in `learningPathMeta.ts`, at the moment of use and never once at module load.

| Question | Source |
|---|---|
| Number of a phase on the screen | `displayNumber`, never the phase `id` |
| Key of a phase exam in `exam_results` and `exam_sessions` | `phaseExamKey(id)`, `parsePhaseExamKey(key)`; `isAnyPhaseExamKey(key)` also accepts `phase_script` |
| Chapter title | `lessons.title_nl`, through `getShortLessonTitle()` |
| Story with its chapter | `getChapterStories()`; the content itself does not know the path |
| Next step | `learningNextAction.ts`, called by `resolveLearningProgress()` |

`tests/integration/engine/learningPathBaseline.test.ts` compares 12 learners and all chapter titles with a fixed recording.

## State, Audio & Keyboard Boundaries

- **Single Source of Truth (`SQLite` -> `Zustand`):** `useAppStore` (`mobile/src/store/useAppStore.ts`) holds only transient UI state (`pendingLevelUp`, `showLevelUpModal`) and hydrated stats (`totalXp`, `todayXp`, `currentStreak`, `longestStreak`) synchronized from `daily_activity` via `syncUserStatsFromDb()` on launch and foreground transitions.
- **Audio (`mobile/src/engine/audio.ts`):** `SuraytAudioService` wraps `expo-audio`, caching remote MP3 files locally in `Paths.cache` on native and supporting `0.75x` slow playback for learning steps (disabled in exams).
- **Cross-Platform Keyboard Lift (`mobile/src/hooks/useKeyboardHeight.ts`):** Uses `keyboardWillShow` (iOS) and `keyboardDidShow` (Android) with Reanimated `SharedValue` `paddingBottom` instead of Android `KeyboardAvoidingView`, ensuring the primary **Controleer** button remains directly above the keyboard on Android 15+ edge-to-edge screens.

## Module Sizing, Naming & Decomposition Philosophy

Zayto targets **cohesive medium-sized modules (150-400 LOC)** rather than 800+ LOC monoliths or fragmented < 40 LOC single-use files. Pure TypeScript models and datasets stay separated from React/JSX rendering, and feature folders avoid `index.ts` barrel re-exports so imports remain explicit and grep-friendly.

```mermaid
flowchart LR
    Route["src/app/<route>.tsx (< 50 LOC)"] --> Screen["features/<kebab-case>/<Domain>Screen.tsx (150-350 LOC)"]
    Screen --> Hook["hooks/use<Domain>Controller.ts (100-350 LOC)"]
    Screen --> SubUI["components/<Role>.tsx (*Card, *Modal, *Sheet)"]
    Hook --> Model["model/<domain>Model.ts (Pure TS, no JSX)"]
    Hook --> Repo["core/db/repositories/<Entity>Repository.ts"]
    Model --> Data["Static Data / Presets (Isolated from UI)"]
```

| Layer / Role | Naming Pattern | Target LOC | Boundary Rule |
|---|---|---|---|
| Expo Router routes (`src/app/`) | `kebab-case.tsx`, `[param].tsx` | `< 50` (`_layout.tsx` `< 150`) | Thin wrapper only; delegate to `features/` |
| Screens & UI (`features/`) | `<Domain>Screen.tsx`, `*Card/Modal/Sheet.tsx` | `150-350` (split `> 400`, cap `< 1,000`) | StyleSheet + layout; move orchestration out |
| Controller & behavioral hooks | `use<Domain>Controller.ts` | `100-350` (split `> 400`) | Place in `hooks/`, never inside `engine/` |
| Pure models & domain engines | `<domain>Model.ts`, `<domain>Engine.ts` | `100-350` (split `> 400`) | Zero React/JSX imports; unit-tested directly |
| Repositories & OOP classes | `<Entity>Repository.ts`, `Base*.ts` | `100-350` (split `> 400`) | Extract `*Mappers.ts` and `*Types.ts` when growing |
| Pure static datasets | `*Curriculum.ts`, `scraper/data/*.py` | Split by unit/range | Exempt from 400 LOC cap if free of UI/control flow |
| Python pipeline (`scraper/`) | `snake_case.py` | `150-400` (`< 600` logic cap) | Prefix domain (`dom_helpers.py`, no `helpers.py`) |

All TypeScript/JS and Python modules share a **100-character line width** (`printWidth: 100` in Prettier, `line-length = 100` in Ruff).
