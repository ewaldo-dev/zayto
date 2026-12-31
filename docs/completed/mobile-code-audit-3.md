# Shared UI Components Audit: Zayto Mobile (Round 2 Follow-Up)

**Status:** Done (archived 2026-12-31). All prioritized follow-ups in section 5 are completed. One
manual check is still open: the migrated cards and the welcome-back dock on a device.

Date: 2026-12-29
Scope: Read-only audit of shared UI adoption, remaining duplications, and primitive API health across
`mobile/src/` (React Native / Expo). No application code was changed.
Baseline: `mobile/src/components/suryoye-ui/` (30 primitives + barrel), `ADR-019` through `ADR-021`
in `docs/decisions.md`, `docs/completed/mobile-code-audit-2.md`, and `AGENTS.md`.

## 1. Current Adoption Snapshot

Shared UI consolidation from the 2026-12-26 audit is broadly complete across all 16 feature folders:

- **Modals and sheets:** Only 1 raw `<Modal>` remains outside `suryoye-ui`
  (`mobile/src/components/shell/LevelUpModal.tsx`, exempted by ADR-019/021). All 12 bottom sheets
  use `BottomSheet` and `SheetHeader`.
- **Linear progress bars:** Every standard linear progress bar uses `SmoothProgressBar` (8 files:
  `ExamTopBar`, `OnboardingScreen`, `ChapterStoryScreen`, `ActivePathCard`, `PillarScoreCard`,
  `HeroLessonCards`, `RankHeroCard`, and `ReadingPaginationBar`).
- **Core primitives:** Wide adoption of `Pill` (73 files), `SurfaceCard` (58 files), `SuryoyeButton`
  (46 files), `NoticeBox` (25 files), `SectionHeader` (22 files), `EmptyStateView` (19 files),
  `BottomDock` (10 files), `ResultHero` (10 files), and `ResultSummaryLayout` (8 files).
- **Touchables and color tokens:** Zero `TouchableOpacity` usages remain. Only 1 hardcoded hex color
  remains outside `theme/`: `shadowColor: "#000000"` in
  `mobile/src/features/dictionary/components/AlphabetIndexRail.tsx:334` (should use `CARD_SHADOW` or
  a theme shadow token).
- **Audio controls:** `Volume2` usages across features are inside `Pill`, `SuryoyeButton`,
  `SheetActionRow`, or mute toggles rather than hand-rolled circular speaker buttons.

## 2. Remaining Duplications and Unjustified "Snowflakes"

Applying ADR-020 strictly (dropping 1-2px spacing, radius, or tint exceptions):

### 2.1 Screens and feature components bypassing existing primitives

1. **Hand-rolled bottom dock in Onboarding** (`mobile/src/features/onboarding/OnboardingScreen.tsx:169-227`)
   - Renders a local `<View testID="onboarding-bottom-dock">` with `theme.background` and
     `theme.border` instead of `<BottomDock tone="background">`. The 2-4px compact-height padding
     difference does not justify a separate dock shell.
2. **Duplicate toggle row in Onboarding**
   (`mobile/src/features/onboarding/components/OnboardingReadyStep.tsx:58-100`)
   - Duplicates the exact layout constants (`ROW_PADDING_H = 16`, `ICON_SLOT_WIDTH = 28`,
     `ROW_GAP = 12`, `minHeight: 52`) and `Pressable` + `Switch` accessibility pattern of
     `SettingsToggleRow` in `mobile/src/features/settings/components/SettingsRow.tsx`, while
     `mobile/src/features/backup/SaveOfferScreen.tsx:88-101` already reuses `SettingsToggleRow`.
3. **Duplicate external-link row in About** (`mobile/src/features/settings/AboutScreen.tsx:57-90`)
   - Defines a local `AboutLinkRow` (`Pressable` + title + sublabel + `ExternalLink`) even though
     `SettingsActionRow` (`trailing="external"`, `accessibilityRole="link"`) already lives in the
     same feature folder (`mobile/src/features/settings/components/SettingsRow.tsx:49-115`).
