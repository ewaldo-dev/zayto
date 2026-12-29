# Code Audit: Zayto Mobile (React Native / Expo)

Date: 2026-12-25 (updated after commits `6644f1c` and `f3eff58`)
Scope: `mobile/` (Expo app). Original audit was read-only; status notes below track completed refactors.

## 1. Summary

Zayto is an offline-first Expo Router app in `mobile/` (part of a monorepo alongside `scraper/` and `site/`). The app uses a layered layout: thin route wrappers in `mobile/src/app/`, feature screens and hooks in `mobile/src/features/`, shared UI in `mobile/src/components/`, domain engines in `mobile/src/engine/`, and Drizzle repositories in `mobile/src/core/db/repositories/`.

| Area | Observed in repo |
|---|---|
| Expo SDK | `expo` ^58.1.0 (`mobile/package.json`) |
| React / React Native | React 19.3.0 / React Native 0.88.2 |
| Routing | `expo-router` ~58.1.1, `main: expo-router/entry`; routes in `mobile/src/app/` (26 files, 445 LOC total); `experiments.typedRoutes: true` and `router.asyncRoutes.web: true` in `mobile/app.json` |
| Styling | `StyleSheet.create` + `useSuryoyeTheme()` from `mobile/src/theme/colors.ts` (`SURYOYE_PALETTE`, light/dark), tokens in `mobile/src/theme/tokens.ts`, typography in `mobile/src/theme/typography.ts`, `centeredContentStyle` in `mobile/src/theme/layout.ts`; no NativeWind/Tailwind |
| State and data | Zustand in `mobile/src/store/useAppStore.ts` (transient UI + hydrated stats), Drizzle ORM + `expo-sqlite` (web: `sql.js`) via OOP repositories |
| Relevant modules already installed | `expo-audio`, `expo-haptics`, `expo-blur`, `expo-screen-capture`, `expo-sensors`, `expo-file-system`, `expo-web-browser`, `expo-constants`, `@react-native-community/netinfo`, `react-native-safe-area-context`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `lucide-react-native` |
| Size | Original baseline: 311 TS/TSX files, 71,883 LOC, 23 `*Screen.tsx`, 132 test files; 392 inline `<Pressable>` usages, 14 `<Modal>` usages; `SuryoyeButton` in 4 feature files, `PressableScale` in 5. After `6644f1c`, `f3eff58`, and the haptics consolidation: 0 files outside `hapticsUtils.ts` import `expo-haptics` directly (down from 82), 90 files use `hapticsUtils` (up from 11), 11 files import `BottomSheet` (covering all 12 sheets via `LearningPathActionSheet`), and all detail screens use `ScreenTopBar` and `EmptyStateView`. |

Navigation and platform:
- `mobile/src/app/_layout.tsx` is the root Stack (`headerShown: false`, `animation: "fade_from_bottom"`) with `(tabs)`, `onboarding`, `exam/[key]`, and `settings/*`; `(tabs)/_layout.tsx` contains the five tabs Start, Leerpad, Oefenen, Naslag, and Voortgang.
- All other routes are thin wrappers that delegate to `mobile/src/features/`. `mobile/src/app/+native-intent.tsx` sanitizes external deep links (`zayto://`), specifically `/exam/*` and `remediation` routes.
- There is one platform-specific source file: `mobile/src/db/client.web.ts`. Other platform differences live inline via `Platform.OS` (`useKeyboardHeight`, `engine/audio.ts`, `useMicPermission`, `FeedbackHost`, `FeedbackPromptBanner`, `useExamProctoring`). Safe areas are handled via `SafeAreaView`/`useSafeAreaInsets` from `react-native-safe-area-context`.
- The app shell forces LTR (`I18nManager.allowRTL(false)` in `_layout.tsx`) because of explicit Serto builders. Serto typography invariants (`padSertoText`, `DualScriptText`, `MixedScriptText`, `NotoSansSyriacWestern-Regular`) must remain intact in every consolidation.

### Top 3 Quick Wins (All Completed)

1. **One `BottomSheet` family (Done in `6644f1c`)** for the 12 hand-rolled bottom sheets (`ChapterActionModal`, `ScriptLessonActionModal`, `ScriptLessonSettingsSheet`, `DictionaryOptionsSheet`, `AlphabetPickerModal`, `VerbConjugationModal`, `WordDetailModal`, `LetterDetailModal`, `StoryWordGlossModal`, `ReadingGlossarySheet`, `ExerciseStorySheet`, `GrammarTermSheet`). Unified via `BottomSheet.tsx`, `SheetHeader.tsx`, and `SheetRows.tsx` with Android `statusBarTranslucent`/`navigationBarTranslucent`, safe-area bottom padding, and accessibility labels.
2. **`WritingTrainerScreen` for `WordWritingScreen` and `LetterWritingScreen` (Done in `6644f1c`).** Unified into `WritingTrainerScreen.tsx` and `useWritingTrainer.ts`, keeping `/dictionary/write` and `/alphabet/write` as thin routes.
3. **`LearningPathActionSheet` for `ChapterActionModal` and `ScriptLessonActionModal` (Done in `6644f1c`).** Unified into `LearningPathActionSheet.tsx` and `learningPathActionModel.ts`, built on top of `BottomSheet`.

Beyond those, the largest structural win comes from repeated inline JSX patterns (section 2.10): buttons, progress bars, stat tiles, empty states, top bars, search fields, audio icon buttons, and list rows recur dozens of times with nearly identical styling and states.

## 2. Consolidation Candidates (Highest Value First)

### 2.1 Bottom Sheet and Modal Family: Shared `BottomSheet` + `SheetHeader` + `SheetOptionRow` / `SheetActionRow` (Done)

> **Status (`6644f1c`):** Completed. Added `BottomSheet.tsx`, `SheetHeader.tsx`, and `SheetRows.tsx` in `mobile/src/components/suryoye-ui/` with unified Android translucent modal props, safe-area bottom padding, and preserved `FlatList` flex chains. All 12 sheets are migrated (10 directly, plus `ChapterActionModal` and `ScriptLessonActionModal` via `LearningPathActionSheet`). Covered by `mobile/tests/unit/components/BottomSheet.test.tsx`. `LevelUpModal` and `FeedbackSheetModal` remain intentionally separate.

**Files involved**

| File | Role |
|---|---|
| `mobile/src/features/learning-path/components/ChapterActionModal.tsx` (383 LOC) | Chapter action panel with word list mode |
| `mobile/src/features/learning-path/components/ScriptLessonActionModal.tsx` (327 LOC) | Script lesson action panel with character list mode |
| `mobile/src/features/alphabet/components/ScriptLessonSettingsSheet.tsx` (244 LOC) | Lesson settings (sound and speaking along) |
| `mobile/src/features/alphabet/components/LetterDetailModal.tsx` (529 LOC) | Letter detail |
| `mobile/src/features/dictionary/components/DictionaryOptionsSheet.tsx` (268 LOC) | List options (sort and filter) |
| `mobile/src/features/dictionary/components/AlphabetPickerModal.tsx` (259 LOC) | A-Z jump picker |
| `mobile/src/features/dictionary/components/VerbConjugationModal.tsx` (191 LOC) | Verb conjugations |
| `mobile/src/features/dictionary/components/WordDetailModal.tsx` (467 LOC) | Word detail |
| `mobile/src/features/chapter-story/components/StoryWordGlossModal.tsx` (377 LOC) | Word gloss |
| `mobile/src/features/reading/components/ReadingGlossarySheet.tsx` (432 LOC) | Reading passage glossary |
| `mobile/src/features/reading/components/ExerciseStorySheet.tsx` (171 LOC) | Story passage during exercise |
| `mobile/src/features/reading/components/GrammarTermSheet.tsx` (129 LOC) | Grammar term explanation |

**Similarities and differences**
- All twelve use `Modal` with `transparent` and `animationType="fade"` (except `FeedbackSheetModal` below), a clickable backdrop that closes the sheet, and a bottom-anchored sheet with `borderTopLeftRadius`/`borderTopRightRadius` 20 to 24, `borderTopWidth: 1`, `theme.surfaceElevated` or `theme.background`, `theme.border`, and `paddingBottom: Math.max(insets.bottom + N, M)`.
- Seven sheets show a drag handle (`width: 38` or `36`, `height: 4`, `borderRadius: 2`, `theme.border` or `theme.sheetHandle`): `ChapterActionModal`, `DictionaryOptionsSheet`, `WordDetailModal`, `ReadingGlossarySheet`, `StoryWordGlossModal`, `FeedbackSheetModal` (while `ScriptLessonActionModal` has no handle).
- Headers repeat the same pattern: title (often `SURAYT_FONTS.latinBold`, 15 to 18), optional subtitle or kicker, optional score pill, and a close button (`X` with `hitSlop={10}`). Examples: `ChapterActionModal` (lines 68-102 and 225-238), `ScriptLessonActionModal` (lines 100-133), `DictionaryOptionsSheet` (lines 56-67), `ScriptLessonSettingsSheet` (lines 77-88), `ReadingGlossarySheet` (lines 131-145), `GrammarTermSheet` (lines 39-49).
- `DictionaryOptionsSheet` and `ScriptLessonSettingsSheet` share nearly identical option row styling and states: `optionRow` with icon, title (`latinBold` 13 to 14), subtext (`latinRegular` 12), selected state `primarySoft` + `primary` border, trailing `Check` 16, `accessibilityRole` `radio`/`switch`/`button`, and `Haptics.selectionAsync()`. `ChapterActionModal` and `ScriptLessonActionModal` have the same row as `sheetAction`/`actionRow` (icon 20, title 14 to 15, sub 12, pressed `opacity: 0.8`).
- Differences: background color and radius (20, 22, 24), presence or absence of handle, `maxHeight` (78 to 84%), header content (back pill in `WordDetailModal`, bookmarks and family chips in `LetterDetailModal`, step pill in `ReadingGlossarySheet`), and list mode (`FlatList` with `nestedScrollEnabled` in `ChapterActionModal` and `ReadingGlossarySheet`, plain `ScrollView` in the others).
- Android: 7 of these sheets do not set `statusBarTranslucent`: `LetterDetailModal`, `ScriptLessonSettingsSheet`, `AlphabetPickerModal`, `DictionaryOptionsSheet`, `VerbConjugationModal`, `WordDetailModal`, `ScriptLessonActionModal`. React Native 0.88 also supports `navigationBarTranslucent` on `Modal` (requires `statusBarTranslucent`). This is exactly the kind of platform detail one shared sheet can enforce.

**Proposal**
New shared components in `mobile/src/components/suryoye-ui/`:
- `BottomSheet`: props `visible`, `onClose`, `children`, `maxHeight?`, `tone?` (`elevated` | `canvas` | `surface`), `showHandle?`, `animationType?` (default `fade`), `accessibilityLabelBackdrop?`. Render `Modal transparent statusBarTranslucent navigationBarTranslucent`, a sibling `Pressable` as an absolute backdrop (not wrapping the sheet, due to Android touch behavior), and the sheet container with `useSafeAreaInsets` at the bottom. Avoid `stopPropagation` inside the sheet itself; the backdrop sits next to it.
- `SheetHeader`: props `title`, `subtitle?`, `icon?`, `pill?`, `leading?` (for the back pill in `WordDetailModal`), `onClose`, `closeAccessibilityLabel?`, `children?` (for family chips or step pill).
- `SheetHandle`: the 36/38 by 4 px bar.
- `SheetOptionRow` and `SheetActionRow`: one row component for selectable options (with `selected`, `role`, `trailing`, `onPress`) and action rows (icon, title, subtext, chevron/score).
- Also extract the `FlatList` list pattern (`nestedScrollEnabled`, `keyboardShouldPersistTaps`) into a small `SheetList` or allow it as a child of `BottomSheet`.

