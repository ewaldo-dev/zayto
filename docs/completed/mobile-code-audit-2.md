# Shared UI Components Audit: Zayto Mobile (Round 2)

**Status:** Done (archived 2026-12-29). All Priority Matrix items are completed. One manual check is
still open: keyboard and safe-area behavior of `BottomDock` (3.10) on a device. Follow-up UI cleanup
continues in [mobile-code-audit-3.md](../mobile-code-audit-3.md).

Date: 2026-12-26 (second research round)
Scope: Shared UI components in `mobile/src/` (React Native / Expo). Read-only audit. No application
code was changed.
Baseline: `docs/completed/mobile-code-audit.md` items are treated as completed and are not re-audited.

## 1. Summary

### Design philosophy (anti-snowflake)

- Light visual unification is explicitly desired. Do not protect 1-2px differences in font size,
  radius, padding, or subtle tints between Naslag, Exam, Les, Alfabet, Review, and Woordenboek.
- Standardize by removing visual exceptions, not by adding props. New shared components target a
  small API (<= 6 props, ideally 3-5).
- Only real domain or risk boundaries stay separate: `ExamTopBar` (timer, strike pill, proctoring)
  stays separate from `SessionTopBar`; feature business or repository logic stays outside
  `mobile/src/components/suryoye-ui/`.
- Serto typography invariants stay untouched (`DualScriptText`, `MixedScriptText`, `padSertoText`,
  `SERTO_FONT_SCALE`, `SERTO_LINE_HEIGHT_SCALE`).

### Existing shared UI inventory (verified)

| Layer | Exports |
|---|---|
| `mobile/src/components/suryoye-ui/` (pure UI barrel via `@suryoye-ui`) | `SuryoyeButton`, `Pill`, `AudioIconButton`, `PressableScale`, `BottomSheet`, `OptionSheet`, `SheetHeader`, `SheetRows` (`SheetOptionRow`, `SheetActionRow`), `ScreenTopBar`, `SearchField`, `SegmentedControl`, `SmoothProgressBar`, `GoalProgressCard`, `CircularProgressRing`, `SummaryStatTile`, `ResultHero`, `ResultSummaryLayout`, `EmptyStateView`, `NoticeBox`, `SectionHeader`, `SessionTopBar`, `ScrollOverflowHint`, `WordListRow`, `LevelBadge`, `OpenSettingsButton`, `KeyboardScrollSpacer`, `SurfaceCard` |
| `mobile/src/components/shell/` (app shell: navigation and global overlays) | `AdaptiveTabBar`, `AdaptiveTabItem`, `AudioErrorBanner`, `LevelUpModal`, `XpGainToast` |
| `mobile/src/components/errors/` (isolated error UI) | `AppErrorView`, `RootErrorBoundary` |
| `mobile/src/components/audio/` | `BoundAudioIconButton` |
| `mobile/src/components/exercises/` | `ExerciseBuilderPrimitives`, `PhoneticTypeInput`, `SentenceWordBuilder`, `SertoTileBuilder`, `ShadowComparePanel`, `ShadowRecorderControl`, `ShadowSpeakStage`, `ShadowWebFallback`, `SilentCheckOptions`, `SpeakShadowStep`, `SpeakingQueueBanner`, `SpeakingStudioCard` |
| `mobile/src/components/typography/` | `DualScriptText`, `MixedScriptText` |
| `mobile/src/features/quiz/components/` | `AudioPromptCard`, `QuizFeedbackDock`, `QuizOptionList`, `ScriptOptionGrid`, `ScriptQuizStage`, `WordQuizStimulus`; models `answerOptionVisualState`, `quizPromptLabels` |
| Feature-shared components | `SettingsTopBar`/`SettingsSection`/`SettingsRow`, `ExamTopBar`/`ExamReportLayout`/`ExamWarningBanner`/`ExamShieldOverlay`/`ExamGateView`/`PillarScoreCard`, `PathRailNode`/`PathRow`/`LearningPathActionSheet`, `WritingTrainerScreen`/`WritingActionBar`, `AlphabetExampleRow`, `AlphabetPracticeSummary`, `ExerciseSummaryHeader`, `ReadingAudioBar`, `ReadingPaginationBar`, `StorySentenceCard`, `DictionaryWordRow`, `ReviewLobbyStatusCards`, `ReviewEmptyStateCard` |

Adoption verified by import grep:

| Primitive | Files importing it | Status |
|---|---|---|
| `ScreenTopBar` | 7 | All detail screens plus `SettingsTopBar`; `ReadingDetailScreen`, `SurcofoDetailScreen`, `ReadingExercisesScreen`, `WritingTrainerScreen`, `AlphabetHubScreen`, and `ChapterStoryScreen` all use it |
| `EmptyStateView` | 12 | All full-screen fallbacks; inline empty states are not migrated yet (2.4) |
| `SearchField` | 4 | `AlphabetHubScreen`, `DictionaryHeader`, `ReadingGlossarySheet`, `ReferenceLibraryPane` |
| `SegmentedControl` | 6 | `AlphabetHubScreen`, `AlphabetModeBar`, `AlphabetPickerModal`, `NaslagSectionTabs`, `ReadingGlossarySheet`, `ReadingStoryControls` |
| `BottomSheet` / `SheetHeader` | 13 / 13 | All 13 sheet-style modals, including `FeedbackSheetModal` (`FeedbackSheetModal.tsx:232-267`); `SheetOptionRow` / `SheetActionRow` in 4 sheets |
| `SuryoyeButton` | 29 | Summary, gate, detail, and writing flows (remaining CTAs in 2.2) |
| `Pill` | 19 | `DictionaryHeader`, `WordDetailModal`, `StruggleWordsCard`, `SpeakingStudioCard`, `StoryComprehensionView`, `SheetHeader`, etc. (remaining chips and badges in 2.1) |
| `AudioIconButton` / `BoundAudioIconButton` | 5 / 5 | Sheet rows, cards, writing; circular audio controls in 2.3 are still hand-rolled |
| `WordListRow` / `SummaryStatTile` / `ResultHero` / `SmoothProgressBar` | 4 / 4 / 9 / 9 | Sheets, summaries, reports, session bars |

### Top 3 Quick Wins

1. **Finish `Pill` adoption in three batches (2.1a-c).** About 30 interactive chip buttons and 15+
   static badges duplicate `Pill`; add three solid semantic tones for writing score badges and
   migrate. Highest maintenance payoff at the lowest risk.
2. **Fix one `AudioIconButton` size and tone scale and migrate every circular audio control (2.3).**
   Nine call sites (`LetterCard`, `StorySentenceCard`, `QuizFeedbackDock`, `SertoTileBuilder`,
   `StudyTableCard`, `ScriptIntroCardView`, `WordOfTheDayCard`, plus `LessonIntroCard` and
   `AudioPromptCard` through `AudioPlaybackControls`) become one component family.
3. **Reading cleanup: `ExerciseEvalButtons` + `ExerciseAnswerBlock` (3.7, 3.8).** These two
   consolidations alone move `GroupedGrammarCard.tsx` (522 LOC) and `ExerciseFocusView.tsx` (503
   LOC) back under the ADR-012 review ceiling while removing duplicated answer and eval markup.

## 2. Missed Reuse of Existing Shared Components

### 2.1 `Pill`: hand-rolled chips, badges, and score pills (3 batches) [COMPLETED]

**Existing primitive:** `mobile/src/components/suryoye-ui/Pill.tsx` (257 LOC). Supports static,
interactive button, and switch pills; tones `primary`, `olive`, `gold`, `terracotta`, `error`,
`neutral`, `elevated`, `solidPrimary`, `solidTranslucent`; sizes `xs`, `sm`, `md`; `bordered`,
`leadingIcon`, `trailingIcon`, `uppercase`, `numberOfLines`, `selected` / `checked`, `disabled`,
`hitSlop`, and `haptic` defaulting to false. `DictionaryHeader.tsx:104-115` already uses `Pill` for
the active filter chip while suggestion chips at `DictionaryHeader.tsx:123-159` remain hand-rolled.

**Pill additions for 2.1c:** three solid semantic tones in `PillTone` (`solidSuccess`,
`solidTerracotta`, `solidError`) mapping directly to existing WCAG tokens (`theme.success` /
`theme.onSuccess`, `theme.terracotta` / `theme.onTerracotta`, `theme.error` / `theme.onError`). No
new props.

**Fixed guardrail for every Pill migration:**

- Horizontal or wrapped chip rows with `gap < 16` must use vertical-only `PILL_ROW_HIT_SLOP`
  (`{ top: 4, bottom: 4, left: 0, right: 0 }`) and keep the row or wrap gap at least 8. Normalize
  smaller gaps to 8 first. Interactive `sm` pills have a 36pt minHeight, so 4pt top and bottom
  hitSlop gives a 44pt vertical target without overlapping neighbors. A single-row horizontal
  ScrollView that never wraps may keep the full vertical hit margin with left and right 0.
- Use `Pill`'s default `hitSlop` (sm: 10 vertical, 8 horizontal; md: 8) only for standalone chips or
  rows with `gap >= 16`.
- Keep `haptic={false}` (Pill default) wherever the handler already calls
  `triggerSelectionHaptic()`.
- Normalize on `src` sizes: `sm` (padding 10/4, font 11.5) for compact chips, `md` (padding 12/6,
  font 12.5) for filter/action chips. Padding 5/7 and font 11/12/12.5 variants are accidental drift.

#### 2.1a Reading & Story (interactive chips) [COMPLETED]

Completed using shared `PILL_ROW_HIT_SLOP` (`{ top: 4, bottom: 4, left: 0, right: 0 }`) exported
from `Pill.tsx` for horizontal rows with `gap >= 8`. Two additional call sites found during
migration were included: `ReadingSentenceBlock.tsx` (`Vertaling / Verberg NL` sibling) and
`ReadingAudioBar.tsx` (`0.75x / 1.0x` `speedBtn`). `ReadingParagraphCard.tsx` uses
`tone="solidPrimary"` with `theme.onPrimary` icon color while playing. `StorySentenceCard.tsx`
`Toon / Verberg NL` was unified to `Pill tone="neutral" bordered`.

| File (LOC) | Lines (styles) | Current chip group | Target |
|---|---|---|---|
| `features/reading/components/ReadingSentenceBlock.tsx` (252) | 154-179 (227-238) | `Latijn / Verberg Latijn` pill with Languages icon, `hitSlop={6}`, selected `primarySoft` | `Pill` `size="sm"`, `tone="primary"` / `"neutral"`, `leadingIcon`, vertical-only `hitSlop` |
| `features/reading/components/ReadingParagraphCard.tsx` (180) | 78-126 (170-179) | `Luister / Pauzeer / Hervat` audio chip + `Woorden (N)` glossary chip | `Pill` `size="sm"`; audio chip `tone="primary"` when playing; vertical-only `hitSlop` |
| `features/reading/components/OpenQuestionCard.tsx` (384) | 126-213 (336-345) | `Vraag in NL`, `Bekijk in verhaal (deel N)`, `Achtergrond`, `Toon antwoord` chips | `Pill` `size="sm"`, `leadingIcon`, `selected`; vertical-only `hitSlop` |
| `features/reading/components/GroupedGrammarCard.tsx` (522) | 165-189, 272-317 (420-429, 468-477) | Grammar term chip (`HelpCircle + term`) + `Toon antwoord` / `Deel N` chips | `Pill` `size="sm"`, `leadingIcon`, `tone="primary"` active |
| `features/reading/components/ExerciseFocusView.tsx` (503) | 165-178 (432-442) | `Bekijk in verhaal (deel N)` hint chip | `Pill` `size="sm"` `tone="primary"` `leadingIcon` |
| `features/reading/components/ExerciseSummaryHeader.tsx` (336) | 162-267 (326-335) | Focus/list, script mode, NL on/off, filter chips | `Pill` `size="sm"`, `tone="primary"` / `"elevated"`, `leadingIcon`; vertical-only `hitSlop` |
| `features/reading/ReadingDetailScreen.tsx` (366) | 96-128 (310-319) | Glossary count chip (`primary`) + `Oefenen` chip (`elevated`) in `ScreenTopBar` right | `Pill` `size="sm"` `leadingIcon`; keep `right` slot |
| `features/reading/ReadingExercisesScreen.tsx` (370) | 179-194 (327-336) | `Verhaal` chip in `ScreenTopBar` right | `Pill` `size="sm"` `tone="elevated"` `leadingIcon` |
| `features/chapter-story/components/StoryReadingView.tsx` (443) | 55-120 (344-360) | Script mode chips (solid primary active) + `Toon/Verberg alle NL` chip | `Pill` `size="sm"`; active `tone="solidPrimary"` or `"primary"`; `leadingIcon` |
| `features/chapter-story/components/StorySentenceCard.tsx` (413) | 215-290 (376-400) | `Woorden (N)`, `Hulp`, `Toon/Verberg NL` chips | `Pill` `size="sm"`, `leadingIcon`, `tone` by state; vertical-only `hitSlop` |
| `features/chapter-story/components/StoryComprehensionView.tsx` (319) | 139-154 (250-262) | `Terug naar verhaal` chip with two icons | `Pill` `size="sm"` `tone="elevated"`; keep one `leadingIcon` |
| `features/chapter-story/components/StoryWordGlossModal.tsx` (263) | 87-97 (212-220) | `Beluister` audio pill (Volume2 + text) | `Pill` `size="md"` `tone="primary"` `leadingIcon={<Volume2 />}`; keep haptic in handler |

#### 2.1b Dictionary, Surcofo, Alphabet & Writing (interactive chips; plus Settings/Feedback) [COMPLETED]

Completed across 12 files. Additional interactive sites migrated: `AlphabetHubScreen` sort chip,
`LetterDetailModal` family selector chips, and `JoiningHeroPodium` Basis reset.
`LetterPronunciationSection` vowel bridge and `WordDetailModal` conjugation action use
`SuryoyeButton` instead of Pill. `LetterSpeakStudioCard` twin footer, `WordDetailPracticeBar`,
`WordDetailChipSection`, `WritingExerciseStep` inline hint, and `ExerciseEvalRow` stay custom or
belong to another batch. Interactive `sm` pills render at 36pt minHeight and reach a 44pt intended
vertical target with 4pt hitSlop; no compact-chip exception is needed. Disabled interactive pills
use explicit WCAG theme tokens (`disabledSurface`, `disabledText`, `border`) with a constant 1px
border to avoid layout shift, and `disabled && selected` uses `borderStrong` and `textSecondary`
so the selected category stays distinguishable while submitting. Single-row horizontal ScrollViews
reuse `PILL_SCROLL_ROW_HIT_SLOP` (`{ top: 10, bottom: 10, left: 0, right: 0 }`).

