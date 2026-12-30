# Feedback sounds

All files are our own work. `scripts/generate-feedback-sounds.py` computes them from sine waves and
noise, without recordings or third-party samples. They need no entry in the licenses screen.
Format: WAV, 44.1 kHz, 16 bit, mono, so no encoder delay shifts a note.

| Cue                 | Sound                                                                |  Length | Loudness (max 400 ms) |
| :------------------ | :------------------------------------------------------------------- | ------: | --------------------: |
| `correct-1` to `-4` | Mallet note (C5, a semitone higher per step) with a quiet fifth      |  420 ms |              -24 LUFS |
| `wrong`             | One low, felt-soft note (F4)                                         |  260 ms |              -28 LUFS |
| `complete`          | C5, E5, G5 at 0, 110, 220 ms, soft landing chord at 420 ms           | 1000 ms |              -20 LUFS |
| `level-up`          | C5, E5, G5, C6 at 0, 130, 260, 390 ms, wide chord and two high notes | 1500 ms |              -20 LUFS |

The celebration animations are timed on these note starts. A voice may cut a tail: see
`FEEDBACK_CUE_VOICE_WAIT_MS` in `src/engine/feedbackCueModel.ts`.

A third-party file may only be added with a verified license that allows redistribution (CC0, or
CC BY or MIT with an entry in the licenses screen). Record its URL, author, license and hash here.

| File            | SHA-256                                                            |
| :-------------- | :----------------------------------------------------------------- |
| `complete.wav`  | `ac9de77aed9eb23481d645e56b4507010aac5151c84384f852876fffea0e53e5` |
| `correct-1.wav` | `3b98e85d46ffa03cf537bee208ea6db98bbcf75dd322bbae5cc5dc3314f5ffb4` |
| `correct-2.wav` | `0ea1067d9989347215c93b77f209451a5925182eb82d73a184f79cb18ca499da` |
| `correct-3.wav` | `ccb4fd170f6719ba3aa53dae70cddf54c511990e697c662df5d5ad04c542e321` |
| `correct-4.wav` | `44b3608e0915ccfcc832980a14490bb8aa9960ea2c2a25c716ac89b5a422847a` |
| `level-up.wav`  | `47b6cced58aca94be6f13400fe2098fa5d23ca0578edd801c5469854f6485ddb` |
| `wrong.wav`     | `74826e0e0c71d57e2bc8f4ada28233dc97c24ffa72f77f5970e2d28ebaba68d1` |
