# Feature Guardrails: Excluded Anti-Patterns & Alternatives

This document defines the **10 gamification and UX patterns that must not be built into Zayto**, backed by empirical research and concrete anti-examples. It also lists the **10 prioritized positive design directions** to use instead when improving learner motivation and retention.

Use this document alongside [AGENTS.md](../AGENTS.md) Section 8 (UI & UX Design Rules) and ADR-014 in [decisions.md](decisions.md) whenever proposing or reviewing new features.

> Note on language: Prose is in English per repository policy. Quoted strings in Dutch illustrate verbatim learner-facing copy or anti-examples.

---

## Quick Reference Matrix

| # | Excluded Anti-Pattern | Core Risk | Allowed Alternative |
|---|---|---|---|
| 1 | Guilt and punishment for absence | Avoidance and drop-off after lapses | Self-chosen daily goal + streak safety net (`#2`) and forgiving growth metaphor (`#7`) |
| 2 | Distracting effects during an exercise | Extraneous cognitive load, impaired recall | Celebrations and micro-animations strictly after the learning task (`#8`) |
| 3 | Public leaderboards and hard competition | Lower intrinsic motivation and performance | Visible mastery growth and personal progress (`#1`) |
| 4 | Time pressure and countdown timers | Anxiety and fast guessing over careful reading | Self-paced exercises + optional Focus mode (`#3`) |
| 5 | Random loot boxes and loose coins | Overjustification and gambling-like loops | Meaningful cultural rewards and real-world bridges (`#5`) |
| 6 | Extensive human avatar builder or dress-up shop | Reduced focus and self-objectification | Abstract/stylized guide or co-learning companion (`#9`) |
| 7 | Childish pet chores detached from the language | Off-task behavior and irrelevance | Co-learning guide that speaks practiced Surayt (`#9`) |
| 8 | Rewarding trivial repetition like real learning | Gaming the system without retention | Real mastery progression tiers (`#1`) |
| 9 | Harsh error sounds and hollow automatic praise | Foreign language anxiety and lower persistence | Subtle toggleable audio/haptics (`#4`) + specific process praise (`#5`) |
| 10 | Overloaded menus and gender/age segmentation | Choice overload and stereotyping | Bounded thematic choices (2-4 options) (`#6`) + small theme set (`#10`) |

---

## Feature Review Decision Gate

Before approving any new motivation, reward, visual, or personalization feature, run it through this check:

```mermaid
flowchart TD
    A["New feature proposal"] --> B{"Adds motion, sound burst, or<br/>timer during a learning exercise?"}
    B -- Yes --> R["Reject or move to<br/>post-exercise screen"]
    B -- No --> C{"Uses guilt, loss, streaks without<br/>safety net, or harsh error cues?"}
    C -- Yes --> R2["Reject: replace with neutral<br/>pause and gentle re-entry"]
    C -- No --> D{"Adds random loot, public ranks,<br/>off-task chores, or > 4 choices?"}
    D -- Yes --> R3["Reject or reduce to<br/>2-4 meaningful options"]
    D -- No --> E{"Segments users by gender/age or<br/>rewards trivial re-clicks equally?"}
    E -- Yes --> R4["Reject: keep demographic-neutral<br/>and tied to real mastery"]
    E -- No --> F["Approve for design and<br/>implementation"]
```

---

## Excluded Anti-Patterns and Empirical Basis

### 1. Guilt and punishment for absence

**Do not build:**
- A crying, sick, or dying character after two missed days.
- Lost lives or hearts on mistakes.
- Push notifications such as `"Je olijfboom gaat dood, kom snel terug!"`.

**Empirical basis:**
- **Lin, J. J., Mamykina, L., Lindtner, S., et al. (2006).** *Fish'n'Steps: Encouraging Physical Activity with an Interactive Computer Game.* In *UbiComp 2006: Ubiquitous Computing* (LNCS 4206, pp. 261-278).
  - *Core finding:* Showed a sad virtual fish during low activity; this discouraged inactive participants from looking at their progress or opening the app at all.