Two-step migration: first the four simplest option/action sheets (`DictionaryOptionsSheet`, `ScriptLessonSettingsSheet`, `ChapterActionModal`, `ScriptLessonActionModal`), then the detail modals. `LetterDetailModal` and `WordDetailModal` can adopt the `BottomSheet` shell and `SheetHeader` without changing their interiors.

Do not fold into the same component: `LevelUpModal` (full-screen celebration with confetti and animations) and `FeedbackSheetModal` (keyboard-aware form sheet with `animationType="slide"` and `useKeyboardHeight({ insideModal: true })`). They can still share the same color and handle tokens. See section 4.

**Risks and edge cases**
- Android backdrop touch: `ReadingGlossarySheet` explicitly documents (lines 32-35) that a separate backdrop is needed so inner `ScrollView`/`FlatList` gestures are not blocked. Keep that structure.
- `ChapterActionModal` uses `nestedScrollEnabled` for the word list inside the sheet; do not drop that prop during migration.
- `Modal` animation: the majority use `fade`; `FeedbackSheetModal` uses `slide`. Keep `animationType` configurable.
- Adding `statusBarTranslucent` visibly changes Android behavior (status bar over the modal); test on Android 15 edge-to-edge. Combine with `navigationBarTranslucent` per RN 0.88 types.
- Existing tests bind to text and accessibility labels: `mobile/tests/unit/learning-path/ChapterActionModal.test.tsx` (e.g. `chapter-word-list`, `Sluiten`, `Snel opfrissen`) and `mobile/tests/unit/feedback/FeedbackSheetModal.test.tsx`. Preserve these labels and testIDs.
- `DictionaryOptionsSheet` and `AlphabetPickerModal` use `requestAnimationFrame(() => onChange...)` after closing; keep that order so the Modal close animation does not overwrite the state update.
- `I18nManager` LTR and Serto text: the sheet must not set its own `writingDirection`; leave `padSertoText` and `DualScriptText`/`MixedScriptText` untouched.

### 2.2 `WordWritingScreen` + `LetterWritingScreen` into One Writing Trainer (Done)

> **Status (`6644f1c`):** Completed. Extracted `mobile/src/features/writing/components/WritingTrainerScreen.tsx` (using `ScreenTopBar` and `EmptyStateView`) and `mobile/src/features/writing/hooks/useWritingTrainer.ts`. `WordWritingScreen.tsx` and `LetterWritingScreen.tsx` are now thin wrappers keeping `/dictionary/write` and `/alphabet/write` unchanged. Covered by `mobile/tests/unit/writing/WritingTrainerScreen.test.tsx`.

**Files involved**
- `mobile/src/features/writing/WordWritingScreen.tsx` (470 LOC), route `mobile/src/app/dictionary/write.tsx`
- `mobile/src/features/alphabet/LetterWritingScreen.tsx` (412 LOC), route `mobile/src/app/alphabet/write.tsx`
- Shared building blocks both already use: `mobile/src/features/writing/components/WritingCanvas.tsx`, `WritingStageStepper.tsx`, `WritingFeedbackStrip.tsx`, `WritingActionBar.tsx`, `WritingExerciseStep.tsx`, and `mobile/src/features/writing/hooks/useWritingController.ts`

**Similarities and differences**
- Functionally the same role: a writing trainer screen with the fixed stage sequence `guided` (trace), `copy` (copy), and `freehand` (freehand), driven by `useWritingController`.
- Both screens have the same top bar (`ArrowLeft` back, title `Schrijf: ...`, subtitle, `Volume2` audio button with `suraytAudio.togglePronunciation`), the same empty state (`emptyWrap`, `emptyText`, `fallbackBtn`), the same prompt card with `EyeOff`/`Schrijf uit je hoofd`, the same stage hints, the same primary-button logic (`Volgende stap`, `Controleer`, `Klaar`, and in the word version `Volgende woord`), and the same `handlePrimaryPress`: on a `pass` in `freehand`, `recordExerciseAttempt` is called once with `responseTimeMs` and `explicitRating`.
- Both call `setActiveStudyContext` (with `stepType: "word_write"` and `"letter_write"` respectively), use `attemptStartRef`, and remount their state on a new route parameter via the `trackedWordId`/`trackedLetterId` pattern.
- Differences: the word version splits multi-word phrases into parts (`wordParts`, `partIndex`, `hasNextPart`), shows a hint toggle (`hintRevealed`), and passes `explicitRating: hintRevealed ? 2 : 3`. The letter version has a form selector (`formOptions`, `formatContextualLetterDisplay`, `accessibilityRole="radiogroup"`) and uses `buildLetterTarget`, `getCardAudioTarget`, `getLetterSoundSummaryNl`, and a fixed rating of 3.

**Proposal**
- Extract one presentational component `WritingTrainerScreen` (or `WritingTrainerLayout`) with props: `title`, `subtitle`, `audioTarget`, `prompt` (Serto text, hidden state, optional form selector), `stageHintNl`, `primaryLabel`, `isPartCompleted`, `canAdvance`, `onAdvance`, `onCheck`, `onSkip`, `hintRevealed?`, `onToggleHint?`, `earnedXp`, `children?` (the optional form selector). The existing `WordWritingScreen` and `LetterWritingScreen` become thin wrappers that load domain data and pass props.
- Extract the shared state and side effects into `useWritingTrainer(target)` (or extend `useWritingController`): active study context, `attemptStartRef`, `recordedRef`, `recordExerciseAttempt` call, stage hints, and primary-action state. The word-specific `partIndex`/`hintRevealed` stay in the word wrapper or as optional config.
- Keep the two routes (`/dictionary/write?wordId=...` and `/alphabet/write?letterId=...`) separate: they have different deep-link params and semantics. A dynamic route would only add conditional logic here.

**Risks and edge cases**
- Button copy and behavior are part of the UX; tests for the writing engine live in `mobile/tests/unit/writing` (e.g. `writingEvaluatorEngine`, `writingDiacriticEvaluator`), not at screen level, but the user-facing labels must remain exact.
- `scrollEnabled={!isDrawing}` and remounting via `key` are essential for canvas gestures; do not move them into an effect that runs after a frame.
- The word version handles multi-word phrases and `hasNextPart`; the letter version does not. Do not add `partIndex` logic to the letter wrapper.
- Web: both screens also work on web via `WritingCanvas` (no platform split). Keep `bounces={false}` and the scroll setup.

### 2.3 `ChapterActionModal` + `ScriptLessonActionModal` into One `LearningPathActionSheet` (Done)

> **Status (`6644f1c`):** Completed. Extracted `mobile/src/features/learning-path/components/LearningPathActionSheet.tsx` and `mobile/src/features/learning-path/engine/learningPathActionModel.ts`, built on `BottomSheet`. `ChapterActionModal.tsx` and `ScriptLessonActionModal.tsx` now delegate to it. Covered by `ChapterActionModal.test.tsx` and `ScriptLessonActionModal.test.tsx`.

**Files involved**
- `mobile/src/features/learning-path/components/ChapterActionModal.tsx` (383 LOC)
- `mobile/src/features/learning-path/components/ScriptLessonActionModal.tsx` (327 LOC)
- Callers: `mobile/src/features/learning-path/components/LearnPathChapterNode.tsx`, `LearnPathScriptPhase.tsx`, and `mobile/src/features/learning-path/hooks/useLearnPathController.ts`

**Similarities and differences**
- Functionally the same role: an action panel for a learning-path stop. Both show a title with subtitle and an optional score pill (`Record x%` / `Beste x%`), followed by action rows with a 20px icon, title, and subtitle, and a list mode with a `FlatList` of words or characters showing Serto text, Latin form, Dutch, and a `Volume2` audio button calling `suraytAudio.playPronunciation`.
- Styles are nearly identical: the same `sheetAction`/`actionRow` structure (`flexDirection: "row"`, `gap`, `borderRadius: 14/15`, `borderWidth: 1`, `theme.surface` + `theme.border`, pressed `opacity: 0.75 to 0.8`), the same `scorePill` (`borderRadius: 999`, `theme.oliveSoft`/`theme.oliveText`), and the same list rows (`wordRow` and `entryRow`).
- Differences: data source (chapter + `chapterWords` vs. `ScriptLessonStatusItem` + characters/vowels built from `alphabetRepository`), actions (`Snel opfrissen`, `Schrijftraining`, `Hoofdstuktoets opnieuw`, `Woordenlijst`, `Hoofdstukverhaal` vs. `Schriftles herhalen`, `Tekens & audio`, `Fasetoets 1`), and modal wrapper (`ChapterActionModal` uses a backdrop `Pressable` plus a bottom-aligned card with `handleBar`; `ScriptLessonActionModal` uses an outer `Pressable` with `stopPropagation` and a separate padded card).

**Proposal**
- One presentational component `LearningPathActionSheet` with:
  - `visible`, `onClose`;
  - `header: { title, subtitle?, scoreLabel?: string }`;
  - `actions: Array<{ key, icon: LucideIcon, title, subtitle?, onPress, hidden?, tone? }>`;
  - optional `list: { title, subtitle, items: Array<{ id, serto, latin, translationNl, audio? }>, emptyText? }` or a `renderList` prop if the list content remains too different. In practice, one list row model for words and characters is enough (`serto`, `latin`, `translationNl`, `audioUrl`, `audioAltUrl`, `itemId`).
- Move data assembly into hooks/controllers or small `*Model.ts` functions (for example, the `entries` memo from `ScriptLessonActionModal` into a model file) so the component stays presentation-only.
- Have the sheet use the shared `BottomSheet` and `SheetHeader` from section 2.1.

**Risks and edge cases**
- `ChapterActionModal.test.tsx` tests list mode and action labels; keep the testID `chapter-word-list` and the visible labels.
- `FlatList` inside a sheet on Android: keep `nestedScrollEnabled` and `initialNumToRender`.
- The script version resolves audio via `audioAltUrl`; the card row must pass both URLs to `suraytAudio.playPronunciation`.
- `ChapterActionModal` uses `maxHeight: "82%"`; the script version does not set `maxHeight`. Pick one consistent value and test long lists at 320 px.

### 2.4 Share Quiz Stage and Answer State Across Lesson, Review, and Exam (Done)

