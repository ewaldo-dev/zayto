# Backlog stories: five tabs UX review and review forecast discovery

## ZAY-120: UX review of practice, word rows and readability on the five tabs

| Field | Value |
| --- | --- |
| Priority | High (closed test is running) |
| Status | Backlog |
| Label | Improvement |
| Milestone | 2. App UX, notifications and gamification |
| Related | ZAY-6, ZAY-117, ZAY-80, ZAY-121 |
| Linear | https://linear.app/zayto-dev/issue/ZAY-120 |

### Goal

The learner finds practice in one place, recognizes words the same way on every screen, and can
read and tap everything comfortably.

### First (biggest gain)

- [ ] Progress: replace the "Moeilijke woorden Top 5" list and the "Oefen deze woorden" button
      inside the expanded phase card with one row showing the count that opens the exercise.
- [ ] Same name and count for difficult words on Start, Practice and Progress.
- [ ] One word row for Reference and Progress: Serto large enough (about 22 to 24) without
      clipped vowels, in a fixed order of Serto, Latin and Dutch.
- [ ] Reference: more space between the audio button and the chevron (touch target at least 48),
      and explain or remove the gold stripe on the left.
- [ ] Learning path: fix the clipped progress bar on the active lesson card.
- [ ] Learning path: show what can be tapped (Fasetoets 2 with "Eerder doen", finished lessons).

### Then (polish)

#### Start

- [ ] "Ga verder" only once on the hero card, with a clearer title and fewer lines.
- [ ] Daily goal shows the target, not only the XP. The Fase 2 tile does not look like an error.
- [ ] Word of the day more compact and in the same card style as the rest.
- [ ] Greeting and Serto in the header aligned.

#### Practice

- [ ] Do not repeat the same count in the top card.
- [ ] One style for practice rows: color, icon shape, and count with duration.
- [ ] Reconsider where "Geluid aan" and "Stil oefenen" live (in the session or in Settings).

#### Progress

- [ ] Level card: one ring, daily goal on one line, no loose green stripe.
- [ ] This week: legend for bud and flower, straight line, visible selected day.
- [ ] Vocabulary bar: make the three green shades easier to tell apart.
- [ ] Locked phase cards and finished parts calmer and easy to read.

#### General

- [ ] One name and status for "Deel 1: Het schrift" on Learning path and Progress.
- [ ] Learning path: clear hierarchy between part and phase headings, visible timeline.
- [ ] A fixed place for Settings and equally weighted tab bar icons.
- [ ] Reference: remove the line under the tabs, show the active filter, sticky lesson headers.
- [ ] Consider renaming "Olafbeṯ" to "Schrift" or "Alfabet".
- [ ] Data: a space before brackets, as in `karyo(m.ev.)` (8 Latin forms and 1 translation).

### Out of scope

The "Scherm melden" button, a new color palette (including the hex colors from the review), and new
features such as a review forecast or practice per chapter (see
ZAY-121 below).

### State of the code (1 January 2027)

- `PassportStageCard.tsx` renders `StruggleWordsCard` inside the phase card.
- `DictionaryWordRow.tsx` and `StruggleWordsCard.tsx` each use their own row. The shared component
  is `WordListRow` (ADR-020).
- `PassportVocabOverview.tsx` has three green shades and already 2 px gaps.
- The claim that gray text fails WCAG AA was not adopted: the token values reach about 5 to 6 to 1.
- The other visual points were not checked on a device.

### Reference images

Layout and hierarchy sketches, not a final design. Colors come from `SuryoyePalette`; where a
sketch and the text differ, the text wins.

| Tab | Sketch |
| --- | --- |
| Start | ![Start](assets/zay-120-start.svg) |
| Learning path | ![Learning path](assets/zay-120-learning-path.svg) |
| Practice | ![Practice](assets/zay-120-practice.svg) |
| Reference | ![Reference](assets/zay-120-reference.svg) |
| Progress | ![Progress](assets/zay-120-progress.svg) |

## ZAY-121: Discovery of a review forecast and practice per chapter

| Field | Value |
| --- | --- |
| Priority | Low |
| Status | Backlog |
| Label | Feature |
| Related | ZAY-120 |
| Linear | https://linear.app/zayto-dev/issue/ZAY-121 |

### Goal

Find out whether learners benefit from seeing what is coming and from picking a chapter to
practice, before building anything.

### Questions to answer

- [ ] Do testers ask for this, for example in the closed test?
- [ ] Does "Morgen 12 woorden" motivate a return, or does it feel like a backlog?
- [ ] What does practice per chapter add next to "Vroeg herhalen" and the chapter actions on the
      learning path?
- [ ] Can this be done without changing review planning (ADR-024)?
- [ ] What is the smallest version, and does it fit on Practice without making it busier?

### Done when

Each idea has a decision (build, later or not) with a short reason.

### Out of scope

Building.

### Reference image

A sketch, not a screenshot of the current app.

![Practice sketch](assets/zay-120-practice.svg)