| File (LOC) | Lines (styles) | Current chip group | Target |
|---|---|---|---|
| `features/dictionary/components/DictionaryHeader.tsx` (240) | 123-159 (230-239) | Recent search + example suggestion chips (same file already uses `Pill` at 104-115) | `Pill` `size="sm"` `tone="neutral"` / `"elevated"`; handler keeps haptic |
| `features/dictionary/components/WordDetailModal.tsx` (431) | 150-173 (411-424) | `Terug naar <word>` back pill | `Pill` `size="sm"` `tone="neutral"` `leadingIcon={<ArrowLeft />}`; `numberOfLines={1}` |
| `features/reading/SurcofoDetailScreen.tsx` (516) | 145-170, 225-248 (366-376, 441-451) | Sub-section jump chips + abbreviation legend chips | `Pill` `size="sm"` `selected`; selected `tone="primary"` / `"solidPrimary"` |
| `features/alphabet/AlphabetHubScreen.tsx` (453) | 91-104, 203-231 (320-333, 401-413) | `Oefen letters/klinkers` solid primary top bar pill + filter chips | `Pill` `size="md"` `tone="solidPrimary"` in `ScreenTopBar` right; filter `Pill` `size="sm"` `selected` |
| `features/alphabet/components/ScriptLessonBriefingView.tsx` (315) | 137-156 (283-295) | `Aanpassen` chip (SlidersHorizontal icon) | `Pill` `size="sm"` `tone="elevated"` `leadingIcon` |
| `features/alphabet/components/LetterPronunciationSection.tsx` (263) | 141-156 (249-258) | `Bekijk de 7 klinkers` soft button row with arrow | `Pill` `size="md"` `tone="primary"` `trailingIcon={<ArrowRight />}` (or keep SuryoyeButton secondary) |
| `features/writing/WordWritingScreen.tsx` (279) | 131-148, 152-185 (246-278) | `Toon klank` pill + word-part chips | `Pill` `size="sm"` `leadingIcon={<Eye />}`; part chips `Pill` `size="sm"` `selected` |
| `features/settings/SettingsScreen.tsx` (316) | 155-164 (300-309) | `Opnieuw` retry chip inside failed banner | `Pill` `size="sm"` `tone="error"` `bordered` `disabled={retrying}` |
| `features/feedback/components/FeedbackSheetModal.tsx` (365) | 81-107 (284-293) | Feedback category chips (`selected` solid primary, unselected surface) | `Pill` `size="md"` `tone="solidPrimary"` selected / `"neutral"` unselected; `selected`, `disabled={submitting}` |
| `components/exercises/SentenceWordBuilder.tsx` (363) | 137-152 (273-284) | `Luister als hint` soft audio pill (Volume2 + text) | `Pill` `size="md"` `tone="primary"` `leadingIcon={<Volume2 />}` |

#### 2.1c Static badges and score pills [COMPLETED]

Completed across 21 files. `Pill` gained `solidSuccess`, `solidTerracotta`, and `solidError`
(theme fill tokens with matching `on*` ink and same-fill borders when `bordered`), plus shared
`resolvePillColors()` and `PILL_ICON_SIZE` (`xs` 11, `sm` 13, `md` 15) exports imported via
`@suryoye-ui` (ADR-021). Writing score pills use the solid tones and derive their card border from the same
resolver; `StruggleWordsCard.missPill` was removed.

Additional call sites found during migration: `SentenceWordBuilder` context badge,
`WordOfTheDayCard` category, `RankHeroCard` level, `PassportStageCard` stamp, and the stage badge in
`JoiningHeroPodium`. The `Beluister` labels in `ScriptIntroCardView` and `JoiningHeroPodium` are
visual cues inside the existing `Pressable` cards, so they stay static `Pill` badges; the example
audio circle remains in 2.3. `DashboardScreen` uses `md` pills with `LevelBadge size={20}` and
`headerPills` wrapping; `LetterCard` uses a wrapping footer without truncation for the tight 360dp
three-column grid. `GroupedGrammarCard` was already migrated in 2.1a.

Not migrated: `FeedbackPromptBanner` glass capsule, `LearnPathScreen.jumpPill` CTA, audio controls
(`AudioPromptCard.slowPill`, `StudyTableCard.audioBadge`, `ScriptIntroCardView` example audio),
inverse `Hero*Cards.heroPill` labels, `ReferenceLibraryPane` circular order markers/plain meta text,
`ContrastTwinCard.twinBadge`, and `ExamTopBar.fixedPill`.

| File (LOC) | Lines (styles) | Current badge | Target |
|---|---|---|---|
| `features/dictionary/components/WordDetailMetaStrip.tsx` (142) | 60-71 (108-123) | Neutral bordered metadata pills, 11 bold | Static `Pill` `size="sm"` `tone="neutral"` `bordered` (or `xs`) |
| `features/chapter-story/components/StoryIntroView.tsx` (228) | 73-96 (201-213) | `zinnen met audio` + `Ongeveer N min` meta pills | Static `Pill` `size="sm"` `tone="neutral"` `bordered` `leadingIcon` |
| `features/alphabet/components/ScriptLessonBriefingView.tsx` (315) | 85-102 (227-236) | Round + duration meta pills | Same as above |
| `features/dashboard/DashboardScreen.tsx` (488) | 174-211 (402-419) | Streak pill (`goldSoft`/`oliveSoft`) + level pill (`LevelBadge` + `Lvl N`) | Static `Pill` `size="md"` `tone="gold"`/`"olive"`/`"elevated"` `leadingIcon`; `style`/`textStyle` for 13px label |
| `features/alphabet/components/LetterDetailModal.tsx` (425) | 212-244 (392-405) | Form-count badge (terracotta/olive) + `Hard en zacht paar` badge (`goldSoft`, `textPrimary`) | Static `Pill` `size="sm"` `tone="terracotta"`/`"olive"`/`"gold"` |
| `features/alphabet/components/LetterCard.tsx` (245) | 136-160 (236-244) | 10px `2 vormen` / `4 vormen` pill | Static `Pill` `size="xs"` `tone="terracotta"`/`"neutral"` |
| `features/dictionary/components/WordDetailExamplesCard.tsx` (390) | 184-197 (326-339) | `Uitdrukking` tag, 10 bold, bordered | Static `Pill` `size="xs"` `tone="neutral"` `bordered` |
| `features/reading/components/GroupedGrammarCard.tsx` (522) | 137-143 (396-405) | `Grammatica` task badge, uppercase 11 | Static `Pill` `size="sm"` `tone="primary"` `uppercase` |
| `features/dashboard/components/CourseProgressStrip.tsx` (289) | 142-145 (252-260) | `Toets klaar` / `N toetsen` badge | Static `Pill` `size="xs"` `tone="primary"` |
| `features/review/components/ReviewEmptyStateCard.tsx` (292) | 100-113 (226-238) | Skill pillar chips (`icon + label`) | Static `Pill` `size="sm"` `tone="neutral"` `bordered` `leadingIcon` |
| `features/alphabet/components/ScriptIntroCardView.tsx` (356) | 107-112, 210-214 (248-259, 349-355) | `Beluister` badge + example audio indicator | Text badge: static `Pill` `size="sm"` `tone="primary"` `leadingIcon`; icon-only circle via non-interactive `AudioIconButton` (2.3) |
| `features/alphabet/components/JoiningHeroPodium.tsx` (335) | 127-132 (263-274) | `Beluister` static pill | Static `Pill` `size="sm"` `tone="primary"` `leadingIcon` |
| `features/alphabet/components/JoiningFormsSection.tsx` (232), `InteractiveJoiningPicker.tsx` (193) | 35-38 (121-132), 68 (150-158) | `Rechts naar links` RTL pill | Static `Pill` `size="sm"` `tone="primary"` `leadingIcon={<MoveLeft />}` |
| `features/settings/components/LicenseAccordionCard.tsx` (220) | 51-61 | License label badge | Static `Pill` `size="sm"` `tone="neutral"` `bordered` |
| `features/writing/components/WritingFeedbackStrip.tsx` (113) | 63-67 (99-107) | Solid score badge (`success`/`terracotta`/`error` + `on*` ink) | Static `Pill` `size="sm"` `tone="solidSuccess"` / `"solidTerracotta"` / `"solidError"` |
| `features/writing/components/WritingExerciseStep.tsx` (387) | 210-214 (343-351) | Solid score pill in retry banner | Same as above (`size="sm"`) |

**Similarities vs. real differences**

- Shared: rounded `999` capsules, 1px border, bold label, optional 11-16px leading icon, selected or
  active state of `primarySoft` + `primary` border (or solid primary).
- Accidental drift: padding (9-14 / 4-8), font size (10-13), icon size, border width 1 vs 1.5
  (`ShadowRecorderControl`), and the `StruggleWordsCard.missPill` override that resets the Pill
  radius to 8 (`StruggleWordsCard.tsx:141`). Remove that override during 2.1c.
- Intentional exceptions now removed by this audit: solid semantic score badges are covered by new
  `Pill` tones; terracotta/olive tints on audio pills are dropped to the standard tone scale in 2.3.

**Risks and edge cases**

- 320dp wrapping: `Pill` label has `flexShrink: 1`; verify horizontal chip rows and long labels
  (`ExerciseSummaryHeader` controls, `SurcofoDetailScreen` jump bar, `ReadingDetailScreen` header
  chips). Do not add `numberOfLines={1}` to variable labels; only the back pill keeps truncation.
- Hit target overlaps (fixed guardrail above): vertical-only hitSlop for rows with `gap >= 8` and
  `gap < 16`.
- Pill tones use `surface` (`neutral`) and `surfaceElevated` (`elevated`); chips that currently use
  `textPrimary` on `surfaceElevated` need `textStyle` override or accept `textSecondary` (visual
  unification).
- Static pills do not wrap in a Pressable; interactive pills add pressed opacity 0.8 and
  `accessibilityState` (`selected` / `checked`), an accessibility improvement over most current chips.

### 2.2 `SuryoyeButton`: remaining hand-rolled CTA buttons [COMPLETED]

Completed across `DictionaryListChrome` (via `EmptyStateView variant="inline"`),
`ReadingPaginationBar` (also replaced inline progress bar with `SmoothProgressBar`), and
`StoryReadingView` (`playAllBtn` stays custom with `minHeight: 48` and `alignItems: "stretch"`).
`ScriptLessonBriefingView` and `ExerciseSummaryHeader` were already migrated on this branch.
Additional uncatalogued CTA sites migrated in the same pass: `PhoneticTypeInput` (`Controleer`),
`ExerciseFocusView` (`Toon/Verberg antwoord`, `Vorige`, `Volgende`; brings the file under 400 LOC),
and `WritingActionBar` (`Wis`).

**Change from round 1:** `AlphabetPracticeScreen` `Luister` / `0.75x` controls are removed from this
section. They are not 48px main CTAs; they belong to `AudioPlaybackControls` (3.9).

**Existing primitive:** `SuryoyeButton.tsx` (198 LOC). Variants `primary`, `secondary`, `growth`,
`saffron`, `terracotta`, `ghost`; 48px minimum height, 14px radius, PressableScale feedback,
`icon` / `trailingIcon`, explicit disabled tokens, `accessibilityState`, opt-in haptic.

| File (LOC) | Lines (styles) | Hand-rolled CTA | Proposal |
|---|---|---|---|
| `features/alphabet/components/ScriptLessonBriefingView.tsx` (315) | 160-172 (304-314) | `Start les` primary dock CTA | `SuryoyeButton` `primary`, `trailingIcon={<ArrowRight />}`, full width |
| `features/chapter-story/components/StoryReadingView.tsx` (443) | 251-264, 266-288, 291-306, 308-323 (411-442) | `Vragen`, `Opnieuw`, `Terug naar vragen`, `Terug naar leerpad` | `SuryoyeButton` `primary` / `secondary` with icons; compact `style`/`labelStyle` only if dock height matters |
| `features/reading/components/ExerciseSummaryHeader.tsx` (336) | 97-110 (292-304) | `Ga verder waar je was` primary with Play icon | `SuryoyeButton` `primary`, `haptic="selection"`, `icon={<Play />}` |
| `features/reading/components/ReadingPaginationBar.tsx` (175) | 55-113 (147-174) | `Vorige` + `Volgende` / `Naar oefeningen` with opacity disabled | `SuryoyeButton` `secondary` / `primary`; explicit disabled tokens; keep `flex` ratios |
| `features/dictionary/components/DictionaryListChrome.tsx` (209) | 119-129 (196-208) | `Opnieuw tonen` compact primary reset | `SuryoyeButton` `primary` `icon={<RotateCcw />}` with compact style |

**Same proposal notes:** keep haptics in handlers where they already exist (`haptic="none"`); use
`labelStyle` only where a 12.5-13.5px compact label is intentional; watch dock heights at 320dp and
large font scales. `ReviewDueHeroCard` and `DashboardHeroCard` hero CTAs remain intentionally custom
per prior audit Section 4.

### 2.3 `AudioIconButton`: fixed size and tone scale for circular audio controls [COMPLETED]

Completed across all 9 call sites (`LetterCard`, `StorySentenceCard`, `QuizFeedbackDock`,
`SertoTileBuilder`, `StudyTableCard`, `ScriptIntroCardView`, `WordOfTheDayCard`, `AudioPromptCard`,
and `LessonIntroCard`). Added `xl` (48) and `hero` (64) sizes, `solid` variant (`olive`/`onOlive` when
playing), `playingIcon="pause"` with default `"Pauzeer audio"` label, `paused?: boolean` prop
(`primarySoft` + `primary` border + `Play` icon + `"Hervat audio"` default label), explicit WCAG
disabled tokens (`disabledSurface`/`disabledText`/`border`) with `playing > disabled > paused > idle`
precedence, and `iconColor`-driven `ActivityIndicator`. Fixed the duplicate impact haptic in
`WordOfTheDayCard` and kept single-owner pause/resume haptics on `StorySentenceCard`.

**Existing primitive:** `AudioIconButton.tsx` (157 LOC). Sizes currently `sm` 28/14, `md` 34/16,
`lg` 38/18 (`AudioIconButton.tsx:35-39`), hitSlop 8/6/4; variants `soft`, `surface`, `elevated`;
states `playing`, `loading`; `playingIcon` `"stop" | "volume"`; `stopPropagation`, `haptic`,
`disabled`, `hitSlop`. Non-interactive indicator mode when `onPress` is omitted.

**Proposal: one fixed scale, no per-screen sizes or tints**

| Size | Box / icon / stop | Use |
|---|---|---|
| `sm` | 28 / 14 / 11 | grid tiles, table cells, example rows (existing) |
| `md` | 34 / 16 / 13 | sentence cards, examples, sheet rows (existing) |
| `lg` | 38 / 18 / 14 | feedback docks, builders, writing headers (existing) |
| `xl` | 48 / 22 / 17 | dashboard spotlight (new) |
| `hero` | 64 / 28 / 22 | quiz/lesson listen hero (new; normalizes 60 and 78) |

| Variant (tone) | Idle | Playing | Use |
|---|---|---|---|
| `soft` (default) | `primarySoft` bg, `primaryText` icon | `primary` bg, `onPrimary` icon | rows, tiles, builders, feedback docks |
| `surface` / `elevated` | `surface` / `surfaceElevated` bg + border | `primary` bg, `onPrimary` icon | existing callers |
| `solid` | `primary` bg, `onPrimary` icon | `olive` bg, `onOlive` icon | hero listen, spotlight |

- Add one prop: `paused?: boolean` (renders `Play` icon on `primarySoft` with `primary` border,
  default label "Hervat audio"). `playing` keeps the stop/volume semantics.
- Drop per-screen tints: olive example-word playing (`LetterCard`), terracotta solid
  (`WordOfTheDayCard`), and olive indicator (`ScriptIntroCardView`) move to `soft` or `solid`.

