"""Generate ChessPro's bundled audio (original, synthesized for this project).

Every file in public/audio is produced by this script from synthesized tones,
noise and chords. They are original work of the ChessPro project, not
third-party recordings, and are licensed GPL-3.0-or-later with the project.
No CC0 / public-domain / commercial sample is bundled, so no third-party
licence or attribution obligation applies to the audio.

Run from the repository root:  python3 scripts/gen-audio.py
The output is deterministic (fixed RNG seed), so rebuilding produces
byte-identical WAVs and MANIFEST.json.
"""
from __future__ import annotations

import hashlib
import json
import math
import random
import struct
import wave
from pathlib import Path

SR = 22050
OUT = Path("public/audio")
SEED = 20261215
random.seed(SEED)


def write_wav(name: str, samples: list[float]) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / f"{name}.wav"
    with wave.open(str(path), "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = b"".join(
            struct.pack("<h", max(-32767, min(32767, int(s * 32767)))) for s in samples
        )
        w.writeframes(frames)


def tone(freq: float, dur: float, amp: float = 0.3, decay: float = 8,
         sweep: float | None = None, wave_type: str = "sine") -> list[float]:
    n = int(SR * dur)
    out: list[float] = []
    for i in range(n):
        t = i / SR
        f = freq if sweep is None else freq + sweep * (i / n)
        if wave_type == "sine":
            v = math.sin(2 * math.pi * f * t)
        elif wave_type == "triangle":
            v = 2 / math.pi * math.asin(math.sin(2 * math.pi * f * t))
        else:
            v = math.sin(2 * math.pi * f * t) * 0.5 + math.sin(4 * math.pi * f * t) * 0.25
        env = math.exp(-decay * t) * min(1.0, t * 400)
        out.append(v * amp * env)
    return out


def click(freq: float = 1200, dur: float = 0.045, amp: float = 0.4,
          noise: float = 0.25, decay: float = 90) -> list[float]:
    n = int(SR * dur)
    out: list[float] = []
    for i in range(n):
        t = i / SR
        env = math.exp(-t * decay) * min(1.0, t * 400)
        v = math.sin(2 * math.pi * freq * t) * 0.8
        v += random.uniform(-1, 1) * noise
        out.append(v * amp * env)
    return out


def noise_burst(dur: float = 0.08, amp: float = 0.12, decay: float = 45) -> list[float]:
    n = int(SR * dur)
    out: list[float] = []
    for i in range(n):
        t = i / SR
        out.append(random.uniform(-1, 1) * amp * math.exp(-t * decay) * min(1.0, t * 300))
    return out


def bell(freq: float, dur: float = 0.6, amp: float = 0.18, decay: float = 5) -> list[float]:
    """Soft inharmonic bell partial used for achievement/complete flourishes."""
    n = int(SR * dur)
    out: list[float] = []
    for i in range(n):
        t = i / SR
        v = (
            math.sin(2 * math.pi * freq * t) * 0.55
            + math.sin(2 * math.pi * freq * 2.01 * t) * 0.22
            + math.sin(2 * math.pi * freq * 3.03 * t) * 0.10
        )
        env = math.exp(-decay * t) * min(1.0, t * 250)
        out.append(v * amp * env)
    return out


def chord(notes: list[float], dur: float = 0.8, amp: float = 0.12,
          decay: float = 2.5) -> list[float]:
    n = int(SR * dur)
    out: list[float] = [0.0] * n
    for i in range(n):
        t = i / SR
        env = min(1.0, t * 20) * math.exp(-decay * t)
        v = 0.0
        for f in notes:
            v += math.sin(2 * math.pi * f * t) * 0.6
            v += math.sin(2 * math.pi * f * 2.003 * t) * 0.2
        out[i] = v * amp * env
    return out


def seq(notes: list[float], gap: float = 0.07, **kw) -> list[float]:
    out: list[float] = []
    for f in notes:
        out += tone(f, gap * 1.7, **kw)
        out += [0.0] * int(SR * gap * 0.5)
    return out


def mix(*tracks: list[float]) -> list[float]:
    n = max(len(t) for t in tracks)
    out = [0.0] * n
    for t in tracks:
        for i, v in enumerate(t):
            out[i] += v
    return [max(-1, min(1, v)) for v in out]


def pad(chords: list[list[float]], dur: float = 24, amp: float = 0.05) -> list[float]:
    out = [0.0] * int(SR * dur)
    for i, v in enumerate(out):
        t = i / SR
        chord = chords[int(t / (dur / len(chords))) % len(chords)]
        for f in chord:
            v += math.sin(2 * math.pi * f * t) * amp * 0.35
            v += math.sin(2 * math.pi * f * 2.005 * t) * amp * 0.12
        # slow swell
        v *= 0.6 + 0.4 * math.sin(2 * math.pi * t / dur)
        out[i] = v
    return out


