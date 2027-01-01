---
name: device-test
description: >-
  Tests Zayto on a disposable Android emulator: puts a dev preset (XP, lessons, exams) into the
  installed release build, runs the Maestro routes, and simulates storage failures. Use when the
  user asks to "test on the emulator", "seed progress", "run a Maestro flow", "check the backup
  flow on Android", "take a screenshot of this screen on Android", or in Dutch "test op de
  emulator", "testvoortgang klaarzetten", "voortgang in de database zetten", "draai Maestro",
  "test de back-up", "test met volle opslag". Not for Jest, iPhone, Expo Go, or a real phone.
---

# Device test

Run this only when the user asks for an emulator check (`AGENTS.md`, section 6).
All commands run from `mobile/`.

## Commands

```bash
npm run device -- build                 # production APK with all clips into .verify/apk/
npm run device -- build --no-audio      # smaller APK, for tests that play nothing
npm run device -- seed <preset>         # preset into the app, emulator stays open
npm run device -- run <route|all>       # smoke-nav | save-offer | listening | backup-roundtrip |
                                        # reminders | daily-goal | streak
npm run device -- run reminders --only <scenario>   # names: npm run device -- help
npm run device -- run streak --only <scenario>      # screenshots in .verify/streak/
```

- Rebuild after every change in `mobile/src` or native code: the APK contains the JS bundle. `run`
  refuses an APK that is older than the code.
- `build` runs `expo prebuild --clean` itself after a change in `app.json`, `plugins/`, or the
  dependencies. That recreates `mobile/android/`, so never keep manual edits there.
- `build` needs Python with `httpx` and `ffmpeg` for the clips; `--no-audio` does not. The first
  time it downloads every clip to `scraper/audio_cache`.
- Do not commit during `build`: it fills `bundledAudioManifest.json` and empties it again at the
  end, also after Ctrl+C. If the window was closed halfway, the next `build` empties it.
- `run listening` and `run all` refuse an APK without audio. The `listening` route proves playback
  by checking that the slow button is selected. Do not check that the error banner is absent: it
  disappears by itself after 4.5 seconds, so that check also passes without audio.
- `npm run device -- stop` closes the emulator. `--window` shows it, `--keep-alive` keeps it open
  after `run`, `--keep-backups` keeps the internal backup copies when seeding, and
  `--variant preview` uses the beta build (`build --variant preview` first).
- `run streak` plays one real first script lesson with only right answers, and needs about 12 minutes.
- Results: `.verify/maestro/<flow>/` (screenshots and logs) and exit code 1 on any failure.

## Which preset for which screen

| Target screen | Preset |
|---|---|
| Onboarding | `fresh` |
| Empty dashboard, script lesson 1 | `fresh_onboarded` |
| "Welkom terug", then the save step | `welcome_back_script` |
| Level-up modal after one correct answer | `level_up_ready` |
| Script exam (Fasetoets 1) | `script_exam_ready` |
| Dashboard, lessons, backup with progress | `mid_phase_1` |
| Chapter exam | `chapter_3_exam_ready` |
| Phase exam taken early, start screen | `phase_exam_early` |
| Skipped chapters in the learning path | `phase_skipped` |
| Old-path learner at chapter 19 | `phase_4_done` |
| Two chapter exams still open | `two_exams_open` |
| Chapter exam left halfway (resume within four minutes) | `exam_half_done` |
| Phase exam left halfway (resume within seven minutes) | `phase_exam_half_done` |
| Checks of skipped words in a lesson, recommended chapter | `skipped_word_check` |
| Due reviews and difficult words | `review_due` |
| Practice row on Start: today's mistakes, then reviews | `missed_today` |
| Large mixed review backlog, order of a round | `srs_backlog` |
| Mastered, almost mastered, and expired words | `srs_mastery` |
| Long lists, high level | `advanced_all` |
| Streak screen after one card ("Herhaal 1 kaart") | `streak_day_1`, `streak_day_5`, `streak_rest_day`, `streak_after_break`, `streak_milestone`, `streak_long` |
| Practice reminders | `reminder_script`, `reminder_sunday`, `reminder_words_due`, `reminder_exam_next`, `reminder_second_offer` |

All presets: `buildDevPresets` in `mobile/src/dev/devPresets.ts`. Add a missing state there, never as
separate SQL. Open a screen directly with
`adb -s emulator-5554 shell am start -a android.intent.action.VIEW -d "zayto://settings/backup"`.

## Hard rules

- Only `emulator-*`, and only the read-only emulator that the script started and marked itself.
  Never a real phone, never an emulator the user opened. Do not work around a refusal.
- Never change `mobile/assets/database/surayt.db`.
- Always pass `-s emulator-5554` to manual `adb` commands: a phone may be connected too.
- Keep output in `.verify/` (gitignored).

## Verified pitfalls

- **WAL:** learner data may exist only in `surayt.db-wal`. Merge it with
  `PRAGMA wal_checkpoint(TRUNCATE)` and check that the output starts with `0|` before deleting it.
- **Owner:** without `chown` to the app user, the app starts over without an error and restores an
  old backup. An unexpected "Welkom terug" usually means this.
- **Missing database:** `sqlite3` creates an empty file when the app was never opened. The script
  opens the app first.
- **Deleted files:** the Android save dialog keeps listing deleted files until MediaStore rescans.
- **Save dialog:** Maestro can control it. Use `android:id/button1`, not the text "SAVE".
- **Ninja:** version 1.10 fails on long Windows paths. The script needs 1.12+ from the Android SDK
  (`sdkmanager "cmake;3.31.6"`) or `ZAYTO_NINJA`.
- **Variants:** `scripts/device/emulatorBuild.gradle` and `metro.config.js` rebuild the JS bundle when
  `EXPO_PUBLIC_APP_ENV` changes. Without them a preview APK could contain production JS.
- **Reminders:** `am force-stop` removes all alarms; `am kill` after HOME closes the app like a
  swipe and keeps them. Maestro's `launchApp` stops the app and grants every permission, so the
  reminder runner opens the app through adb.
- **First start after a forced stop:** while that task stays in Recents, Android 15 sends
  `BOOT_COMPLETED` at every cold start and Expo drops reminders whose time has passed. Call
  `t.leaveFirstStart()` before testing the delivery window.
- **Late delivery:** exact alarms are blocked, so Android may deliver up to an hour late. Read the
  window from `dumpsys alarm` and jump past it; never assert the exact minute.
- **Presets earn XP today:** seed with an earlier `nowMs` to test a day without XP. `t.setXp()`
  sets the XP of a day while the app is closed.
- **Time zones:** `time-zone-in-memory` and `time-zone-new-day` need the native module
  `zayto-time-zone`. If only `time-zone-restart` passes, that module is missing or not working.
- **After `adb reboot`:** root, debug properties, and the marker are gone. `reboot()` in
  `scripts/device/reminderDevice.mjs` puts them back.
- **Maestro:** expected in `~/.maestro/bin`; it does not need to be on PATH.

## Limits

- Presets skip the lesson itself. Play one real lesson before a release when lesson flow changed.
- Reminder scenarios play a short round for one letter instead of the real first lesson, and set the
  XP of a day in the database instead of earning it.
- Google Drive, Play updates, real phones, and iPhone need a manual test by the user.
- Full storage or a storage provider that hangs: follow
  [references/storage-failures.md](references/storage-failures.md).