| Call site (LOC) | Current lines (styles) | Current control | Target |
|---|---|---|---|
| `features/alphabet/components/LetterCard.tsx` (245) | 103-120 (194-201; tone math 70-79) | 26px circle; olive playing / oliveSoft example / primarySoft; Volume2 13; spinner; stopPropagation; hitSlop 8 | `AudioIconButton` `size="sm"` `variant="soft"` `stopPropagation` `hitSlop={8}` `playing={isPlaying}` `loading={isLoading}`; playing becomes stop icon |
| `features/chapter-story/components/StorySentenceCard.tsx` (413) | 78-111 (329-335) | 32px circle; idle Volume2, playing Pause, paused Play + border, loading spinner | `AudioIconButton` `size="md"` `variant="soft"` `playing` / `loading` / `paused`; 32 -> 34 |
| `features/quiz/components/QuizFeedbackDock.tsx` (197) | 106-122 (177-183) | 36px primarySoft circle, Volume2 18, hitSlop 8 | `AudioIconButton` `size="lg"` `variant="soft"` `hitSlop={8}` |
| `components/exercises/SertoTileBuilder.tsx` (304) | 101-108 (224-230) | 40px primarySoft circle, Volume2 18, no a11y role/label, no state | `BoundAudioIconButton` `itemId={word.id}` `size="lg"` `variant="soft"` `onPress={() => suraytAudio.togglePronunciation(word.id, word.audioUrl, 1.0, word.audioAltUrl)}` `accessibilityLabel="Beluister uitspraak"`; 40 -> 38 |
| `features/reading/components/StudyTableCard.tsx` (312) | 133-136 (305-311) | 24px primarySoft circle Volume2 13 inside whole-cell pressable | Non-interactive `AudioIconButton` `size="sm"` `variant="soft"` `playingIcon="volume"` (onPress omitted); 24 -> 28; optional if table cell density is tight |
| `features/alphabet/components/ScriptIntroCardView.tsx` (356) | 210-214 (349-355) | 34px oliveSoft circle Volume2 15 inside example pressable | Non-interactive `AudioIconButton` `size="md"` `variant="soft"` `playingIcon="volume"` (drops olive tint) |
| `features/dashboard/components/WordOfTheDayCard.tsx` (138) | 44-59 (119-125) | 48px terracotta solid circle Volume2 22, impact haptic, no label | `BoundAudioIconButton` `itemId={word.id}` `size="xl"` `variant="solid"` `haptic={false}` (keep `triggerImpactHaptic("light")` in handler) `onPress` toggles pronunciation with `audioAltUrl`; drops terracotta tint |
| `features/quiz/components/AudioPromptCard.tsx` (112) | 34-47 (67-76) | 78px primary circle Volume2 34 | `AudioPlaybackControls` hero -> `AudioIconButton` `size="hero"` `variant="solid"`; 78 -> 64 |
| `features/lesson/components/LessonIntroCard.tsx` (125) | 64-77 (108-115) | 60px primary circle Volume2 26 | `AudioPlaybackControls` hero -> `size="hero"` `variant="solid"`; 60 -> 64 |
| `features/reading/components/ReadingAudioBar.tsx` (211) | 114-132 (204-210) | 38px primary circle with Play/Pause/Loading transport + skip buttons | Keep local in the reading transport bar (Section 5); not a speaker AudioIconButton |

**Risks and edge cases**

- Playing-state icons change from Pause/Volume2 to the standard stop square on toggling controls
  (`LetterCard`, `StorySentenceCard`); this matches `AudioIconButton`'s existing semantics.
- Size normalization changes: 26->28, 32->34, 40->38, 24->28, 78->64, 60->64. Verify visual balance in
  `AudioPromptCard` and `LessonIntroCard` (hero 64 is still the dominant target).
- Haptics: `AudioIconButton` defaults to no haptic; keep `WordOfTheDayCard`'s impact haptic inside
  the handler to preserve the current feel; `suraytAudio.playPronunciation` owns selection haptics.
- `solid` variant playing switches to `olive`/`onOlive`; verify contrast tokens in dark mode (both
  are existing WCAG tokens).
- `LetterCard` and `StorySentenceCard` must keep `React.memo` identity behavior and not subscribe
  parent screens to playback state; pass `playing`/`loading` props as today or use
  `BoundAudioIconButton` inside the memoized card.

### 2.4 `EmptyStateView`: add inline variant and migrate all inline empty states [COMPLETED]

Completed across all 8 audit sites plus 2 uncatalogued `ReferenceLibraryPane` inline empty states
(removing 4 dead leftover styles). Added minimal pure-static `SurfaceCard` (`tone`, `padding`,
`style`; interactive `onPress` deferred to Batch 3.2) to wrap the boxed empty states without
throwaway box styles or a temporary `boxed` prop.

**Existing primitive:** `EmptyStateView.tsx` (77 LOC), props `title?`, `message`, `actionLabel?`,
`actionVariant?`, `actionHaptic?`, `actionIcon?`, `onAction?`, `icon?`; full-screen `flex: 1`,
centered, padding 24, gap 14.

**Proposal:** add `variant?: "fullscreen" | "inline"` (default `fullscreen`). `inline` renders the
content only (centered title 16 bold, message 13.5-14 with lineHeight 20, optional `SuryoyeButton`)
without `flex: 1` or screen padding. Callers that currently show a bordered box wrap it in
`SurfaceCard` (3.2); callers already inside a card or sheet render the inline variant directly.

| File (LOC) | Lines (styles) | Current inline empty | Proposal |
|---|---|---|---|
| `features/dictionary/components/DictionaryListChrome.tsx` (209) | 104-131 (179-208) | `emptyCard` radius 16, padding 20, title + body + hand-rolled reset button | `SurfaceCard` `padding="md"` + `EmptyStateView variant="inline"` `title="Geen woorden gevonden"` + message + `onAction={canReset ? onReset : undefined}` (`SuryoyeButton` via 2.2) |
| `features/alphabet/AlphabetHubScreen.tsx` (453) | 266-276 (442-452) | `emptyBox` radius 16, padding 20, text 14 | `SurfaceCard` + `EmptyStateView variant="inline"` message |
| `features/reading/components/ExerciseFocusView.tsx` (503) | 64-77 (364-370) | `emptyBox` radius 14, padding 20, text 13.5 | `SurfaceCard` + `EmptyStateView variant="inline"` message (contributes to ADR-012 size) |
| `features/reading/ReadingExercisesScreen.tsx` (370) | 251-263 (359-369) | `emptyFilterBox` radius 14, padding 18, dynamic message | `SurfaceCard` + `EmptyStateView variant="inline"` message |
| `features/stats/components/StruggleWordsCard.tsx` (142) | 44-48 (125) | Plain `emptyText` inside its own card | `EmptyStateView variant="inline"` message only (no nested box) |
| `features/reading/components/ReadingGlossarySheet.tsx` (302) | 243-247 (293-298) | `ListEmptyComponent` centered text | `EmptyStateView variant="inline"` message |
| `features/chapter-story/components/StoryWordGlossModal.tsx` (263) | 131-133 (223-228) | Plain `emptyWordsText` in sheet | `EmptyStateView variant="inline"` message |
| `features/stats/components/PassportStageVisuals.tsx` (229) | 156-160 (224) | Plain `emptyVocabText` | `EmptyStateView variant="inline"` message |

**Risks:** inline message font height normalizes from 13-14.5 to 13.5/20; inline variant must not
set `flex: 1`; preserve `SurfaceCard` wrapping only where the current design shows a border; no
`testID` regressions; keep `EmptyStateView` action defaults (`primary`, `impact`) and pass
`actionVariant="secondary"` for `ScriptExamScreen:88-95`.

### 2.5 `QuizOptionList`: align `StoryComprehensionView` definitively [COMPLETED]

Completed: replaced the hand-rolled option cards in `StoryComprehensionView` with `QuizOptionList`
(Bold 16 + `CheckCircle2`/`XCircle` icons), added `accessibilityRole="button"`,
`accessibilityState={{ disabled, selected }}`, real `disabled={!examMode && isAnswered}` tap-blocking,
omitted hardcoded `accessibilityLabel` so React Native aggregates child `<Text>` nodes
(`labelSecondary`-safe), kept single-owner haptics in `useChapterStoryController.handleSelectAnswer`,
and applied Latin-only `lineHeight: 22` while protecting Serto `lineHeight: 38` (ADR-004). Covered by
`QuizOptionList.test.tsx` and `StoryComprehensionView.test.tsx`. `SilentCheckOptions` stays separate
to avoid prop soup (ADR-020).

**Evidence:** `StoryComprehensionView.tsx:159-188` (styles 268-278) maps Dutch options into
hand-rolled Pressables using the shared `getAnswerOptionVisualState` helper (imported line 10), but
omits the correct/wrong icons and sets its own card tokens (radius 14, border 1.5, padding 15/14,
Regular 15). `QuizOptionList.tsx` (120 LOC) renders the same list on the same helper (`43-79`, styles
`88-120`) with `CheckCircle2` / `XCircle` icons and Syriac-aware labels.

**Concrete mapping (remove `optionCard`, `optionText`, `optionsList`):**

```tsx
const optionItems: QuizOptionItem[] = current.optionsNl.map((option) => ({
  id: option,
  labelPrimary: option,
  isCorrect: option === current.correctOptionNl,
}));

<QuizOptionList
  options={optionItems}
  isAnswered={isAnswered}
  selectedOptionId={selectedOption}
  onSelect={(opt) => onSelectAnswer(current.id, opt.labelPrimary)}
/>
```

**Changes inside `QuizOptionList`:** the option Pressable (lines 48-74) currently sets neither
`accessibilityRole` nor `accessibilityState`; add `accessibilityRole="button"`,
`accessibilityLabel={opt.labelPrimary}` and
`accessibilityState={{ disabled: !examMode && isAnswered, selected: isSelected }}` while migrating.

**320dp long Dutch sentence check:** `QuizOptionList` `optionText` has `flex: 1`, `paddingRight: 8`,
no `numberOfLines`; `optionBtn` has `minHeight: 54`, `paddingVertical: 12`, `paddingHorizontal: 16`,
text `Bold 16`; the row grows for 2-3 line options while the 20px icon stays right-aligned. At 320dp
the text column is about 248px, which wraps 2-3 line Dutch sentences cleanly. Keep `alignItems:
"center"` or switch to `"flex-start"` for multi-line options; verify the longest options in
`chapterStoryModel` on device. The existing explanation feedback box (`StoryComprehensionView.tsx:190-211`)
stays below; icons plus explanation are acceptable and match Lesson/Review/Exam.

**Risks:** visual shift to Bold 16 + icons; option strings become item ids (unique per question);
`selectable={!examMode}` remains true in comprehension. This is a definitive alignment, not an
optional variation (old Section 4 entry removed).

## 3. New Shared Component Candidates (Highest Value First)

### 3.1 `SessionTopBar` for lesson, review, script lesson, and alphabet practice sessions [COMPLETED]

Completed: added `mobile/src/components/suryoye-ui/layout/SessionTopBar.tsx`, exported via
`@suryoye-ui`, and migrated `LessonScreen`, `ReviewSessionScreen`, `ScriptLessonScreen`, and
`AlphabetPracticeScreen`.

**API (6 props):**

```tsx
interface SessionTopBarProps {
  progressPct: number;
  onClose: () => void;
  closeAccessibilityLabel?: string; // default "Sessie sluiten"
  closeIcon?: "close" | "back"; // default "close"
  rightSlot?: React.ReactNode;
  statusStrip?: React.ReactNode;
}
```

- One fixed progress style: `SmoothProgressBar` with `primaryIndicator` on `borderStrong`, height 8.
  There is no per-screen fill override.
- The close button is a 44x44 `PressableScale` without its own haptic; callers keep their exit guards.
- Mute and status pills go in the wrapping `statusStrip` below the main row, so the progress bar
  keeps its width on 320dp screens.
- `ExamTopBar` stays separate (timer pill, strike pill, two-tier title).

### 3.2 `SurfaceCard` (minimal card shell) [COMPLETED]

Completed: extended `mobile/src/components/suryoye-ui/layout/SurfaceCard.tsx` with `padding="none"`
(applying `overflow: "hidden"` automatically only when `padding === "none"`, keeping iOS
`CARD_SHADOW` intact on padded cards), optional `onPress` via `PressableScale` (`activeScale={0.985}`,
`accessibilityRole="button"`, `accessibilityState={{ disabled }}`, WCAG `disabledSurface` tokens),
and safe static `accessibilityLabel` (documented for static cards without interactive children).
Adopted across confirmed 3.2 files plus 12 uncatalogued files (`SpeakingStudioCard`,
`ShadowComparePanel`, `ShadowSpeakStage`, `SpeakShadowStep`, `SpeakingQueueBanner`,
`PhoneticTypeInput`, `SentenceWordBuilder`, `SertoTileBuilder`, `WordWritingScreen`,
`WritingExerciseStep`, `OnboardingWelcomeStep`, `SurcofoDetailScreen` `legendBox`/`pagerBtn`),
enforcing `elevated` outer + `surface` inner nesting. Semantic callouts remain deferred to
`NoticeBox` (3.4).

**Proposal:** `mobile/src/components/suryoye-ui/SurfaceCard.tsx` (about 70 LOC).

```tsx
interface SurfaceCardProps {
  children: React.ReactNode;
  tone?: "elevated" | "surface"; // default "elevated"
  padding?: "sm" | "md" | "lg"; // 12 / 16 / 20, default "md"
  onPress?: () => void; // optional PressableScale with role button and standard press feedback
  style?: StyleProp<ViewStyle>;
}
```

Canonical shell: `borderRadius: 16`, `borderWidth: 1`, `backgroundColor: theme.surfaceElevated` or
`theme.surface`, `borderColor: theme.border`. Pressable cards use `PressableScale` (activeScale 0.985,
showPressTint true) plus `accessibilityRole="button"`; callers own haptics.

**Adoption inventory (exact files across requested areas):**

| Area | Adopters (styles lines, JSX lines) |
|---|---|
| Naslag / Reading | `ReferenceLibraryPane.tsx:386-393` (JSX 200-215), `433-442` (JSX 311-326) via `NavRowCard`/onPress; `ReadingDetailScreen.tsx:326-331` (JSX 153-158); `ReadingParagraphCard.tsx:153-158` (JSX 64-72); `ReadingPaginationBar.tsx:121-126` (JSX 30-54); `ExerciseSummaryHeader.tsx:275-280` (JSX 66-71) via `ProgressSummaryCard`; `ExerciseFocusView.tsx:378-383` (JSX 105-118), `364-369` (JSX 64-77 empty); `GroupedGrammarCard.tsx:384-389` (JSX 128-134), `449-454` (subCard), `430-435` (exampleBox); `OpenQuestionCard.tsx:294-299` (JSX 63-75); `ExerciseStorySheet.tsx:109-114` (JSX 70-79); `GrammarTermSheet.tsx:77-82` (JSX 51-59) via `NoticeBox`; `StoryWordGlossModal.tsx:189-194` (JSX 73-75), `243-248` (JSX 139-144); `SurcofoDetailScreen.tsx:383-388` (JSX 184-189); `StudyTableCard.tsx:237-242` (JSX 141-145); `VerbConjugationModal.tsx:117-121` (JSX 74-79); `WordDetailExamplesCard.tsx:306-310` (JSX 71-74); `WordDetailPracticeBar.tsx:252-257` (JSX 155-160); `StoryIntroView.tsx:176-183` (JSX 61-66) via `NoticeBox`; `StorySentenceCard.tsx:314-318` (JSX 64-73); `DictionaryListChrome.tsx:179-186` (JSX 109-114) via empty state |
| Exam | `PillarScoreCard.tsx:119-125` (JSX 40-42); `ExamReportView.tsx:136-142` (JSX 91-98) |
| Les / Quiz | `LessonIntroCard.tsx:84-90` (JSX 22-27); `ScriptLessonBriefingView.tsx:237-243` (JSX 104-109); `QuizFeedbackDock.tsx:162-168` (JSX 89-128); `AudioPromptCard.tsx:77-84` (JSX 27-33); `WordQuizStimulus.tsx:126-131`; `ScriptReviewPromptCard.tsx:90-98` (JSX 58-63); `ScriptLessonSummaryView.tsx:195-202` via `ProgressSummaryCard` |
| Alfabet | `AlphabetPracticeScreen.tsx:307-316` (JSX 158-163), `354-360` (JSX 225-233) via `NoticeBox`; `LetterDetailModal.tsx:366-371` (JSX 204-206); `LetterPronunciationSection.tsx:184-189` (JSX 47-51), `195-204` (JSX 53-59 contrast card), `234-239` (JSX 128-133); `JoiningFormsSection.tsx:147-154` (JSX 51-60); `VowelTabView.tsx:329-334`, `388-393` (keep `symbolCard` grid tile custom); `ContrastTwinCard.tsx:52-62` (JSX 27-31); `AlphabetHubScreen.tsx:442-447` via empty state; `ScriptIntroCardView.tsx:323-327` (JSX 190-197); `ScriptSpeakStage.tsx:209-215` |
| Review | `ReviewEmptyStateCard.tsx:166-174` (JSX 71-78), `266-273` (howPanel JSX 147-149); `ReviewLobbyStatusCards.tsx:214-224` (JSX 103-110) via `ReviewStatusCard`; `ReviewSummaryView.tsx:181-187` via `ProgressSummaryCard`; `ReviewLobbyScreen.tsx:303-311` (JSX 214-224) via `NavRowCard` |
| Settings | `SettingsSection.tsx:44-48` (JSX 20-30); `AboutScreen.tsx:269-274` (JSX 121-126, 149-154); `LicenseAccordionCard.tsx:135-139` (JSX 39-47); `SpeakingModeSheet.tsx:127-133` (JSX 84-90) via `NoticeBox`; `SettingsScreen.tsx:257-288` banners (JSX 79-102, 134-166) via `NoticeBox`; `FeedbackSheetModal.tsx:312-327` (JSX 140-168, 170-191) |
| Dashboard / Stats (extra) | `CourseProgressStrip.tsx:216-222` (`onPress`); `DashboardScreen.tsx:457-468` placement cards via `NavRowCard`; `WordOfTheDayCard.tsx:82-88` (keep terracotta left border custom); `StruggleWordsCard.tsx:105-111`; `ReviewLobbyScreen`/`ReviewLobbyStatusCards` covered above |

