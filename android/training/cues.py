"""Edit CC0 field recordings from rubberduck's second SFX pack.
python training/cues.py path/to/extracted/ogg path/to/target
"""

import sys
import subprocess
from pathlib import Path
import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter, sosfilt, resample_poly

source, target = map(Path, sys.argv[1:])


def cut(name, ms, speed, offset=0):
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-loglevel",
            "error",
            "-i",
            str(source / f"sfx100v2_{name}.ogg"),
            "-ar",
            "44100",
            "-ac",
            "1",
            "-f",
            "f32le",
            "-",
        ]
    )
    samples = resample_poly(np.frombuffer(raw, "<f4"), 100, speed)
    peak = np.argmax(np.abs(samples))
    start = max(0, peak - round((5 + offset) * 44.1))
    clip = samples[start : start + round(ms * 44.1)].astype(float)
    return clip / np.max(np.abs(clip))


# Align the body of a knock with the short attack of a second recording.
def cue(name, ms, body, accent, mix, top, level):
    x = cut(body[0], ms, body[1]) + mix * cut(accent[0], ms, accent[1], 1)
    x = sosfilt(butter(3, [210, top], fs=44100, btype="bandpass", output="sos"), x)
    u = np.linspace(0, 1, len(x))
    x *= (
        np.sin(np.minimum(1, u * 19) * np.pi / 2) ** 2
        * np.cos(np.maximum(0, (u - 0.21) / 0.79) * np.pi / 2) ** 2
    )
    x = np.tanh(0.45 * x / np.sqrt((x * x).mean()))
    x *= 10 ** (level / 20) / np.max(np.abs(x))
    print(name, round(10 * np.log10((x * x).mean()), 1), "dBFS")
    write(target / (name + ".wav"), 44100, np.round(x * 32767).astype("<i2"))


for i, speed in enumerate([77, 82, 74]):
    cue(
        "tile" + str(i),
        [52, 54, 50][i],
        ("wood_02", speed),
        ("switch_01", 71 + i * 4),
        0.49,
        3150,
        -4,
    )
cue("clock", 48, ("switch_02", 86), ("wood_01", 92), 0.55, 3600, -4)
cue("good", 52, ("wood_01", 61), ("wood_hit_03", 89), 0.55, 2900, -4.5)
cue("best", 87, ("wood_02", 98), ("glass_01", 64), 0.25, 3400, -5)
cue("error", 75, ("wood_hit_03", 71), ("wood_04", 76), 0.7, 2300, -4)