4. **Hand-rolled elevated cards instead of `SurfaceCard`**
   - `mobile/src/features/stats/components/OliveBranchWeekCard.tsx:131-137`: raw `<View>` with
     `theme.surfaceElevated`, `theme.border`, and `CARD_SHADOW` instead of `SurfaceCard`.
   - `mobile/src/features/dashboard/components/WordOfTheDayCard.tsx:17-27`: raw `<View>` with
     `borderRadius: 20` and a 4px terracotta left border instead of `SurfaceCard padding="none"`.
   - `mobile/src/features/stats/components/PassportStageCard.tsx:63-74`: raw `<View>` duplicating
     `SurfaceCard` surface, border, and disabled surface logic for a 1.5px active border and top
     accent bar.
5. **Hand-rolled buttons and links where `SuryoyeButton` or `NavRowCard` fit**
   - `mobile/src/features/dictionary/components/WordDetailPracticeBar.tsx:67-90`: hand-rolled
     `writeBtn` (`Pressable`, `minHeight: 44`, `borderRadius: 12`, `PenTool` + `"Schrijf"`) should
     use `SuryoyeButton size="sm" variant="secondary"`.
   - `mobile/src/components/exercises/ShadowComparePanel.tsx:236-250`: hand-rolled
     `shadow-rerecord-btn` (`Pressable` with `RotateCcw` + `"Opnieuw opnemen"`) sits directly above
     two `SuryoyeButton variant="ghost"` actions; migrate to `SuryoyeButton variant="ghost" size="sm"`
     or `Pill`.
   - `mobile/src/features/dictionary/components/DictionaryListChrome.tsx:16-38`:
     `DictionaryQuickLinksBar` is a hand-rolled `Pressable` bar (`paddingVertical: 8`) that can use
     `SuryoyeButton size="sm" variant="secondary"` or `NavRowCard`.
6. **Duplicate radio-card list in Onboarding**
   (`mobile/src/features/onboarding/components/OnboardingProfileStep.tsx:53-94`)
   - Hand-rolls 3 `Pressable` radio cards (`titleNl`, `subtitleNl`, circular check indicator) that
     mirror `SheetOptionRow` (`accessibilityRole="radio"`, `selected`, `title`, `subtitle`).
7. **Status card overlap in Review**
   (`mobile/src/features/review/components/ReviewStatusCard.tsx`)
   - Wraps `SurfaceCard` with a centered icon circle, title, body, and action slot, overlapping with
     `ResultHero` inside `SurfaceCard` and `EmptyStateView variant="inline"`.

## 3. Prop Soup and Escape Hatches Inside `suryoye-ui/`

Several primitives have grown past the ADR-020 guideline (`<= 6` props, no legacy escape hatches),
and `BottomSheet.tsx` exceeds the 500 LOC review ceiling in `AGENTS.md`:

| Primitive | LOC | Props | Concrete Bloat / Escape Hatches |
|---|---:|---:|---|
| `overlays/BottomSheet.tsx` | 512 | 19 | Exceeds 500 LOC ceiling. Callers pass 6 snowflake `maxHeight` strings (`"78%"`, `"82%"`, `"84%"`, `"86%"`, `"88%"`, `"90%"`), custom `contentPaddingHorizontal` (`16` vs `20`), `maxWidth={600}`, `showHandle={false}` (`LetterDetailModal` only), and `scrollContentContainerStyle`. Standardize on 1-2 height presets and one horizontal padding token. |
| `controls/Pill.tsx` | 348 | 13+ | 12 `PillTone` values (5 `solid*` + 7 soft/neutral) plus `textStyle` escape hatch (used only in `ExamTopBar.tsx` for `tabular-nums` + color override, and `ScriptQuizStage.tsx` for font-size tweaks). |
| `controls/SuryoyeButton.tsx` | 230 | 14 | `labelStyle` escape hatch used in 4 files (`ShadowComparePanel.tsx`, `ShadowSpeakStage.tsx`, `ShadowWebFallback.tsx`, `LevelUpModal.tsx`) for 1-2px font tweaks or text color overrides. Drop overrides and remove `labelStyle`. |
| `overlays/SheetHeader.tsx` | 201 | 14 | `closeVariant?: "circle" \| "plain"` splits sheets into two close-button styles (6 sheets pass `"plain"`, others use `"circle"`). Unify on one style and remove `closeVariant`. |
| `controls/SegmentedControl.tsx` | 357 | 12 | Combines two visual models (`track` vs `cards`) and 4 flags (`scrollable`, `responsiveStack`, `animated`, `ignoreReselect`). Review whether all combinations remain needed across its 6 consumers. |
| `layout/ScreenTopBar.tsx` | 238 | 11 | Covers both `inline` and `two-tier` layouts; keep `titleAccessory`, `bordered`, and `style` minimal. |
| `layout/ScrollOverflowHint.tsx` | 288 | 5 | 0 external consumers outside `suryoye-ui/` (used only internally by `BottomSheet`). Remove from `suryoye-ui/index.ts` re-exports. |
| `overlays/SheetRows.tsx` | 183 | 10 / 6 | `SheetActionRow` has only 1 external consumer (`LearningPathActionSheet`). Meanwhile `SettingsActionRow` and `SettingsToggleRow` live in `features/settings/`. |

