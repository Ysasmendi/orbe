"""Prepare the mono sample atlas used by the real-time orchestration in audio.ts."""

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "music"
OUT.mkdir(exist_ok=True, parents=True)
SRC = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("tools/data/vsco")
RATE = 32000
notes = {
    "cello": "C1 E1 G1 B1 D2 F2 A2 C3 E3 G3",
    "viola": "C2 G2 B2 D3 F3 A3 C4 E4 G4",
    "violin": "G2 B2 D3 F#3 A3 C4 E4 G4 B4 D5",
    "harp": "A2 C3 E3 G3 B3 D4 F4 A4 C5 E5 G5",
    "bass": "E0 G0 A#0 C1 E1 G#1",
    "horn": "C1 G1 D2 F2 A2 C3 D4 F4",
    "flute": "C3 E3 A3 C4 E4 A4 C5",
    "clarinet": "A#2 D3 F3 A#3 D4 F4",
    "oboe": "D3 F3 A#3 D4 F4",
    "bell": "G4 C5 G5",
    "pizz": "G1 B1 D2 F2 A2 C3 E3 G3",
    "drum": "1",
    "celloShort": "C1 E1 G1 B1 D2 F2 A2 C3 E3",
    "violinShort": "G2 B2 D3 F#3 A3 C4 E4 G4",
    "piano": "C2 G2 C3 G3 C4 G4 C5 G5 C6 G6",
    "trombone": "A#0 C#1 F1 A#1 D2 F2 C3",
    "timpani": "1 2 3 4 5",
    "cymbal": "1",
}


def midi(note, instrument):
    if instrument == "drum":
        return 36
    if instrument == "cymbal":
        return 60
    if instrument == "timpani":
        # Measured lower modes of these five drums in fractional MIDI notes.
        return (41.48, 46.83, 49.48, 52.43, 54.55)[int(note) - 1]
    return (
        (int(note[-1]) + (1 if instrument in ("harp", "piano") else 2)) * 12
        + {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}[note[0]]
        + int("#" in note)
    )


def load(k, note):
    a, s = sf.read(SRC / k / (note + ".wav"))
    if a.ndim == 2:
        a = a.mean(1)
    # Remove bleed, retaining an attack margin, then low-pass the hall hiss.
    # Keep pedal noise out of the upper piano register.
    cutoff = max(37, 220 * 2 ** ((midi(note, k) - 69) / 12)) if k == "piano" else 27
    a = sosfilt(butter(2, cutoff, fs=s, btype="high", output="sos"), a)
    a = sosfilt(butter(2, 10500, fs=s, btype="low", output="sos"), a)
    lead = np.argmax(abs(a) > 0.032 * abs(a).max())
    a = a[max(0, lead - int(s * 0.027)) :]
    dur = {
        "drum": 1,
        "pizz": 2.2,
        "harp": 4.5,
        "bell": 3.5,
        "flute": 3.9,
        "oboe": 4.2,
        "clarinet": 4.2,
        "piano": 4.4,
        "celloShort": 0.81,
        "violinShort": 0.81,
        "trombone": 4.2,
        "timpani": 2.6,
        "cymbal": 4.7,
    }.get(k, 5.25)
    a = resample_poly(a[: int(s * dur)], RATE, s)
    a[:125] *= np.linspace(0, 1, 125)
    a[-5000:] *= np.linspace(1, 0, 5000)
    # Normalize short-time energy to provide a predictable dynamic range.
    rms = np.sqrt(np.mean(np.square(a[: int(len(a) / 1600) * 1600].reshape(-1, 1600)), axis=1))
    attack = ("drum", "pizz", "harp", "bell", "piano", "celloShort", "violinShort", "timpani", "cymbal")
    ref = np.quantile(rms, 0.86) if k not in attack else max(rms)
    return (a * min(0.13 / ref, 0.98 / abs(a).max())).astype("float32")


index = {}
silence = np.zeros(int(RATE * 0.14), dtype="float32")
samples = [silence]
cursor = len(silence)
for k, names in notes.items():
    index[k] = []
    for note in names.split():
        a = load(k, note)
        index[k].append([midi(note, k), round(cursor / RATE, 5), round(len(a) / RATE, 5)])
        samples.extend([a, silence])
        cursor += len(a) + len(silence)
subprocess.run(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "f32le",
        "-ar",
        str(RATE),
        "-ac",
        "1",
        "-i",
        "-",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "96k",
        str(OUT / "orchestra.mp3"),
    ],
    input=np.concatenate(samples).tobytes(),
    check=True,
)
(OUT / "samples.json").write_text(json.dumps(index, separators=(",", ":")) + "\n")
print("Source duration", cursor / RATE)
