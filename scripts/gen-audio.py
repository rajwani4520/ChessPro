"""Generate ChessPro's bundled audio assets (original, royalty-free for this project)."""
import math
import random
import struct
import wave

SR = 22050
OUT = "public/audio"


def write_wav(name, samples):
    path = f"{OUT}/{name}.wav"
    with wave.open(path, "w") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        frames = b"".join(
            struct.pack("<h", max(-32767, min(32767, int(s * 32767)))) for s in samples
        )
        w.writeframes(frames)


def tone(freq, dur, amp=0.3, decay=8, sweep=None, wave_type="sine"):
    n = int(SR * dur)
    out = []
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


def click(freq=1200, dur=0.045, amp=0.4, noise=0.25):
    n = int(SR * dur)
    out = []
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 90)
        v = math.sin(2 * math.pi * freq * t) * 0.8
        v += random.uniform(-1, 1) * noise
        out.append(v * amp * env)
    return out


def seq(notes, gap=0.07, **kw):
    out = []
    for f in notes:
        out += tone(f, gap * 1.7, **kw)
        out += [0.0] * int(SR * gap * 0.5)
    return out


def mix(*tracks):
    n = max(len(t) for t in tracks)
    out = [0.0] * n
    for t in tracks:
        for i, v in enumerate(t):
            out[i] += v
    return [max(-1, min(1, v)) for v in out]


def pad(chords, dur=20, amp=0.05):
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


write_wav("move", click(1400, 0.05, 0.35, 0.18))
write_wav("capture", mix(click(900, 0.09, 0.45, 0.12), tone(140, 0.12, 0.3, 10)))
write_wav("check", seq([700, 980], gap=0.09, amp=0.22, decay=5))
write_wav("checkmate", seq([520, 390, 260], gap=0.16, amp=0.26, decay=4))
write_wav("castling", seq([300, 500, 700], gap=0.09, amp=0.18, sweep=400))
write_wav("promotion", seq([523, 659, 784, 1046], gap=0.08, amp=0.24, decay=5))
write_wav("start", seq([392, 523], gap=0.18, amp=0.16, decay=3))
write_wav("end", seq([300, 220], gap=0.22, amp=0.2, decay=3))
write_wav("victory", seq([523, 659, 784, 1046, 1318], gap=0.12, amp=0.24, decay=4))
write_wav("draw", seq([440, 440], gap=0.3, amp=0.16, decay=2))
write_wav("ui", click(1800, 0.025, 0.12, 0.1))
write_wav("puzzle-success", seq([659, 880, 1174], gap=0.09, amp=0.26, decay=5))

chords = [
    [130.81, 196.00, 261.63],
    [146.83, 220.00, 293.66],
    [174.61, 220.00, 261.63],
    [123.47, 185.00, 246.94],
]
write_wav("ambient", pad(chords, dur=24, amp=0.06))
print("audio generated")