Minor token note outside `suryoye-ui`: `mobile/src/components/shell/AudioErrorBanner.tsx:91` uses
`theme.primarySoft` behind an `errorText` icon instead of `theme.errorSoft` (or matching `NoticeBox`
error tokens).

## 4. Promotion Candidates vs. Genuine Local Patterns

### Worth promoting to `@suryoye-ui` (Rule of Three met)

- **Settings / preference rows (`ListActionRow` / `ListToggleRow`):** `SettingsActionRow` and
  `SettingsToggleRow` live in `features/settings/components/SettingsRow.tsx`, are cross-imported by
  `features/backup/SaveOfferScreen.tsx`, and are duplicated in `OnboardingReadyStep.tsx` and
  `AboutScreen.tsx`. Promoting pure-UI action/toggle rows to `@suryoye-ui` with a tight API removes
  cross-feature imports and both duplicates.

### Patterns that genuinely belong local (keep separate)

- **Exam and proctoring chrome:** `ExamTopBar.tsx` (isolated 1s countdown state, leave-warning
  strikes, non-selectable text) and `ExamWarningBanner.tsx` (already composes `NoticeBox` + `Pill` +
  `SmoothProgressBar`).
- **A/B shadowing playback rail:** `ShadowComparePanel.tsx:170-234` (`Native -> Jouw stem` triggers
  audio playback with an arrow divider, not a mutually exclusive value selector).
- **Self-evaluation dual-tone row:** `ExerciseEvalRow.tsx` (unselected initial state, distinct
  semantic colors per button, and opaque `surface` + tint overlay to guarantee dark-mode WCAG AA
  contrast over any card surface).
- **Connected writing stage stepper:** `WritingStageStepper.tsx` (connected 3-step progress nodes
  with completion checkmarks and connectors; prevents narrow-screen pill truncation).
- **Domain-specific bilingual chips and tiles:** `LetterCard.tsx` (Serto glyph carrier + sibling audio
  button),
  `VowelTabView.tsx` (Bet-carrier Serto diacritic tiles), and `DashboardQuickTiles.tsx` (2-column
  metric bento tiles using `PressableScale`).
- **Platform and shell overlays:** `FeedbackPromptBanner.tsx` (`expo-blur` floating screenshot
  trigger) and `LevelUpModal.tsx` (full-screen celebration modal, ADR-019/021).
- **Serto typography and learning-path rails:** `DualScriptText`, `MixedScriptText`, `padSertoText`,
  and `LearnPathPhaseSection`/`LearnPathScriptPhase` rails (ADR-019/020 high-risk boundary).

## 5. Prioritized Follow-Up Shortlist