- **Consolvo, S., et al. (2008).** *Activity Sensing in the Wild: A Field Trial of UbiFit Garden* (CHI 2008) & *Flowers or a Robot Army? Encouraging Awareness & Activity with Personal, Mobile Displays* (UbiComp 2008).
  - *Core finding:* Deliberately designed positive reinforcement instead of punishment (directly addressing the *Fish'n'Steps* problem): during inactivity, the garden simply stays empty with no illness or penalty.
- **Epstein, D. A., Kang, J. H., Pina, L. R., Fogarty, J., & Munson, S. A. (2016).** *Reconsidering the Device in the Drawer: Lapses as a Design Opportunity in Personal Informatics.* Proceedings of UbiComp '16.
  - *Core finding:* Study of 141 lapsed users showing how guilt and frustration around pauses (*lapses*) and poorly framed return messages affect the likelihood of coming back.

**Instead:** Use a self-chosen daily goal with a forgiving streak safety net (Alternative `#2`) and a paused, non-punitive growth metaphor (Alternative `#7`).

---

### 2. Distracting effects during a learning exercise

**Do not build:**
- A dancing mascot next to a Serto word.
- Explosions of confetti or stars after every single tap while the learner is still reading or writing.

**Empirical basis:**
- **Harp, S. F., & Mayer, R. E. (1998).** *How Seductive Details Do Their Damage: A Theory of Cognitive Interest in Science Learning.* *Journal of Educational Psychology*, 90(3), 414-434.
  - *Core finding:* Interesting but task-irrelevant illustrations and details (*seductive details*) disrupt retention of core material during learning; moving them to the *end* of a lesson reduced this harm.
- **Pink, A., & Newton, P. M. (2020).** *Decorative animations impair recall and are a source of extraneous cognitive load.* *Advances in Physiology Education*, 44(3), 376-382.
  - *Core finding:* Purely decorative animations alongside learning content impair recall and increase perceived extraneous cognitive load.
- **Sundararajan, N., & Adesope, O. (2020).** *Keep it Coherent: A Meta-Analysis of the Seductive Details Effect.* Springer.
  - *Core finding:* Meta-analysis confirming across a broad set of studies that interesting but irrelevant additions in instructional material hinder learning.

**Instead:** Keep exercise screens calm and move all richer celebrations and micro-animations strictly after the learning task (Alternative `#8`).

---

### 3. Public leaderboards and hard competition

**Do not build:**
- Weekly leagues with promotion and demotion zones (e.g. `"Je zakt naar de degradatiezone, scoor snel 200 XP!"`) that push learners to chase points instead of learning Surayt.

**Empirical basis:**
- **Hanus, M. D., & Fox, J. (2015).** *Assessing the effects of gamification in the classroom: A longitudinal study on intrinsic motivation, social comparison, satisfaction, effort, and academic performance.* *Computers & Education*, 80, 152-161.
  - *Core finding:* Students in a course with leaderboards and badges showed *lower* intrinsic motivation, satisfaction, and sense of autonomy over time than students without those elements.
- **Toda, A. M., Valle, P. H. D., & Isotani, S. (2018).** *The Dark Side of Gamification: An Overview of Negative Effects of Gamification in Education.* In *Higher Education for All* (Springer, pp. 143-156).
  - *Core finding:* Systematic mapping study identifying **leaderboards** as the most cited element associated with negative learning effects, with performance loss as the most frequently reported outcome.
- **Almeida, C., Kalinowski, M., et al. (2023).** *Negative effects of gamification in education software: Systematic mapping and practitioner perceptions.* *Information and Software Technology*, 156, 107142.
  - *Core finding:* Analysis of 87 studies reporting negative effects: badges, leaderboards, competitions, and points are most frequently linked to motivation problems and degraded performance.

**Instead:** Show visible personal mastery growth and real progress markers without public comparison (Alternative `#1`).

