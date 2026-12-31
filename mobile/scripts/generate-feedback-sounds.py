"""Generates the feedback sounds in assets/sounds: mostly a soft mallet on a wooden bar.

Everything is computed here, without recordings or third-party samples, so the files are our own
work and need no license entry. The output is always the same. See assets/sounds/README.md.
Keep the lengths equal to FEEDBACK_CUE_DURATION_MS in src/engine/feedbackCueModel.ts. Short sounds
get silence behind them, which does not count in that length.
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
C5, D5, E5, G5, C6 = 523.25, 587.33, 659.25, 783.99, 1046.5

MALLET_NOISE_LEVEL = 0.2
MALLET_NOISE_DECAY_MS = 7
FADE_OUT_MS = 90
# Android buffers up to 750 ms. A clip that fits in there ends before it plays and can stay silent.
MIN_FILE_MS = 850


class Note(NamedTuple):
    pitch: float
    start_ms: float = 0
    level: float = 1.0


class Timbre(NamedTuple):
    # (multiple of the pitch, level, time in ms to fall by 60 dB). The octave and the twelfth keep
    # the pitch clear on a phone speaker, which hardly plays below 500 Hz.
    partials: list[tuple[float, float, float]]
    attack_ms: float
    has_mallet: bool = False


BAR = Timbre(
    # The high ones are the mallet.
    [(1, 1.0, 900), (2, 0.24, 520), (3, 0.07, 300), (3.98, 0.16, 180), (9.2, 0.04, 50)],
    attack_ms=4,
    has_mallet=True,
)
FELT = Timbre([(1, 1.0, 480), (2, 0.45, 340), (3, 0.16, 200)], attack_ms=14)
ROUND = Timbre([(1, 1.0, 460), (2, 0.3, 280), (3, 0.1, 160)], attack_ms=10)


def samples_for(duration_ms: float) -> int:
    return round(SAMPLE_RATE * duration_ms / 1000)


def smooth(position: float) -> float:
    """Eases from 0 to 1, so a sound starts and ends without a click."""
    return 0.5 - 0.5 * math.cos(math.pi * min(1.0, max(0.0, position)))


def add_note(mix: list[float], note: Note, timbre: Timbre, ring: float) -> None:
    first = samples_for(note.start_ms)
    # A higher bar rings shorter.
    ring *= math.sqrt(C5 / note.pitch)
    for multiple, level, fall_ms in timbre.partials:
        step = 2 * math.pi * note.pitch * multiple / SAMPLE_RATE
        decay = math.log(1000) / samples_for(fall_ms * ring)
        for age in range(len(mix) - first):
            attack = smooth(age * 1000 / SAMPLE_RATE / timbre.attack_ms)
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
    notes: list[Note], duration_ms: int, peak: float, timbre: Timbre = BAR, ring: float = 1.0
) -> bytes:
    mix = [0.0] * samples_for(duration_ms)
    for note in notes:
        add_note(mix, note, timbre, ring)
        if timbre.has_mallet:
            add_mallet_noise(mix, note)
    last = len(mix) - 1
    mix = [v * smooth((last - i) * 1000 / SAMPLE_RATE / FADE_OUT_MS) for i, v in enumerate(mix)]
    scale = peak * 32_767 / max(abs(value) for value in mix)
    sound = struct.pack(f"<{len(mix)}h", *(round(value * scale) for value in mix))
    return sound.ljust(samples_for(MIN_FILE_MS) * 2, b"\0")


def build_correct(semitones: int) -> bytes:
    """A note with a quiet fifth right after it: a small nod upwards."""
    raised = 2 ** (semitones / 12)
    return render([Note(C5 * raised), Note(G5 * raised, 70, 0.35)], 420, peak=0.24)


def build_completion(pitch: float) -> bytes:
    """The same round note twice: noted, without the rise that means right."""
    return render([Note(pitch, 0, 0.5), Note(pitch, 80)], 320, peak=0.32, timbre=ROUND)


def main() -> None:
    sounds = {f"correct-{step + 1}": build_correct(step) for step in range(4)}
    for step, pitch in enumerate([C5, D5, E5, G5], start=1):
        sounds[f"completion-{step}"] = build_completion(pitch)
    sounds["wrong"] = render([Note(F4)], 260, peak=0.2, timbre=FELT)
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