| Priority | Action | Impact | Effort | Risk | Notes and Invariants |
|---:|---|---|---|---|---|
| 1 | [COMPLETED] **Tighten `BottomSheet` and `SheetHeader` APIs** (remove snowflake `maxHeight` percentages, `contentPaddingHorizontal`, `showHandle={false}`, and `closeVariant="plain"`; split `BottomSheet.tsx` below 500 LOC; stop exporting `ScrollOverflowHint` from `@suryoye-ui`). | High | Medium | Medium | Preserve `useKeyboardHeight({ insideModal: true })`, modal-local `<SafeAreaProvider>`, and 4-sided safe-area insets (ADR-019). |
| 2 | [COMPLETED] **Remove `SuryoyeButton.labelStyle` and `Pill.textStyle` escape hatches** (drop 1-2px font/color overrides in `ShadowComparePanel`, `ShadowSpeakStage`, `ShadowWebFallback`, `LevelUpModal`, and `ScriptQuizStage`; keep `ExamTopBar` timer tabular without opening arbitrary `textStyle`). | High | Low | Low | Do not touch proctoring logic in `ExamTopBar`; verify WCAG AA contrast tokens on `LevelUpModal` and disabled buttons. |
| 3 | [COMPLETED] **Promote `SettingsActionRow` / `SettingsToggleRow` to `@suryoye-ui` and migrate duplicates** (`OnboardingReadyStep.tsx`, `AboutScreen.tsx`, and `SaveOfferScreen.tsx`). | Medium | Medium | Low | Preserve `>= 44pt` (`52dp`) touch targets and web/native `Switch` accessibility semantics. |
| 4 | [COMPLETED] **Migrate remaining hand-rolled docks and cards** (`OnboardingScreen.tsx` dock -> `BottomDock`; `OliveBranchWeekCard.tsx`, `WordOfTheDayCard.tsx`, `PassportStageCard.tsx` -> `SurfaceCard`; `ReviewStatusCard.tsx` -> `ResultHero` + `SurfaceCard`). | Medium | Low | Low | Check compact-height onboarding layout and 320dp wrap safety; drop 2-4px radius/padding snowflakes. |
| 5 | [COMPLETED] **Clean up remaining hand-rolled buttons and minor token drift** (`WordDetailPracticeBar.tsx` `writeBtn`, `ShadowComparePanel.tsx` `shadow-rerecord-btn`, `DictionaryListChrome.tsx` `DictionaryQuickLinksBar` -> `SuryoyeButton`/`NavRowCard`; `AlphabetIndexRail.tsx` `#000000` -> `CARD_SHADOW`; `AudioErrorBanner.tsx` icon background token). | Low-Med | Low | Low | Keep `DictionaryListChrome` aligned with `DICT_LAYOUT_HEIGHTS` (`FlatList` `getItemLayout`). |
| 6 | [COMPLETED] **Align `OnboardingProfileStep` radio cards with `SheetOptionRow`** (share one radio-row visual contract across onboarding and option sheets). | Low | Low | Low | Keep `accessibilityRole="radio"` and `accessibilityState={{ selected }}` intact. |

### Completion notes

Sections 1 to 4 describe the state at audit time. Deviations for the completed priorities:

- **Priority 1:** every sheet has one height (86%, or 100% above the keyboard), 20dp side padding, a
  600dp maximum width, a handle, and a scroll hint. `BottomSheet` went from 19 to 11 props and its
  frame lives in the internal `BottomSheetFrame.tsx`. The close button is a real 44x44 target.
- **Priority 2:** disabled filled buttons now use `textMuted` (`>= 4.5:1`), so instructions such as
  "Luister eerst naar je stem" stay readable without an override. `secondary` and `ghost` keep
  `disabledText`, because they have no fill to lose. `Pill` uses `tabular-nums` on every non-Syriac
  label, so the exam timer needs no extra prop. `LevelUpModal` uses `variant="saffron"`.
- **Priority 3:** the rows live in `mobile/src/components/suryoye-ui/controls/SettingsRow.tsx` under
  their existing names. The whole toggle header is one `switch` with one row-owned haptic (the inner
  `Switch` only shows state), and `icon` is optional. `SaveOfferScreen` already used the row. Also
  migrated: the feedback link in `AboutScreen` and both toggles in `FeedbackSheetModal`.
  Later, `SettingsRowGroup` took over the dividers and `SettingsTextRow` replaced the last local row.
- **Priority 4:** the onboarding dock, the three stats and dashboard cards, and `ReviewStatusCard`
  (now `ResultHero size="sm"` in a `SurfaceCard`) are done. The cards take the shared 16 radius and
  no shadow, and the active passport stage has a 1px border. Also migrated: the `WelcomeBackScreen`
  dock and the extra shadow on `StruggleWordsCard`.
- **Priority 5:** `writeBtn` and `shadow-rerecord-btn` are done, and `DictionaryQuickLinksBar` no
  longer exists. The rail callout keeps its own elevation (`CARD_SHADOW` would flatten a floating
  bubble) and only shares the shadow color. `AudioErrorBanner` is unchanged: the theme has no
  `errorSoft`, and `primarySoft` is what the `NoticeBox` error tone uses.
- **Priority 6:** `SheetOptionRow` with role `radio` now sets `checked` as well as `selected`.
- **Button icons:** `SuryoyeButton` takes icon components and owns their color and size.
