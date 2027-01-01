# Exams, Anti-Cheat Proctoring & SRS Progression

## 1. Exam Formats & Conjunctive Scoring

| Exam Type | Key Format | Questions | Time Limit | Content Composition |
|---|---|---|---|---|
| **Chapter Exam** | `chapter_<lessonId>` | 12 | 240s (4 min) | Up to 50% weakest chapter words (unsolved mistakes first per `compareStruggle`, then fewest repetitions), up to 2 learned spiral review words from earlier chapters (`orderIndex > 1`), remainder from chapter. `>= 50%` open production (`nl_to_surayt_type` + `serto_tile_build` with 2 extra distractor tiles), 3 `serto_only_to_nl`, 3 `audio_only`. |
| **Phase Exam** | `phase_<phaseId>` | 20 | 420s (7 min) | 18 words, spread evenly over the chapters of the phase (`>= 50%` open production) + 2 real `dialogue_listen` sentences (falls back to `audio_only` if fewer than 4 sentences exist). Each attempt continues in a fixed mixed order per chapter (`phaseExamSelection.ts`), so words only return once a chapter runs out. |

**Conjunctive Scoring (`mobile/src/features/exam/engine/examEvaluator.ts`):**
A learner passes **only** if:
- The number of correct answers reaches the total of the chosen level, **AND**
- Every tested pillar (`serto_reading`, `listening`, `production`) has at least half right, rounded up, on every level.

| Level (`examLevelOptions.ts`, ADR-027) | Total | 12 questions | 20 questions | 24 questions |
|---|---|---|---|---|
| Soepel (`lenient`) | 65% | 8 | 13 | 16 |
| Normaal (`normal`, default) | 75% | 9 | 15 | 18 |
| Streng (`strict`) | 90% | 11 | 18 | 22 |

The level is fixed when an attempt starts. The early Fasetoets 1 ticks off a script lesson when its section reaches the same level (4, 5, or 6 of 6). Script lessons themselves pass at the level total.

Modalities rotate across attempts (`attemptNumber`) and multiple-choice options are never reused within the same exam.

### Taking a Phase Exam Early (ADR-025)

The exam of the current phase is open as soon as the phase is. Fasetoets 1 has its own entry, `ScriptExamEntryScreen.tsx`: 24 questions with script lessons left, 20 after all six, and a start screen before an early attempt or a repeat. `ExamEntryScreen.tsx` decides what opens, before a clock or session exists:

| Situation | Opens |
|---|---|
| Running or expired session | Exam (an expired one is booked as a timed-out attempt) |
| Open remediation, lock, or all chapters passed | Exam screen with its own gate or start |
| Some chapters not passed yet, or a corrupt session | Start screen with the consequences |

- **Passed:** the next phase opens and unpassed chapters show as "Overgeslagen". They stay open, never count as pending, and never become the next action.
- **Failed:** chapters and words stay as they were. The 5-question remediation first explains words the learner never answered.
- **Either way:** answers earn XP and make the day active, but change no SRS card. An exam aborted before the first answer books no activity.

## 2. Defense-in-Depth Proctoring State Machine

Implemented across `useExamController.ts` and `useExamProctoring.ts` (isolated route `exam/[key]` with `gestureEnabled: false`, `selectable={false}`, unlimited audio replays at normal speed only (no `0.75x`), no Latin hints, no mid-exam answer reveals, and 30s per-question inactivity timeout).

```mermaid
stateDiagram-v2
    [*] --> GateCheck
    GateCheck --> RemediationGate : "needsRemediation == true & no active session"
    GateCheck --> Active : "Start new or resume persisted exam_sessions"

    RemediationGate --> RemediationLesson : "User taps 'Oefen mijn fouten (5 vragen)'"
    RemediationLesson --> Active : "5 questions completed -> clearRemediation()"

    Active --> PrivacyShield : "AppState == inactive"
    PrivacyShield --> Active : "AppState == active"

    Active --> BackgroundStrike : "AppState == background"
    BackgroundStrike --> Active : "Strike 1 -> Replace current question & persist"
    BackgroundStrike --> Failed : "Strike 2 -> Forced abort"

    Active --> SplitScreenBlock : "Width delta > 40px OR height < 75% after 350ms without keyboard"
    SplitScreenBlock --> Active : "Full screen restored (question already replaced)"

    Active --> Evaluated : "All questions answered"
    Active --> Failed : "Total timer == 0 OR user confirms Back/Abort"

    Evaluated --> Passed : "total AND every pillar reach the level of the attempt"
    Evaluated --> Failed : "Conjunctive threshold not met"

    Passed --> [*] : "Record passed, award +40 XP, update SRS (chapter exams only)"
    Failed --> [*] : "Set needsRemediation = 1, store missedWordIds, update SRS (chapter exams only)"
```

### Android Keyboard vs. Split-Screen Disambiguation
To prevent false-positive split-screen blocks when opening the keyboard on `nl_to_surayt_type` questions:
1. Width changes (`> 40px`) block immediately (software keyboards never change screen width).
2. Height drops (`< 75%` of initial height) check both `keyboardVisibleRef` and React Native 0.88's synchronous `Keyboard.metrics()?.height`, plus a **350ms grace window** canceled if `keyboardDidShow` fires.

## 3. Chapter Progression & SRS Multi-Channel Mastery Gate

```mermaid
stateDiagram-v2
    state "Chapter State (LessonRepository)" as CS {
        upcoming --> in_progress : "learnedWords >= 1 (repetitions >= 1)"
        in_progress --> ready_for_exam : "learnedWords >= totalWords"
        ready_for_exam --> passed : "Chapter Exam passed"
    }

    state "SRS Card Lifecycle (srs.ts + tracker.ts)" as SRS {
        new --> learning : "1st answer"
        learning --> review : "correct answer AND repetitions >= 2"
        review --> learning : "lapse (first answer of the day is wrong)"
    }

    state "Mastery, derived on read (srsMastery.ts)" as MS {
        strong : strong memory (stability >= 21 AND recall chance >= 0.85)
        strong --> mastered : "enough pillars since the last lapse"
        strong --> almost_mastered : "a pillar is missing"
    }
```

Words need 3 pillars, base letters 2, and letter variants and vowels 1. Mastery fades without a write once the recall chance drops below 85%, and returns after a successful review. See ADR-024 in [decisions.md](decisions.md).

Completed (`passed`) chapters open a compact Action Sheet on the Learning Path offering **Snel opfrissen** (`?mode=refresh`, 8 quiz-only questions), **Hoofdstuktoets opnieuw**, and the **Hoofdstuk-woordenlijst** with direct audio playback.