# --- move / capture / special moves -----------------------------------------
write_wav("move", click(1400, 0.055, 0.45, 0.16, decay=120))
write_wav(
    "capture",
    mix(
        click(900, 0.10, 0.42, 0.10, decay=70),
        tone(140, 0.14, 0.26, 12),
        noise_burst(0.09, 0.10, 45),
    ),
)
write_wav("check", seq([700, 980], gap=0.09, amp=0.22, decay=5))
write_wav("checkmate", seq([520, 390, 260], gap=0.16, amp=0.26, decay=4))
write_wav("castling", seq([300, 500, 700], gap=0.09, amp=0.18, sweep=400))
write_wav("promotion", seq([523, 659, 784, 1046], gap=0.08, amp=0.24, decay=5))

# --- game start / end / result ----------------------------------------------
write_wav("start", seq([392, 523], gap=0.18, amp=0.16, decay=3))
write_wav("end", seq([300, 220], gap=0.22, amp=0.2, decay=3))
write_wav("victory", seq([523, 659, 784, 1046, 1318], gap=0.12, amp=0.24, decay=4))
write_wav("draw", seq([440, 440], gap=0.3, amp=0.16, decay=2))

# --- UI ----------------------------------------------------------------------
write_wav("ui", click(1800, 0.025, 0.28, 0.1, decay=160))
write_wav("click", click(1200, 0.04, 0.45, 0.20, decay=110))
write_wav("navigation", seq([660, 880], gap=0.07, amp=0.18, decay=7))
write_wav("notification", seq([880, 1174], gap=0.12, amp=0.20, decay=5))
write_wav(
    "achievement",
    mix(
        seq([523, 659, 784, 1046, 1318], gap=0.10, amp=0.22, decay=4),
        bell(1568, 0.7, 0.08, 3),
    ),
)

# --- puzzles -----------------------------------------------------------------
write_wav("puzzle-success", seq([659, 880, 1174], gap=0.09, amp=0.26, decay=5))
# Descending two-tone: clearly negative, never confusable with success/complete.
write_wav("puzzle-incorrect", seq([392, 294], gap=0.12, amp=0.22, decay=4))
write_wav(
    "puzzle-complete",
    mix(
        seq([523, 659, 784, 1046], gap=0.09, amp=0.22, decay=4),
        bell(1046, 0.6, 0.07, 4),
    ),
)

# --- ambient ----------------------------------------------------------------
chords = [
    [130.81, 196.00, 261.63],
    [146.83, 220.00, 293.66],
    [174.61, 220.00, 261.63],
    [123.47, 185.00, 246.94],
]
write_wav("ambient", pad(chords, dur=24, amp=0.06))


# --- manifest ---------------------------------------------------------------
# (event id, file stem, human label)
EVENTS: list[tuple[str, str, str]] = [
    ("move", "move", "Move"),
    ("capture", "capture", "Capture"),
    ("check", "check", "Check"),
    ("checkmate", "checkmate", "Checkmate"),
    ("castling", "castling", "Castling"),
    ("promotion", "promotion", "Promotion"),
    ("start", "start", "Game start"),
    ("end", "end", "Game end"),
    ("victory", "victory", "Victory"),
    ("draw", "draw", "Draw"),
    ("ui", "ui", "UI tick"),
    ("click", "click", "Click"),
    ("navigation", "navigation", "Navigation"),
    ("notification", "notification", "Notification"),
    ("achievement", "achievement", "Achievement"),
    ("puzzle-success", "puzzle-success", "Puzzle success"),
    ("puzzle-incorrect", "puzzle-incorrect", "Puzzle incorrect"),
    ("puzzle-complete", "puzzle-complete", "Puzzle complete"),
    ("ambient", "ambient", "Ambient music"),
]


def asset_entry(event: str, stem: str, label: str) -> dict:
    path = OUT / f"{stem}.wav"
    with wave.open(str(path)) as w:
        frames = w.getnframes()
        sample_rate = w.getframerate()
        channels = w.getnchannels()
        bits = w.getsampwidth() * 8
    sha = hashlib.sha256(path.read_bytes()).hexdigest()
    return {
        "event": event,
        "file": f"audio/{stem}.wav",
        "label": label,
        "durationSec": round(frames / sample_rate, 4),
        "sampleRate": sample_rate,
        "channels": channels,
        "bitDepth": bits,
        "sha256": sha,
        "license": "GPL-3.0-or-later",
        "source": "original synthesis by scripts/gen-audio.py (not a third-party recording)",
    }


manifest = {
    "project": "ChessPro",
    "version": "1.2.1",
    "generatedBy": "scripts/gen-audio.py",
    "seed": SEED,
    "license": "GPL-3.0-or-later",
    "licenseUrl": "https://www.gnu.org/licenses/gpl-3.0.html",
    "copyright": "© 2026 ChessPro contributors",
    "thirdParty": False,
    "note": (
        "All audio is original synthesized sound generated locally by scripts/gen-audio.py. "
        "It is not a third-party recording and no CC0/public-domain/commercial sample is used. "
        "Legacy event alias 'puzzle-failure' resolves to puzzle-incorrect.wav."
    ),
    "assets": [asset_entry(event, stem, label) for event, stem, label in EVENTS],
}
(OUT / "MANIFEST.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
print(f"audio generated: {len(EVENTS)} assets + MANIFEST.json")