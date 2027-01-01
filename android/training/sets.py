"""Parametric reconstructions from four handheld surveys. Units are squares.
Only measurements and procedural materials are used. No camera pixels needed.
"""

import math
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import trimesh as tm

# Foot diameters and overall heights, rounded from projected base/crown
# landmarks. Measurements with severe foreshortening have lower weight.
names = ["Club", "Marble", "Ornate", "Travel"]
sizes = [
    [
        (0.78, 1.22),
        (0.84, 1.78),
        (0.83, 1.88),
        (0.85, 1.49),
        (0.88, 2.03),
        (0.88, 2.26),
    ],
    [
        (0.67, 1.19),
        (0.72, 1.47),
        (0.73, 1.53),
        (0.76, 1.32),
        (0.76, 1.80),
        (0.76, 1.97),
    ],
    [(0.79, 1.22), (0.87, 1.70), (0.88, 1.80), (0.9, 1.47), (0.92, 2.07), (0.92, 2.27)],
    [
        (0.60, 1.02),
        (0.67, 1.32),
        (0.65, 1.48),
        (0.65, 1.10),
        (0.72, 1.73),
        (0.73, 1.91),
    ],
]
# Rim width and slab thickness
bounds = [(0.38, 0.09), (0.45, 0.44), (1.04, 0.34), (0.83, 0.30)]
palette = [
    [(24, 20, 22), (242, 224, 175)],
    [(42, 37, 37), (228, 177, 154)],
    [(73, 34, 21), (210, 147, 78)],
    [(53, 25, 17), (205, 143, 80)],
]
paint = [
    [(232, 215, 179), (65, 50, 45), (45, 32, 28)],
    [(226, 188, 163), (64, 62, 54), (38, 29, 25)],
    [(222, 170, 113), (48, 44, 37), (54, 26, 12)],
    [(235, 196, 141), (159, 87, 52), (39, 19, 15)],
]


