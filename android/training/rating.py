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
        for side, rating in enumerate(ratings):
            losses = [
                max(0, min(500, (scores[i - 1] - scores[i]) * (1 - 2 * side)))
                for i in range(1, len(scores)) if i % 2 == side
            ]
            if len(losses) >= 10:
                yield features(losses), int(rating), sum(losses) / len(losses)


def features(xs):
    n = len(xs)
    return [
        1,
        sum(math.log1p(x / 25) for x in xs) / n,
        sum(x >= 100 for x in xs) / n,
        sum(x >= 300 for x in xs) / n,
        sum(math.log1p(x / 25) for x in xs[:8]) / 8,
        math.log(min(n, 60) / 25),
    ]


def data(paths):
    X, y, a = zip(*(s for p in paths for s in samples(p)))
    return np.array(X), np.array(y), np.array(a)


if __name__ == "__main__":
    X, y, _ = data(sys.argv[1:-1])
    coef = np.linalg.lstsq(X, y, rcond=None)[0]
    print("Training samples and coefficients", len(y), coef)
    X, y, a = data(sys.argv[-1:])
    for name, raw in [("Prior", 2450 - 450 * np.log1p(a / 8)), ("New", X @ coef)]:
        prediction = np.maximum(300, 50 * np.floor(raw / 50 + 0.5))
        error = abs(prediction - y)
        print(name, len(y), "MAE", np.mean(error), "p50 p75 p90", np.quantile(error, [.5, .75, .9]))
