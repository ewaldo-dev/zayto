"""Generates the feedback sounds in assets/sounds.

The tones are computed here from sine waves. No recording or third-party sample is used, so the
files are our own work and need no license entry. Run from anywhere: the output is always the same.
Change a duration together with FEEDBACK_CUE_DURATION_MS in src/engine/feedbackCueModel.ts.
"""

import math
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 22_050
OUTPUT_DIR = Path(__file__).resolve().parent.parent / "assets" / "sounds"
FADE_OUT_MS = 25

C5, E5, G5, C6 = 523.25, 659.25, 783.99, 1046.5
CORRECT_PEAK = 0.3
WRONG_PEAK = 0.12


def smooth(position: float) -> float:
    """Eases from 0 to 1, so a tone starts and ends without a click."""
    return 0.5 - 0.5 * math.cos(math.pi * min(1.0, max(0.0, position)))


def render(
    notes: list[tuple[float, int]], duration_ms: int, peak: float, attack_ms: int, decay_ms: int
) -> bytes:
    """Mixes (frequency in Hz, start in ms) notes that ring out until the end."""
    count = round(SAMPLE_RATE * duration_ms / 1000)
    samples = []
    for index in range(count):
        now_ms = index * 1000 / SAMPLE_RATE
        value = 0.0
        for frequency, start_ms in notes:
            age_ms = now_ms - start_ms
            if age_ms < 0:
                continue
            phase = 2 * math.pi * frequency * age_ms / 1000
            tone = math.sin(phase) + 0.15 * math.sin(2 * phase)
            value += tone * smooth(age_ms / attack_ms) * math.exp(-age_ms / decay_ms)
        last_ms = (count - 1) * 1000 / SAMPLE_RATE
        samples.append(value * smooth((last_ms - now_ms) / FADE_OUT_MS))
    scale = peak * 32_767 / max(abs(sample) for sample in samples)
    return struct.pack(f"<{count}h", *(round(sample * scale) for sample in samples))


def main() -> None:
    sounds = {
        f"correct-{step + 1}": render([(C5 * 2 ** (step / 12), 0)], 180, CORRECT_PEAK, 8, 70)
        for step in range(4)
    }
    sounds["wrong"] = render([(350.0, 0)], 70, WRONG_PEAK, 12, 30)
    sounds["complete"] = render([(C5, 0), (E5, 110), (G5, 220)], 420, CORRECT_PEAK, 8, 110)
    sounds["level-up"] = render(
        [(C5, 0), (E5, 130), (G5, 260), (C6, 390)], 700, CORRECT_PEAK, 8, 150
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
