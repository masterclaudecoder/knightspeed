"""Write paired square patches from legacy renders only. Pass table.py output and a destination folder."""

from table import cases, trial, cv2, np, Path, json, sys

source, dest = map(Path, sys.argv[1:])
dest.mkdir(parents=True, exist_ok=True)
i, x, y = np.indices((64, 9, 9)).reshape(3, -1)
p = np.stack(
    (i % 8 - 3.5 + (x - 4) * 0.078, 3.5 - i // 8 - (y - 4) * 0.078, i * 0, i * 0 + 1)
)


def patch(n):
    v = geometry[n - 1] @ p
    xx, yy = (v[:2] / v[3] + np.array([[1], [-1]])) * np.array([[264], [-288]])
    pix = cv2.imread(str(folder / f"{n}.jpg"))[yy.astype(int), xx.astype(int)].astype(
        "f4"
    )
    b, g, r = pix.T
    return np.stack([(r + 2 * g + b) / 4, r - b], axis=-1).reshape(64, 81, 2)


for name, c in cases.items():
    if c[0] >= 3:
        continue
    folder = source / name
    assert (folder / "truth.json").exists()
    geometry = []
    events = trial(source, name, geometry)
    assert events == json.loads((folder / "truth.json").read_text())
    rows = []
    prev = events[0]
    with (dest / (name + ".bin")).open("wb") as f:
        for ev in events[1:]:
            label = ev["label"]
            if label == "hand":
                continue
            move = ev["fen"] != prev["fen"]
            for j in (2, 4, 6):
                patch(prev["end"] - j).tofile(f)
                patch(ev["end"] - j).tofile(f)
                rows.append([prev["fen"], label if move else ""])
            if move:
                prev = ev
    (dest / (name + ".json")).write_text(json.dumps(rows))
    print(name, len(rows), flush=True)
