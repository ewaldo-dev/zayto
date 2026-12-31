# Goal Gradient Effect: UX Audit & Analysis

This document audits every progress bar, ring, percentage, and `0/N` counter in the Zayto mobile app (`mobile/src`). It contains findings and UX design suggestions only, with no code changes or code snippets.

---

## 1. What the Goal Gradient Effect Actually Is (and Isn't)

It is easy to confuse three separate UX concepts when looking at empty bars and `0%` labels:

| Concept | Definition | Real motivation driver | Risk if misused |
| --- | --- | --- | --- |
| **Goal Gradient Effect** (Hull, 1932; Kivetz et al., 2006) | People accelerate effort **the closer they feel to a finish line**. Motivation rises as remaining distance shrinks. | Clear, reachable milestones; visible remaining distance; strong momentum near completion ("2 left", "almost there"). | None when tied to real milestones. Weakens if the denominator is huge (e.g. `0 / 1,200` words feels endlessly far away). |
| **Endowed Progress Effect** (Nunes & Drèze, 2006) | People are more likely to start and finish when they feel they already have a **head start** (e.g. 2/10 already stamped instead of 0/8). | Counting a real initial action (e.g. opening the briefing, creating a profile, finishing step 1) as earned starting momentum. | Feels manipulative or buggy if a bar shows fill while the label right next to it says `0` or `0%`. |
| **Optical Minimum Floor** (visual craft) | Ensuring non-zero progress (e.g. 2 of 1,200 words = 0.16%) is physically visible as a sliver instead of disappearing under 1 pixel. | Confirms that the learner's effort registered immediately. | None, as long as it only applies when real progress is `> 0`, not at exact `0`. |

### Honest answer on `minPct`

- **Users cannot tell the difference between `4%` and `5%`.** Debating exact single-digit `minPct` floors is not where Goal Gradient leverage lives.
- **Forcing a fake non-zero fill at exact `0`** contradicts honest progression and breaks trust when the bar fails to visibly grow after the first real action (the "stuck bar" feeling).
- **A small starting fill *does* make sense** in one specific case: **in-session bars** (lesson, review, script lesson, alphabet practice). Once the learner opens a session, they have genuinely crossed the starting line. Visually anchoring the start of the active session communicates "you are already underway."
- **For long-term metrics** (XP, daily goal, dictionary vocabulary, self-assessed reading comprehension), **smaller goals and clearer proximity framing** beat artificial fill floors every time.

---

## 2. Where the App Already Handles Progress Well

These areas already provide strong starting momentum or clear proximity cues:

- **Lesson session top bar** (`LessonScreen`): starts with a small visible fill once the lesson is open.
- **Review session top bar** (`ReviewSessionScreen`): starts with a small visible fill once review begins.
- **Dashboard course strip, Part 1** (`CourseProgressStrip`): highlights the active script lesson with a border and shows half-filled state for in-progress script lessons.
- **Dashboard course strip, Part 2** (`CourseProgressStrip`): gives in-progress chapters a clearly visible partial fill so early chapter work never looks invisible.
- **Passport active stage ring** (`ActiveProgressRingSvg`): always displays a visible arc on the currently active stage.
- **Exam pillar score cards** (`PillarScoreCard`): keep even very low scores visually legible as a small bar segment.
- **Review & script lesson summaries** (`ReviewSummaryView`, `ScriptLessonSummaryView`): apply a minimum visible sliver once the user has earned `> 0` XP or completed `> 0` lessons.
- **Qëryono reading pagination** (`ReadingPaginationBar`): tracks current page out of total pages, so it never reads `0%`.

---

## 3. Codebase Findings & UX Suggestions

### A. Active Session & Navigation Surfaces (Highest Leverage)