> **Status:** Complete. Added `answerOptionVisualState.ts` (including neutral `examMode` selected highlight without leaking correctness), `quizPromptLabels.ts` (with `examMode`, `useUnvocalizedSerto`, `overrideWithRetryLabel`, and proper-noun-safe `isRefresher`), `WordQuizStimulus.tsx`, `ScriptOptionGrid.tsx`, concurrency-hardened `useQuizStepState.ts` (synchronous `isAnsweredRef`, step/session token guards, promise-set `waitForInFlightAnswer()`), `computeQuizProgressPct()` / `totalSteps` / `getProgressPercent()` in `BaseQuizSession.ts`, and `buildPrimaryWordWriteTarget()` in `writingTargetBuilder.ts`. Migrated `QuizOptionList`, `LessonStageView`, `useLessonController`, `LessonScreen`, `ExamScreen` (presentation-only), `ReviewSessionScreen`, `useReviewSessionController`, `ScriptLessonQuizStage`, `AlphabetPracticeScreen`, `StoryComprehensionView`, `SpeakShadowStep`, and `ScriptSpeakStage`. Covered by `answerOptionVisualState.test.ts`, `quizPromptLabels.test.ts`, `WordQuizStimulus.test.tsx`, `ScriptOptionGrid.test.tsx`, `useQuizStepState.test.ts`, `useReviewSessionController.test.ts`, and `reviewSession.test.ts`.

**Files involved**
- `mobile/src/features/lesson/components/LessonStageView.tsx` (284 LOC)
- `mobile/src/features/review/ReviewSessionScreen.tsx` (450 LOC; stage rendering lines 189-331)
- `mobile/src/features/exam/ExamScreen.tsx` (439 LOC; stage rendering lines 274-326)
- `mobile/src/features/alphabet/ScriptLessonQuizStage.tsx` (194 LOC) and `mobile/src/features/alphabet/AlphabetPracticeScreen.tsx` (484 LOC; answer cards lines 188-225)
- `mobile/src/features/chapter-story/components/StoryComprehensionView.tsx` (416 LOC; answer cards lines 180-220)
- Controllers: `mobile/src/features/lesson/hooks/useLessonController.ts` (468 LOC; `finalizeAnswer` and handlers lines 203-313) and `mobile/src/features/review/hooks/useReviewSessionController.ts` (401 LOC; lines 196-318)
- `mobile/src/features/quiz/sessions/BaseQuizSession.ts` (148 LOC)

**Similarities and differences**
- `LessonStageView` and `ReviewSessionScreen` render the same quiz types with nearly identical JSX: `DualScriptText` inside a `stimulusCard` (`surfaceElevated` + `border`, radius 20) for `surayt_to_nl` and `serto_only_to_nl`, the `Eye` pill `Uitspraak-hint` and the `Volume2` pill `Opnieuw horen`, `AudioPromptCard` for `audio_only`, and `QuizOptionList`, `SertoTileBuilder`, `PhoneticTypeInput`, `WritingExerciseStep`.
- Prompt labels are largely duplicated verbatim: `LessonStageView.getPromptLabel` (lines 42-63) and `ReviewSessionScreen.getPromptLabel` (lines 99-117) both include `Lees het Serto en kies de vertaling`, `Luister goed en kies de vertaling`, `Bouw het woord in Serto`, `Typ het Surayt-woord (fonetisch)`, and `Schrijf het woord in Serto`.
- The answer state machines in `useLessonController` and `useReviewSessionController` overlap heavily: `finalizeAnswer` sets `isAnswered`, `isLastCorrect`, `feedbackNote`, `lastEarnedXp`, `sessionXp`, triggers haptics, and schedules a retry step; `handleSelectOption`, `handleTypingSubmit`, `handleTileSubmit`, `handleWritingComplete`, `handleSkipWritingSession`, and `handleUnmuteWritingSession` share the same shape. Autoplay effects (`audio_only`/`surayt_to_nl`) and `writingMutedForSession` wiring match as well.
- `QuizOptionList`, `ScriptLessonQuizStage`, `AlphabetPracticeScreen`, and `StoryComprehensionView` all repeat the same color logic for answer options: correct = `oliveSoft`/`olive`/`oliveText`, selected and wrong = `primarySoft`/`error`/`errorText`, otherwise `surfaceElevated`/`border`/`textPrimary`, plus `disabled` after answering.
- `BaseQuizSession` exists as an "abstract base class for all practice sessions", but only contains `steps` and `getSteps()`; the intended `totalSteps` and `getProgressPercent` from `docs/architecture.md` are missing. Real session logic lives in the two controllers.
- Differences: `LessonStageView` also handles `intro`, `speak_shadow`, `sentence_build`, and `dialogue_listen`; review has `script` steps and `isRetry` badges; exams use `selectable={false}`, no feedback, `examMode` variants, and a timer. `LessonStageView` reads from `ctrl` (a separate controller), while review keeps local state.

**Proposal**
- Extract `WordQuizStimulus` (the `stimulusCard` with `DualScriptText`, `Uitspraak-hint`, and `Opnieuw horen`) and optional `examMode`/`selectable` props. Use it in `LessonStageView`, `ReviewSessionScreen`, and `ExamScreen` for `serto_only_to_nl`/`surayt_to_nl`.
- Extract `getAnswerOptionVisualState({ isAnswered, isSelected, isCorrect })` (or an `AnswerOptionCard` with `list`/`grid` variants) for `QuizOptionList`, `ScriptLessonQuizStage`, `AlphabetPracticeScreen`, and `StoryComprehensionView`. Keep the existing `QuizOptionList` as the default list variant.
- Extract shared answer state into a `useQuizStepState` hook under `mobile/src/features/quiz/hooks/`: state (`isAnswered`, `isLastCorrect`, `feedbackNote`, `lastEarnedXp`, `sessionXp`, `stepStartRef`), generic handlers (`selectOption`, `submitTyping`, `submitTile`, `completeWriting`, `skipWritingSession`, `unmuteWritingSession`, `advance`), and a `persistAnswer` callback injected by lesson and review (`persistLessonStepAttempt` vs. `recordExerciseAttempt`). Lesson keeps its retry step and sentence build; review keeps its `firstTry` counter and max-one retry per item.
- Move shared labels into one table (for example, `mobile/src/features/quiz/model/quizPromptLabels.ts`) with any context-specific overrides.
- Optionally add the missing `totalSteps`/`getProgressPercent` to `BaseQuizSession` so docs and code stay aligned, without forcing React state into the model class.

**Risks and edge cases**
- Exam mode is anti-cheat sensitive: no feedback, `selectable={false}`, `keepKeyboardOpen` for consecutive typing questions, extra distractor tiles in `SertoTileBuilder`. Share presentation only; do not pull exam logic into the lesson hook.
- Persistence ordering matters: `useLessonController` appends the retry step synchronously before `await persistPromise`, so rapid "Volgende" taps cannot skip the retry. Preserve this.
- Tests: `mobile/tests/unit/quiz/reviewSession.test.ts`, `mobile/tests/unit/quiz/examEngine.test.ts`, `mobile/tests/unit/exam/useExamController.test.ts`, `mobile/tests/unit/components/SertoTileBuilder.test.tsx`, `mobile/tests/unit/review/ScriptReviewRetryUi.test.tsx`. Keep `QuizOptionList` props and `stepKey` keys stable.
- Serto typography: the stimulus uses `variant="hero"` and `2xl`; a shared component must support those variants and `align="center"` without losing `padSertoText`.

### 2.5 Exam Session: `useExamController` + `useScriptExamController` and `ExamScreen` + `ScriptExamScreen` (Done)

> **Status:** Complete. Extracted validated `tryRestoreExamSession()` (`examSessionRestore.ts`), concurrency-hardened `useExamSession()` (`useExamSession.ts`, synchronous `stateRef` + `renderedIndexRef` double-submit guard + monotone `replaceNonce`, combined corrupt-session cleanup and persist effect, `react-hooks/refs`-safe `sessionKey` re-init, audio teardown), `useExamGestureLock()` (dynamic iOS swipe-back lock paired with `alphabet/exam` `gestureEnabled: false` in `_layout.tsx` and `/alphabet/exam*` + `/alphabet/lesson/*?mode=remediation|examKey=*` blocking in `+native-intent.tsx`), and listener-stable `useExamProctoring()` (`callbacksRef` + sticky shield reset + `onShieldActivated` dismissing keyboard and stopping audio). Extracted shared exam chrome (`ExamTopBar` on `Pill` with persistent Strike 1 pill and 44pt abort target, `ExamWarningBanner`, touch-blocking `ExamShieldOverlay`, `ExamGateView` with `terracotta` tone, `PillarScoreCard`, `ExamReportLayout`) and merged `ScriptLessonQuizStage` + `ScriptExamScreen`'s stage into layer-clean `ScriptQuizStage` (`examMode` enforcing `selectable={false}` and zero correctness leaks). Added `"error"` tone (default bordered, opaque WCAG AA 5.66:1/5.50:1) to `Pill` and `"terracotta"` variant/tone to `SuryoyeButton` and `ResultHero`. Migrated `ExamScreen`, `ExamReportView`, `ScriptLessonScreen`, and `ScriptExamScreen`. Covered by `examSessionRestore.test.ts`, `useExamSession.test.ts`, `useExamController.test.ts`, `useExamProctoring.test.ts`, `useExamGestureLock.test.ts`, `useScriptExamController.test.ts`, `ExamTopBar.test.tsx`, `ExamChrome.test.tsx`, `ScriptQuizStage.test.tsx`, and `ScriptExamScreen.test.tsx`.

**Files involved**
- `mobile/src/features/exam/hooks/useExamController.ts` (449 LOC)
- `mobile/src/features/alphabet/hooks/useScriptExamController.ts` (425 LOC)
- `mobile/src/features/exam/ExamScreen.tsx` (439 LOC)
- `mobile/src/features/alphabet/ScriptExamScreen.tsx` (588 LOC)
- `mobile/src/features/exam/components/ExamReportView.tsx` (327 LOC), `ExamGateView.tsx` (118 LOC)
- Shared: `mobile/src/features/exam/hooks/useExamProctoring.ts` (232 LOC, already used by both)
- `mobile/src/features/exam/engine/examEvaluator.ts`, `examQuestionBuilder.ts`, `mobile/src/features/alphabet/engine/scriptExamEngine.ts`

**Similarities and differences**
- Controller level: both share the same structure for `persistProgress`, `finalizeExam`, `submitAnswer`, `replaceCurrentQuestion`, `handleBackgroundStrike`, `confirmAbort`, a `stateRef` snapshot via `useRef`, `questionStartRef`, `PER_QUESTION_TIMEOUT_SEC = 30`, `isFinishedRef`, a 1-second interval timer that updates `remainingSec` and auto-fails after 30 seconds per question, and an autoplay effect for `audio_only`/`audio_to_serto`. `handleBackgroundStrike` and its copy are almost identical.
- Screen level: both build the same exam chrome: top bar with `X` (abort), progress bar, counter and timer pill (`Clock`), warning banner, a `ScrollView` with question prompt and answer options, and overlay shields for `isPrivacyShielded` and `isSplitScreenBlocked`. The report view repeats badge, title, score, pillar scores, and primary/secondary buttons.
- `useExamProctoring` is already shared (good); the duplication sits in the exam-session layer around it.
- Differences: question and evaluation models (`ExamQuestion`/`ExamEvaluation` vs. `ScriptExamQuestion`/`ScriptExamEvaluation`), persistence (chapter/phase exams save sessions via `examRepository.saveActiveSession`; placement exam does not), `submitAnswer` signature (`isCorrect` vs. `selectedOptionId`), pillar layout and exam names, and the number of buttons and copy in the report view.

