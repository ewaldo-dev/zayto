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
- [ ] Same name and count for "Moeilijke woorden" on Practice and Progress. "Oefen je N fouten"
      on Start stays: it is a different selection (today's mistakes).
- [ ] One word row for Reference and Progress: Serto large enough (about 22 to 24) without
      clipped vowels, in a fixed order of Serto, Latin and Dutch.
- [ ] Reference: more space between the audio button and the chevron (touch target at least 48),
      and explain or remove the gold stripe on the left.
- [ ] Learning path: fix the clipped progress bar on the active lesson card.
- [ ] Learning path: show what can be tapped (Fasetoets 2 with "Eerder doen", finished lessons).

### Then (polish)

#### Start

- [ ] "Ga verder" only once on the hero card, with the Dutch lesson title as the clear heading
      and fewer lines. A new lesson states its length only once.
- [ ] "Ga verder" and "Start les" as a full-width button.
- [ ] Latin and Serto in the hero never collide, also with long titles or narrow screens.
- [ ] Daily goal shows the target, not only the XP. The Fase 2 tile does not look like an error.
- [ ] Word of the day more compact, above the fold, in the same card style as the rest, with
      the audio button centered on the word block.
- [ ] Greeting and Serto in the header optically aligned; a fitting greeting at night.
- [ ] Less empty horizontal space in the level and streak pill.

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

### Detailed findings

Second, more precise round of the review.

#### App-wide

- Duplicated flows: daily goal and phase appear on Start and Progress; practicing mistakes showed
  up on Start, Practice and inside Progress.
- Word cards differ: Reference puts bold Dutch top left with Serto squeezed right, Progress puts
  Serto top left, Start lets Serto float with large vertical gaps.
- Serto is too small and cramped where the learner has to read it, above all in Reference.
- Light warm gray text on beige (weekdays, chapter counters, locked phases) looks below 4.5:1.
- Maroon, olive, terracotta and gold are mixed without a fixed meaning.
- Settings icon is on Start and Progress, missing on Learning path and Reference, and replaced by
  "Geluid aan" on Practice.
- The stacked diamond icon of Practice looks heavier and taller than the other tab icons.
- Action rows use round icon boxes on Start and rounded squares on Practice.
- Naming differs: "Het schrift (Deel 1)" / "Overgeslagen via Fasetoets 1 (92%)" on Learning path
  against "Deel 1: Het schrift" / "Aangetoond op 29 dec 2026" on Progress.

#### Start

- The hero packs nine elements for a running lesson with "GA VERDER" twice; a new lesson reports
  its length in three places.
- "Ga verder" and "Start les" are small pills bottom right next to secondary text.
- With "Aydarbo hat?" the transliteration and Serto almost touch.
- "Bayto" and "Aydarbo hat?" sit above the Dutch lesson title, so the main title is unclear.
- The daily goal tile shows "2055 XP" or "55 XP" without the goal of 60 XP.
- Phase tile: a green fill in a maroon border reads as an error (Fase 2, 3/4); the white pill with
  a maroon border looks broken next to the dark ones (Fase 3, 0/4).
- Word of the day always falls below the fold, even in the shortest screen state.
- Its card has a stray accent stripe, a large gap above the Serto and a low audio button.
- "Brix ramšo / Goedenavond" hangs lower than the Serto and still says "Goedenavond" at 02:10.
- The level and streak pill has much empty horizontal padding.

#### Learning path

- The progress bar on the active card is cut off by the rounded corners and has no empty track.
- "Eerder doen" under Fasetoets 2 has no button, card, link color or arrow.
- Finished rows such as "Hallo & bedankt 100%" show no sign that they can be opened.
- The dark border around the finished script part draws more attention than the active path.
- "DEEL 2: BASISCURSUS" and "FASE 2: EERSTE GESPREKKEN" are almost the same size.
- The timeline under active node 4 nearly disappears into the background.

#### Practice

- The hero puts "4 tekens open" directly above "4 tekens oefenen".
- About the lower 35% of the screen stays empty.
- "Geluid aan" sits where Settings is elsewhere and does not say what it mutes.
- Card colors (olive, terracotta, pink) have no link with the primary action color.
- Metadata differs: "Moeilijke woorden (10)" without duration, "15 woorden klaar (korte ronde)",
  and "± 3 min" on Start.

#### Reference

- The audio button is about 8 to 10dp from the chevron: high risk of mis-taps.
- Short words ("azzën", "atën") look small next to the audio button and Dutch takes the lead.
- The gold stripe on every card has no explanation.
- An extra line between the tabs and the search field adds noise.
- The underlined letter in "Olafbeṯ" reads like a rendering error and differs from "Het schrift".
- It is not visible whether the list is filtered or sorted like this by default.

#### Progress

- The expanded Fase 2 card is two screens high: chapters, vocabulary, a large button and five
  word cards in one block with a maroon side border.
- The vocabulary statuses use olive and gray shades that are hard to tell apart.
- Level card: two green rings without meaning, a broken line at "behaald)", and a full bar without
  a track that looks like a divider.
- This week: no legend for bud and flower, a wavy line that suggests a trend, and no pointer from
  the selected day to "Donderdag (vandaag)".
- "karyo(m.ev.)" misses a space, right above "kort (m.ev.)".
- Locked phase cards (Fase 3 to 6) have gray text on dark beige.

#### Dropped or adjusted after clarification and code check

- "Scherm melden" overlap: dropped, it only appears after a screenshot, on purpose.
- Renaming "Oefen je N fouten" to "Moeilijke woorden": dropped, they are two selections.
- Missing pill divider and greeting `alignItems`: already in the code; the height difference comes
  from the Serto font and Android font padding.
- Extra finding: word of the day could pick any of 1833 items, including sentences up to 90
  characters. `getWordOfTheDay()` now limits the length.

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