**Keep custom (not SurfaceCard):** `DictionaryWordRow` (status accent, two-column, audio),
`LetterCard`/`VowelTabView.symbolCard`/`AlphabetPickerModal` tiles (grid geometry), `ActivePathCard`,
`ReviewDueHeroCard`, `DashboardScreen.bentoTile` (tinted), `RankHeroCard`/`PassportStageCard`/
`OliveBranchWeekCard` (shadow/rings/SVG), `CompletedPartAnchorCard` (olive border + icon),
`SertoTileBuilder`/`SentenceWordBuilder` cards (own layout; still can use SurfaceCard shell if
values match after migration).

**Risks:** radius standardization to 16 changes 14/18/20/22 cards by 2-6px; padding sm/md/lg mapping
(13/14 -> md, 20 -> lg); pressable cards need `onPress` without breaking nested Pressables (e.g.,
`ReferenceLibraryPane` story card has no nested pressables; `DictionaryWordRow` stays custom);
`overflow: "hidden"` needed for some cards (SurfaceCard can set it by default or via style).

### 3.3 `SectionHeader` (minimal heading primitive) [COMPLETED]

Completed: added `mobile/src/components/suryoye-ui/layout/SectionHeader.tsx` (`title` 13px bold
`textPrimary` / `kicker` 11px uppercase bold `textMuted`, verified `>= 4.5:1` in light & dark themes,
`accessibilityRole="header"`, 320dp wrap safety with `flexShrink: 0` icon slot), exported via
`@suryoye-ui`, and composed inside `OptionSheetSection`. Adopted across confirmed 3.3 files plus 6
uncatalogued sites (`ReferenceLibraryPane.groupHeader`, `InteractiveJoiningPicker.headerRow`,
`SurcofoDetailScreen.legendHeader`, `PassportStageCard`, `PassportStageVisuals`,
`ScriptInkMosaicSection`). Excluded per hierarchy/ADR-019/020 boundaries: `LearnPathPartSection`,
`DictionaryListChrome`, `StatsScreen` (20px H2), `SurcofoDetailScreen.subTitle` (16px H2), and
`ScriptLessonBriefingView` (centered hero kicker).

**Proposal:** `mobile/src/components/suryoye-ui/SectionHeader.tsx` (about 60 LOC).

```tsx
interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  right?: React.ReactNode;
  variant?: "title" | "kicker"; // default "title"
}
```

- `title`: bold 13, `theme.textPrimary`.
- `kicker`: uppercase bold 11, `letterSpacing: 0.8`, `theme.textMuted` (applies uppercase transform
  so callers stop hardcoding uppercase strings).
- `subtitle`: regular 12-13, `theme.textSecondary`, marginTop 2-4.
- Row: `flexDirection: "row"`, `alignItems: "center"`, `justifyContent: "space-between"`, gap 8,
  `flexWrap: "wrap"` for 320dp; `icon` before title, `right` after.

**Adoption inventory:**

| Area | Adopters (lines) |
|---|---|
| Naslag / Reading | `WordDetailChipSection.tsx:34-38` (title + icon); `WordDetailExamplesCard.tsx:64-69` (title + icon); `DictionaryListChrome.tsx:49-96` (title + subtitle + chevron, wrap in Pressable); `SurcofoDetailScreen.tsx:266-273` (title); `ReadingExercisesScreen.tsx:228-236` (kicker title + right meta); `SurcofoDetailScreen` sub-section headings |
| Exam | `PillarScoreCard.tsx:59` (kicker section label); `ExamReportView.tsx:100-102` (kicker `AANDACHTSPUNTEN (N)`) |
| Les / Quiz | `ScriptLessonBriefingView.tsx:79` (kicker `VOOR JE BEGINT`); `GroupedGrammarCard.tsx:197-200` (kicker `Voorbeeld` + Sparkles icon); `LearnPathPartSection.tsx:110-123` (kicker `partHeader` + collapse button right) |
| Alfabet | `LetterPronunciationSection.tsx:43-45, 76-81, 102-107` (kicker section titles); `JoiningFormsSection.tsx:31-39` (kicker + RTL Pill right); `VowelTabView.tsx:132-135, 207-212` (kicker + subtitle) |
| Review | `ReviewEmptyStateCard` inner `howRow`? keep local; `StoryComprehensionView` no header; no extra adopters (Review uses `ReviewStatusCard`/`ProgressSummaryCard`) |
| Settings | `SettingsSection.tsx:17-33` (title above card; `SettingsSection` can render `SectionHeader`); `LicensesScreen.tsx:31-58` (title); `DictionaryOptionsSheet.tsx:50-52, 95-97` (kicker `VOLGORDE`/`FILTER`); `ScriptLessonSettingsSheet.tsx:57-59, 80-82` (kicker `GELUID`/`MEESPREKEN`); `VerbConjugationModal.tsx:70-73` (kicker tense); `ExerciseStorySheet.tsx:80-88` (kicker `Deel N`); `FeedbackSheetModal.tsx:80, 110` (form labels, title variant); `GrammarTermSheet.tsx:57` (via `NoticeBox` title) |
| Dashboard / Stats | `StatsScreen.tsx:56-63` (passport heading + sub); `DashboardScreen` no |

**Risks:** title 11-16px variants normalize to 13 bold / 11 kicker; uppercase strings double-transform
safely (uppercase of uppercase is unchanged); `right` content wraps at 320dp; keep `accessibilityRole="header"`
optional via Text prop (not a new prop: set on title Text internally, matching
`LetterPronunciationSection.tsx:43`).

### 3.4 `NoticeBox` (minimal inline callout) [COMPLETED]

Completed: added `mobile/src/components/suryoye-ui/feedback/NoticeBox.tsx` (`<= 6` functional props:
`tone`, `icon`, `title`, `children`, `action`, `live`; exports `resolveNoticeBoxColors`), exported via
`@suryoye-ui`. Fixed dark-mode contrast for `warning` by using `warningText` on `goldSoft` (`>= 5.3:1`
over `background` and `surfaceElevated`), gave `info` opaque `surface`/`borderStrong`/`primaryText`
(visually distinct from `error`), avoided `overflow: "hidden"` (ADR-004 Serto safety), and kept the
outer container non-accessible by default. A `live` notice without `action` is one accessible unit;
with `action` the container stays non-accessible so the button remains focusable. `icon` is hidden
from screen readers, so its meaning must also be in the text. Loose strings and numbers are always
wrapped in `<Text>`. Borders of `success`, `warning`, and `error` reach `>= 3:1` in both themes;
`neutral` and `info` borders are decorative. Opt-in `live` adds announcements (`accessibilityLiveRegion="polite"` and
`accessibilityRole="alert"` on `warning`/`error`). Migrated confirmed inline notice/feedback boxes
plus uncatalogued `OnboardingErrorNotice.tsx` (deleted, replaced in `OnboardingScreen` and
`WelcomeBackScreen`) and `WritingFeedbackStrip.tsx`. `SettingsScreen.failedBanner` keeps `live` on
while static notices stay quiet. Excluded per ADR-020 / Batch 3.2: `DashboardBackupNoticeCard.tsx`
and existing `SurfaceCard` editorial content blocks (`StoryIntroView.contextCard`,
`SurcofoDetailScreen.summaryCard`, `ReviewEmptyStateCard.howPanel`,
`StoryWordGlossModal.sentenceHintCard`, `GroupedGrammarCard.exampleBox`,
`LetterPronunciationSection.noteCard`).

**Proposal:** `mobile/src/components/suryoye-ui/NoticeBox.tsx` (about 80 LOC; replaces the planned
"Callout" name).

```tsx
type NoticeBoxTone = "neutral" | "info" | "success" | "warning" | "error";

interface NoticeBoxProps {
  tone?: NoticeBoxTone; // default "neutral"
  icon?: React.ReactNode;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}
```

Canonical tones using existing WCAG tokens:

- `neutral`: `theme.surface()` + `theme.border`, body `textSecondary`; title `textPrimary`.
- `info`: `theme.primarySoft` + `theme.primary` border, `primaryText` title/icon.
- `success`: `theme.oliveSoft` + `theme.olive` border, `oliveText` title/icon.
- `warning`: `theme.goldSoft` + `theme.goldBorder`, `terracottaText` title/icon.
- `error`: `theme.primarySoft` + `theme.error` border, `errorText` title/icon.
- Layout: radius 14, border 1, padding 12-14, gap 8; icon top-aligned; optional title above body;
  optional action row (button or Pill) at the bottom/right. Warning/error set `accessibilityRole="alert"`.
  `ExamWarningBanner` stays exported as a thin wrapper over `NoticeBox` with AlertTriangle icon.

**Adoption inventory:**

| Area | Adopters (lines) |
|---|---|
| Naslag / Reading | `StoryReadingView.tsx:129-140` review banner (neutral); `LetterPronunciationSection.tsx:47-51` noteCard (neutral); `ExerciseFocusView.tsx:119-125` context banner (neutral); `OpenQuestionCard.tsx:215-227` background note (info), `229-236` model answer (success); `GroupedGrammarCard.tsx:193-200` example box (neutral), `72-126` answer block (via `ExerciseAnswerBlock`); `GrammarTermSheet.tsx:51-59` example box (neutral); `StoryWordGlossModal.tsx:139-165` sentence hint card (neutral); `StoryIntroView.tsx:61-71` context card (neutral); `SurcofoDetailScreen.tsx:183-206` summary card (info title `IN HET KORT`); `StoryComprehensionView.tsx:190-211` outcome feedback (success/error); `AlphabetHubScreen.tsx:232-263` info popover (info + dismiss action) |
| Exam | `ExamWarningBanner.tsx:31-49` (wrapper over `NoticeBox` error/warning with AlertTriangle; keep alert role) |
| Les / Quiz | `ScriptLessonBottomDock.tsx:73-99` feedback banner (success/error) via `NoticeBox`; `WritingExerciseStep.tsx:203-219` retry banner (warning/error, score Pill as icon/title slot) |
| Alfabet | `AlphabetPracticeScreen.tsx:225-266` feedback card (success/error + SuryoyeButton action); `OnboardingMicStep.tsx:53-65` privacy box (neutral/info ShieldCheck), `67-93` status box (success/neutral + OpenSettingsButton action); `LetterPronunciationSection.tsx:234-239` vowel bridge card (info + button action) |
| Review | `ReviewEmptyStateCard.tsx:146-160` how-it-works panel (info); `StoryComprehensionView` above |
| Settings | `SettingsScreen.tsx:79-102` mic notice banner (warning + OpenSettingsButton action); `134-143` pending banner (warning); `145-166` failed banner (error + retry Pill action); `SpeakingModeSheet.tsx:84-109` notice box (neutral/warning + OpenSettingsButton action); `ShadowRecorderControl.tsx:203-228` softAsk privacy card (neutral, ShieldCheck + SuryoyeButton action) |

**Keep custom:** `AudioErrorBanner` (global overlay with auto-dismiss and safe-area offset),
`FeedbackPromptBanner` (blur glass pill), `SpeakingQueueBanner` (pressable navigation card with
chevron), `ExamGateView`/`ResultHero` (full views), `FeedbackSheetModal.screenshotCard`/`consentCard`
(SurfaceCard toggle rows), `WritingFeedbackStrip` idle hint (plain centered text).

**Risks:** token unification changes `StoryComprehensionView` error tone from `surfaceElevated` to
`primarySoft` and `AlphabetPracticeScreen` border from `success`/`error` to `olive`/`error`;
`GrammarTermSheet`/`ExerciseStorySheet` contents adjust padding/radius; `alerts` announcements for
warning/error should be verified with screen reader; accessibilityRole on `NoticeBox` warning/error
must not double-announce nested live regions.

### 3.5 `ResultSummaryLayout` for result and summary screens [COMPLETED]

Completed: added `embedded?: boolean` to `mobile/src/components/suryoye-ui/layout/ResultSummaryLayout.tsx`
with compact `embeddedWrap` padding for `BottomSheet` confirmations. Migrated remaining adopters
`ExamGateView`, `FeedbackConfirmationView` (`embedded`), and `StoryComprehensionView` (rendered
fullscreen in `ChapterStoryScreen` when `phase === "complete"`, outside `ScreenTopBar`). Removed the
redundant outer `SafeAreaView` around `ScriptLessonSummaryView` in `ScriptLessonScreen.tsx`.
`ExamReportView` and `ScriptExamScreen` remain on `ExamReportLayout`.

**Proposal:** `mobile/src/components/suryoye-ui/ResultSummaryLayout.tsx` (about 70 LOC).

```tsx
interface ResultSummaryLayoutProps {
  hero: React.ReactNode;
  children?: React.ReactNode;
  actions: React.ReactNode;
  embedded?: boolean; // skip SafeAreaView/ScrollView inside BottomSheet confirmation
}
```

- Fullscreen: `SafeAreaView` edges `["top", "bottom"]`, `ScrollView` content container
  `{ flexGrow: 1, ...centeredContentStyle, alignItems: "center", justifyContent: "center",
  paddingHorizontal: 24, paddingVertical: 20, gap: 12 }`; hero block; children block; actions block
  (`width: "100%", gap: 10`).
- Embedded: `View { alignItems: "center", paddingVertical: 16, gap: 18 }`; same hero/children/actions.

**All 9 `ResultHero` callers:**