---

### 4. Time pressure and countdown timers

**Do not build:**
- A flashing red 10-second countdown timer per question.
- "Blitz rounds" that reward fast guessing over calm, accurate Serto reading.

**Empirical basis:**
- **Huang, R., Ritzhaupt, A. D., Sommer, M., et al. (2020).** *The impact of gamification in educational settings on student learning outcomes: a meta-analysis.* *Educational Technology Research and Development*, 68(4), 1875-1901.
  - *Core finding:* Meta-analysis (30 studies, N = 3,083) in which timed activities showed a smaller, non-significant effect size than untimed learning environments, noting time pressure as an unpleasant stressor.
- **Wang, A. I., & Tahir, R. (2020).** *The effect of using Kahoot! for learning - A literature review.* *Computers & Education*, 149, 103818.
  - *Core finding:* Review of 93 studies on quiz gamification highlighting time pressure to answer, insufficient thinking time, and fear of losing as explicit sources of learner stress.

**Instead:** Keep practice untimed and offer calm control via *Focus-modus* and adjustable Serto font sizing (Alternative `#3`).

---

### 5. Random loot boxes and loose coins

**Do not build:**
- A spinning prize wheel or loot box granting random bonus coins and gems after a lesson, disconnected from what the learner actually mastered.

**Empirical basis:**
- **Lepper, M. R., Greene, D., & Nisbett, R. E. (1973).** *Undermining children's intrinsic interest with extrinsic reward: A test of the "overjustification" hypothesis.* *Journal of Personality and Social Psychology*, 28(1), 129-137.
  - *Core finding:* Classic experiment behind the *overjustification effect*: participants given an expected extrinsic reward for an activity later showed less intrinsic interest than participants without that reward.
- **Deci, E. L., Koestner, R., & Ryan, R. M. (1999).** *A meta-analytic review of experiments examining the effects of extrinsic rewards on intrinsic motivation.* *Psychological Bulletin*, 125(6), 627-668.
  - *Core finding:* Meta-analysis of 128 experiments confirming that expected tangible rewards undermine intrinsic motivation (and even more strongly in children than in college students).
- **Mekler, E. D., et al. (2017).** *Towards understanding the effects of individual gamification elements on intrinsic motivation and performance.* *Computers in Human Behavior*, 71, 525-534.
  - *Core finding:* Points, levels, and leaderboards acted solely as extrinsic incentives for task quantity, with no significant effect on perceived competence or intrinsic motivation.
- **Zendle, D., & Cairns, P. (2018).** *Video game loot boxes are linked to problem gambling: Results of a large-scale survey.* *PLOS ONE*, 13(11), e0206767.
  - *Core finding:* Large-scale survey (n = 7,422) showing that the randomized, gambling-like mechanism of *loot boxes* correlates more strongly with problem gambling than other in-game purchases.

**Instead:** Offer meaningful cultural rewards, proverbs with audio, and real-world bridges (Alternative `#5`).

---

### 6. Extensive human avatar builder or dress-up shop

**Do not build:**
- A store menu with dozens of hairstyles, eyes, shoes, and glasses purchased with earned coins.

**Empirical basis:**
- **Kao, D., & Harrell, D. F. (2015).** *Toward Avatar Models to Enhance Performance and Engagement in Educational Games.* MIT.
  - *Core finding:* Across two experiments (N = 508) in an educational game, participants with a simple abstract shape avatar completed significantly more levels (M = 1.65 vs. 1.08, p = 0.0001) and reported more enjoyment than those with a customized human-likeness avatar (*Mii*).
- **Kao, D., & Harrell, D. F. (2018).** *Exploring the Effects of Dynamic Avatar on Performance and Engagement in Educational Games.*
  - *Core finding:* Follow-up study (N = 997) showing that abstract avatars provide healthy psychological distance (*detachment*) during practice, protecting learners from personally internalizing mistakes.
