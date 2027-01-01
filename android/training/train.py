"""Small CPU CNN on board-aligned examples and additional labelled piece crops."""

import sys, json
import numpy as np
from pathlib import Path
import torch
from torch import nn
from torch.nn import functional as F
from scipy.optimize import linear_sum_assignment
from scipy.ndimage import map_coordinates

torch.manual_seed(267)
torch.set_num_threads(3)
np.random.seed(267)
root = Path(sys.argv[1]) / "squares"
eval_grid = []
names = [""] + [side + piece for side in "bw" for piece in "BKNPQR"]


def data(split):
    patches = []
    labels = []
    sources = []
    for p in sorted(root.glob(split + "*.json")):
        w, h, ann = json.loads(p.read_text())
        g = np.fromfile(p.with_suffix(".gray"), dtype=np.uint8).reshape(h, w)
        if not ann:
            continue
        c, x, y, bw, bh = (np.array(ann) * [1, w, h, w, h]).T
        # The base sits below the centre of an upright piece's box.
        upright = np.median(bh / bw) > 1.05
        if not upright:
            continue
        y = y + np.maximum(0, (bh - 0.76 * bw) * 0.5)
        lab = c.astype(int) + 1
        pitch = bw / np.array([0.56, 0.69, 0.59, 0.49, 0.65, 0.58])[c.astype(int) % 6]

        def add(cx, cy, s, l, source):
            if s < 14 or s > 115:
                return
            v = ((np.arange(80) + 0.5) / 80 - 0.5) * 2.48
            xx, yy = np.meshgrid(cx + s * v, cy + s * (v - 0.46))
            patches.append(map_coordinates(g, [yy, xx], order=1, mode="nearest"))
            labels.append(l)
            sources.append(source)

        m = p.with_suffix(".map")
        if m.exists():
            cells = np.array(json.loads(m.read_text()))
            dist = (
                np.hypot(x[:, None] - cells[:, 0], y[:, None] - cells[:, 1])
                / cells[:, 2]
            )
            rows, cols = linear_sum_assignment(dist)
            errors = dist[rows, cols]
            if np.median(errors) < 0.285 and (errors < 0.5).mean() > 0.8:
                assigned = {
                    j: int(lab[i]) for i, j in zip(rows, cols) if dist[i, j] < 0.49
                }
                if split != "train":
                    eval_grid.append(
                        (
                            p.stem,
                            [
                                [*cell, names[assigned.get(j, 0)]]
                                for j, cell in enumerate(cells)
                                if j in assigned or dist[:, j].min() > 0.6
                            ],
                        )
                    )
                for j, cell in enumerate(cells):
                    if j in assigned or dist[:, j].min() > 0.6:
                        add(*cell, assigned.get(j, 0), 0)
        for cx, cy, s, l in zip(x, y, pitch, lab):
            add(cx, cy, s, l, 1)
    if split == "train":
        # Synthetic blank squares with varying grid seams, colours and grain
        for _ in range(1500):
            a = np.random.rand() * np.pi
            v = ((np.arange(80) + 0.5) / 80 - 0.5) * 2.48
            xx, yy = np.meshgrid(v, v - 0.46)
            u = xx * np.cos(a) + yy * np.sin(a) + 0.5
            v = yy * np.cos(a) - xx * np.sin(a) + 0.5
            f = (np.floor(u) + np.floor(v)) % 2
            tile = np.where(f, np.random.uniform(40, 150), np.random.uniform(160, 245))
            seam = np.random.uniform(0, 0.045)
            tile[np.minimum(abs(u - u.round()), abs(v - v.round())) < seam] = 30
            patches.append(
                (tile + np.random.normal(0, 7, (80, 80))).clip(0, 255).astype("uint8")
            )
            labels.append(0)
            sources.append(2)
    print(split, len(labels), np.bincount(labels), flush=True)
    return (
        torch.tensor(np.stack(patches), dtype=torch.float32)[:, None] / 128 - 1,
        torch.tensor(labels),
        torch.tensor(sources),
    )