| Caller (LOC) | `ResultHero` lines | Current wrapper (styles lines) | Adopt? |
|---|---|---|---|
| `features/lesson/components/LessonSummaryView.tsx` (134) | 74-81 | SafeAreaView 69-72 + ScrollView `completeWrapper` (120-133) | Yes; drop wrapper styles |
| `features/review/components/ReviewSummaryView.tsx` (199) | 69-88 | SafeAreaView 64-67 + ScrollView `wrapper` (169-176) | Yes |
| `features/alphabet/components/ScriptLessonSummaryView.tsx` (216) | 71-77 | ScrollView `summaryWrap` (181-187); outer SafeAreaView in `ScriptLessonScreen.tsx:97-100` | Yes; remove outer SafeArea wrapper in `ScriptLessonScreen` |
| `features/alphabet/components/AlphabetPracticeSummary.tsx` (101) | 34-41 | SafeAreaView 29-32 + ScrollView `summaryWrap` (77-84) | Yes |
| `features/exam/components/ExamGateView.tsx` (96) | 42-49 | SafeAreaView 37-40 + ScrollView `gateWrapper` (76-85) | Yes; maxWidth 480 becomes centeredContentStyle 640 (or keep `style` override if needed) |
| `features/chapter-story/components/StoryComprehensionView.tsx` (319) | 62-79 (completion) | `completeWrap` 57-87, `completeBody` 58-60, `completeActions` 88-116, styles 294-318 | Yes; actions move inside the centered scroll (no sticky footer) |
| `features/feedback/components/FeedbackConfirmationView.tsx` (85) | 51-65 | `confirmationBox` (77-81) inside `FeedbackSheetModal` | Yes with `embedded`; actions = current SuryoyeButton |
| `features/exam/components/ExamReportView.tsx` (144) | 38-50 | `ExamReportLayout` (29-48, reportScroll 53-61) | Keep `ExamReportLayout` (exam report: maxWidth 600, abort banner, pillar card, missed list) |
| `features/alphabet/ScriptExamScreen.tsx` (269) | 124-136 | `ExamReportLayout` | Keep `ExamReportLayout` |

**Progress and summary comparison**

| Progress element | File/lines (styles) | Current shape | Proposal |
|---|---|---|---|
| Daily goal card | `ReviewSummaryView.tsx:96-124` (181-196) | Card radius 16, Flame icon + title (NotoSans-Bold 13) + right meta 12, `SmoothProgressBar fullWidth` height 7 olive/saffronIndicator | `ProgressSummaryCard` (3.6) |
| Script progress card | `ScriptLessonSummaryView.tsx:86-116` (195-211) | Card radius 14, maxWidth 320, BookOpen/CheckCircle2 + title 13 bold + right meta 12 bold, bar height 7 olive | `ProgressSummaryCard` |
| Exercise summary card | `ExerciseSummaryHeader.tsx:66-110` (275-300) | Card radius 16 padding 14, title 13.5 + optional sub, right pct 14, bar height 6 radius 3 olive, inline resume button | `ProgressSummaryCard` + `SuryoyeButton` below |
| Course progress strip | `CourseProgressStrip.tsx:1-289` (container 216-222) | Pressable segmented strip (segments + phase node), 2 branches | Keep custom; adopt `SurfaceCard onPress` (3.2) |
| Pillar score card | `exam/components/PillarScoreCard.tsx` (188) | Multi-row per-pillar scores with pass/fail icons | Keep custom (exam domain) |
| Rank hero rings | `stats/components/RankHeroCard.tsx` (356) | SVG level/daily rings + streak KPI | Keep custom |

**Risks:** `ScriptLessonSummaryView` rows use `maxWidth: 320` while other summaries use full
centered width; normalize children/actions width to the layout's full width or keep a local maxWidth
style; `StoryComprehensionView` actions move inside the scroll (check 320dp short heights);
`FeedbackConfirmationView` embedded spacing 16/18 vs 16/12; remove duplicate SafeAreaViews; verify
summary tests.

### 3.6 `ProgressSummaryCard` [COMPLETED via `GoalProgressCard`]

Completed by reusing the existing `@suryoye-ui` `GoalProgressCard` instead of introducing a duplicate
`ProgressSummaryCard` (ADR-020). Migrated the single remaining duplicate card in
`ExerciseSummaryHeader.tsx` to `GoalProgressCard` (`tone="olive"`, `practiceCount` mapped to `hint`)
and moved `Ga verder waar je was` directly below the card.

**Proposal:** `mobile/src/components/suryoye-ui/ProgressSummaryCard.tsx` (about 60 LOC), built on
`SurfaceCard`.

```tsx
interface ProgressSummaryCardProps {
  title: string;
  subtitle?: string;
  meta?: string;
  progressPct: number;
  tone?: "olive" | "saffron" | "primary"; // default "olive"
  icon?: React.ReactNode;
}
```

Renders `SurfaceCard` (`tone="elevated"`, `padding="md"`), header row (icon + title bold 13 +
optional subtitle 12 + right meta bold 12), and `SmoothProgressBar fullWidth` height 7,
`trackColor={theme.surface}`, `fillColor` olive / saffronIndicator / primary; clamps visible minimum
to 5% when `progressPct > 0` (matches current callers).

**Adopters:** `ReviewSummaryView.tsx:96-124` (title `Dagdoel (Nd streak)`, meta `x / y XP`, tone
olive/saffron, icon Flame); `ScriptLessonSummaryView.tsx:86-116` (title `Voortgang schrift`, meta
`x van y lessen`, tone olive, icon BookOpen/CheckCircle2); `ExerciseSummaryHeader.tsx:66-110` (title,
subtitle, meta `NN%`, tone olive, resume `SuryoyeButton` moves directly below the card).

**Risks:** card radius/title tokens normalize (16/14 -> 16, 13/13.5 -> 13); move resume button below
card; tests that locate `Ga verder waar je was` must still pass.

### 3.7 `ExerciseEvalButtons` (order standardized) [COMPLETED as `ExerciseEvalRow`]

**Proposal:** `mobile/src/features/reading/components/ExerciseEvalButtons.tsx` (about 85 LOC).

```tsx
interface ExerciseEvalButtonsProps {
  status?: ExerciseQuestionStatus;
  onSelect: (next: "understood" | "practice") => void;
  size?: "compact" | "regular"; // default "compact"
  showDivider?: boolean; // hairline top border, default size === "compact"
  style?: StyleProp<ViewStyle>;
}
```

- **Order (fixed): `[Nog oefenen | Begrepen]`** on every card: repeat left, finish/continue right,
  conforming `ReadingPaginationBar` (`Vorige` left, `Volgende` right). `ExerciseFocusView` already
  uses this order (`ExerciseFocusView.tsx:266-312`); `OpenQuestionCard` and `GroupedGrammarCard` flip.
- Icons `RotateCcw` / `CheckCircle2`; selected tones `primarySoft`/`primary`/`primaryText` and
  `oliveSoft`/`olive`/`oliveText`; `accessibilityRole="button"`,
  `accessibilityState={{ selected }}`; no haptic inside (parent `ReadingExercisesScreen.handleSetStatus`
  owns toggle + haptic, `ReadingExercisesScreen.tsx:111-122`).
- Regular density: paddingVertical 12, radius 12, gap 10, icon 15, text 13. Compact: paddingVertical
  8, radius 10, gap 8, icon 14, text 12 (normalizes GroupedGrammar 7/9/11.5/13 and OpenQuestion
  8/10/12/14 drift).

**Evidence:** `ExerciseFocusView.tsx:265-313` (styles 479-490); `OpenQuestionCard.tsx:238-287`
(styles 367-383); `GroupedGrammarCard.tsx:322-372` (styles 505-521).

**Risks:** button order flips on two cards; typography normalization; 320dp label wrap; keep locked
state outside (component always enabled; parent clears status on re-tap).

### 3.8 `ExerciseAnswerBlock` (reading answer key) [COMPLETED]

Completed: added `mobile/src/features/reading/components/ExerciseAnswerBlock.tsx` and used it in
`GroupedGrammarCard`, `ExerciseFocusView`, and `OpenQuestionCard`. The proposal below is kept as the
original analysis. Where the result differs:

- Built on `NoticeBox` (`success` for answers, `neutral` without a title for the worked example), with
  a `variant` prop instead of `tone` and no own box styles.
- Titles are "Modelantwoord" for open questions and "Antwoord" for grammar, in list and focus view.
- `hasExerciseAnswer(row, scriptMode, showAllNl)` gates the reveal button, so a row with nothing to
  show in the active script gets no button and no empty box. Grammar self-evaluation stays reachable.
- Serto answers are padded but never passed through `cleanSertoDisplay`, because parentheses carry
  meaning in the bundled answers.

**Proposal:** `mobile/src/features/reading/components/ExerciseAnswerBlock.tsx` (about 100 LOC).

```tsx
interface ExerciseAnswerBlockProps {
  row: ExerciseRowItem;
  scriptMode: ReadingScriptMode;
  showAllNl: boolean;
  title?: string; // default "Antwoord"
  tone?: "answer" | "example"; // answer: oliveSoft/olive; example: surfaceElevated/border
}
```

- Renders uppercase title (10.5 bold), `answerFields` rows (`labelNl:` + Latin + Serto + optional
  `(noteNl)`), or plain `answerLat` / `answerSerto`, then `answerNl`.
- Normalizes typography to fieldLat 14 bold, fieldSerto 20/34 (Serto safe padding), answerNl 13.5/20.
- `GroupedGrammarCard` calls it for `renderAnswerBlock` (including `isExampleBox` -> `tone="example"`,
  title omitted); `ExerciseFocusView` replaces lines 180-225 (+ answerText) and moves its
  `backgroundNoteNl` block (`226-234`) to a separate `NoticeBox` or keeps it below; `OpenQuestionCard`
  replaces `answerBox` lines 229-236 with `tone="answer"` `title="Modelantwoord"` (its `noteBox`
  215-227 stays/becomes `NoticeBox`).
- Deduplicates `fieldRow` / `fieldLabel` / `fieldLat` / `fieldSerto` / `fieldNote` styles from
  `GroupedGrammarCard.tsx:478-504` and `ExerciseFocusView.tsx:443-468`.

**Risks:** `OpenQuestionCard` rows have no `answerFields` (plain `answerNl` only); verify
`scriptMode` gating and `showAllNl` note display; Serto line heights must stay at 1.55x scale; tests
for answer reveal.

### 3.9 `AudioPlaybackControls` (listen + 0.75x slow pair) [COMPLETED]

Completed: added `mobile/src/components/audio/AudioPlaybackControls.tsx` (next to
`BoundAudioIconButton`) with a plain and a `BoundAudioPlaybackControls` variant, used by
`AudioPromptCard` (practice only), `LessonIntroCard`, the `AlphabetPracticeScreen` prompt card, and
`ShadowRecorderControl` phase 1. The proposal below is kept as the original analysis. Where the
result differs:

- The bound variant reads loading, playing, and rate from the audio manager.
  `useAudioItemPlaybackRate` returns a rate only while the clip is loading or playing.
- Compact play is `AudioIconButton` `lg` `soft` (not `md`) with a 12dp gap to the pill.
- `loading` blocks only the speed that is loading, so switching speed stays possible.
- `LessonIntroCard` and the `QuizFeedbackDock` replay button no longer announce "Stop audio" for a
  button that replays.
- The `StoryReadingView` and `ReadingAudioBar` speed toggles were already `Pill`s.

**Proposal:** `mobile/src/components/exercises/AudioPlaybackControls.tsx` (about 110 LOC), built on
`AudioIconButton` (2.3) and `Pill`.

```tsx
interface AudioPlaybackControlsProps {
  onPlay: () => void;
  onPlaySlow?: () => void;
  playing?: boolean;
  loading?: boolean;
  activeRate?: 0.75 | 1; // highlight 0.75x while slow native audio plays
  size?: "compact" | "hero"; // default "compact"
}
```

- `hero`: centered vertical stack: `AudioIconButton size="hero" variant="solid"` (64px) + `Pill`
  `label="0.75x"` (`size="md"`, Turtle icon, `tone="primary"` when active rate 0.75 else `"elevated"`,
  bordered). Used by `AudioPromptCard` (non-exam) and `LessonIntroCard`.
- `compact`: horizontal row: `AudioIconButton` `size="md"` `variant="soft"` for play (supports
  `playing` and `loading`) + `Pill` `label="0.75x"` (`size="sm"`, Turtle icon, `tone="primary"` when
  active rate 0.75 else `"elevated"`, bordered, vertical-only `hitSlop`). Used by
  `AlphabetPracticeScreen` Serto prompt card and `ShadowRecorderControl` Phase 1 (`showSlowOption`
  hides the slow pill when false).
- Both variants use `haptic={false}` (handlers / `suraytAudio` own haptics). Compact play is
  icon-only instead of the old `Luister` label so loading feedback survives without adding a
  `loading` prop to `Pill`.

**Evidence matrix**

| File (LOC) | Lines (styles) | Current listen / slow controls |
|---|---|---|
| `features/quiz/components/AudioPromptCard.tsx` (112) | 34-66 (67-111) | 78px primary circle (Volume2 34) + `Langzaam (0.75x)` pill (Turtle 15 + text 13, padding 12/7, radius 999); exam mode shows playsLeft text |
| `features/lesson/components/LessonIntroCard.tsx` (125) | 48-78 (101-124) | 60px primary circle (Volume2 26) + 46px bordered `0.75x` circle (text 11 bold) |
| `features/alphabet/AlphabetPracticeScreen.tsx` (373) | 170-213 (325-353) | `Luister` primary rect (Volume2 20 + text 14, radius 14, padding 20/11) + `0.75x` bordered rect (padding 14/11, text 13) |
| `components/exercises/ShadowRecorderControl.tsx` (421) | 113-199 (341-357) | Two pills `Luister` / `0.75x` (radius 999, padding 14/8, border 1.5, text 13, Volume2/Gauge 15; active solid primary when native rate matches; `showSlowOption`) |
| `features/review/components/ScriptReviewPromptCard.tsx` (108) | 31-44 | Delegates to `AudioPromptCard` (covered indirectly) |
| `features/chapter-story/components/StoryReadingView.tsx` (443) | 191-249 (389-410) | Rate toggle pill `0.75x` / `1.0x` + `Speel alles / Pauzeer / Hervat` pill: sequence transport, not slow pair |
| `features/reading/components/ReadingAudioBar.tsx` (211) | 72-148 (185-210) | Speed pill `0.75x` / `1.0x` + skip prev / 38px play-pause / skip next: mini-player transport |
| `features/dictionary/components/WordDetailModal.tsx` (431) | 178-188 (header audio), 251-258 (`WordDetailPracticeBar`) | Header `AudioIconButton`; practice drawer renders `ShadowRecorderControl` (in `WordDetailPracticeBar.tsx:154-182`); examples audio is in `WordDetailExamplesCard.tsx:255-267` |

**Additional migrations:** `StoryReadingView` rate pill (196-216) and `ReadingAudioBar` speed pill
(73-97) become `Pill` `size="sm"` (`tone="primary"` when 0.75 else `"elevated"`, label `0.75x`/`1.0x`,
vertical-only hitSlop in their rows). `AudioPromptCard` exam `playsLeftText` stays in `AudioPromptCard`.
`ShadowComparePanel` rail and `ReadingAudioBar` transport remain local (Section 5).

**Risks:** speaking flow sensitivity (`ShadowRecorderControl` active rate highlight, `showSlowOption`,
haunted get playback phase), hero size normalization (78/60 -> 64), compact play becomes icon-only
instead of `Luister` label, 320dp horizontal fit with `0.75x` Pill; run `ShadowSpeakStage`,
`SpeakShadowStep`, `ScriptSpeakStage`, `ShadowRecorderControl` tests.

### 3.10 `BottomDock` (shared action/footer dock shell) [COMPLETED]