def fabric(s):
    light, dark, ink = paint[s]
    edge = int(bounds[s][0] * 100)
    n = 800 + edge * 2
    im = Image.new("RGB", (n, n), ink if s < 2 else light)
    d = ImageDraw.Draw(im)
    if s == 0:
        d.rectangle((10, 10, n - 11, n - 11), outline=light, width=12)
        d.rectangle(
            (edge - 5, edge - 5, n - edge + 4, n - edge + 4), outline=light, width=5
        )
    if s >= 2:
        for i in [8, 14]:
            d.rectangle((i, i, n - i - 1, n - i - 1), outline=ink, width=2)
        if s == 3:
            d.rectangle((0, 0, n - 1, n - 1), outline=dark, width=13)
    for y in range(8):
        for x in range(8):
            a, b = edge + x * 100, edge + y * 100
            d.rectangle(
                (a, b, a + 99, b + 99), fill=[light, dark][(x + y + (s == 0)) % 2]
            )
    if s >= 2:
        font = ImageFont.truetype(
            "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
            31 if s == 3 else 21,
        )
        for k in range(4):
            d = ImageDraw.Draw(im)
            for x, ch in enumerate(["ABCDEFGH", "87654321", "HGFEDCBA", "12345678"][k]):
                u = edge + 100 * x + 50
                d.text((u, edge - 32), ch, font=font, fill=ink, anchor="mm")
                if s == 2:
                    for side in (-1, 1):
                        d.arc(
                            (u - 30 + side * 22, 19, u + 30 + side * 22, 59),
                            195,
                            525,
                            ink,
                            width=3,
                        )
                        d.ellipse(
                            (u - 4 + side * 31, 27, u + 4 + side * 31, 40), fill=ink
                        )
                        d.polygon([(u, 46), (u + side * 12, 32), (u, 22)], ink)
            im = im.transpose(Image.Transpose.ROTATE_90)
        d = ImageDraw.Draw(im)
        if s == 3:
            for j in range(9):
                x = edge + j * 100
                d.line((x, 0, x, n), ink, 6)
                d.line((0, x, n, x), ink, 6)
        else:
            d.rectangle((edge, edge, n - edge, n - edge), outline=ink, width=2)
            d.line((0, n // 2, n, n // 2), ink, 3)
    rng = np.random.default_rng(s + 587)

    def noise(h, w):
        return cv2.resize(
            rng.standard_normal((h, w)).astype("f4"),
            (n, n),
            interpolation=cv2.INTER_CUBIC,
        )

    if s == 1:
        # Distinct pink mottling and white veins in the dark polished stone.
        y, x = np.mgrid[:n, :n].astype("f4")
        phase = y * 0.18 + noise(12, 9) * 2 + noise(80, 60) * 0.25
        darks = np.array(im)[:, :, 0] < 100
        grain = np.where(
            darks,
            11 * noise(80, 14) + 46 * np.exp(-30 * np.sin(phase) ** 2),
            12 * noise(60, 55)
            + 9 * noise(21, 24)
            - 31 * np.exp(-17 * noise(18, 16) ** 2),
        )
        grain[:edge] = grain[-edge:] = grain[:, :edge] = grain[:, -edge:] = 0
    else:
        grain = (
            0 if s == 0 else (noise(n, 36) * 4 + noise(12, 24) * 2.5 + noise(n, n) * 2)
        )
    return Image.fromarray(
        np.clip(np.array(im).astype(float) + np.expand_dims(grain, -1), 0, 255).astype(
            "uint8"
        )
    )


def knight():
    # Extruded carved horse with a sloping nose, ears and flared neck.
    outline = [
        (-0.25, 0.25),
        (-0.28, 0.6),
        (-0.22, 0.84),
        (-0.08, 1),
        (0.0, 0.91),
        (0.11, 0.88),
        (0.42, 0.67),
        (0.35, 0.52),
        (0.08, 0.58),
        (0.20, 0.25),
    ]
    verts = [(x, y, z) for x in (-0.14, 0.14) for y, z in outline]
    faces = []
    for j in range(10):
        k = (j + 1) % 10
        faces.extend([[j, k + 10, k], [j, j + 10, k + 10]])
    for i, j, k in [
        (0, 1, 8),
        (8, 9, 0),
        (1, 2, 8),
        (2, 3, 4),
        (2, 4, 8),
        (4, 5, 8),
        (5, 6, 7),
        (5, 7, 8),
    ]:
        faces.extend([[i, j, k], [k + 10, j + 10, i + 10]])
    m = tm.Trimesh(verts, faces)
    return m


def sculpt(s, t, base):
    def orb(z, r, h):
        return (
            tm.creation.icosphere(subdivisions=2)
            .apply_scale([r, r, h])
            .apply_translation([0, 0, z])
        )

    width, height = sizes[s]["pnbrqk".index(t)]
    m = base
    if s == 1:
        foot = [
            (0, 0),
            (0.30, 0),
            (0.36, 0.04),
            (0.36, 0.10),
            (0.27, 0.15),
            (0.20, 0.22),
            (0.30, 0.26),
            (0.36, 0.35),
            (0.34, 0.45),
            (0.28, 0.50),
        ]
        upper = {
            "p": [(0.17, 0.55), (0.19, 0.62), (0, 0.62)],
            "r": [(0.24, 0.56), (0.34, 0.64), (0.32, 0.79), (0, 0.8)],
            "n": [(0.19, 0.55), (0, 0.55)],
            "b": [
                (0.22, 0.57),
                (0.34, 0.63),
                (0.15, 0.66),
                (0.23, 0.76),
                (0.21, 0.89),
                (0, 0.97),
            ],
            "q": [
                (0.25, 0.55),
                (0.33, 0.6),
                (0.27, 0.65),
                (0.34, 0.77),
                (0.34, 0.82),
                (0.20, 0.85),
                (0, 0.85),
            ],
            "k": [
                (0.27, 0.52),
                (0.36, 0.58),
                (0.26, 0.64),
                (0.27, 0.71),
                (0.36, 0.78),
                (0.36, 0.89),
                (0.26, 0.94),
                (0, 0.94),
            ],
        }[t]
        more = {
            "p": [orb(0.78, 0.24, 0.22)],
            "n": [knight()],
            "q": [orb(0.87, 0.23, 0.13)],
        }.get(t, [])
        if t == "r":
            for j in range(4):
                more.append(
                    tm.creation.box((0.17, 0.23, 0.1))
                    .apply_translation([0.20, 0, 0.83])
                    .apply_transform(
                        tm.transformations.rotation_matrix(math.pi * j / 2, [0, 0, 1])
                    )
                )
        m = tm.util.concatenate([tm.creation.revolve(foot + upper, sections=24), *more])
    if s in (2, 3) and t == "n":
        m = tm.util.concatenate(
            [
                tm.creation.revolve(
                    [
                        (0, 0),
                        (0.36, 0),
                        (0.36, 0.13),
                        (0.31, 0.18),
                        (0.33, 0.23),
                        (0.25, 0.29),
                        (0, 0.29),
                    ],
                    sections=32,
                ),
                knight(),
            ]
        )
    if s == 2 and t in "kqr":
        profile = [
            (0, 0),
            (0.34, 0),
            (0.35, 0.07),
            (0.30, 0.11),
            (0.32, 0.14),
            (0.27, 0.18),
            (0.20, 0.21),
            (0.13, 0.41),
            (0.13, 0.51),
            (0.23, 0.53),
            (0.22, 0.57),
            (0.15, 0.59),
        ]
        if t == "r":
            profile = profile[:7] + [
                (0.17, 0.65),
                (0.23, 0.72),
                (0.23, 0.82),
                (0, 0.82),
            ]
        else:
            profile += [
                (0.15, 0.72),
                (0.22, 0.77),
                (0.22, 0.84),
                (0.13, 0.87),
                (0, 0.87),
            ]
        m = tm.creation.revolve(profile, sections=32)
        if t == "q":
            m = tm.util.concatenate([m, orb(0.91, 0.101, 0.078)])
        if t == "k":
            m = tm.util.concatenate(
                [
                    m,
                    tm.creation.revolve(
                        [(0, 0.85), (0.115, 0.91), (0, 1.04)], sections=24
                    ),
                ]
            )
    return m.apply_scale(
        [width / m.extents[0], width / m.extents[0], height / m.extents[2]]
    )
