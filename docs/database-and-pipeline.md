# Database Schema & Scraper Pipeline

## SQLite Entity-Relationship Diagram

The bundled `mobile/assets/database/surayt.db` ships with **18 tables** (47 lessons, 1,833 words, 614 sentences, 1,801 pre-seeded `srs_cards`, 323 paradigms with 2,249 forms, `content_version = 37`). Further user tables such as `exam_results`, `exam_sessions`, `study_milestones`, `speaking_progress`, and `feedback_outbox` are ensured at runtime via `CREATE TABLE IF NOT EXISTS` in `mobile/src/db/clientSchemaBootstrap.ts`. The diagram shows the core tables only; `mobile/src/db/schema.ts` is the full source. The SRS tables `srs_item_pillars` and `sentence_practice`, and the newer SRS columns and indexes, are ensured on every start by `mobile/src/db/srsSchemaBootstrap.ts`.

```mermaid
erDiagram
    app_meta {
        TEXT key PK
        TEXT value
    }
    lessons {
        TEXT id PK
        TEXT slug UK
        TEXT title_nl
        TEXT title_surayt_lat
        TEXT title_surayt_serto
        TEXT location_theme
        INTEGER order_index
        TEXT description_nl
    }
    words {
        TEXT id PK
        TEXT lesson_id FK
        TEXT surayt_lat
        TEXT surayt_lat_search
        TEXT surayt_serto
        TEXT surayt_serto_unvocalized
        TEXT root_radicals
        TEXT part_of_speech
        TEXT gender
        TEXT plural_lat
        TEXT plural_serto
        TEXT translation_nl
        TEXT translation_en
        TEXT translation_de
        TEXT audio_url
        TEXT audio_local
        TEXT category
    }
    verb_conjugations {
        INTEGER id PK
        TEXT word_id FK
        TEXT tense
        TEXT person
        TEXT surayt_lat
        TEXT surayt_serto
    }
    sentences {
        TEXT id PK
        TEXT lesson_id FK
        TEXT surayt_lat
        TEXT surayt_serto
        TEXT surayt_serto_unvocalized
        TEXT translation_nl
        TEXT translation_en
        TEXT translation_de
        TEXT category
        TEXT audio_url
        TEXT audio_local
        TEXT word_tokens_json
    }
    srs_cards {
        TEXT item_id PK
        TEXT item_type
        TEXT status
        REAL easiness_factor
        REAL stability
        REAL difficulty
        INTEGER interval_days
        INTEGER repetitions
        INTEGER lapses
        INTEGER correct_streak
        INTEGER total_reviews
        INTEGER total_correct
        INTEGER avg_response_ms
        INTEGER last_reviewed_at
        INTEGER next_review_at
        INTEGER meaning_qualified
        INTEGER archived_at
    }
    srs_review_logs {
        INTEGER id PK
        TEXT item_id
        TEXT skill_pillar
        INTEGER rating
        INTEGER is_correct
        INTEGER response_time_ms
        INTEGER reviewed_at
        TEXT attempt_type
        TEXT item_type
        REAL elapsed_days
        REAL stability_before
        REAL stability_after
        REAL difficulty_before
        REAL difficulty_after
        INTEGER interval_days_before
        INTEGER interval_days_after
    }
    srs_item_pillars {
        TEXT item_id PK
        TEXT skill_pillar PK
        INTEGER passed_at
    }
    sentence_practice {
        TEXT sentence_id PK
        INTEGER correct_streak
        INTEGER lapses
        INTEGER last_practiced_at
    }
    daily_activity {
        TEXT date_iso PK
        INTEGER study_seconds
        INTEGER reviews_completed
        INTEGER lessons_completed
        INTEGER xp_earned
    }
    exam_results {
        TEXT exam_key PK
        TEXT exam_type
        INTEGER passed
        INTEGER best_score
        INTEGER attempts
        INTEGER needs_remediation
        TEXT remediation_word_ids_json
        INTEGER passed_at
    }
    exam_sessions {
        TEXT exam_key PK
        TEXT exam_type
        TEXT questions_json
        TEXT answers_json
        INTEGER current_index
        INTEGER leave_warnings
        INTEGER started_at
        INTEGER time_limit_sec
        TEXT status
    }

    lessons ||--o{ words : "contains"
    lessons ||--o{ sentences : "contains"
    words ||--o{ verb_conjugations : "conjugates"
    words ||--o| srs_cards : "tracked_by"
    srs_cards ||--o{ srs_review_logs : "logged_in"
    srs_cards ||--o{ srs_item_pillars : "proven_by"
    sentences ||--o| sentence_practice : "practised_in"
```

### SRS storage (ADR-024)