Completed: added `mobile/src/components/suryoye-ui/layout/BottomDock.tsx`, exported via
`@suryoye-ui`, with eight adopters: the seven in the table below plus the "Start les" bar in
`ScriptLessonBriefingView`. Only `StoryReadingView` and `ReadingAudioBar` pass `bottomInset`.
`OnboardingScreen` and the welcome-back screen keep their own narrower layout. The dropped
`minHeight: 74` never applied, because the dock buttons are already at least 48dp high. Keyboard lift,
system navigation bars, and 320dp with large fonts still need a device check.

**Proposal:** `mobile/src/components/suryoye-ui/BottomDock.tsx` (about 45 LOC).

```tsx
interface BottomDockProps {
  children: React.ReactNode;
  tone?: "background" | "elevated"; // default "background"
  bottomInset?: number; // optional safe-area bottom inset (reading docks)
}
```

Renders a full-width bottom bar with `borderTopWidth: StyleSheet.hairlineWidth`,
`borderTopColor: theme.border`, `backgroundColor: theme.background` or `theme.surfaceElevated`,
`paddingHorizontal: 16`, `paddingTop: 10`, `paddingBottom: Math.max((bottomInset ?? 0) + 10, 14)`,
and an inner `centeredContentStyle` container with `gap: 10`.

| File (LOC) | Dock lines (styles) | Current drift |
|---|---|---|
| `features/lesson/components/LessonFooterBar.tsx` (85) | 31-81 (73-81) | border 1, padding 16/12/14, `minHeight: 74`, centered button |
| `features/review/ReviewSessionScreen.tsx` (355) | 280-306 (347-354) | identical to LessonFooterBar (border 1, 16/12/14, minHeight 74) |
| `features/alphabet/components/ScriptLessonBottomDock.tsx` (189) | 42-43, 127-136 | hairline border, padding 18/10/14, inner `centeredContentStyle` |
| `features/chapter-story/components/StoryComprehensionView.tsx` (319) | 215-226 (289-293) | hairline border, padding 18/14 |
| `features/writing/components/WritingActionBar.tsx` (100) | 31-33, 70-83 | border 1, padding 16/12, inner maxWidth 660 |
| `features/chapter-story/components/StoryReadingView.tsx` (443) | 179-187 (378-382) | hairline border, padding 14/10, `surfaceElevated`, safe-area bottom |
| `features/reading/components/ReadingAudioBar.tsx` (211) | 47-56 (154-159) | border 1, padding 16/10, `surfaceElevated`, safe-area bottom |

**Adopters:** all 7. Keep the contents (feedback dock, buttons, audio transport) in their feature
components; only the outer shell and padding/border/safe-area math are shared. `ExamTopBar` is not a
dock. **Risks:** keyboard lift (`LessonFooterBar` inside `Animated.View` lift container; dock padding
must remain part of the lift), safe-area inset math for reading bars, `StoryReadingView` bottom dock
stacks two rows (audit the `gap: 8` requirement via `style`/children), verify 320dp.

### 3.11 `TabScreenHeader` [COMPLETED]

Completed: added `mobile/src/components/suryoye-ui/layout/TabScreenHeader.tsx` (`title`,
`subtitle`, `right`, `children`) and adopted it in Stats, LearnPath, ReviewLobby, and Dictionary.
Deviations from the proposal: the component has no horizontal padding and no `bordered` prop, so
each screen keeps its own gutter (Dictionary keeps its hairline bar); the title row has
`minHeight: 44` so titles align across tabs; bottom padding is `SPACING.cardGap`; the LearnPath and
ReviewLobby gutters moved from 18 to 16. Also removed the unused `hideTitle` branch from
`DictionaryHeader`.

**Proposal:** `mobile/src/components/suryoye-ui/TabScreenHeader.tsx` (about 65 LOC).

```tsx
interface TabScreenHeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  children?: React.ReactNode; // e.g. Naslag segmented tabs row
  bordered?: boolean; // hairline bottom border (Naslag)
}
```

Canonical: inner `centeredContentStyle`, `paddingHorizontal: 16`, `paddingTop: 10`, `paddingBottom: 10`;
row `flexDirection: "row"`, `alignItems: "center"`, `justifyContent: "space-between"`, `gap: 10`,
`flexWrap: "wrap"`; title `SURAYT_FONTS.latinBold` 24 with `LETTER_SPACING.screenTitle`; subtitle
regular 13 `textSecondary` marginTop 4; optional children below the row with gap 10; optional bottom
hairline border.

| Screen (LOC) | Header lines (styles) | Current |
|---|---|---|
| `features/stats/StatsScreen.tsx` (147) | 25-39 (114-132) | Title 28 + Settings icon `PressableScale` 44 | 
| `features/learning-path/LearnPathScreen.tsx` (165) | 30-35 (129-140) | Title 24 + subtitle 13 |
| `features/review/ReviewLobbyScreen.tsx` (323) | 152-179 (271-294) | Title 24 + right sound switch Pill + subtitle 13 |
| `features/dictionary/DictionaryScreen.tsx` (314) | 166-171 (290-304) | `naslagBar`: title 22 + `NaslagSectionTabs` + hairline bottom border |
| `features/dashboard/DashboardScreen.tsx` (488) | 147-212 (371-419) | Greeting kicker + `DualScriptText` + streak/level pills: keep custom |

**Adopters:** StatsScreen (title 28 -> 24; right Settings `PressableScale`), LearnPathScreen,
ReviewLobbyScreen, DictionaryScreen (`children={<NaslagSectionTabs />}`, `bordered`); Dashboard keeps its
greeting header. `DictionaryHeader` on the woordenboek section keeps its count/options row (rendered
with `hideTitle` at `DictionaryScreen.tsx:184`), which can use `Pill`/icon primitives (2.1b). **Risks:**
title size normalization (28/22 -> 24), 320dp wrap of title + right Pill, Dictionary tabs under title,
tests targeting the old header wrappers.

### 3.12 `NavRowCard` (pressable chevron card row) [COMPLETED]

Completed: added `mobile/src/components/suryoye-ui/layout/NavRowCard.tsx` (`children`, `leading`,
`trailing`, `accent`, `onPress`, `accessibilityLabel`; haptic-free). `accent` uses
`primaryIndicator` or `oliveIndicator` (`>= 3:1` in both themes) instead of `style` overrides, and
`trailing` stays visual only so no button is nested. Adopted at the sites listed below plus two
uncatalogued ones: `SpeakingQueueBanner` and the alphabet reference and placement cards of
`LearnPathScriptPhase` (the phase and rail logic is unchanged). Kept custom: the Surcofo previous
and next pager, inline text links, `CompletedPartAnchorCard` (expands in place), and dashboard
tiles.

**Proposal:** `mobile/src/components/suryoye-ui/NavRowCard.tsx` (about 60 LOC), built on
`SurfaceCard onPress`.

```tsx
interface NavRowCardProps {
  children: React.ReactNode; // text column content
  leading?: React.ReactNode;
  trailing?: React.ReactNode; // default ChevronRight 18 muted
  onPress: () => void;
  accessibilityLabel?: string;
}
```

Row: `flexDirection: "row"`, `alignItems: "center"`, gap 12, `SurfaceCard` padding md, press feedback
via `PressableScale`, haptic-free (callers own haptics).

| File (LOC) | Lines (styles) | Current card row |
|---|---|---|
| `features/reading/components/ReferenceLibraryPane.tsx` (446) | 200-275 (386-393) | Story card: 40px order badge + Serto/Latin/NL/meta + ChevronRight 20 |
| `features/reading/components/ReferenceLibraryPane.tsx` (446) | 311-336 (433-442) | Surcofo row: title + subtitle + ChevronRight 20 |
| `features/review/ReviewLobbyScreen.tsx` (323) | 214-238 (303-322) | Struggle card: 40px terracotta icon + title/sub + ArrowRight 17 |
| `features/dashboard/DashboardScreen.tsx` (488) | 231-276 (457-468) | Alphabet overview + placement shortcut cards (text + action text + ChevronRight 15) |
| `features/learning-path/components/ChapterStoryPathRow.tsx` (138) | 67-88 (107-116) | Available story card: text + `Lees` Pill (inside rail) |

**Risks:** story card has multi-line Serto/meta; keep `children` flexible and allow `leading` badge;
leading icon sizes normalize to 40; `ArrowRight` in struggle card normalizes to `ChevronRight`;
`accessibilityLabel` passed by callers; background press opacity normalized to `PressableScale`.

### 3.13 `SpeakingStudioDrawer` + `useSpeakingItemState` (split state and UI) [COMPLETED]

Completed, with these deviations from the proposal below:

- The hook lives in `mobile/src/features/dictionary/hooks/useSpeakingItemState.ts`, because
  `WordDetailPracticeBar` is its only consumer. It has no callback, reloads itself when the item
  changes, and ignores late refreshes of a previous item.
- `SpeakingStudioCard` was only used in `reference` mode, so its status, pin, `mode`, and repository
  code was dead and is removed. It no longer touches speaking progress.
- `SpeakingStudioDrawer` renders no `SurfaceCard` (both callers already are or provide the card),
  takes `contrastTipNl`, and leaves `footerSlot` on `SpeakingStudioCard`.
- Collapsing must keep unmounting the drawer: that stops recording and playback and deletes temp
  files (covered by `SpeakingStudioDrawer.cleanup.test.tsx`).

**Proposal:**

- Hook `useSpeakingItemState(itemId, itemKind, onStateChanged?)` in
  `mobile/src/features/quiz/hooks/useSpeakingItemState.ts` (about 45 LOC): owns
  `useState(() => speakingProgressRepository.getItemState(itemId))`, `togglePin()` (selection haptic +
  repository toggle + refresh + callback), and `recordOutcome(status)` (repository write + refresh +
  collapse signal + callback). Returns `{ itemState, togglePin, recordOutcome }`.
- Presentational drawer (6 props):

```tsx
interface SpeakingStudioDrawerProps {
  prompt: ShadowPrompt;
  promptLabelNl: string;
  kinestheticCheckNl?: string | null;
  footerSlot?: React.ReactNode;
  onComplete: () => void;
  onNeedsPractice?: () => void; // undefined => reference mode ("Klaar", no "Bewaar")
}
```

Renders a `SurfaceCard` (`tone="surface"`, `padding="sm"`), centered prompt label, `ShadowRecorderControl`
with `autoPlayNative={false}`, `showSlowOption`, `showPrePermissionCard`, `kinestheticCheckNl`,
`doneLabelNl={onNeedsPractice ? "Zeker" : "Klaar"}`, `needsPracticeLabelNl={onNeedsPractice ? "Bewaar" : undefined}`,
and `footerSlot`. `SpeakingStudioCard` renders its `contrastTipNl` above the drawer in its own body (no
extra drawer prop). `WordDetailPracticeBar` renders the drawer in its expandable area and passes its
"Spreek X na" label + kinesthetic tip.

**Evidence:** `components/exercises/SpeakingStudioCard.tsx` (234) lines 55-70 (state/pin/outcome) and
146-174 (drawer; styles 218-234); `features/dictionary/components/WordDetailPracticeBar.tsx` (263)
lines 42-66 (state/pin/outcome) and 154-182 (drawer; styles 252-262).

**Risks:** speaking repository writes/haptics; keep `SpeakingStudioCard` outer card (status Pill, pin
button, reference mode) and `WordDetailPracticeBar` compact row shells separate; run existing
speaking/studio tests.

### 3.14 `ReviewStatusCard` (unify tokens and shell) [COMPLETED]

Completed: added `mobile/src/features/review/components/ReviewStatusCard.tsx`, adopted by
`ReviewEmptyStateCard` and `ReviewCaughtUpCard`. It takes `Icon: LucideIcon` instead of a rendered
node so the card owns icon size and color, and passes `testID` to `SurfaceCard`. The card shadow was
dropped.

**Proposal:** `mobile/src/features/review/components/ReviewStatusCard.tsx` (about 90 LOC), built on
`SurfaceCard`.

```tsx
interface ReviewStatusCardProps {
  tone?: "primary" | "olive"; // icon circle + icon tone, default "primary"
  icon: React.ReactNode;
  title: string;
  body: string;
  compact?: boolean;
  children: React.ReactNode; // actions / extra content
}
```

Canonical tokens: radius 16 via SurfaceCard (replaces 20/22), padding `lg` regular (20) / `md` compact
(16); icon circle 64 regular / 52 compact; title 19 bold regular / 17 compact; body 14/21 regular,
13/19 compact, centered. Callers wrap or pass `testID` (`review-caught-up-card`, `review-empty-card`)
through a wrapper View if tests assert it.

**Evidence:** `ReviewLobbyStatusCards.tsx` (283) `ReviewCaughtUpCard` 80-158, styles 214-260 and
265-279; `ReviewEmptyStateCard.tsx` (292) 55-162, styles 166-215 and 250-252. Mirrored style keys:
`card/cardCompact`, `iconCircle/iconCircleCompact`, `cardTitle/cardTitleCompact`,
`cardBody/cardBodyCompact`; drift: radius 20 vs 22, padding 22 vs 22/28+22, icon 64 vs 68, title 19 vs 20.

**Risks:** radius/padding visual change; `testID`s; compact branch; `ReviewDueHeroCard` stays custom
olive hero (prior audit Section 4).

### 3.15 `GlossaryWordDetail` (optional, low value) [COMPLETED]

Completed: added `mobile/src/components/glossary/GlossaryWordDetail.tsx`, placed outside `features/`
because both `chapter-story` and `reading` use it. It pads but never strips Serto: the story sheet
passes `cleanSertoDisplay(...)`, the Fušoqe sheet keeps its annotations. Also fixed: story word
glosses now carry `audioAltUrl`, so playback falls back when the primary URL fails.

**Proposal:** `mobile/src/features/reading/components/GlossaryWordDetail.tsx` (about 55 LOC): props
`{ serto?: string | null; latin: string; translationNl: string; meta?: string | null; children?: React.ReactNode }`
(5 props). Canonical Serto 26/42 right-aligned + Latin bold 16 + Dutch 15/22 + optional meta + action
slot. Adopters: `StoryWordGlossModal.tsx:72-106` (single card body; audio Pill via 2.1a, posTag as meta)
and `ReadingGlossarySheet.tsx:156-207` (single view; SuryoyeButtons as children). Only 2 call sites;
treat as optional and fold into PR-13 if desired.

## 4. Cross-Feature Research Inventories (second research round)

### 4.1 Result and summary screens (`ResultSummaryLayout` + `ProgressSummaryCard`)

- **ResultHero callers (9):** full table and adoption decisions in 3.5. Shared wrapper duplication is
  concentrated in 7 adopters; 2 exam report callers stay on `ExamReportLayout`.
- **Progress cards:** comparison in 3.5 (goalCard, progressCard, ExerciseSummary header, CourseProgressStrip,
  PillarScoreCard, RankHeroCard). Proposal: `ProgressSummaryCard` (3.6) for the 3 summary progress bars;
  CourseProgressStrip stays segmented but can adopt `SurfaceCard onPress` (3.2).
- **Findings:** `ReviewSummaryView.goalCard` and `ScriptLessonSummaryView.progressCard` use mixed font
  families (`NotoSans-Bold` vs `SURAYT_FONTS.latinBold`) and radius 16 vs 14; `ExerciseSummaryHeader`
  uses bar height 6/radius 3 while summary cards use 7; `ResultSummaryLayout` removes the duplicated
  SafeAreaView/ScrollView/centered wrapper in Lesson, Review, ScriptLesson, AlphabetPractice, ExamGate,
  StoryComprehension completion, and FeedbackConfirmation (embedded).

### 4.2 Feedback and explanation docks/cards