**Proposal**
- Extract a generic `useExamSession<TQuestion, TAnswer, TEvaluation>` with an engine adapter: `{ generate, evaluate, buildReplacement, recordOutcome, canResume, isPersisted }` plus callbacks for `submitAnswer`/`replaceCurrentQuestion`/error handling. The two existing hooks become thin configurations. Keep the placement exam's `persistProgress` no-op explicit.
- Extract UI building blocks: `ExamProgressHeader` (close button, progress, counter, timer pill), `ExamShieldOverlay` (privacy and split-screen variants), `PillarScoreList`, and `ExamResultActions`. The existing `ExamReportView` and the report section of `ScriptExamScreen` can adopt these without merging their data models.
- `ExamGateView` and the locked/placement-gate section of `ScriptExamScreen` can share one `ExamGateLayout` (badge, title, explanation, primary and secondary CTAs).

**Risks and edge cases**
- This touches anti-cheat invariants (AGENTS.md section 4): `AppState` blur shield, 2-strike background termination with live question replacement, 350 ms split-screen grace window, `Keyboard.metrics()`, Android `BackHandler` lock, and 30 s per question. Only adopt this refactor if existing `useExamProctoring` behavior and tests remain unchanged.
- Existing tests: `mobile/tests/unit/exam/useExamController.test.ts`, `mobile/tests/unit/exam/useExamProctoring.test.ts`, `mobile/tests/unit/exam/examDeepLinkAndRemediation.test.ts`, `mobile/tests/unit/alphabet/scriptExamEngine.test.ts`.
- `src/app/+native-intent.tsx` blocks external deep links to `/exam/*`; that stays unchanged. Keep `/exam/[key]` and `/alphabet/exam?mode=phase|placement` intact.
- Platform: `BackHandler` is Android-only; split-screen handling is Android-specific (timers and `Dimensions.get("screen")`). Do not "simplify" this into a generic `KeyboardAvoidingView`.

### 2.6 Speak/Shadowing Stages: `SpeakShadowStep` + `ScriptSpeakStage` (Done)

> **Status:** Complete. Extracted `SilentCheckOptions.tsx` (with early `showOutcome` guard, wrap-safe rows, and `SilentCheckOptions.test.tsx`) and `ShadowSpeakStage.tsx` (React-Compiler-safe `useState` prompt/silentMode resets, silent-check gate, unmute-button guard, single haptic parity, and `ShadowSpeakStage.test.tsx`). Migrated both `SpeakShadowStep.tsx` (including Option 2 compact stacked post-recording word header and anti-spoiler test) and `ScriptSpeakStage.tsx` (`SpeakStepOutcome` aliased to `SpeakingCompletionOutcome`, contrast warning preserved inside `heroCard`). Also applied adjacent speaking-stack fixes: `ShadowRecorderControl` default `DEFAULT_ENCOURAGEMENT_HINT_NL` and `audioRow` wrap, `ShadowWebFallback` migrated to `SuryoyeButton` (`ShadowWebFallback.test.tsx`), single-haptic unmute cleanup (`useLessonController`, `useScriptLessonController`, `<Pill haptic>` in `LessonScreen` and `ScriptLessonScreen`), `SpeakingStudioCard` dark-mode `theme.border` divider + 320dp wrapping + stale JSDoc cleanup, and `WordDetailPracticeBar` `minWidth: 0`.

**Files involved**
- `mobile/src/components/exercises/SpeakShadowStep.tsx` (333 LOC)
- `mobile/src/features/alphabet/components/ScriptSpeakStage.tsx` (482 LOC)
- Shared dependencies: `mobile/src/components/exercises/ShadowRecorderControl.tsx` (363 LOC), `useShadowRecorder.ts`, `shadowPrompt.ts`, `ScriptLessonQuizStage.tsx` (for the letter grid), `ShadowComparePanel.tsx`

**Similarities and differences**
- Both are speaking stages with the same two phases via `ShadowRecorderControl` (`Listen & Speak` and `Compare & Judge`) and the same labels (`Klinkt goed (+5 XP)`, `Bewaar (+3 XP)`, `Kan nu niet spreken`, `Bewaard voor later om hardop te proberen (0 spreek-XP)`, `Bewaar voor later`).
- Both have the same "silent mode / locally muted" fallback with `prevSilentMode` state synchronization, a `quietFallback` card, a `handleCanSpeakAgain` action, and the same silent-check options (correct/`CheckCircle2`, wrong/`XCircle`).
- Both show a momentum pill (`spokenCountThisRun` with `woord/woorden` / `klank/klanken`) and construct a `ShadowPrompt` from prompt metadata.
- Differences: stimulus (word: `DualScriptText` + translation; letter: Serto glyph, sound, articulation zone, anchor word, and contrast warning) and silent-check shape (`LessonOption[]` vs. `SilentSoundCheck`). `ScriptSpeakStage` also uses `renderHeader` on `ShadowRecorderControl` for a compact header once a recording exists.

**Proposal**
- Extract `SilentCheckOptions` and `QuietFallbackCard` for the silent check (question, options, correct/wrong highlight, `Bewaar voor later` CTA, `Ik kan weer spreken` link). Both stages stay separate components; only the actual duplication is shared.
- Alternatively, if the shared API stays clean: one `ShadowSpeakStage` with a `stimulus` slot (`renderStimulus`/`stimulusHeader`) and a normalized prompt model. That also removes the duplicated `quietFallback` state machine. Keep the letter-specific hero in `ScriptSpeakStage` as a slot or separate component.

**Risks and edge cases**
- Tests: `mobile/tests/unit/components/SpeakShadowStep.test.tsx` and `mobile/tests/unit/alphabet/ScriptSpeakStage.test.tsx` likely assert the exact labels and check copy. Keep them verbatim.
- Microphone permission flows through `useMicPermission` and `ShadowRecorderControl`; do not modify.
- `ScriptSpeakStage` is driven by `useScriptLessonController` (`handleCompleteSpeakStep`, `handleMuteSpeakingSession`); `SpeakShadowStep` by `useLessonController`. Keep callback signatures unchanged or map them in the wrapper.

### 2.7 Summary and Report Views: Shared `ResultHero`, `SummaryStatTile`, Extended `SuryoyeButton`, and Progress Bar (Done)

> **Status:** Completed. Added `ResultHero.tsx` and `SummaryStatTile.tsx`, extended `SuryoyeButton.tsx` with the `saffron` variant, and added `fullWidth` to `SmoothProgressBar.tsx` in `mobile/src/components/suryoye-ui/`. Migrated all 7 summary/report/gate views (`LessonSummaryView`, `ReviewSummaryView`, `ScriptLessonSummaryView`, `AlphabetPracticeSummary`, `ExamReportView`, `ExamGateView`, `StoryComprehensionView`) plus 6 safe Section 2.10 CTA views (`FeedbackConfirmationView`, `StoryIntroView`, `LessonFooterBar`, `ReviewEmptyStateCard`, `WritingActionBar`, `WritingExerciseStep`). `ScriptExamScreen` remains deferred to Section 2.5, and `ReviewLobbyScreen` / `DashboardHeroCard` hero CTAs remain intentionally excluded per Section 4. Covered by `SuryoyeButton.test.tsx`, `ResultHero.test.tsx`, `SummaryStatTile.test.tsx`, and `SmoothProgressBar.test.tsx`.

**Files involved**
- `mobile/src/features/lesson/components/LessonSummaryView.tsx` (219 LOC)
- `mobile/src/features/review/components/ReviewSummaryView.tsx` (273 LOC)
- `mobile/src/features/alphabet/components/ScriptLessonSummaryView.tsx` (297 LOC)
- `mobile/src/features/alphabet/components/AlphabetPracticeSummary.tsx` (177 LOC)
- `mobile/src/features/exam/components/ExamReportView.tsx` (327 LOC)
- `mobile/src/features/exam/components/ExamGateView.tsx` (118 LOC)
- `mobile/src/features/chapter-story/components/StoryComprehensionView.tsx` (416 LOC; completion section)
- Existing shared building blocks: `mobile/src/components/suryoye-ui/SuryoyeButton.tsx` (121 LOC, used in only 4 feature files), `SmoothProgressBar.tsx` (64 LOC, used only twice), `PressableScale.tsx`

**Similarities and differences**
- All five summaries share the same structure: `SafeAreaView` with `edges={["top","bottom"]}`, centered wrapper, circular badge (72 to 80 px, `oliveSoft`/`primarySoft`/`goldSoft`) with a 36 to 40 px Lucide icon, bold title of 22 to 26 px, subtitle, a row of 2 to 3 stat tiles, and primary/secondary CTAs.
- Stat tiles are nearly identical: `LessonSummaryView` (`summaryRow`/`summaryBox`), `ReviewSummaryView` (`kpiRow`/`kpiBox`), `ScriptLessonSummaryView` (`statsRow`/`statCard`), `AlphabetPracticeSummary` (`statsRow`/`statCard`). Same `surfaceElevated` + `border`, radius 14 to 16, centered value 18 to 22 px, label 11 to 12 px.
- Buttons are 19 separate `primaryBtn:` style definitions across the codebase, almost all hand-rolled `Pressable` variants with pressed opacity, `ArrowRight`, and a fixed color. `SuryoyeButton` already exists, but currently supports only `primary`, `secondary`, and `growth` (with icon on the left) and uses press scale/haptics.
- `progressTrack`/`progressFill` is redefined in six places (`AlphabetPracticeScreen`, `ScriptLessonSummaryView`, `ScriptExamScreen`, `ExamScreen`, `ExerciseSummaryHeader`, `ReviewSessionScreen`) plus `ReviewSummaryView` and `ExamReportView` for daily-goal and pillar bars, while `SmoothProgressBar` is only used twice.
- Differences: `LessonSummaryView` selects CTAs and icon based on `LessonCompletionResolution`; `ReviewSummaryView` has a daily-goal card; `ScriptLessonSummaryView` has a progress block and five CTA variants; `ExamReportView` shows pillars and missed questions.

**Proposal**
- Extend `SuryoyeButton` with `tone` (`primary`, `olive`, `saffron`, `secondary`), `trailingIcon?`/`iconPosition?`, and optional `haptic?: boolean`. The existing `SuryoyeButton` uses `onPrimary`/`onOlive` and is WCAG-compliant; some hand-rolled summary buttons still hardcode `#FFFFFF` alongside `theme.onOlive`/`theme.onSaffron`. Migrating to `SuryoyeButton` also reduces that token drift. Keep pressed opacity feedback and min-height 48.
- Extract `ResultHero` (badge + icon + title + subtitle + tone) and `SummaryStatTile` (`value`, `label`, `tone`) in `mobile/src/components/suryoye-ui/`.
- Make `SmoothProgressBar` usable outside a `flex: 1` row: add `style?`, `height?`, `radius?`, and `fillColor?`, and reuse it for all six inline bars and report bars. Keep the existing animation and `accessibilityRole="progressbar"`/`accessibilityValue`.
- Keep domain-specific blocks (daily goal, script progress, pillar list) inside the summary screens; share only the primitives.

