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


# Keep the initial transients of actual recordings. A soft toe and short,
# tapered tail remove the room without hard clipping the attack.
def cue(name, ms, body, accent, mix, top):
    x = cut(body[0], ms, body[1]) + mix * cut(accent[0], ms, accent[1], 1)
    x = sosfilt(butter(3, [165, top], fs=44100, btype="bandpass", output="sos"), x)
    u = np.linspace(0, 1, len(x))
    x *= np.sin(np.minimum(1, u * 15) * np.pi / 2) ** 2
    x *= np.cos(np.maximum(0, (u - 0.18) / 0.82) * np.pi / 2) ** 2
    # Gentle compression above the knee, then match the perceived level.
    knee = 2.2 * np.sqrt((x * x).mean())
    over = np.maximum(0, abs(x) / knee - 1)
    x /= (1 + over) ** 0.48
    x *= min(0.82 / abs(x).max(), 0.144 / np.sqrt((x*x).mean()))
    print(name, round(10 * np.log10((x * x).mean()), 1), "dBFS")
    write(target / (name + ".wav"), 44100, np.round(x * 32767).astype("<i2"))


for i, speed in enumerate([112, 119, 106]):
    cue("tile" + str(i), [48, 46, 51][i], ("misc_06", speed),
        ("wood_03", 62 + i * 3), 0.38, 2300)
cue("checking", 38, ("misc_25", 62), ("misc_06", 120), 0.5, 2000)
cue("clock", 66, ("wood_hit_02", 175), ("wood_03", 72), 0.76, 2550)
cue("good", 70, ("misc_24", 146), ("misc_25", 65), 0.32, 2150)
cue("best", 94, ("misc_24", 180), ("glass_02", 64), 0.48, 2600)
cue("error", 88, ("wood_hit_02", 124), ("misc_06", 92), 0.6, 1600)
