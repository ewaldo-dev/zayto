"""Generates the feedback sounds in assets/sounds: a soft mallet on a wooden bar.

Everything is computed here, without recordings or third-party samples, so the files are our own
work and need no license entry. The output is always the same. See assets/sounds/README.md.
Keep the lengths equal to FEEDBACK_CUE_DURATION_MS in src/engine/feedbackCueModel.ts.
"""

import math
import random
import struct
import wave
from pathlib import Path
from typing import NamedTuple

SAMPLE_RATE = 44_100
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "sounds"

C4, F4, G4 = 261.63, 349.23, 392.0
C5, E5, G5, C6 = 523.25, 659.25, 783.99, 1046.5

# (multiple of the pitch, level, time in ms to fall by 60 dB). The octave and the twelfth keep the
# pitch clear on a phone speaker, which hardly plays below 500 Hz. The high ones are the mallet.
BAR = [(1, 1.0, 900), (2, 0.24, 520), (3, 0.07, 300), (3.98, 0.16, 180), (9.2, 0.04, 50)]
FELT = [(1, 1.0, 480), (2, 0.45, 340), (3, 0.16, 200)]

MALLET_NOISE_LEVEL = 0.2
MALLET_NOISE_DECAY_MS = 7
FADE_OUT_MS = 90


class Note(NamedTuple):
    pitch: float
    start_ms: float = 0
    level: float = 1.0


def samples_for(duration_ms: float) -> int:
    return round(SAMPLE_RATE * duration_ms / 1000)


def smooth(position: float) -> float:
    """Eases from 0 to 1, so a sound starts and ends without a click."""
    return 0.5 - 0.5 * math.cos(math.pi * min(1.0, max(0.0, position)))


def add_note(mix: list[float], note: Note, partials: list, attack_ms: float, ring: float) -> None:
    first = samples_for(note.start_ms)
    # A higher bar rings shorter.
    ring *= math.sqrt(C5 / note.pitch)
    for multiple, level, fall_ms in partials:
        step = 2 * math.pi * note.pitch * multiple / SAMPLE_RATE
        decay = math.log(1000) / samples_for(fall_ms * ring)
        for age in range(len(mix) - first):
            attack = smooth(age * 1000 / SAMPLE_RATE / attack_ms)
            tone = math.sin(step * age) * math.exp(-decay * age)
            mix[first + age] += note.level * level * attack * tone


def add_mallet_noise(mix: list[float], note: Note) -> None:
    """The soft contact of the mallet: a few milliseconds of noise between about 1 and 4 kHz."""
    noise = random.Random(round(note.pitch))
    low = high = 0.0
    first = samples_for(note.start_ms)
    for age in range(min(samples_for(60), len(mix) - first)):
        now_ms = age * 1000 / SAMPLE_RATE
        low += 0.35 * (noise.uniform(-1, 1) - low)
        high += 0.12 * (low - high)
        level = smooth(now_ms / 2) * math.exp(-now_ms / MALLET_NOISE_DECAY_MS)
        mix[first + age] += note.level * MALLET_NOISE_LEVEL * (low - high) * level


def render(
    notes: list[Note], duration_ms: int, peak: float, soft: bool = False, ring: float = 1.0
) -> bytes:
    mix = [0.0] * samples_for(duration_ms)
    for note in notes:
        add_note(mix, note, FELT if soft else BAR, 14 if soft else 4, ring)
        if not soft:
            add_mallet_noise(mix, note)
    last = len(mix) - 1
    mix = [v * smooth((last - i) * 1000 / SAMPLE_RATE / FADE_OUT_MS) for i, v in enumerate(mix)]
    scale = peak * 32_767 / max(abs(value) for value in mix)
    return struct.pack(f"<{len(mix)}h", *(round(value * scale) for value in mix))


def build_correct(semitones: int) -> bytes:
    """A note with a quiet fifth right after it: a small nod upwards."""
    raised = 2 ** (semitones / 12)
    return render([Note(C5 * raised), Note(G5 * raised, 70, 0.35)], 420, peak=0.24)


def main() -> None:
    sounds = {f"correct-{step + 1}": build_correct(step) for step in range(4)}
    sounds["wrong"] = render([Note(F4)], 260, peak=0.2, soft=True)
    sounds["complete"] = render(
        [
            Note(C5, 0, 0.75),
            Note(E5, 110, 0.8),
            Note(G5, 220, 0.9),
            # The landing of the olive.
            Note(C4, 420, 0.5),
            Note(C5, 420, 0.8),
            Note(E5, 420, 0.4),
        ],
        1000,
        peak=0.36,
        ring=1.2,
    )
    sounds["level-up"] = render(
        [
            Note(C5, 0, 0.6),
            Note(E5, 130, 0.65),
            Note(G5, 260, 0.7),
            # A strummed chord, so the last note is wide instead of loud.
            Note(C6, 390, 0.75),
            Note(C4, 390, 0.5),
            Note(G4, 402, 0.4),
            Note(C5, 414, 0.5),
            Note(E5, 426, 0.45),
            # Two quiet high notes that sparkle after it.
            Note(G5 * 2, 540, 0.16),
            Note(C6 * 2, 660, 0.12),
        ],
        1500,
        peak=0.5,
        ring=1.8,
    )
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, frames in sounds.items():
        with wave.open(str(OUTPUT_DIR / f"{name}.wav"), "wb") as file:
            file.setnchannels(1)
            file.setsampwidth(2)
            file.setframerate(SAMPLE_RATE)
            file.writeframes(frames)


if __name__ == "__main__":
    main()