**Risks and edge cases**
- Tests check visible copy and values: `mobile/tests/unit/lesson/LessonSummaryView.test.tsx`, `mobile/tests/unit/alphabet/ScriptLessonSummaryView.test.tsx`, `mobile/tests/unit/stats/*`, and possible snapshot-style assertions. Do not change text content or order.
- Haptics: `SuryoyeButton` calls `triggerImpactHaptic()` on every press; current hand-rolled summary buttons do not everywhere. Make this configurable to avoid unintended tactile feedback.
- WCAG: `mobile/tests/unit/theme/colors.contrast.test.ts` guards the tokens. Use `theme.onPrimary`/`onOlive`/`onSaffron` instead of `#FFFFFF`; keep the contrast test green.
- Avoid turning summary views into one component full of `mode` flags; the proposals here are primitives, not a merged screen.

### 2.8 Learning-Path Rail: Shared `PathRailNode` and `PathRow` for `LearnPathPhaseSection`, `LearnPathScriptPhase`, and `LearnPathChapterNode` (Done)

> **Status:** Complete. Added `PathRailNode.tsx` (`PathRailNode` + `PathStopRow`, unified compact 20px completed nodes, `onLayout` attached directly on `stopRow`) and `PathRow.tsx` (`PathRow`, `PathRowTag`, `PathExamLockedMeta`, haptic-free with 320dp anti-truncation wrapping and first-line trailing alignment). Migrated `LearnPathChapterNode.tsx`, `ChapterStoryPathRow.tsx`, `LearnPathPhaseSection.tsx` (including terracotta `Lock` / `"Fouten"` remediation parity and `accessibilityRole="button"`), and `LearnPathScriptPhase.tsx` (including dark-mode `theme.olive` connector fix, 320dp wrapping on `placementStripText` and `Fasetoets 1`, and `accessibilityRole="button"`). Covered by `PathRailNode.test.tsx`, `PathRow.test.tsx`, `LearnPathPhaseSection.test.tsx`, and `LearnPathScriptPhase.test.tsx`.

**Files involved**
- `mobile/src/features/learning-path/components/LearnPathPhaseSection.tsx` (488 LOC)
- `mobile/src/features/learning-path/components/LearnPathScriptPhase.tsx` (523 LOC)
- `mobile/src/features/learning-path/components/LearnPathChapterNode.tsx` (335 LOC)
- `mobile/src/features/learning-path/components/ChapterStoryPathRow.tsx` (236 LOC), `ActivePathCard.tsx` (207 LOC), `CompletedPartAnchorCard.tsx`, `LearnPathPartSection.tsx`
- Models: `mobile/src/features/learning-path/engine/learnPathPhaseModel.ts`, `learnPathLayoutModel.ts`

**Similarities and differences**
- The three files repeat exact StyleSheet definitions for the rail (`railCol` width 34 + `marginRight: 12`, `railHalf` width 2, `nodeCompactDone` 20 px, `nodeSmall`/`nodeIdle` 24 px with border, `nodeActiveRing` 34 px, `nodeActiveDot` 24 px, `contentCol`, `contentColCompact`, `plainRow`/`passedRow`, `tag`/`tagCompact`). `LearnPathScriptPhase` and `LearnPathPhaseSection` each have their own copy, and `LearnPathChapterNode` repeats them again.
- Logic for current/active rows is similar: `onLayout` measurements for `onMeasureActiveRow`/`onMeasureActiveInPart`, `ActivePathCard` backed by `activePathCardModel.ts`, and a `Pressable` row with locked/completed/exam states.
- Functional role is the same: a rail stop with status (`done`, `active`, `idle`, `locked`, `exam`) and a content row. However, **data and rules differ**: script lessons (S1..S5, Phase Exam 1, placement exam, `ScriptLessonStatusItem`) vs. chapters (with stories and chapter exams, `LessonWithProgress`, `ChapterStoryDefinition`), and phase-collapse ordering rules differ.

**Proposal**
- Extract presentational primitives: `PathRailNode` (rail halves + status variants `done`/`active`/`idle`/`locked`/`exam` as props) and `PathRow` (title/subtitle/tag/opacity/pressed) under `mobile/src/features/learning-path/components/`. Both phase sections and `LearnPathChapterNode` use these primitives. Models and callbacks (`onTapChapter`, `onOpenCompletedLesson`, measurements) stay per component.
- Do **not** merge `LearnPathPhaseSection` and `LearnPathScriptPhase` into a single component; see section 4.

**Risks and edge cases**
- Tests: `mobile/tests/unit/learning-path/LearnPathPhaseSection.test.tsx`, `LearnPathScriptPhase.test.tsx`, `activePathCardModel.test.ts`, `learnPathLayoutModel.test.ts`. They verify measurement callbacks and labels.
- Rail widths and margins are visually tuned for Serto glyphs; do not alter them accidentally.
- `useLearnPathController` programmatically scrolls to the active row using `onLayout` measurements; preserve callback signatures.

### 2.9 `ReadingLibraryScreen` Duplicates Reference Navigation (Done)

> **Status:** Complete. Replaced `mobile/src/app/reading/index.tsx` with a typed `<Redirect>` to `/(tabs)/dictionary` (`section: "surcofo" | "readings"`), added custom-scheme-safe `/reading` handling (stripping `#fragments`) in `mobile/src/app/+native-intent.tsx` while keeping `/reading/[id]` and `/reading/exercises/[id]` untouched, deleted `ReadingLibraryScreen.tsx` and the now-dead `insideTabBar` prop on `ReferenceLibraryPane.tsx`, and added bounce-free `pendingSection` state sync with `router.setParams` in `DictionaryScreen.tsx`. Hardened `ReferenceLibraryPane.tsx` to clear `searchQuery` on mode changes and added typed `router.canGoBack()` / `router.replace(...)` fallbacks to `ReadingDetailScreen`, `ReadingExercisesScreen`, and `SurcofoDetailScreen`. Covered by `ReadingIndexRedirect.test.tsx`, `nativeIntent.test.ts`, `DictionaryScreen.sectionSync.test.tsx`, `ReferenceLibraryPane.test.tsx`, and `ReadingBackNavigation.test.tsx`.

**Files involved**
- `mobile/src/app/reading/index.tsx` → `mobile/src/features/reading/ReadingLibraryScreen.tsx` (140 LOC)
- `mobile/src/features/dictionary/DictionaryScreen.tsx` (273 LOC; lines 33-48 and 125-135)
- `mobile/src/features/dictionary/components/NaslagSectionTabs.tsx`
- `mobile/src/features/reading/components/ReferenceLibraryPane.tsx` (425 LOC)

**Similarities and differences**
- `DictionaryScreen` already hosts `ReferenceLibraryPane` for `readings` and `surcofo`, with `NaslagSectionTabs` as a segmented control (Woordenboek, Verhalen, Grammatica) and a `section` query param.
- `ReadingLibraryScreen` renders the exact same `ReferenceLibraryPane` with its own top bar and a separate two-button tab row (`Verhalen`/`Grammatica`) that visually diverges from `NaslagSectionTabs`.
- The `/reading` route is never pushed anywhere in source code (only `feedbackTypes.ts` assigns it a screen name); comments describe it as a fallback for deep links and learning-path milestones. `/reading/[id]` and `/reading/exercises/[id]` are still needed.

**Proposal**
- Keep `mobile/src/app/reading/index.tsx` for deep links, but turn it into a thin redirect or wrapper: if `?tab=surcofo` → `/(tabs)/dictionary?section=surcofo`, otherwise `/(tabs)/dictionary?section=readings` (via `Redirect` from `expo-router` or a `useEffect` calling `router.replace`). That removes the duplicate top bar/tab row and lands users in the existing, consistent Reference navigation.
- If a redirect is undesirable for navigation reasons (back stack from a specific screen), keep the route but replace its custom tab pair with `NaslagSectionTabs` and its top bar with the shared `ScreenTopBar` from section 2.10.

**Risks and edge cases**
- Deep links: `mobile/src/features/feedback/model/feedbackTypes.ts` maps `/reading` and `/reading/*` to screen names. Keep route paths and redirect compatibility intact.
- Back behavior: redirecting to the dictionary tab changes the back stack compared to a pushed `/reading` route. Test from any learning-path milestone link.
- Native intent sanitization in `src/app/+native-intent.tsx` does not touch `/reading`; no change needed.

### 2.10 Repeated Inline JSX Patterns as Reusable UI Components

The patterns below recur with nearly identical styling, structure, and states (`pressed`, `disabled`, `loading`, `selected`, haptics). These are the most mechanical savings, but only consolidate patterns that share the same functional role.