| Component (LOC) | Lines (styles) | Shape | Finding / proposal |
|---|---|---|---|
| `quiz/components/QuizFeedbackDock.tsx` (197) | 55-137 (143-197) | Transparent feedback row (icon + bold 14 text, inline Serto/word/sentence variant), optional dialogue recap card (89-128), `Volgende` SuryoyeButton | Stays the shared quiz dock; adopt SurfaceCard for dialogue recap; replay button -> AudioIconButton (2.3); no merge with script lesson dock (props would explode) |
| `alphabet/components/ScriptLessonBottomDock.tsx` (189) | 69-114 (156-179) | Outcome banner (`oliveSoft`/`primarySoft`, border `olive`/`error`, icon 18, explanation 13/18 with inline Serto) + `Volgende` SuryoyeButton | Outcome banner -> `NoticeBox` success/error (`title` omitted, explanation children) inside BottomDock (3.10); keep inline Serto rendering as today (no new prop) |
| `alphabet/AlphabetPracticeScreen.tsx` (373) | 225-267 (354-372) | Outcome card (radius 16, padding 16, gap 8; header icon 18 + title 15; `MixedScriptText` 14/20; `Volgende` SuryoyeButton) | -> `NoticeBox` success/error with title + explanation + action (SuryoyeButton); border `success`/`error` normalizes to `olive`/`error` |
| `chapter-story/components/StoryComprehensionView.tsx` (319) | 190-211 (280-288) | Outcome box (`oliveSoft`/`surfaceElevated`, border `olive`/`border`, title 14 bold, body 13.5/20) + separate footer dock SuryoyeButton (215-226) | -> `NoticeBox` success/error; footer -> BottomDock (3.10); feedback box no longer duplicates option icons? keep explanation |
| `reading/components/OpenQuestionCard.tsx` (384) | 215-236 (346-366) | `noteBox` (surface + primary left border 3, uppercase label 10.5, text 13/19) + `answerBox` (`oliveSoft`/`olive`, uppercase label, text 13/19) | -> `NoticeBox` (note) and `ExerciseAnswerBlock` (3.8, answer) |
| `reading/components/ExerciseFocusView.tsx` (503) | 180-234 (443-468) | `answerBox` (`oliveSoft`/`olive`, uppercase label, fields or plain, 13.5/20) + nested noteBox (top hairline) | -> `ExerciseAnswerBlock` (3.8) + `NoticeBox` for background note |
| `reading/components/GroupedGrammarCard.tsx` (522) | 72-126 (478-504) | `renderAnswerBlock`: answer/example box, uppercase title, fields rendering | -> `ExerciseAnswerBlock` (3.8, tone answer/example) |
| `writing/components/WritingExerciseStep.tsx` (387) | 203-219 (334-342) | `retryBanner` (`surfaceElevated`, border scoreTone, solid score pill, bold 12 text) | `NoticeBox` warning/error + score `Pill` (2.1c); keep pill in icon/title slot or children |
| `writing/components/WritingFeedbackStrip.tsx` (113) | 51-72 (99-113) | `evaluatedCard` (`surfaceElevated`, border scoreTone, solid score pill, bold 13 text) | score badge -> `Pill solidSuccess/solidTerracotta/solidError`; card can use `NoticeBox` tone by tier or stay local (status strip) |

**Findings:** 3 outcome cards share the success/error card shape (ScriptLessonBottomDock,
AlphabetPracticeScreen, StoryComprehensionView) -> use `NoticeBox`; 3 answer blocks share field
rendering (GroupedGrammarCard, ExerciseFocusView, OpenQuestionCard) -> `ExerciseAnswerBlock`;
docks share shell (4 + 3 others) -> `BottomDock`; keep `QuizFeedbackDock` as the shared quiz dock content.
No single mega feedback component is proposed (would require 10+ variant props).

### 4.3 `BottomSheet` interiors (all 13 callers)

| Caller (LOC) | Lines (sheet) | Interior patterns | Finding |
|---|---|---|---|
| `dictionary/components/DictionaryOptionsSheet.tsx` (129) | 41-110 | `SheetOptionRow` x4; kicker section labels `VOLGORDE`, `FILTER` (50-52, 95-97) | Already on SheetRows; labels -> `SectionHeader` kicker (3.3) |
| `alphabet/components/ScriptLessonSettingsSheet.tsx` (134) | 46-110 | `SheetOptionRow` x4 (switch + radios), kicker labels `GELUID`, `MEESPREKEN`, hint text | Already on SheetRows; labels -> `SectionHeader` kicker |
| `settings/components/SpeakingModeSheet.tsx` (140) | 46-111 | `SheetOptionRow` x3 radios + `noticeBox` (84-109) | Already on SheetRows; notice -> `NoticeBox` (3.4) |
| `learning-path/components/LearningPathActionSheet.tsx` (168) | 100-155 | `SheetActionRow` actions / `WordListRow` list with audio | Already on SheetRows; no change |
| `feedback/components/FeedbackSheetModal.tsx` (365) | 231-267 | Form: category chips (81-107), textarea, screenshot/consent toggle cards (140-191), privacy hint, SuryoyeButton | Already built on `BottomSheet` + `SheetHeader` (updates prior audit Section 4 wording); chips -> `Pill` (2.1b), cards -> `SurfaceCard` (3.2); form body stays custom |
| `chapter-story/components/StoryWordGlossModal.tsx` (263) | 60-184 | `WordListRow` list (109-128); single word card (72-106) with audio pill; sentence hint card/trigger (136-183); empty text (131-133) | Single detail -> `GlossaryWordDetail` (3.15, optional); audio pill -> `Pill` (2.1a); hint card -> `NoticeBox`; empty -> `EmptyStateView inline` |
| `reading/components/ReadingGlossarySheet.tsx` (302) | 134-252 | `SearchField`, `SegmentedControl`, `WordListRow` list (101-132), single word view (156-207), empty text (243-247) | Single view -> `GlossaryWordDetail` (optional); empty -> `EmptyStateView inline`; list already shared |
| `dictionary/components/VerbConjugationModal.tsx` (147) | 41-101 | Header BoundAudioIconButton; per-tense block: kicker title (70-73) + `tableCard` rows (74-99) | Labels -> `SectionHeader` kicker; table card -> `SurfaceCard`; rows stay local (`StudyTableCard` is a grammar-table cell engine with header heuristics and wide-matrix scroll, mapping conjugation rows would be fragile) |
| `reading/components/GrammarTermSheet.tsx` (90) | 25-61 | Serto term + explanation + `exampleBox` (51-59) | exampleBox -> `NoticeBox`/`SurfaceCard` (title "Voorbeeld") |
| `reading/components/ExerciseStorySheet.tsx` (132) | 43-103 | Paragraph cards (66-102) with uppercase `Deel N` kicker | paraCard -> `SurfaceCard` (`tone` primary highlighted via style), kicker -> `SectionHeader kicker` |
| `dictionary/components/AlphabetPickerModal.tsx` (159) | 54-121 | `SegmentedControl` + 52px letter tiles | Bespoke grid; keep (tiles not Pill/rows) |
| `alphabet/components/LetterDetailModal.tsx` (425) | 101-315 | Hero card + info badges + family chips + `JoiningFormsSection` + `LetterPronunciationSection` | Detail content stays custom (prior exclusion); heroCard -> SurfaceCard, badges -> Pill, audio button via 2.3/3.9 |
| `dictionary/components/WordDetailModal.tsx` (431) | 190-345 | Hero, `WordDetailMetaStrip`, `WordDetailPracticeBar`, conjugation button, `WordDetailChipSection`, `WordDetailExamplesCard` | Detail content stays custom (prior exclusion); child cards/pills -> SurfaceCard/SectionHeader/Pill/EmptyStateView |

**Findings:** the 4 option/action sheets already use `SheetRows`; no repeated sheet-footers exist
(single submit SuryoyeButton inside scroll in FeedbackSheetModal). The remaining 9 interiors duplicate
(1) uppercase section labels -> `SectionHeader kicker` (DictionaryOptionsSheet, ScriptLessonSettingsSheet,
VerbConjugationModal, GrammarTermSheet, ExerciseStorySheet), (2) content cards/boxes -> `SurfaceCard` /
`NoticeBox`, (3) single-word glossary detail -> `GlossaryWordDetail` (2 sheets) [COMPLETED], (4) chips ->
`Pill`, (5) empty state -> `EmptyStateView inline`. `FeedbackSheetModal` is already on `BottomSheet`
(`FeedbackSheetModal.tsx:232-267`); the prior audit's exclusion applies to its form interior, not its
shell.

### 4.4 Audio and speed controls (`Luister` / `0.75x` / `Opnieuw`)

- **Inventory:** matrix in 3.9 (AudioPromptCard, LessonIntroCard, AlphabetPracticeScreen,
  ShadowRecorderControl, StoryReadingView, ReadingAudioBar, ScriptReviewPromptCard via AudioPromptCard,
  WordDetailModal via AudioIconButton + ShadowRecorderControl). `QuizFeedbackDock` replay is covered
  by 2.3; `SertoTileBuilder` and `SentenceWordBuilder` audio by 2.3/2.1b.
- **Findings:** the listen + `0.75x` slow pair is duplicated 4 times with 78/60px circles, 46px slow
  circle, rectangular `Luister`/`0.75x` buttons, and pill variants -> `AudioPlaybackControls` (3.9)
  with `hero` (AudioIconButton hero + 0.75x Pill) and `compact` (AudioIconButton md + 0.75x Pill).
  `StoryReadingView` rate toggle and `ReadingAudioBar` speed toggle are sequence-rate toggles, not
  slow-play pairs: both become `Pill` (2.1a) and stay inside their transport bars. `ReadingAudioBar`
  play/pause + skip transport remains local (media transport semantics, not a speaker/stop
  `AudioIconButton`). `WordDetailModal` needs no new component: header/examples already use
  `AudioIconButton`; its practice drawer inherits `AudioPlaybackControls` through
  `ShadowRecorderControl`.

### 4.5 Library, navigation, overview cards and rows

| Component (LOC) | Lines (styles) | Contract | Decision |
|---|---|---|---|
| `reference`-like rows: `ReferenceLibraryPane.tsx` (446) | 200-275, 311-336 (386-442) | Pressable bordered card row: optional 40px badge, rich text (Serto/Latin/NL/meta), `ChevronRight 20` | `NavRowCard` (3.12) [COMPLETED] |
| `learning-path/components/ChapterStoryPathRow.tsx` (138) | 67-88 (107-116) | Rail-adjacent available card: text + `Lees` Pill | `PathStopRow` stays; `availableCard` -> `NavRowCard` [COMPLETED] |
| `ReviewLobbyScreen.tsx` (323) | 214-238 (303-322) | Pressable bordered card: 40px icon + title/sub + `ArrowRight` | `NavRowCard` (trailing normalized to ChevronRight) [COMPLETED] |
| `DashboardScreen.tsx` (488) | 231-276 (457-468) | Pressable placement/shortcut card rows | `NavRowCard` [COMPLETED] |
| `components/exercises/SpeakingQueueBanner.tsx` | - | Pressable card: round icon + title/sub + `ArrowRight` | `NavRowCard` [COMPLETED], uncatalogued |
| `learning-path/components/LearnPathScriptPhase.tsx` | - | Two pressable chevron strips (alphabet reference, placement test) | `NavRowCard` [COMPLETED], uncatalogued |
| `dictionary/components/DictionaryWordRow.tsx` (184) | 40-105 (113-183) | Bordered card row: absolute status accent, two-column LTR/RTL text (Serto), audio button + ChevronRight | Keep local (two-column Serto + status accent + compact/stacked geometry) |
| `suryoye-ui/WordListRow.tsx` (204) | 40-154 (156-204) | Divider row (no border): primary/secondary/serto siblings + optional audio + trailing | Keep (sheet/list idiom; already shared) |
| `alphabet/components/AlphabetExampleRow.tsx` (151) | 44-103 (106-151) | Bordered card row: whole-row audio toggle, inline error, no-audio tag, Serto | Keep local (whole-row audio toggle + error contract) |
| `learning-path/components/PathRow.tsx` (227) | 37-107 (137-227) | Dense borderless rail row (no card): title/sub/trailing/tags, compact density | Keep local (rail geometry and density) |
| `settings/components/SettingsRow.tsx` (172) | 44-127 (129-172) | 52dp settings row inside `SettingsSection` card: icon slot, label/sublabel/helper, Switch or chevron/external | Keep (settings card idiom, already shared) |
| `AlphabetHubScreen` `LetterCard` (245), `VowelTabView` `symbolCard` (409), `AlphabetPickerModal` `tile` (159) | grid tiles | Fixed grid geometry, Serto glyph, audio button | Keep tile geometry; share Pill/AudioIconButton affixes |
| `CourseProgressStrip.tsx` (289), `RankHeroCard.tsx` (356), `PassportStageCard.tsx` (350), `ActivePathCard.tsx` (207) | overview cards | Tinted hero/segment/ring/expanded passport content | Keep custom (tinted/segment/SVG/domain); use SurfaceCard only where neutral shell matches |

**Findings:** 5-6 sites share a simple pressable chevron nav card (`NavRowCard`, 3.12);
dictionary/example/rail/sheet-rows/settings rows remain distinct contracts and should not be merged.

### 4.6 Screen and tab headers

| Screen | Header implementation | Lines (styles) | Decision |
|---|---|---|---|
| `ReadingDetailScreen.tsx` (366) | `ScreenTopBar` two-tier + right chips | 87-132 | Keep; right chips -> `Pill` (2.1a) |
| `SurcofoDetailScreen.tsx` (516) | `ScreenTopBar` centered kicker/title | 131-136 | Keep; jump/abbr bar chips -> `Pill` (2.1b) |
| `ReadingExercisesScreen.tsx` (370) | `ScreenTopBar` two-tier + `Verhaal` chip | 173-195 | Keep; right chip -> `Pill` (2.1a) |
| `WritingTrainerScreen.tsx` (156) | `ScreenTopBar` inline + right `BoundAudioIconButton` | 78-94 | Keep (already good) |
| `AlphabetHubScreen.tsx` (453) | `ScreenTopBar` centered + right practice pill | 85-106 | Keep; right pill -> `Pill solidPrimary` (2.1b) |
| `ChapterStoryScreen.tsx` (121) | `ScreenTopBar` | 56 | Keep |
| `StatsScreen.tsx` (147) | Custom title 28 + Settings `PressableScale` | 25-39 (114-132) | `TabScreenHeader` (3.11) [COMPLETED] |
| `LearnPathScreen.tsx` (165) | Custom title 24 + subtitle 13 | 30-35 (129-140) | `TabScreenHeader` [COMPLETED] |
| `ReviewLobbyScreen.tsx` (323) | Custom title 24 + right sound Pill + subtitle 13 | 152-179 (271-294) | `TabScreenHeader` [COMPLETED] |
| `DictionaryScreen.tsx` (314) | Custom `naslagBar`: title 22 + `NaslagSectionTabs` + bottom hairline | 166-171 (290-304) | `TabScreenHeader` with `children`; the hairline bar stays in the screen [COMPLETED] |
| `DashboardScreen.tsx` (488) | Greeting kicker + `DualScriptText` + streak/level pills | 147-212 (371-419) | Keep custom (Surayt greeting + KPI pills) |
| Session screens (`LessonScreen`, `ReviewSessionScreen`, `ScriptLessonScreen`, `AlphabetPracticeScreen`) | Custom session top bars | 3.1 table | `SessionTopBar` (3.1) [COMPLETED] |
| Settings sub-screens (`SettingsScreen`, `AboutScreen`, `LicensesScreen`) | `SettingsTopBar` -> `ScreenTopBar` | - | Keep |