x, y, _ = data("train")
sets = [data("test"), data("valid")]
xt, yt, src = [torch.cat(items) for items in zip(*sets)]
(root.parent / "grid-eval.json").write_text(json.dumps(eval_grid))
layers = []
for i, o in [(1, 12), (12, 20), (20, 36), (36, 64)]:
    pool = i in (12, 20)
    layers.extend(
        [nn.Conv2d(i, o, 3, stride=1 if pool else 2), nn.BatchNorm2d(o), nn.ReLU()]
    )
    if pool:
        layers.append(nn.MaxPool2d(2, ceil_mode=True))
model = nn.Sequential(
    *layers,
    nn.Flatten(),
    nn.Linear(384, 96),
    nn.ReLU(),
    nn.Dropout(0.16),
    nn.Linear(96, 13)
)
model.to(memory_format=torch.channels_last)
optim = torch.optim.AdamW(model.parameters(), lr=0.0025)
weights = (len(y) / torch.bincount(y).float()).pow(0.31)
sched = torch.optim.lr_scheduler.CosineAnnealingLR(optim, T_max=38)


def sample(x, augment):
    n = len(x)
    theta = torch.zeros(n, 2, 3)
    theta[:, 0, 0] = 0.47
    theta[:, 1, 1] = 0.70
    if augment:
        a = (torch.rand(n) - 0.5) * 0.18
        scale = torch.rand(n) * 0.14 + 0.93
        theta[:, 0, 0] = 0.47 * scale * a.cos()
        theta[:, 1, 1] = 0.70 * scale * a.cos()
        theta[:, 0, 1] = 0.70 * scale * a.sin()
        theta[:, 1, 0] = -0.47 * scale * a.sin()
        theta[:, :, 0] *= torch.randint(0, 2, (n, 1)) * 2 - 1
        theta[:, :, 2] = torch.rand(n, 2) * 0.054 - 0.027
    grid = F.affine_grid(theta, (n, 1, 64, 48), align_corners=False)
    images = F.grid_sample(x, grid, padding_mode="border", align_corners=False)
    if augment:
        images = (
            images * (0.68 + torch.rand(n, 1, 1, 1) * 0.62)
            + torch.rand(n, 1, 1, 1) * 0.45
            - 0.225
        )
        images += torch.randn_like(images) * 0.018
    return images.clamp(-1, 1)


for epoch in range(38):
    model.train()
    for ids in torch.randperm(len(x)).split(192):
        optim.zero_grad()
        out = model(sample(x[ids], True))
        loss = F.cross_entropy(out, y[ids], weight=weights, label_smoothing=0.004)
        loss.backward()
        optim.step()
    sched.step()
    if epoch % 5 == 4:
        model.eval()
        with torch.no_grad():
            pred = model(sample(xt, False)).argmax(1)
            for k in [0, 1]:
                ids = src == k
                print(
                    k,
                    float((pred[ids] == yt[ids]).float().mean()),
                    float(((pred[ids] + 5) // 6 == (yt[ids] + 5) // 6).float().mean()),
                )
        print(epoch, loss.item(), flush=True)
        torch.save(model.state_dict(), sys.argv[1] + "/weights3.pt")
model.eval()
with torch.no_grad():
    patches = sample(xt, False)
    logits = model(patches)
    pred = logits.argmax(1)
    for k in [0, 1]:
        ids = src == k
        print(
            "source",
            k,
            ids.sum().item(),
            "exact",
            float((pred[ids] == yt[ids]).float().mean()),
            "side",
            float(((pred[ids] + 5) // 6 == (yt[ids] + 5) // 6).float().mean()),
        )
        print(torch.bincount(yt[ids] * 13 + pred[ids], minlength=169).reshape(13, 13))
    flat = []
    for i in [0, 3, 7, 11, 15, 18]:
        layer = model[i]
        if i < 12:
            layer = torch.nn.utils.fusion.fuse_conv_bn_eval(layer, model[i + 1])
        flat.extend([layer.weight.flatten(), layer.bias.flatten()])
    params = torch.cat(flat).numpy().astype("<f4")
    params.tofile("src/pieces.bin")
    print("parameters", len(params))
    json.dump(
        [patches[0].flatten().tolist(), logits[0].tolist()],
        open(sys.argv[1] + "/check.json", "w"),
    )