| Pattern | Where it recurs | Proposal | Notes |
|---|---|---|---|
| Primary/secondary CTA buttons | 19 files with `primaryBtn:`; including `LessonSummaryView.tsx`, `ReviewSummaryView.tsx`, `ScriptLessonSummaryView.tsx`, `AlphabetPracticeSummary.tsx`, `ExamReportView.tsx`, `ExamGateView.tsx`, `StoryIntroView.tsx`, `StoryComprehensionView.tsx`, `ScriptExamScreen.tsx`, `ScriptLessonScreen.tsx`, `ReviewLobbyScreen.tsx`, `QuizFeedbackDock.tsx`, `WritingActionBar.tsx`, `WritingExerciseStep.tsx`, `ReviewEmptyStateCard.tsx`, `OnboardingScreen.tsx` | Extend `SuryoyeButton` (tone, trailing icon, disabled/loading, optional haptic) and migrate bare `Pressable` buttons | Done for all 7 summary/report/gate views and 6 safe CTA views (`haptic="none"`, WCAG `on*` tokens, `SuryoyeButton.test.tsx`). `ScriptExamScreen` deferred to 2.5; `ReviewLobbyScreen` and `DashboardHeroCard` hero CTAs intentionally excluded per Section 4. |
| Close/icon buttons | `X` + `hitSlop={10}` in all 12 sheets; `ArrowLeft` back buttons in `AlphabetHubScreen`, `ChapterStoryScreen`, `ReadingDetailScreen`, `ReadingExercisesScreen`, `SurcofoDetailScreen`, `WordWritingScreen`, `LetterWritingScreen` (`ReadingLibraryScreen` removed in 2.9) | `SheetHeader` (2.1, done) and `ScreenTopBar` (partial) | All 12 sheets migrated to `SheetHeader` (`6644f1c`). `ScreenTopBar` is adopted by `WritingTrainerScreen`, `ReadingDetailScreen`, `ReadingExercisesScreen`, and `SurcofoDetailScreen`; remaining detail screens are pending. |
| Detail screen top bars | `AlphabetHubScreen`, `ChapterStoryScreen`, `ReadingDetailScreen` (done), `ReadingExercisesScreen` (done), `SurcofoDetailScreen` (done), `WritingTrainerScreen` (done for word/letter writing; `ReadingLibraryScreen` removed in 2.9) | `ScreenTopBar` with `back`, `kicker?`, `title?`, `subtitle?`, `right?`, `border?`, `layout="inline" \| "two-tier"`, `centered?` | Created in `6644f1c` and extended with `two-tier` + `kicker` + `centered` in `f3eff58` (`ScreenTopBar.test.tsx`). Remaining screens (`AlphabetHubScreen`, `ChapterStoryScreen`) still to migrate. |
| Empty/not-found states | `AlphabetPracticeScreen`, `ReadingDetailScreen` (done), `ReadingExercisesScreen` (done), `SurcofoDetailScreen`, `ChapterStoryScreen`, `ScriptLessonScreen`, `WritingTrainerScreen` (done for word/letter writing), `LessonScreen`, `ReviewSessionScreen`, `ExamScreen` | `EmptyStateView` with `message`, `title?`, `icon?`, `actions` (back button) | Created in `6644f1c` and adopted in `WritingTrainerScreen`, `ReadingDetailScreen`, and `ReadingExercisesScreen`. Remaining screens still to migrate. |
| Progress bars | `AlphabetPracticeScreen`, `ScriptLessonSummaryView`, `ScriptExamScreen`, `ExamScreen`, `ExerciseSummaryHeader`, `ReviewSessionScreen`, `ReviewSummaryView` (daily goal), `ExamReportView` (pillars) | Extend `SmoothProgressBar` with `fullWidth`, `style`, `height`, `radius` and reuse everywhere | Done. All session top bars and summary/report bars use `SmoothProgressBar` (`fullWidth` on vertical card bars). |
| Stat tiles | `LessonSummaryView` (`summaryBox`), `ReviewSummaryView` (`kpiBox`), `ScriptLessonSummaryView` (`statCard`), `AlphabetPracticeSummary` (`statCard`) | `SummaryStatTile` (`value`, `label`, `tone`) | Done (`SummaryStatTile.tsx` + `SummaryStatTile.test.tsx`). |
| Score and status pills | `ChapterActionModal`/`ScriptLessonActionModal` (`scorePill`), `ReviewSessionScreen` (`retryBadge`, done), `ScriptLessonQuizStage` (`retryBadge`, done), `StoryComprehensionView` (`xpPill`, done), `ExamScreen`/`ScriptExamScreen` (`timerPill`, deferred to 2.5), `ScriptLessonScreen`/`LessonScreen` (`speakMutedPill`/`mutePill`, done), `ReviewLobbyScreen` (`soundToggle`, `heroPill`, done), `DictionaryHeader` (`activeFilterChip`, done), `SpeakingStudioCard` (`statusPill`, done), `WordDetailModal` (`statusBadge`, done), `StruggleWordsCard` (`missPill`, done), `SheetHeader` (`pill`, done) | `Pill` (`tone`, `leadingIcon?`, `trailingIcon?`, `label`) | Done (`Pill.tsx` + `Pill.test.tsx`). Static badges render `View`; interactive buttons/switches enforce >= 44px effective touch targets (`hitSlop`), strict `accessibilityState`, and `haptic = false` default. `ExamScreen`/`ScriptExamScreen` `timerPill` deferred to 2.5. |
| Search fields | `DictionaryHeader.tsx` (done), `ReferenceLibraryPane.tsx` (done), `ReadingGlossarySheet.tsx` (done), `AlphabetHubScreen.tsx` (done) | `SearchField` (`value`, `onChangeText`, `placeholder`, `onClear?`, `onFocus?`, `onBlur?`, `onSubmit?`) | Done (`SearchField.tsx` + `SearchField.test.tsx`). Zero-shift reserved focus ring (`inputFocusRing`), Surayt-safe `autoCapitalize="none"`, `autoCorrect={false}`, `spellCheck={false}`, and accessible clear button calling `onChangeText("")` then `onClear?.()`. |
| Audio icon buttons | `ChapterActionModal`/`ScriptLessonActionModal` (`LearningPathActionSheet`, done), `StoryWordGlossModal` (`rowAudioBtn`, done), `ReadingGlossarySheet` (`rowAudioBtn`, done), `WordDetailModal` (`audioBtn`, done), `WordDetailExamplesCard` (`audioBtn`, done), `VerbConjugationModal` (`audioBtn`, done), `WritingTrainerScreen` (`audioBtn`, done), `WritingExerciseStep` (`audioBtn`, done), `StruggleWordsCard` (`audioBtn`, done), `AlphabetExampleRow` (`audioPill`, done), `VowelTabView` (`audioIcon`, done) | `AudioIconButton` (`playing`, `loading`, `disabled`, `playingIcon`, `variant`, `size`, `onPress?`) | Done (`AudioIconButton.tsx` + `AudioIconButton.test.tsx`). Replaces hardcoded `#FFFFFF` with `theme.onPrimary`, blocks double taps when `loading`/`disabled` (`accessibilityState={{ disabled, busy }}`), defaults `haptic = false` to avoid doubling `engine/audio.ts`. `WritingExerciseStep`, `WritingTrainerScreen`, `VerbConjugationModal`, and `StruggleWordsCard` also subscribe via isolated module-level `useAudioPlaybackState()` button wrappers (and `VerbConjugationModal`/`StruggleWordsCard` use `togglePronunciation()`). |
| Word list rows (NL + Latin + Serto + audio) | `LearningPathActionSheet` (`wordRow`/`entryRow`, done), `StoryWordGlossModal` (`wordRow`, done), `ReadingGlossarySheet` (`glossaryRow`, done), `ExamReportView` (`missedRow`, done) | `WordListRow` (`primaryText`, `secondaryText?`, `serto?`, `sertoPosition?`, `audio?`, `onPress?`, `trailing?`, `showDivider?`) | Done (`WordListRow.tsx` + `WordListRow.test.tsx`). Reuses `getSertoTextStyle()` (`includeFontPadding: true`, `paddingHorizontal: 6`), `padSertoText()`, and optional `cleanSertoDisplay()`. Renders sibling `<Pressable>` + `<AudioIconButton>` when both `onPress` and `audio` are set, with no trailing divider on last items. |
| Silent-check options | `SpeakShadowStep` (done) and `ScriptSpeakStage` (done) | `SilentCheckOptions` (option, correct/wrong highlight, `CheckCircle2`/`XCircle`) | Done (`SilentCheckOptions.tsx` + `ShadowSpeakStage.tsx` + unit tests). Double-tap guard before haptic/callback, wrap-safe 320dp rows, and single selection haptic. |
| Segmented controls/tabs | `NaslagSectionTabs` (done), `ReadingStoryControls` `modeRow` (done), `AlphabetHubScreen` tabs (done), `AlphabetModeBar` (done), `AlphabetPickerModal` (done), `ReadingGlossarySheet` filter row (done); `ReadingLibraryScreen` tab row removed in 2.9 | `SegmentedControl` (`options`, `value`, `onChange`, `variant`, `size`, `scrollable`, `responsiveStack`, `animated`, `haptic`, `ignoreReselect`) | Done (`SegmentedControl.tsx` + `SegmentedControl.test.tsx`). Opt-in `haptic="none"` default, `ignoreReselect={true}` default, border-safe sliding pill with reduced-motion and frame-1 fallback, `minHeight` tap targets (`38dp` sm / `44dp` md). `ExerciseSummaryHeader` `tabRow` intentionally excluded (3-line progress cards at 320dp would need 4 single-caller props). |
| Haptics calls | Original baseline: 256 direct `Haptics.*` calls in 82 files. Now: 0 direct `expo-haptics` imports outside `hapticsUtils.ts`, 90 files use `hapticsUtils` | `triggerSelectionHaptic()`, `triggerImpactHaptic("light" \| "medium" \| "heavy")`, and `triggerNotificationHaptic("success" \| "warning" \| "error")` in `hapticsUtils.ts` | Done. Web early-return (`Platform.OS === "web"`), unit tests (`hapticsUtils.test.ts`), and `check-architecture.mjs` guardrail prevent regression. |
| Keyboard-lift wrapper | `LessonScreen`, `ReviewSessionScreen`, and `ExamScreen` repeat `useKeyboardHeight()` + `useAnimatedStyle(() => ({ paddingBottom: keyboardHeightSv.value }))` and `edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}`; `FeedbackSheetModal` repeats the animated style with `insideModal: true` | Return `keyboardLiftStyle` from `useKeyboardHeight` or add `KeyboardLiftContainer` (`Animated.View` + `ref` + `onLayout`) | Do not replace the underlying hook with `KeyboardAvoidingView` (AGENTS.md: Android `behavior={undefined}` is forbidden). iOS uses `keyboardWillShow`, Android uses `keyboardDidShow`; preserve that. |
| mm:ss formatter | `ExamScreen.formatTime`, `ScriptExamScreen.formatClock`, `HeroCardParts.formatHeroRemaining` are identical | One `formatClockDuration(sec)` in a domain-named model file (e.g. `engine/timeFormat.ts`) | No `utils.ts` filename (AGENTS.md); place alongside other formatters. |
| Inline Serto formatting in error explanations | `ScriptLessonScreen` (lines 321-331) and `AlphabetPracticeScreen` (lines 250-262) split explanations on Syriac runs and wrap each run in a nested `<Text>` with `padSertoText` | `InlineSertoText` or reuse `MixedScriptText` for these explanation sentences | `MixedScriptText` already performs run splitting; verify font sizes/line heights match before replacing one with the other. |

## 3. Simplifications Using React, React Native, or Expo

Below are replacements using only already-installed React, React Native, or Expo features (no new packages).

### 3.1 `useShadowRecorder`: Replace Timer Estimates with Real Audio Events (Done)

> **Status:** Complete. `useShadowRecorder.ts` drives native playback via `suraytAudio.playPronunciation` settlement callbacks (`finished`/`error`/`stopped`/`preempted`) and ownership-scoped `stopOwned()`, and drives user recording playback via typed SDK 58 `AudioPlayer`/`AudioStatus`/`EventSubscription` (`didJustFinish`, `error`, `playbackState === "failed"`, `mediaServicesDidReset`). Generous deadlock safety watchdogs (`15,000 ms` native, `4,000-30,000 ms` user) prevent stuck UI without truncating longer clips, and obsolete `nativePlaybackMs` / `resolveNativePlaybackMs` / `computeUserPlaybackMs` exports were removed from `shadowPrompt.ts` and its 4 callers. Covered by `useShadowRecorder.test.ts` and `shadowPrompt.test.ts`.

**File:** `mobile/src/features/quiz/hooks/useShadowRecorder.ts`
**Current custom code:** `playNativeNormal`, `playNativeSlow`, and `playABComparison` use `setTimeout` with estimated durations (`resolveNativePlaybackMs(prompt)`, `Math.round(... * 1.35)`, and `computeUserPlaybackMs(...)`) to reset `playbackPhase`. `disposeUserPlayer` detects `release`/`remove` via duck-typed `any`.
**Replacement:**
- Use the existing `onFinished` callback on `suraytAudio.playPronunciation(itemId, url, rate, altUrl, onFinished)` (fifth parameter in `mobile/src/engine/audio.ts`) to end the "native" phase instead of `timer1Ref`.
- Listen on the recording player `createAudioPlayer(userUri)` with `player.addListener("playbackStatusUpdate", (status: AudioStatus) => { if (status.didJustFinish) ... })` for the "user" phase instead of `timer2Ref`. `expo-audio` SDK 58 provides typed `AudioStatus.didJustFinish` and `AudioPlayer.remove()`; the codebase already uses `playbackStatusUpdate` in `engine/audio.ts`.
- Type `userPlayerRef` as `AudioPlayer` from `expo-audio` and call `player.remove()` in `disposeUserPlayer`; the defensive `release`/`remove` check and `as unknown as` cast can then go away.
**Risks:** estimated durations can drift from real audio (e.g. silence or shorter clips); event-driven updates make the UI more accurate. Keep the `playbackTokenRef` guard against stale callbacks. Test `mobile/tests/unit/quiz/useShadowRecorder.test.ts` and the `playbackStatusUpdate` mock in `audioPlaybackManager.test.ts`.

