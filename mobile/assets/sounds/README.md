# Feedback sounds

All files are our own work. `scripts/generate-feedback-sounds.py` computes them from sine waves and
noise, without recordings or third-party samples. They need no entry in the licenses screen.
Format: WAV, 44.1 kHz, 16 bit, mono, so no encoder delay shifts a note.

| Cue                    | Sound                                                                |  Length | Loudness (max 400 ms) |
| :--------------------- | :------------------------------------------------------------------- | ------: | --------------------: |
| `correct-1` to `-4`    | Mallet note (C5, a semitone higher per step) with a quiet fifth      |  420 ms |              -24 LUFS |
| `completion-1` to `-4` | The same round note twice, 80 ms apart (C5, D5, E5, G5)              |  320 ms |              -24 LUFS |
| `wrong`                | One low, felt-soft note (F4)                                         |  260 ms |              -28 LUFS |
| `complete`             | C5, E5, G5 at 0, 110, 220 ms, soft landing chord at 420 ms           | 1000 ms |              -20 LUFS |
| `level-up`             | C5, E5, G5, C6 at 0, 130, 260, 390 ms, wide chord and two high notes | 1500 ms |              -20 LUFS |

`completion` closes a step that the app did not judge, such as speaking. It climbs one note per step
and starts again after four. A wrong answer does not reset it. All files together stay under
900 kB.

The lengths are those of the sound. A file shorter than 850 ms ends with silence, because Android can
leave a clip that fits in its audio buffer (at most 750 ms) silent on its first play. Do not trim it.

The celebration animations are timed on these note starts. A voice may cut a tail: see
`FEEDBACK_CUE_VOICE_WAIT_MS` in `src/engine/feedbackCueModel.ts`.

A third-party file may only be added with a verified license that allows redistribution (CC0, or
CC BY or MIT with an entry in the licenses screen). Record its URL, author, license and hash here.

| File               | SHA-256                                                            |
| :----------------- | :----------------------------------------------------------------- |
| `complete.wav`     | `ac9de77aed9eb23481d645e56b4507010aac5151c84384f852876fffea0e53e5` |
| `completion-1.wav` | `6a39667a245d69a1331ad1701d8572e0c66323119cd033bc7906fc1810ddd101` |
| `completion-2.wav` | `9f768fa9fb450f1ad4d19b487f026dce2a8b483de938e885742be83a61777fb0` |
| `completion-3.wav` | `33abe3c9b6536562e744f8f48d6abb35e05ad51df226c52c919f0cedaf68296b` |
| `completion-4.wav` | `da7ec81e82ba15ff79260fb15dc658502c08d0b4a4099f7bd91a1810a06aa349` |
| `correct-1.wav`    | `fd9ff862b4878685837fa3848f357e5fb7d232597fe6db8e73b3a29af2a68750` |
| `correct-2.wav`    | `56789edfff24237821a0fd2b943e428a8b6c906af80dba2034174310565299af` |
| `correct-3.wav`    | `dfab210db477d2ab9cc479f482a3a2b310d8cb1ac0476c5a660fcb79e592bd4b` |
| `correct-4.wav`    | `17d9f66fc468c2b58c40ac0a68ae72194ff8c6d08b5a7b483dd837a29e13cc28` |
| `level-up.wav`     | `47b6cced58aca94be6f13400fe2098fa5d23ca0578edd801c5469854f6485ddb` |
| `wrong.wav`        | `1841742ca0c01590ec6ffd90fb895583c15157efcd2b91c70134df6b30fea21f` |