| Surface | Current finding | Why it matters (UX) | Suggestion (no code) |
| --- | --- | --- | --- |
| **Alphabet practice** (`AlphabetPracticeScreen`) | Top progress bar starts completely empty (`0%`) on question 1 before answering, unlike Lesson and Review sessions. | Inconsistent session rhythm; feels unstarted even though the learner is already answering question 1. | Align with Lesson and Review so the bar shows a subtle starting anchor once question 1 is on screen. |
| **Script lesson briefing** (`ScriptLessonScreen`) | Progress bar stays completely empty (`0%`) during the briefing screen, then jumps once exercises start. | The briefing *is* the first step of the lesson (classic endowed-progress opportunity). | Count entering the briefing as the start of the lesson so the bar immediately feels underway. |
| **Dashboard lesson hero card** (`HeroLessonCards`) | New unstarted lessons show an empty progress track inside the main hero card. | The single most prominent CTA on the home screen looks visually flat for a brand-new lesson. | Replace the empty track on unstarted lessons with either a round-level preview ("Round 1 of X, ± Y min") without an empty bar, or a clear "step 1 ready" visual anchor. Avoid pairing an empty bar with zero progress. |
| **Learning path active card** (`ActivePathCard` / `activePathCardModel`) | The bottom edge progress line is hidden entirely until at least 1 word is learned. | Works cleanly (avoids a fake 0% bar), but loses visual continuity between the first unstarted chapter and an in-progress chapter. | Either keep it hidden until real progress exists (cleanest honest choice), or show the full subtle track with a tiny start marker only when the learner has already opened the lesson before. |
| **Dashboard course strip, Part 2** (`CourseProgressStrip`) | Before the first chapter has any learned words, every segment in the phase strip is uniformly blank, unlike Part 1, which borders the active script lesson. | Without highlighting *which* segment you are currently working on, the whole phase reads as a blank wall. | Highlight the active (first unpassed) chapter segment with the same border treatment already used in Part 1. |
| **Passport expanded phase card** (`PassportStageCard`) | Chapter segments look uniformly blank before any chapter reaches an in-progress state. | Same issue as the dashboard strip: no visual anchor showing where the learner currently stands. | Highlight the active chapter segment consistently with the dashboard strip. |

### B. Real Data & Long-Term Metrics (Needs Care Around Honesty)

| Surface | Current finding | UX analysis | Suggestion (no code) |
| --- | --- | --- | --- |
| **Rank hero card** (`RankHeroCard`) | Outer level ring, inner daily XP ring, and linear daily XP bar are all completely empty/hidden at `0` XP. | A small visual start sliver at `0` XP can feel welcoming on day one, *as long as* it clearly looks like a "starting marker" (not earned XP) and the text honestly says `0 / daily goal`. | If adding a start indicator at `0` XP, pair it with proximity framing for the *first micro-step* (e.g. "Earn your first XP today") so the learner sees how tiny the first win is. |
| **Passport vocabulary overview** (`PassportVocabOverview`) | Shows `0 / <large total>` (e.g. full dictionary/curriculum size) with an empty bar. | **This is the single strongest anti-goal-gradient screen in the app.** A huge denominator makes early progress (`3 / 1,200`) feel pointless and invisible. | Two-part recommendation: (1) apply an optical minimum visibility floor once learned words are `> 0` so early words are always visible on the bar; (2) shift framing toward the *current milestone or chapter* (or add a gentle starter line at `0`) instead of emphasizing a massive `0 / total`. |
| **Reading exercises header** (`ExerciseSummaryHeader`) | Explicitly designed as honest self-evaluation: shows `0 of N understood`, `0%`, and an empty bar. | Putting an artificial fill on a **self-assessment** checklist would actively mislead learners into thinking they marked something understood when they didn't. | Keep the bar and percentage strictly honest (`0%` until marked). Instead of altering the bar, improve the empty state with a short actionable prompt (e.g. encouraging the learner to mark their first understood item) and rely on the 3 smaller section tabs (`Begrip`, `Grammatica`, `Verdieping`) as bite-sized Goal Gradient milestones. |
| **Script ink mosaic** (`ScriptInkMosaicSection`) | Displays `0/6` script lessons done, `Geleerd 0/56`, and `Beheerst 0/56` alongside three empty mosaic groups. | The mosaic tiles themselves are a strong visual metaphor (filling stones one by one). The three separate `0/...` counters stacked together add early heaviness. | Keep all counts honest. Make the **current script group / next few stones** feel closer rather than emphasizing all 56 at once, or simply leave the mosaic as-is and focus on motivating the first lesson (`S1`). |

---

## 4. Recommended Priority Order (Biggest UX Impact First)

> **Status (ZAY-9, ADR-026):** 1, 2, and 3 are done (alphabet practice and the script lesson briefing start with the same small fill as a lesson), 4 is done for the vocabulary bar, and 5 is done with starter copy. The chosen daily goal replaces the fixed 100 XP.

1. **Break up big denominators (true Goal Gradient):** Emphasize the nearest reachable milestone (current round, current chapter, remaining items in this tab) on `PassportVocabOverview` and `HeroLessonCards`.
2. **Make the active position unmistakable:** Give the active chapter segment a subtle border in `CourseProgressStrip` (Part 2) and `PassportStageCard`, matching Part 1.
3. **Unify active-session momentum:** Align `AlphabetPracticeScreen` (question 1) and `ScriptLessonScreen` (briefing) with the starting rhythm already used in `LessonScreen` and `ReviewSessionScreen`.
4. **Optical visibility for tiny real progress:** Ensure `PassportVocabOverview` renders a visible sliver as soon as the learner has `> 0` words learned so early effort never looks ignored.
5. **Handle exact `0` honestly:** Use inviting starter copy (and optional clearly-styled start marker on `RankHeroCard`) instead of pretending `0%` self-assessments or `0` words are already partially completed.