### 3.2 `useAudioSequencePlayer`: Duplicate `useSyncExternalStore` and `AudioPlaylist` Exploration (Done / Won't Migrate)

> **Status:** Complete.
> - `useAudioPlaybackState()` reuse done (`975d8d5`), plus isolated button wrappers in `WritingTrainerScreen`, `WritingExerciseStep`, `VerbConjugationModal`, and `StruggleWordsCard`.
> - **`AudioPlaylist` migration formally rejected on Expo SDK 58 (`expo-audio` ~58.0.12)** after inspecting native Android (`AudioPlaylist.kt`, `AudioModule.kt`), iOS (`AudioPlaylist.swift`, `AudioModule.swift`), and Web (`AudioPlaylist.web.ts`) sources. Verified blockers: (1) no error reporting on iOS/Web (`AudioPlaylistStatus` has no `error` field, iOS ignores `.failed`/`AVPlayerItemFailedToPlayToEndTime`, Web `onerror` is indistinguishable from pause), breaking `AudioErrorBanner` and `audioAltUrl` fallback; (2) single-item playback (`autoAdvance = false`) cannot prevent native auto-advance bleed; (3) Web `set playbackRate` fails to update `_nextMedia` (reverts to `1.0x` on auto-advance) and iOS never sets `AVPlayer.defaultRate`; (4) `skipTo(index)` diverges across all 3 platforms; (5) Android drops `null` sources while iOS keeps `nil` slots, and upfront source resolution blocks dev fallback timeouts; (6) bypasses `SuraytAudioManager` global preemption, exam proctoring cutoff, and `AudioErrorBanner`.
> - **Hardening completed on `useAudioSequencePlayer` + `audioSequenceModel` + callers:** split `playbackGenRef` (guards `onFinished`, preserved across pause/resume) vs. `opGenRef` (guards in-flight `playPronunciation`/`resume` promises, bumped on `pause`/`pauseActive`), owner-scoped `stop()` via `stopOwned()` without killing foreign audio or previews, `hasPlayableAudio()` (`.trim()` + `audioAltUrl` parity across `useReadingDetailController`, `StorySentenceCard`, `ReadingParagraphCard`, and `ReferenceLibraryPane`), seamless `continue_playing` promotion in `toggleSequence()`, and orphan `stopOwned()` cleanup when `items` shrinks out of bounds. Covered by `audioSequenceModel.test.ts` and `useAudioSequencePlayer.test.ts`.

**File:** `mobile/src/hooks/useAudioSequencePlayer.ts` (403 LOC)
**Current custom code:** lines 59-63 call `useSyncExternalStore(suraytAudio.subscribe, suraytAudio.getPlaybackState, suraytAudio.getPlaybackState)` directly, even though `mobile/src/engine/useAudioPlaybackState.ts` already exports the exact same three lines as a reusable hook.
**Replacement:** replace the direct `useSyncExternalStore` call with `useAudioPlaybackState()`. This is a small, safe change with zero behavior change.

Additionally, `expo-audio` ~58.0.12 provides `AudioPlaylist` (`createAudioPlaylist`, `useAudioPlaylist`, `useAudioPlaylistStatus`), with `play`, `pause`, `next`, `skipTo`, `trackChanged`, and `didJustFinish`. That functionally covers part of the custom auto-advance, pause/resume bookkeeping, and rate switching in `useAudioSequencePlayer`. **However:** in SDK 58 type definitions, `AudioPlaylist` exposes a `playbackRate` property but no `setPlaybackRate` method like `AudioPlayer`, and the current hook also manages 0.75x slow toggling, offline-first `resolveBundledAudioUri`/cache fallback, `audioAltUrl`, global `AudioErrorBanner` state, and one-shot previews alongside the main player. Only switch if rate changes and error/fallback semantics are proven equivalent across iOS, Android, and web; otherwise keep the existing manager and only clean up the duplicate `useSyncExternalStore` and any redundant state bookkeeping.

### 3.3 `engine/audio.ts`: Typed `expo-audio` API Instead of `any` and Duck-Typing (Done)

> **Status:** Complete. Replaced all `any` types and `release?.()`/`remove?.()` duck-typing in `mobile/src/engine/audio.ts` with SDK 58 `AudioPlayer`, `AudioStatus`, and `EventSubscription` types plus a discriminated native/web player union (`ManagedAudioPlayer`). Fixed stale-player `release?.()` leaks to call `player.remove()`, added `mediaServicesDidReset` handling, and introduced backward-compatible `PlayPronunciationOptions` (`onFinished`, `onSettled`, `ownerToken`) and `stopOwned(ownerToken)`. Covered by `audioPlaybackManager.test.ts`.

**File:** `mobile/src/engine/audio.ts` (721 LOC)
**Current custom code:** `private currentPlayer: any`, `private previewPlayer: any`, listeners typed `(status: any)`, `player.release?.()`/`player.remove?.()`, and checks on `status?.error || status?.playbackState === "failed"`.
**Replacement:** type players as `AudioPlayer` and statuses as `AudioStatus` from `expo-audio` (both exported in SDK 58). Use `player.remove()` (present on `AudioPlayer`) and `status.didJustFinish`/`status.isBuffering`/`status.playing`. The web branch (`window.Audio`) intentionally stays custom because the native player is not used there; do not replace `Platform.OS === "web"` branches. Keep existing race-condition tokens (`activeRequestId`, `previewRequestId`) and the `onFinished` callback; they are tested in `audioPlaybackManager.test.ts`.
**Risks:** exact error fields differ per platform in `expo-audio`; where code currently relies on `status.error`/`playbackState === "failed"`, verify `AudioStatus` fields in the installed version or retain a narrow type guard instead of `any`.

### 3.4 Haptics: Use the Existing Web-Safe Wrappers (Done)

> **Status:** Complete. All 90 haptic-using source files route through `mobile/src/core/utils/hapticsUtils.ts`, 0 files outside `hapticsUtils.ts` import `expo-haptics` directly, and `mobile/scripts/check-architecture.mjs` enforces the boundary in CI (`npm run check:arch`). `hapticsUtils.ts` includes a `Platform.OS === "web"` early return, semantic string-literal APIs (`ImpactHapticKind`, `NotificationHapticKind`), and dedicated unit tests in `mobile/tests/unit/core/hapticsUtils.test.ts`. Blocking `await Haptics.*` calls before navigation/toggles were replaced with fire-and-forget helpers.

### 3.5 `useKeyboardHeight`: Return the Lift Style Directly (Done)

> **Status:** Complete. `useKeyboardHeight()` now returns `keyboardLiftStyle` directly (via `useAnimatedStyle`, switching `keyboardHeightSv` updates to `.set(...)` for React Compiler immutability), removing the repeated inline blocks from `LessonScreen.tsx`, `ReviewSessionScreen.tsx`, and `ExamScreen.tsx`. `BottomSheet.tsx` (`KeyboardAwareSheetShell`) keeps its custom `delegateBottomPadding` / `bottomInsetExtra` style, and `PhoneticTypeInput.tsx` remains unchanged. Covered by `useKeyboardHeight.test.ts`.

**Files:** `mobile/src/hooks/useKeyboardHeight.ts` (164 LOC), used in `LessonScreen.tsx`, `ReviewSessionScreen.tsx`, `ExamScreen.tsx`, `FeedbackSheetModal.tsx`, `PhoneticTypeInput.tsx`.
**Current custom code:** three screens repeat the same `useAnimatedStyle(() => ({ paddingBottom: keyboardHeightSv.value }))` and `edges={isKeyboardVisible ? ["top"] : ["top", "bottom"]}` toggle; `FeedbackSheetModal` repeats the animated style with `insideModal: true`.
**Replacement:** return `keyboardLiftStyle` directly from `useKeyboardHeight` (via `useAnimatedStyle`) or add a `KeyboardLiftContainer` wrapper bundling `containerRef`, `onLayout`, and animated padding. Underlying measurement logic (iOS `keyboardWillShow`/`keyboardWillHide`, Android `keyboardDidShow`/`keyboardDidHide`, `measureInWindow`, `Keyboard.metrics()`) stays intact; it is intentionally different from `KeyboardAvoidingView` (AGENTS.md: "Never rely on Android KeyboardAvoidingView").
**Risks:** `FeedbackSheetModal` uses `insideModal` and two refs (`rootRef` and `containerRef`); keep that variant separate. `useKeyboardHeight.test.ts` tests the pure `computeKeyboardLift` function; it stays as is.

### 3.6 Small Shared Formatting and Typed Routes (Done)

> **Status:** Complete. Extracted `formatClockDuration(sec)` into `mobile/src/engine/timeFormat.ts` (replacing `ExamTopBar.formatExamClock` and `HeroCardParts.formatHeroRemaining`, preserving `Math.floor` clamping and adding the `Number.isFinite` guard everywhere; covered by `timeFormat.test.ts`). Eliminated all 67 `as any` route casts across 15 files using typed Expo Router `Href` literals and `{ pathname, params }` objects, and tightened the string-typed route boundaries (`lessonCompletionModel.ts` with exported `LessonRouteParams`, Hero cards, `DictionaryListChrome.tsx`/`DictionaryScreen.tsx`, and `useLearnPathController.ts`). Verified 0 `\bas any\b` matches in `mobile/src/`.

- **mm:ss formatter:** `formatTime` in `ExamScreen.tsx`, `formatClock` in `ScriptExamScreen.tsx`, and `formatHeroRemaining` in `HeroCardParts.tsx` are identical. Replace with one helper in a domain file (e.g. `mobile/src/engine/timeFormat.ts`) and import it in all three places. No new package.
- **Typed routes:** `mobile/app.json` enables `expo-router` typed routes, but dozens of calls cast `as any` (e.g. `DashboardScreen.tsx` lines 88-134, `useLearnPathController.ts` lines 226-389, `ExamScreen.tsx`, `ScriptLessonScreen.tsx`, `OnboardingScreen.tsx`). Use `Href` objects (`{ pathname: "...", params: {...} }`) or generated route types so `typedRoutes` type safety is not bypassed. This is a types-only cleanup with no runtime impact, and it helps keep route references safe during refactors.

Existing standard APIs already used well (no action needed): `useSyncExternalStore`, `useWindowDimensions`, `FlatList` (in dictionary, sheets, and `ReadingGlossarySheet`), `Alert.alert` for confirmations, `SafeAreaView`/`useSafeAreaInsets`, `Animated` via Reanimated, `expo-blur` in `FeedbackPromptBanner`, `expo-screen-capture` in `useScreenshotFeedbackTrigger`, `expo-sensors` in `useShakeFeedbackTrigger`, `expo-web-browser` in `openExternalUrl`, `expo-file-system` in `audio.ts` and `feedbackStorage.ts`. `expo-image` is not installed and is unnecessary for the four static assets (splash, logo, icons).