**Findings:** all detail screens already use `ScreenTopBar` (the round 1 list is verified: ReadingDetail,
Surcofo, ReadingExercises, WritingTrainer, AlphabetHub, ChapterStory). Four tab screens share a
minimal title/subtitle/right/tabs header (`TabScreenHeader`); Dashboard's greeting header stays
bespoke; sessions use `SessionTopBar`.

## 5. Intentionally Do Not Extract

- **Global overlays and special banners.** `AudioErrorBanner` (auto-dismiss overlay with safe-area
  offset), `FeedbackPromptBanner` (blur glass pill), `SpeakingQueueBanner` (pressable navigation card),
  `XpGainToast`, `LevelUpModal`. `NoticeBox` is for inline callouts only.
- **`SurfaceCard` is a shell only.** Do not add feature logic, shadows, or tinted backgrounds to it;
  tinted hero cards (`ActivePathCard`, `ReviewDueHeroCard`, `DashboardScreen.bentoTile`,
  `WordOfTheDayCard` accent border, `RankHeroCard`, `PassportStageCard`, `OliveBranchWeekCard`) stay
  custom.
- **`ReadingAudioBar` and `StoryReadingView` transports.** Play/pause + skip transport and auto-play
  sequence controls stay inside their bars; share only `BottomDock` and speed `Pill`s.
- **Row contracts that differ materially:** `WordListRow` (sheet divider row), `PathRow` (rail row),
  `DictionaryWordRow` (two-column Serto + status accent + audio card), `AlphabetExampleRow`
  (whole-row audio toggle card with error text), `SettingsRow` (settings card row with Switch/icon
  slot). `NavRowCard` covers only simple chevron cards.
- **Grid tiles.** `LetterCard`, `VowelTabView.symbolCard`, `AlphabetPickerModal.tile`,
  `ScriptOptionGrid` tiles, `QuizOptionList`/option cards keep their specialized geometry and answer
  state.
- **Overview/domain cards.** `CourseProgressStrip` (segmented pressable strip), `PillarScoreCard`
  (multi-row pillar scores), `RankHeroCard`/`OliveBranchWeekCard` (SVG rings/olive branch),
  `PassportStageCard`, `ActivePathCard`, Dashboard hero cards (`HeroLessonCards`, `HeroExamCards`,
  `HeroChapterCards`, `HeroPhaseExamCards`), `CompletedPartAnchorCard`.
- **`ExamTopBar` vs `SessionTopBar`.** Exam timer, strike pill, two-tier title, and proctoring stay in
  `ExamTopBar`.
- **Reader screens.** `ReadingDetailScreen`, `SurcofoDetailScreen`, `ChapterStoryScreen` remain
  separate screens (prior audit Section 4).
- **Detail modal interiors.** `WordDetailModal`, `LetterDetailModal` interiors stay custom; shells
  are on `BottomSheet`.
- **`VerbConjugationModal` table rows vs `StudyTableCard`.** `StudyTableCard` is a cell engine with
  header-row heuristics, wide-matrix horizontal scroll, and per-cell audio; conjugation rows are a
  fixed 3-column person/Latin/Serto layout. Keep conjugation rows local.
- **Serto builders.** `SertoTileBuilder` / `SentenceWordBuilder` keep their builder logic; only the
  audio button (2.3) and hint Pill (2.1b) are shared.
- **`DualScriptText` / `MixedScriptText`** and Serto font/line-height scales stay untouched (AGENTS.md
  section 3).
- **Sub-prompt lists.** `OpenQuestionCard.tsx:104-124` and `ExerciseFocusView.tsx:141-163`; two
  callers with different typography and gating.
- **Word-writing `Toon klank` variants.** `WordWritingScreen.tsx:131-148` becomes a Pill (2.1b);
  `WritingExerciseStep.tsx:145-157` inline ghost toggle stays.
- **Onboarding step shells.** `OnboardingWelcomeStep`, `OnboardingProfileStep`, `OnboardingMicStep`
  keep their content; only cards/notices/pills adopt shared primitives.
- **`FeedbackSheetModal` form body.** Fields, consent flow, and switches stay custom; shell, chips,
  and cards adopt `BottomSheet`, `Pill`, `SurfaceCard`.
- **`AudioPromptCard` wrapper.** Stays the quiz-specific stimulus card (uses `SurfaceCard`,
  `AudioPlaybackControls`, exam `playsLeft` text).
- **Previously excluded items** from `docs/completed/mobile-code-audit.md` Section 4 (`LevelUpModal`,
  `FeedbackSheetModal` interior, detail modal interiors, phase sections, reader screens, typography
  primitives, builders, hooks, exam stage merge, hero CTAs) remain excluded.

## 6. ADR-012 Module-Size Impact

ADR-012 targets 150-400 LOC per cohesive module with a soft split above 400 and review ceiling 500.
The files this audit listed above 500 LOC are now below it: `GroupedGrammarCard.tsx` (381),
`ExerciseFocusView.tsx` (349), and `SurcofoDetailScreen.tsx` (453).

Splits made on 2026-12-29, because each file mixed separate responsibilities:

| File | Before | After | Extracted to |
|---|---|---|---|
| `components/shell/AdaptiveTabBar.tsx` | 524 | 284 | `AdaptiveTabItem.tsx` (237) |
| `features/dashboard/DashboardScreen.tsx` | 550 | 339 | `DashboardHeader.tsx` (145), `DashboardQuickTiles.tsx` (137) |
| `features/alphabet/engine/scriptLessonDeckBuilder.ts` | 782 | 479 | `scriptPracticeDeckBuilder.ts` (244), `scriptDeckTransforms.ts` (100) |
| `app/+native-intent.tsx` | 81 | 2 | `core/utils/nativeIntentPath.ts` (81) |

Files still above 500 LOC, kept whole on purpose (500 is a review ceiling; CI blocks above 1000):

| File | LOC | Reason |
|---|---|---|
| `core/db/repositories/AnalyticsRepository.ts` | 674 | Read queries with shared helpers |
| `features/alphabet/hooks/useScriptLessonController.ts` | 612 | One state machine with shared state |
| `features/alphabet/engine/alphabetQuiz.ts` | 550 | One cohesive question domain |
| `features/writing/engine/writingEvaluatorEngine.ts` | 526 | One algorithm |
| `features/dictionary/dictionaryModel.ts` | 524 | One cohesive domain |
| `features/writing/engine/writingDiacriticEvaluator.ts` | 520 | One algorithm |
| `components/suryoye-ui/overlays/BottomSheet.tsx` | 512 | One modal shell; every extra `.tsx` part would become public API |
| `dev/devSeedRowBuilders.ts` | 502 | Development only |

## 7. Priority Matrix

| Item | Impact | Effort | Risk | Notes |
|---|---|---|---|---|
| `Pill` batches 2.1a Reading & Story [COMPLETED] | High | Low | Low | Done via `PILL_ROW_HIT_SLOP`; 29 call sites across 13 files (incl. `ReadingSentenceBlock` `Vertaling` & `ReadingAudioBar` `speedBtn`) |
| `Pill` batch 2.1b Dictionary, Surcofo, Alphabet & Writing (+ Settings/Feedback) [COMPLETED] | High | Low | Low | Done across 12 files; extra alphabet chips, SuryoyeButton deviations, and custom exclusions documented above |
| `Pill` batch 2.1c static badges + solid score tones [COMPLETED] | Medium | Low | Low | Done via `solidSuccess`/`solidTerracotta`/`solidError`, shared icon/color helpers, 18 static-badge files, and `missPill` removal; extra sites and exclusions documented below |
| `AudioIconButton` fixed scale + circular audio migrations (2.3) [COMPLETED] | High | Low to medium | Low to medium | Done: xl/hero/solid/paused/playingIcon="pause", WCAG disabled tokens, 9 call sites |
| `EmptyStateView` inline variant (2.4) [COMPLETED] | Medium | Low | Low | Done: 8 audit + 2 ReferenceLibraryPane sites; paired with static `SurfaceCard` |
| `SuryoyeButton` remaining CTAs (2.2) [COMPLETED] | Medium | Low | Low | Done: 3 remaining audit + 3 extra files (PhoneticTypeInput, ExerciseFocusView, WritingActionBar) |
| `QuizOptionList` for `StoryComprehensionView` (2.5) [COMPLETED] | Low to medium | Low | Low to medium | Done: Bold 16 + icons, a11y state, Latin lineHeight 22 / Serto 38 (ADR-004), tap-blocking, single-owner haptics |
| `SessionTopBar` (3.1) [COMPLETED] | Medium | Medium | Low to medium | Done: 4 session screens migrated; `closeIcon`, `rightSlot`, and wrapping `statusStrip` |
| `SurfaceCard` (3.2) [COMPLETED] | High | Medium | Low | Done: canonical radius 16, `padding="none"` + conditional `overflow: "hidden"`, `onPress`/`disabled` tokens, confirmed + 12 uncatalogued adopters |
| `SectionHeader` (3.3) [COMPLETED] | Medium | Low to medium | Low | Done: `title`/`kicker` variants, `OptionSheetSection` composition, confirmed + 6 uncatalogued adopters |
| `NoticeBox` (3.4) [COMPLETED] | Medium to high | Low to medium | Low to medium | Done: `warningText` on `goldSoft`, distinct `info`, opt-in `live`, ADR-004 Serto safe; deleted `OnboardingErrorNotice`, migrated `WritingFeedbackStrip` |
| `ResultSummaryLayout` (3.5) [COMPLETED] | Medium | Low | Low | Done: `embedded` mode, all 7 adopters migrated, `ScriptLessonScreen` double `SafeAreaView` removed; `ExamReportLayout` stays |
| `ProgressSummaryCard` (3.6) [COMPLETED] | Medium | Low | Low | Done: consolidated onto existing `GoalProgressCard` (`ExerciseSummaryHeader` migrated, no duplicate primitive) |
| `ExerciseEvalButtons` (3.7) [COMPLETED] | Medium | Low | Low | Done as `ExerciseEvalRow`: 3 reading cards, order `[Nog oefenen \| Begrepen]` |
| `ExerciseAnswerBlock` (3.8) [COMPLETED] | Medium | Low | Low | Done: 3 reading cards on `NoticeBox`; script-aware reveal gate |
| `AudioPlaybackControls` (3.9) [COMPLETED] | Medium | Medium | Medium | Done: hero and compact variants bound to the audio manager, 4 adopters |
| `BottomDock` (3.10) [COMPLETED] | Medium | Low to medium | Low to medium | Done: 8 docks; keyboard/safe-area device check open |
| `TabScreenHeader` (3.11) [COMPLETED] | Low to medium | Low | Low | Done: 4 tab screens, title 24, 44dp title row |
| `NavRowCard` (3.12) [COMPLETED] | Low to medium | Low | Low | Done: 5 catalogued files plus `SpeakingQueueBanner` and `LearnPathScriptPhase` |
| `SpeakingStudioDrawer` + `useSpeakingItemState` (3.13) [COMPLETED] | Low to medium | Medium | Medium | Done: hook in `features/dictionary/hooks/`, card-free drawer, dead practice mode removed |
| `ReviewStatusCard` (3.14) [COMPLETED] | Low | Low | Low | Done: empty and caught-up cards |
| `GlossaryWordDetail` (3.15) [COMPLETED] | Low | Low | Low | Done: 2 sheets; story gloss audio fallback |

## 8. Execution Batches (PR groups, recommended order)

1. **PR-1: `Pill` 2.1a Reading & Story.** Add the vertical-only hitSlop guardrail in tests/usage;
   migrate reading and story chips. Run targeted Pill/reading/story tests.
2. **PR-2: `Pill` 2.1b Dictionary, Surcofo, Alphabet & Writing (+ Settings/Feedback chips).** Includes
   `FeedbackSheetModal` category chips, `SettingsScreen` retry chip, `SentenceWordBuilder` hint pill.
3. **PR-3: `Pill` 2.1c static badges + solid semantic tones.** Add `solidSuccess`,
   `solidTerracotta`, `solidError`; migrate static badges and writing score pills; remove
   `StruggleWordsCard.missPill` radius override.
4. **PR-4: `AudioIconButton` scale + circular audio (2.3).** Add `xl`, `hero`, `solid`, `paused`;
   migrate `LetterCard`, `StorySentenceCard`, `QuizFeedbackDock`, `SertoTileBuilder`, `StudyTableCard`,
   `ScriptIntroCardView`, `WordOfTheDayCard`; update audio tests.
5. **PR-5: `SuryoyeButton` remaining CTAs (2.2) + `QuizOptionList` StoryComprehension (2.5).** Small,
   independent fixes; add a11y state to `QuizOptionList`; 320dp long-option check.
6. **PR-6: Foundation primitives `SurfaceCard` + `SectionHeader` + `NoticeBox` (3.2-3.4).** Add
   components + unit tests with no call-site migrations first, then a second commit/migration wave:
   adopt across Reading/Naslag, Exam, Les, Alfabet, Review, Settings; migrate `EmptyStateView inline`
   (2.4) in the same wave (it depends on `SurfaceCard`); move `FeedbackSheetModal`/`SettingsScreen`
   cards/banners.
7. **PR-7: `ResultSummaryLayout` + `ProgressSummaryCard` (3.5-3.6).** Migrate LessonSummaryView,
   ReviewSummaryView, ScriptLessonSummaryView (+ remove extra SafeArea in ScriptLessonScreen),
   AlphabetPracticeSummary, ExamGateView, StoryComprehensionView completion, FeedbackConfirmationView
   (embedded); migrate the 3 progress cards; keep ExamReportLayout.
8. **PR-8: Reading cleanup `ExerciseEvalButtons` + `ExerciseAnswerBlock` (3.7-3.8).** Standardize
   order to `[Nog oefenen | Begrepen]`; replaces GroupedGrammarCard/ExerciseFocusView answer and eval
   blocks and OpenQuestionCard answer block; confirm ADR-012 sizes below 500.
9. **PR-9: `SessionTopBar` (3.1) [COMPLETED].** Added `layout/SessionTopBar.tsx`, migrated the 4
   session screens, and moved mute pills to the wrapping `statusStrip`.
10. **PR-10: `AudioPlaybackControls` (3.9) [COMPLETED].** Migrate `AudioPromptCard`, `LessonIntroCard`,
    `AlphabetPracticeScreen` prompt card, `ShadowRecorderControl` Phase 1; speed toggles in
    `StoryReadingView` and `ReadingAudioBar` to `Pill`; run speaking/audio tests.
11. **PR-11: `BottomDock` (3.10) [COMPLETED].** Migrate LessonFooterBar, ReviewSessionScreen dock,
    ScriptLessonBottomDock, StoryComprehensionView footer, WritingActionBar, StoryReadingView bottom
    dock, ReadingAudioBar; verify keyboard lift and safe-area insets.
12. **PR-12: `TabScreenHeader` (3.11) + `NavRowCard` (3.12) [COMPLETED].** Migrate Stats, LearnPath, ReviewLobby,
    Dictionary headers; migrate ReferenceLibraryPane story/surcofo rows, Review struggle card,
    Dashboard placement cards, ChapterStoryPathRow available card.
13. **PR-13: `SpeakingStudioDrawer` + `useSpeakingItemState` (3.13) + `ReviewStatusCard` (3.14)
    (+ optional `GlossaryWordDetail` 3.15) [COMPLETED].** Split speaking state/UI; unify review shell and tokens;
    run speaking and review tests.

Each PR should keep `npm run typecheck` to the end of the code task and let CI own lint, formatting,
`check:arch`, and full tests. For UI changes, check 320dp, font scaling, dark mode tokens, and
single-haptic ownership.
