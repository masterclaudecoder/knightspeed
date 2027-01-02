"""Fit game-level Lichess estimates using chronological PGN.zst prefixes.

Requires numpy and zstandard. The last month is reserved for evaluation.
"""
import math
import re
import sys

import numpy as np
import zstandard as z


def centipawns(score):
    if "#" in score:
        return -10000 if "-" in score else 10000
    return round(100 * float(score))


def samples(path):
    with open(path, "rb") as source, z.ZstdDecompressor().stream_reader(source) as stream:
        text = stream.read(32 * 1024**2).decode(errors="ignore")
    for record in text.split('[Event "')[1:-1]:
        if "[%eval " not in record or "[FEN " in record:
            continue
        ratings = re.findall(r'\[(?:White|Black)Elo "(\d+)"\]', record)
        if len(ratings) != 2:
            continue
        moves = record.split("\n\n")[1]
        scores = re.findall(r"\[%eval ([-#.\d]+)\]", moves)
        if len(scores) < 20 or len(scores) != moves.count("[%clk "):
            continue
        scores = list(map(centipawns, scores))
        control = re.search(r'\[TimeControl "(\d+)\+(\d+)"\]', record)
        if not control:
            continue
        base, increment = map(int, control.groups())
        for side, rating in enumerate(ratings):
            positions = [
                (scores[i - 1] * (1 - 2 * side), scores[i] * (1 - 2 * side))
                for i in range(1, len(scores)) if i % 2 == side
            ]
            if len(positions) >= 10:
                yield features(positions, base + 40 * increment), int(rating)


def features(positions, seconds):
    n = len(positions)
    cp = [min(500, max(0, b - a)) for b, a in positions]
    swing = [
        max(0, (math.tanh(b / 500) - math.tanh(a / 500)) / 2)
        for b, a in positions
    ]
    first_error = next((i for i, loss in enumerate(cp[:20]) if loss > 60), 20)
    length = math.log(min(n, 60) / 25)
    old = (
        2040.88130868
        - 85.85681138 * sum(math.log1p(x / 25) for x in cp) / n
        - 478.18126242 * sum(x >= 100 for x in cp) / n
        - 336.51638957 * sum(x >= 300 for x in cp) / n
        - 365.74355205 * sum(math.log1p(x / 25) for x in cp[:8]) / 8
        + 170.51480957 * length
    )
    return [
        old, 1, length,
        sum(swing) / n,
        sum(swing[8:24]) / min(n - 8, 16),
        sum(x > .1 for x in swing[:8]) / 8,
        sum(x > 25 for x in cp[:8]) / 8,
        sum(min(1, abs(b) / 500) for b, _ in positions) / n,
        first_error / 20,
        math.log(min(600, max(180, seconds)) / 600),
    ]


def data(paths):
    X, y = zip(*(s for p in paths for s in samples(p)))
    return np.array(X), np.array(y)


if __name__ == "__main__":
    X, y = data(sys.argv[1:-1])
    coef = np.linalg.lstsq(X[:, 1:], y, rcond=None)[0]
    print("Training samples and coefficients", len(y), coef)
    average_clock = X[:, -1].mean()
    print("Average clock feature", average_clock)
    X, y = data(sys.argv[-1:])
    for name, raw in [("Prior", X[:, 0]), ("New", X[:, 1:] @ coef),
                      ("Untimed fallback", X[:, 1:-1] @ coef[:-1] + average_clock * coef[-1])]:
        prediction = np.maximum(300, 50 * np.floor(raw / 50 + 0.5))
        error = abs(prediction - y)
        print(name, len(y), "MAE", np.mean(error), "p50 p75 p90", np.quantile(error, [.5, .75, .9]))