## 4. Intentionally Do Not Merge

- **`LevelUpModal` vs. the `BottomSheet` family.** `LevelUpModal.tsx` is a full-screen celebration with confetti, spinning SVG rays, three staggered haptics, and custom animations. A shared `BottomSheet` would only share backdrop and a few tokens while adding many `if (celebration)` props. Share theme tokens/handle styles only.
- **`FeedbackSheetModal` vs. standard bottom sheets.** `FeedbackSheetModal.tsx` (470 LOC) is a keyboard-aware form sheet with `animationType="slide"`, `useKeyboardHeight({ insideModal: true })`, `rootRef`/`containerRef`, `Switch`, text inputs, and a confirmation flow. Only align backdrop/handle styles; do not force it into generic `BottomSheet`.
- **`WordDetailModal` and `LetterDetailModal` interiors.** Both are large detail modals (467 and 529 LOC) with their own hero, audio state, scroll sections, and actions (conjugations, examples, relation chips, speaking studio vs. family chips, letterforms, bookmark). Their shell overlaps, but their contents diverge too much. They can use the `BottomSheet` shell and `SheetHeader`; do not merge their detail content.
- **`LearnPathPhaseSection` and `LearnPathScriptPhase` as one component.** They mirror each other visually, but their data models and rules differ (script gate, placement exam, `ScriptLessonStatusItem` vs. `LessonWithProgress`, chapter stories, and chapter exams). Share rail and row primitives only (2.8); do not create a single component with `isScript` branches.
- **`ReadingDetailScreen`, `SurcofoDetailScreen`, and `ChapterStoryScreen` as one screen.** They share the top bar and scroll shell, but serve different functional roles: a story reader with audio sequence, bookmarks, and glossary; a static grammar reference with tables and subsections; a three-phase chapter story with comprehension questions. Share `ScreenTopBar`, `EmptyStateView`, and `WordListRow`; do not merge the screens.
- **`DualScriptText` and `MixedScriptText`.** `DualScriptText` displays a Serto/Latin pair with modes (`dual`, `serto_only`, `latin_only`), while `MixedScriptText` safely renders Dutch prose containing inline Syriac runs. Different inputs and goals; merging them would make Serto typography invariants (AGENTS.md section 3) fragile.
- **`SertoTileBuilder` and `SentenceWordBuilder`.** They already share `BuilderKeycap`/`BuilderBackspaceButton` (`ExerciseBuilderPrimitives.tsx`); their builder logic (word tiles vs. sentence chunks with distinct LTR/RTL flow) is fundamentally different. Do not merge.
- **`useMicPermission` and `useKeyboardHeight`.** These hooks are intentionally custom: `useMicPermission` handles re-checking after returning from OS settings via `AppState`, which `expo-audio` does not provide out of the box; `useKeyboardHeight` handles Android edge-to-edge overlap and split-screen via `Keyboard.metrics()`. Do not replace them with `KeyboardAvoidingView` or raw permission calls.
- **`LessonStageView` and `ExamScreen` as one stage.** Exams have anti-cheat behavior (no feedback, `selectable={false}`, timer, extra distractors, `keepKeyboardOpen`, proctoring). Share only `WordQuizStimulus` and `AnswerOptionCard`/color helper (2.4); do not merge the stages.
- **Full merge of `useLessonController` with Review/Exam controllers.** Lesson has intro, speaking, sentence-build, and retry steps writing via `persistLessonStepAttempt`; review has script steps, `firstTry` accuracy, and its own retry cap; exam has proctoring and session persistence. Share only generic answer state (2.4) and exam session mechanics (2.5).
- **Hero CTAs in `ReviewLobbyScreen`/`DashboardHeroCard` vs. `SuryoyeButton`.** Hero CTAs sit on solid accent surfaces and use inverted ink (with existing `contrast-allow: white-pill` exceptions) and a different pill layout. `SuryoyeButton` does not yet support that inverted combination; do not force them into the default variant without checking contrast tokens.

## 5. Priority Matrix

| Item | Impact | Effort | Risk | Status |
|---|---|---|---|---|
| Shared `BottomSheet` + `SheetHeader` + `SheetOptionRow`/`SheetActionRow` (2.1) | High | Medium | Medium | Done (`6644f1c`) |
| `WritingTrainerScreen` for `WordWritingScreen` + `LetterWritingScreen` (2.2) | High | Medium | Low to medium | Done (`6644f1c`) |
| `LearningPathActionSheet` for `ChapterActionModal` + `ScriptLessonActionModal` (2.3) | Medium | Low | Low | Done (`6644f1c`) |
| Share quiz stimulus and answer state (2.4) | High | Medium to high | Medium | Done (`WordQuizStimulus`, `ScriptOptionGrid`, `answerOptionVisualState`, `quizPromptLabels`, `useQuizStepState`, `BaseQuizSession` progress, `buildPrimaryWordWriteTarget`; migrated Lesson, Exam presentation-only, Review, Alphabet, StoryComprehensionView, SpeakShadowStep/ScriptSpeakStage; unit & final-card regression tests) |
| Share exam session and exam chrome (2.5) | High | High | High (anti-cheat) | Done (`examSessionRestore`, `useExamSession`, `useExamGestureLock`, hardened `useExamProctoring`, `ExamTopBar` on `Pill` + Strike pill, `ExamWarningBanner`, `ExamShieldOverlay`, `ExamGateView`, `PillarScoreCard`, `ExamReportLayout`, `ScriptQuizStage`; migrated `ExamScreen`, `ExamReportView`, `ScriptExamScreen`, `ScriptLessonScreen`; iOS swipe-back & deep-link parity; unit & screen tests) |
| Speaking stages: `SilentCheckOptions`/`ShadowSpeakStage` (2.6) | Medium | Medium | Medium | Done (`SilentCheckOptions`, `ShadowSpeakStage`, Option 2 compact header in `SpeakShadowStep`, `ScriptSpeakStage` migration, single-haptic unmute fix, `ShadowWebFallback` `SuryoyeButton`, `ShadowRecorderControl` default hint + wrap, `SpeakingStudioCard` dark-mode divider + wrap; `SilentCheckOptions.test.tsx`, `ShadowWebFallback.test.tsx`, `ShadowSpeakStage.test.tsx`, updated `SpeakShadowStep.test.tsx` & `ScriptSpeakStage.test.tsx`) |
| Summary primitives: `SuryoyeButton`, `SummaryStatTile`, `ResultHero`, `SmoothProgressBar` (2.7) | High | Medium | Low to medium | Done (`SuryoyeButton` + `saffron`, `SmoothProgressBar` + `fullWidth`, `ResultHero`, `SummaryStatTile`, 7 summary/report/gate views + 6 safe CTA views migrated; `ScriptExamScreen` deferred to 2.5, hero CTAs excluded per Section 4) |
| Learning-path rail `PathRailNode`/`PathRow` (2.8) | Medium | Medium | Medium | Done (`PathRailNode`, `PathStopRow`, `PathRow`; migrated `LearnPathChapterNode`, `ChapterStoryPathRow`, `LearnPathPhaseSection`, `LearnPathScriptPhase`; dark-mode `theme.olive` & remediation parity fixes; `PathRailNode.test.tsx`, `PathRow.test.tsx`) |
| `ReadingLibraryScreen` redirect/reuse `NaslagSectionTabs` (2.9) | Low | Low | Low to medium (deep links/back stack) | Done (`19610b5` + Commit 2 hardening: `/reading` `<Redirect>`, `+native-intent.tsx`, `DictionaryScreen` param sync, `insideTabBar` cleanup, `searchQuery` reset, `canGoBack()` fallbacks) |
| Inline JSX: `ScreenTopBar`, `EmptyStateView` (2.10) | High | Low | Low | Done (all detail top bars and empty/fallback states migrated; `ScriptExamScreen` intentionally kept under 2.5 high-risk) |
| Inline JSX: `SearchField`, `AudioIconButton`, `WordListRow`, `Pill` (2.10) | High | Low to medium | Low | Done (`SearchField`, `AudioIconButton`, `WordListRow`, `Pill` + tests; `ExamScreen`/`ScriptExamScreen` `timerPill` deferred to 2.5) |
| `SegmentedControl` and `WordListRow` (2.10) | Medium | Medium | Low to medium | Done (`WordListRow` completed in prior 2.10 batch; `SegmentedControl` + tests + 7 callers migrated; `ExerciseSummaryHeader` excluded) |
| Extend haptics via `hapticsUtils` (3.4, 2.10) | Low to medium | Low | Low | Done (0 direct imports outside `hapticsUtils.ts`; 90 files migrated; enforced by `check:arch`) |
| `useShadowRecorder` on audio events (3.1) | Medium | Low to medium | Low to medium | Done (`useShadowRecorder.ts`, `shadowPrompt.ts`, 4 callers cleaned up, `useShadowRecorder.test.ts`, `shadowPrompt.test.ts`) |
| `useAudioSequencePlayer`: reuse `useAudioPlaybackState()` (3.2) | Low | Low | Low | Done (`975d8d5`; live button feedback follow-up completed for `WritingTrainerScreen`, `WritingExerciseStep`, `VerbConjugationModal`, `StruggleWordsCard`) |
| Type `engine/audio.ts` with `AudioPlayer`/`AudioStatus` (3.3) | Low | Low | Low to medium | Done (`audio.ts` SDK 58 types + `stopOwned`/settlement API, `jest.setup.ts`, `audioPlaybackManager.test.ts`) |
| `AudioPlaylist` replacing `useAudioSequencePlayer` (3.2) | Medium to high | High | High (SDK 58 blockers verified) | Won't migrate (hardened `useAudioSequencePlayer` + `audioSequenceModel` + callers) |
| `useKeyboardHeight` lift style/container (3.5) | Low | Low | Low | Done (`keyboardLiftStyle` returned from `useKeyboardHeight`; adopted in `LessonScreen`, `ReviewSessionScreen`, `ExamScreen`; `useKeyboardHeight.test.ts`) |
| mm:ss formatter and typed route casts (3.6) | Low | Low | Low | Done (`engine/timeFormat.ts` + `timeFormat.test.ts`; all 67 `as any` route casts removed across 15 files; 0 `\bas any\b` in `mobile/src/`) |

Recommended next order: finish adopting `ScreenTopBar` and `EmptyStateView` on the remaining detail screens (2.10), then tackle the remaining low-risk inline primitives (`SearchField`, `AudioIconButton`, `WordListRow`, `Pill`, `SuryoyeButton`/summary primitives in 2.7) and `hapticsUtils` cleanup (3.4); only after that move to 2.4, 2.5, and 2.6. Run targeted unit tests for touched logic during work, run `npm run typecheck` once at the end of a code task, and let CI (`ci.yml`) enforce `check:arch`, lint, formatting, and the full test suite. For modal and exam changes, explicitly verify Android (edge-to-edge, hardware back, split-screen) and iOS (keyboard events and safe areas).