- **Fox, J., Bailenson, J. N., & Tricase, L. (2013).** *The embodiment of sexualized virtual selves: The Proteus effect and experiences of self-objectification via avatars.* *Computers in Human Behavior*, 29(3), 930-938.
  - *Core finding:* Demonstrates how appearance-focused human avatars (especially with the user's own face or sexualized traits) can amplify self-objectification and body-focused thoughts.

**Instead:** If a companion is used at all, keep it minimal, stylized, and focused on learning Surayt together (Alternative `#9`).

---

### 7. Childish pet chores detached from the language

**Do not build:**
- Daily maintenance tasks such as feeding, petting, washing, or putting a character to bed to keep it happy.

**Empirical basis:**
- **Nicholson, S. (2015).** *A RECIPE for Meaningful Gamification.* In L. Wood & T. Reiners (Eds.), *Gamification in Education and Business* (Springer, pp. 1-20).
  - *Core finding:* Explains why game elements must be meaningfully tied to the real-world activity (*meaningful gamification*) rather than detached mini-games or artificial rewards.
- **Andrade, F. R. H., Mizoguchi, R., & Isotani, S. (2016).** *The Bright and Dark Sides of Gamification.* Proceedings of the International Conference on Intelligent Tutoring Systems (ITS 2016), pp. 176-186.
  - *Core finding:* Identifies *off-task behavior* (distraction caused by game elements unrelated to the learning content) and over-reliance on extrinsic triggers as major risks in digital learning environments.
- **Almeida, C., Kalinowski, M., et al. (2023).** *Negative effects of gamification in education software: Systematic mapping and practitioner perceptions.* *Information and Software Technology*, 156, 107142.
  - *Core finding:* Lists *irrelevance* (game elements disconnected from the actual learning goal) as one of the five most frequently reported negative effects in educational software.

**Instead:** Keep any guide tightly coupled to Surayt phrases the learner has actually practiced (Alternative `#9`).

---

### 8. Rewarding trivial repetition as heavily as real learning

**Do not build:**
- Progress or streak loops where replaying the very first lesson with three already-known words effortlessly fulfills the daily goal or streak requirement.

**Empirical basis:**
- **Baker, R., Walonoski, J. A., Heffernan, N. T., Roll, I., Corbett, A. T., & Koedinger, K. R. (2008).** *Why Students Engage in "Gaming the System" Behavior in Interactive Learning Environments.* *The Journal of Interactive Learning Research*, 19, 185-224.
  - *Core finding:* Shows that 10 to 40% of learners in interactive learning software exploit system properties (*gaming the system*) to advance without truly learning the material, a pattern repeatedly linked to weaker learning outcomes.
- **Almeida, C., Kalinowski, M., et al. (2023).** *Negative effects of gamification in education software: Systematic mapping and practitioner perceptions.* *Information and Software Technology*, 156, 107142.
  - *Core finding:* Reports *gaming the system* and cheating as common side effects when point or reward systems are poorly calibrated.
- **Mekler, E. D., et al. (2017).** *Towards understanding the effects of individual gamification elements on intrinsic motivation and performance.* *Computers in Human Behavior*, 71, 525-534.
  - *Core finding:* Confirms that standalone points primarily increase task *quantity* rather than automatically improving learning quality or intrinsic motivation.

**Instead:** Anchor visible progress and rewards to genuine mastery levels (*Nieuw*, *In opbouw*, *Beheerst*) and honest exam/SRS criteria (Alternative `#1`).

---

### 9. Harsh error sounds and hollow automatic praise

**Do not build:**
- A loud red error buzzer on every mistake.
- The same generic automatic shout on every right answer (e.g. `"Wauw! Geweldig! Fantastisch!"`).

**Empirical basis:**
- **Hattie, J., & Timperley, H. (2007).** *The Power of Feedback.* *Review of Educational Research*, 77(1), 81-112.
  - *Core finding:* Synthesis of 12 meta-analyses (196 studies): generic praise directed at the person (*praise*, average d = 0.12) is among the least effective feedback forms because it carries little learning information; feedback works best when threat to self-esteem is low.
- **Kluger, A. N., & DeNisi, A. (1996).** *The Effects of Feedback Interventions on Performance: A Historical Review, a Meta-Analysis, and a Preliminary Feedback Intervention Theory.* *Psychological Bulletin*, 119(2), 254-284.
  - *Core finding:* Meta-analysis of 607 effect sizes showing that more than one-third of feedback interventions *worsened* performance, particularly when feedback shifts attention away from the task toward the self/ego.
- **Mueller, C. M., & Dweck, C. S. (1998).** *Praise for Intelligence Can Undermine Children's Motivation and Performance.* *Journal of Personality and Social Psychology*, 75(1), 33-52.
  - *Core finding:* Six experiments showed that generic praise for talent/intelligence (unlike specific process and effort feedback) leads to lower enjoyment, stronger focus on performance goals, and faster quitting after mistakes.
- **Horwitz, E. K., Horwitz, M. B., & Cope, J. (1986).** *Foreign Language Classroom Anxiety.* *The Modern Language Journal*, 70(2), 125-132.
  - *Core finding:* Foundational study on *foreign language anxiety* demonstrating how strongly fear of making mistakes affects learners' self-esteem and can trigger avoidance behavior.

**Instead:** Pair soft, neutral toggleable audio/haptics (Alternative `#4`) with specific process feedback tied to real progress (Alternative `#5`).

---

### 10. Overloaded choice menus and automatic gender/age segmentation

**Do not build:**
- A screen displaying 25 themes and settings at once.
- Onboarding prompts asking whether the learner is male or female to automatically alter visuals or rewards.

**Empirical basis:**
- **Iyengar, S. S., & Lepper, M. R. (2000).** *When Choice is Demotivating: Can One Desire Too Much of a Good Thing?* *Journal of Personality and Social Psychology*, 79(6), 995-1006.
  - *Core finding:* Large choice sets seem attractive upfront, yet demotivate learners and lead to lower satisfaction and weaker task performance than a small, clear set of options.
- **Chernev, A., Bockenholt, U., & Goodman, J. (2015).** *Choice overload: A conceptual review and meta-analysis.* *Journal of Consumer Psychology*, 25(2), 333-358.
  - *Core finding:* Meta-analysis confirming that large and complex choice sets reduce satisfaction and confidence while increasing regret and decision deferral (*choice overload*).
- **Koivisto, J., & Hamari, J. (2014).** *Demographic differences in perceived benefits from gamification.*
  - *Core finding:* Empirical study (N = 195) showing that perceived *ease of use* of gamification decreases with age.
- **Hyde, J. S. (2005).** *The Gender Similarities Hypothesis.* *American Psychologist*, 60(6), 581-592.
  - *Core finding:* Review of 46 meta-analyses showing that men and women are far more similar psychologically than different (78% of measured gender differences are negligible to small).
- **Yee, N. (2015/2016) - Quantic Foundry.** *Gender Differences in Gaming Motivations Align with Stereotypes, but Small Compared to Age* (N = 107,100).
  - *Core finding:* Large-scale player data showing that age explains two to three times as much variance in gaming motivation as gender, with roughly 87% overlap between men and women even on the largest measured gender difference.

**Instead:** Offer 2-4 bounded thematic choices (Alternative `#6`) and 3-4 unlockable atmosphere themes without demographic profiling (Alternative `#10`).

---

## Prioritized Positive Alternatives (What to Build Instead)

| Priority | Direction | Broadly Effective For | Concrete Examples (with Dutch UI Copy) |
|---|---|---|---|
| 1 | **Visible mastery growth and real progress** | Men, women, children, youth, 30+, seniors | Words and Serto glyphs move through real levels (*Nieuw* -> *In opbouw* -> *Beheerst*, like WaniKani); clear counter of everyday Surayt words recognized without hints; passport stamp with date and score after each stage. |
| 2 | **Self-chosen daily goal and fair streak with safety net** | Men, women, youth, 30+, seniors | Choose *Rustig (3 min)*, *Regelmatig (6 min)*, or *Intensief (10 min)* at onboarding; a 12-day streak stays intact via an earned rest day on busy work or family days. Built in ZAY-9 (ADR-026) with goals of 30, 60, and 100 XP. |
| 3 | **User control over game cues (*Focus-modus*) and reading comfort** | Men, women, 30+, seniors | One clear toggle for *Focus-modus* that hides streaks, XP, and celebrations; direct Serto font sizing (*Normaal / Groot / Extra groot*) and separate toggles for sound and haptics. |
| 4 | **Immediate, subtle audio and haptic feedback (toggleable)** | Men, women, children, youth, 30+ | Soft tap haptic when picking a glyph or word card (like Drops); short warm chime on correct answers that steps up half a tone at 3, 5, and 8 in a row; soft neutral tick on mistakes instead of a harsh buzzer; a softer, neutral double note when a step is finished that the app did not judge. |
| 5 | **Meaningful cultural rewards, real-world bridges, and specific praise** | Men, women, youth, 30+, seniors | End-screen bridge: *"Je kunt nu vragen hoe het gaat - probeer 'šlomo, aydarbo hat?' vandaag eens tegen je oom of oma."* Unlock an authentic Surayt proverb or warm family expression with audio; specific process praise: *"De drie klinkers waar je vorige week op struikelde gingen vandaag foutloos."* |
| 6 | **Bounded thematic choice (2 to 4 options)** | Men, women, youth, 30+, seniors | Choose which everyday theme to start within a phase: *Begroeten & beleefdheid*, *Aan tafel & eten*, or *Op bezoek bij familie*; during review choose between *Korte opfrisser (2 min)* or *Zwakke woorden bijspijkeren (5 min)*. |
| 7 | **Growing, forgiving world (no punishment)** | Men, women, children, youth, 30+, seniors | An olive branch progressing from bud to leaf to olive over the week, or an olive tree growing from sapling to full tree over months (like Forest or UbiFit Garden); skipping a week pauses growth calmly with nothing wilting. |
| 8 | **Rich celebrations and micro-animations strictly on rest moments** | Men, women, children, youth, 30+ | Screen stays completely calm during reading, listening, and writing; only after the lesson does XP count up smoothly, the daily ring close, a clean exam stamp animate, or a few calm olive leaves drift across the summary screen. |
| 9 | **Co-learning guide or stylish companion (*Protege effect*)** | Women, children, youth (and men/30+ in mature form) | An understated, stylish travel companion or bird on the start/end screen that learns Surayt alongside the learner: greeting only with *"Šlomo!"* in week 1, then using practiced sentences a month later; warm non-childish response after tough rounds: *"Die verbindingsvorm blijft even wennen - mooi dat je hem weer hebt opgepakt."* |
| 10 | **Small set of unlockable atmosphere themes (3 to 4 choices)** | Women, children, youth | Unlock one of four calm color/atmosphere themes at major milestones for progress and passport screens: *Zandsteen*, *Olijfgaard*, *Avondlantaarn*, *Nachtblauw*; subtle cultural details near the olive tree such as a stone arch or warm lantern. |

---

## Pre-Implementation Guardrail Checklist

- [ ] During reading, listening, typing, and Serto tile exercises, the interface stays calm (zero decorative animations, zero countdown timers, zero confetti bursts).
- [ ] Lapses never trigger guilt, loss of lives, wilting visuals, or shaming push notifications.
- [ ] Feedback stays neutral on mistakes and specific/process-oriented on success (no generic personal praise).
- [ ] Progress and rewards tie directly to real mastery (never trivial re-clicks, random loot, or public leaderboards).
- [ ] Any menu or customization option stays bounded to 2-4 choices with zero gender/age profiling.