- **Registry:** `srs_cards.archived_at` marks cards whose content is gone, plus old sentence cards. Every start, content sync, and restore reconciles it. Counters and queues read active cards only, through the predicates in `srsCardQueries.ts`.
- **Audit log:** `attempt_type` is `scheduled`, `extra_practice`, `retry`, or `contextual_practice` (sentences). Logs from before FSRS-5 have no memory state before and after.
- **Pillars:** `srs_item_pillars` holds what was proven since the last lapse, so no query scans the log for it.
- **Migration:** `prepareSrsStorage()` runs on native and web. Each data step is one transaction with a flag in `app_meta`; after a failure it runs again on the next start. It also brings back cards that the old model hid (overdue words ten per day). A failing database probe never imports the bundled asset over the existing file; only a damaged file is renamed aside and replaced (`damagedDatabase.ts`).

## Native vs. Web Database Initialization & `content_version` Sync

- **Native (`mobile/src/db/client.ts`):** 100% offline-first and persistent via `expo-sqlite` (`WAL` mode, foreign keys enabled). On app upgrades where the bundled `surayt.db` has a higher `content_version` in `app_meta`, `syncBundledContentIfNeeded()` executes a JS-driven `withTransactionSync` UPSERT that refreshes static content (`lessons`, `words`, `sentences`, `verb_conjugations`, `paradigms`, `paradigm_forms`) and inserts missing `srs_cards` via `INSERT OR IGNORE`, preserving all user progress (`srs_cards`, `srs_review_logs`, `srs_item_pillars`, `sentence_practice`, `daily_activity`, `exam_results`, `exam_sessions`). Studied cards of removed content are archived, not deleted.
- **Web (`mobile/src/db/client.web.ts`):** Loads `sql-wasm.wasm` from the local app bundle, checks its SHA-256 digest (no CDN fetch), and initializes `surayt.db` into an **in-memory** `sql.js` database (intended for browser preview; non-persistent across full page reloads).

```mermaid
sequenceDiagram
    participant App as RootLayout
    participant Client as client.ts (Native)
    participant LocalDB as Local surayt.db
    participant SeedDB as Bundled surayt.db

    App->>Client: initializeDatabase()
    Client->>LocalDB: Check if lessons table exists
    alt First install or empty DB
        Client->>LocalDB: importDatabaseFromAssetAsync(forceOverwrite: true)
    else Existing populated DB
        Client->>SeedDB: Read app_meta.content_version
        Client->>LocalDB: Read app_meta.content_version
        alt bundledVersion > localVersion
            Client->>LocalDB: withTransactionSync()
            Note over Client,LocalDB: UPSERT lessons, words, sentences, conjugations
            Note over Client,LocalDB: INSERT OR IGNORE new srs_cards
            Note over Client,LocalDB: Preserve existing SRS, streaks & exam_results
            Client->>LocalDB: Update app_meta.content_version
        end
    end
    Client->>LocalDB: Ensure exam_results & exam_sessions tables
    Client-->>App: Return Drizzle ORM instance
```

## Paradigms

`paradigms` holds complete tables of forms (a verb tense, "to have", a color); `paradigm_forms` holds the forms. No screen reads them yet.

- **Source of truth:** `scraper/data/paradigms.json`. Edit that file, never the database. `scraper/tests/integration/test_bundled_paradigms.py` fails when the two differ.
- **Required per form:** Latin, Serto, and Dutch. Optional values are `NULL`, never an empty string.
- **`origin`:** `learner` was reviewed by a learner of Surayt, `source` comes from the course.
- **`word_id`:** the word card with the same form and meaning. Audio comes from that card.
- **Ids:** `par_<root>_<stem>_<tense>` or `par_<kind>_<name>`, with a digit for each letter with a diacritic (`š` is `s1`). Ids never change.
- **Order:** both writers replace all rows after the words, forms deleted first and inserted last, in one transaction.
- **Bundled databases:** from version 37 on, missing or empty paradigm tables fail the update.
- **Rebuild:** `db_builder.py` writes the paradigms as its last step and stops when a linked word is missing. `--clean-rebuild` currently stops on `w_u19_smme_856cf3` and `w_p05_korax_8a8520`, which the seed alone does not produce. It has removed the old file by then; restore it with git.

## Python Data & Audio QA Pipeline

```mermaid
flowchart LR
    Source["textbook.surayt.com"] --> Scraper["slomo_surayt_scraper.py (Playwright)"]
    Scraper --> Seed["surayt_seed.json"]
    Seed --> Norm["unicode_normalizer.py (NFC + West Zow'e)"]
    Norm --> Builder["db_builder.py (Idempotent UPSERT)"]
    Builder --> DB["mobile/assets/database/surayt.db"]
    Seed --> QA1["verify_audio.py (HTTP 200 check)"]
    Seed --> QA2["audit_silence.py (ffmpeg dB check)"]
```

### Runbook Commands

```bash
cd scraper
.\.venv\Scripts\Activate.ps1

# Run unit & isolated SQLite integration tests (safe, uses tmp_path)
pytest -v

# Rebuild bundled SQLite DB from surayt_seed.json
# (use a version above the current content_version, or the app will not sync)
python processors/db_builder.py --version 38

# Write only the paradigms from data/paradigms.json (add --dry-run to check the file)
python processors/paradigm_builder.py --bump-version 38

# Verify all remote MP3 URLs return HTTP 200 and contain audible speech
python verify_audio.py
python audit_silence.py
```
