"""Parametric wood set, receding pinhole camera and deterministic game trials.
Requires numpy, pillow, chess, trimesh, moderngl, OpenCV, an EGL driver.
Run python training/table.py OUTPUT_DIR [case ...] from project root.
Distances in square widths. Z up, a1 at (-3.5,-3.5,0).
"""

from pathlib import Path
import math, sys, json
import cv2
import chess
import sets
import numpy as np
from PIL import Image, ImageFont, ImageDraw
import moderngl as gl
import trimesh as tm

cv2.setNumThreads(1)


def surface(style):
    # Median interior sRGB from a rectified frame of the wooden set.
    light, dark, line = [
        ((239, 202, 152), (167, 102, 66), (45, 23, 19)),
        ((230, 223, 198), (91, 134, 103), (25, 49, 32)),
        ((204, 189, 159), (91, 65, 56), (48, 32, 28)),
    ][style]
    im = Image.new("RGB", (960, 960), light)
    draw = ImageDraw.Draw(im)
    draw.rectangle((0, 0, 959, 959), outline=dark, width=16)
    draw.rectangle((14, 14, 945, 945), outline=line, width=4)
    for i in range(8):
        for j in range(8):
            if (i + j) % 2:
                draw.rectangle(
                    (80 + i * 100, 80 + j * 100, 180 + i * 100, 180 + j * 100),
                    fill=dark,
                )
    font = ImageFont.truetype(
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 31
    )
    for i in range(9):
        x = 80 + i * 100
        if style != 1:
            draw.line((x, 14, x, 945), line, width=5)
            draw.line((14, x, 945, x), line, width=5)
        if i < 8:
            for a in (49, 910):
                draw.text((x + 50, a), "ABCDEFGH"[i], fill=line, font=font, anchor="mm")
                draw.text((a, x + 50), str(8 - i), fill=line, font=font, anchor="mm")
    rng = np.random.default_rng(42)
    grain = cv2.resize(rng.normal(0, 6, (90, 960)), (960, 960)) + rng.normal(
        0, 2, (960, 960)
    )
    return Image.fromarray(
        np.clip(
            np.array(im) + grain[:, :, None] * (0.15 if style == 1 else 1), 0, 255
        ).astype("uint8")
    )


def box(size, loc):
    return tm.creation.box(size).apply_translation(loc)


def ball(loc, r):
    return tm.creation.icosphere(subdivisions=2).apply_scale(r).apply_translation(loc)


def piece(t, style):
    shape = [
        (0, 0),
        (0.28, 0),
        (0.316, 0.035),
        (0.316, 0.102),
        (0.29, 0.14),
        (0.25, 0.15),
        (0.25, 0.185),
        (0.275, 0.205),
        (0.254, 0.24),
        (0.2, 0.26),
        (0.17, 0.3),
    ]
    neck = [
        (0.129, 0.39),
        (0.111, 0.53),
        (0.12, 0.625),
        (0.197, 0.65),
        (0.214, 0.69),
        (0.211, 0.725),
        (0.157, 0.746),
    ]
    more = []
    if t == "p":
        shape += neck + [(0, 0.75)]
        more = [ball((0, 0, 0.865), 0.203)]
    elif t == "n":
        shape += [(0.205, 0.40), (0, 0.40)]
        more = [
            ball((0, -0.045, 0.56), (0.197, 0.216, 0.32)),
            ball((0, -0.055, 0.79), (0.16, 0.18, 0.27)),
            ball((0, 0.062, 0.90), (0.175, 0.22, 0.176)),
            ball((0, 0.212, 0.824), (0.128, 0.142, 0.113)),
        ]
        for x in [-0.09, 0.09]:
            more.append(
                tm.creation.cone(0.067, 0.181, sections=10).apply_translation(
                    (x, -0.015, 0.996)
                )
            )
        for i in range(5):
            more.append(
                ball((0, -0.208 + 0.016 * i, 0.583 + 0.092 * i), (0.088, 0.09, 0.078))
            )
    elif t == "r":
        shape += [(0.19, 0.62), (0.236, 0.688), (0.236, 0.785), (0, 0.785)]
        for i in range(6):
            more.append(
                box([0.104, 0.124, 0.116], [0.182, 0, 0.824]).apply_transform(
                    tm.transformations.rotation_matrix(math.pi * i / 3, [0, 0, 1])
                )
            )
    elif t == "b":
        shape += neck + [
            (0.13, 0.77),
            (0.176, 0.85),
            (0.173, 0.927),
            (0.12, 1.008),
            (0.052, 1.079),
            (0, 1.08),
        ]
        more = [ball((0, 0, 1.088), 0.066)]
    elif t == "q":
        shape += neck + [
            (0.105, 0.82),
            (0.213, 0.965),
            (0.207, 1.018),
            (0.16, 1.03),
            (0.125, 1.09),
            (0, 1.105),
        ]
        more = [ball((0, 0, 1.108), 0.078)]
        for i in np.arange(8) * math.pi / 4:
            more.append(ball((0.18 * math.cos(i), 0.18 * math.sin(i), 1.032), 0.037))
    else:
        shape += neck + [
            (0.146, 0.84),
            (0.202, 0.923),
            (0.194, 1.019),
            (0.086, 1.055),
            (0, 1.067),
        ]
        more = [
            box([0.065, 0.07, 0.208], [0, 0, 1.131]),
            box([0.212, 0.07, 0.063], [0, 0, 1.162]),
        ]
    obj = tm.util.concatenate([tm.creation.revolve(shape, sections=24), *more])
    size = {"p": 0.88, "n": 1.06, "b": 1.08, "k": 1.18, "q": 1.14, "r": 1.09}[t]
    return obj.apply_scale(
        [size * [1, 1.12, 0.87][style]] * 2 + [size * [1, 1.07, 1.28][style]]
    )


def location(sq):
    return np.array([sq % 8 - 3.5, sq // 8 - 3.5, 0.0])


def build(style, out):
    custom = style >= 3
    k = style - 3
    margin, depth = sets.bounds[k] if custom else (0.8, 0.24)
    side = 8 + 2 * margin
    texture = sets.fabric(k) if custom else surface(style)
    board = box([side, side, depth], [0, 0, -depth / 2 - 0.007])
    face = tm.Trimesh(
        [[-4.8, -4.8, 0], [4.8, -4.8, 0], [4.8, 4.8, 0], [-4.8, 4.8, 0]],
        [[0, 1, 2], [0, 2, 3]],
        process=False,
    )
    face.apply_scale(side / 9.6)
    face.visual = tm.visual.TextureVisuals(
        uv=[[0, 0], [1, 0], [1, 1], [0, 1]], image=texture
    )
    meshes = {t: piece(t, 0 if custom else style) for t in "pnbrqk"}
    if custom:
        meshes = {t: sets.sculpt(k, t, m) for t, m in meshes.items()}
    palette = (
        sets.palette[k]
        if custom
        else [
            [(47, 24, 17), (213, 160, 91)],
            [(32, 40, 47), (248, 245, 233)],
            [(82, 46, 29), (214, 180, 132)],
        ][style]
    )
    if not style or custom:
        scene = tm.Scene()
        board.visual.vertex_colors = (
            [*sets.paint[k][2], 255] if custom else [106, 53, 32, 255]
        )
        scene.add_geometry(board, geom_name="Frame")
        scene.add_geometry(face, geom_name="Inlaid squares")
        for sq, p in chess.Board().piece_map().items():
            m = meshes[p.symbol().lower()].copy()
            m.visual.vertex_colors = [*palette[p.color], 255]
            if not p.color:
                m.apply_transform(
                    tm.transformations.rotation_matrix(math.pi, [0, 0, 1])
                )
            scene.add_geometry(
                m,
                transform=tm.transformations.translation_matrix(location(sq)),
                node_name=chess.square_name(sq),
                geom_name=p.symbol() + chess.square_name(sq),
            )
        scene.apply_transform(
            tm.transformations.rotation_matrix(-math.pi / 2, [1, 0, 0])
        )
        scene.export(
            out / ("Knightspeed-" + (sets.names[k] if custom else "board") + ".glb")
        )
    meshes.update(
        board=board,
        face=face,
        table=box([80, 80, 0.1], [0, 0, -depth - 0.06]),
        hand=ball([0, 0, 0], 1),
    )
    return texture, meshes, palette


class Camera:
    def __init__(self, style, out):
        self.environment = 0
        self.style = style
        self.ctx = c = gl.create_standalone_context(backend="egl")
        tex, obj, self.palette = build(style, out)
        self.material = c.texture(tex.size, 3, tex.tobytes())
        self.material.build_mipmaps()
        self.material.use()
        self.program = p = c.program(
            vertex_shader="""#version 330
        uniform mat4 view,model;
        in vec3 v,n;
        out vec3 norm,u;
        void main(){
          gl_Position=view*model*vec4(v,1);
          norm=mat3(model)*n;u=v;
        }""",
            fragment_shader="""#version 330
        in vec3 norm,u;
        uniform sampler2D wood;
        uniform vec3 rgb,light;
        uniform int mode,style;
        uniform float side;
        uniform vec2 lamp;
        out vec4 result;
        void main(){
          float lum=dot(normalize(norm),light);
          vec3 color=rgb;
          if(mode>=3){
            float p=sin(21.*u.x+sin(7.*u.y)), q=sin(11.*u.y);
            if(mode==3)color=vec3(.39,.25,.16)+.035*p+.07*sin(5.*u.x+p*.4+sin(u.y));
            if(mode==4)color=vec3(.78,.73,.60)+.035*(p+q)-.14*pow(abs(sin(1.7*u.x)*cos(1.7*u.y)),6.);
            if(mode==5)color=vec3(.07,.105,.14)+.008*(p+q);
            if(mode==6)color=vec3(.17,.33,.23)+.04*(p+q)+.055*sign(sin(2.*u.x)*sin(2.*u.y));
          }
          if(mode==1)color=texture(wood,vec2(.5+u.x/side,.5-u.y/side)).rgb;
          if(mode==2){
            float d=length(u.xy);
            result=vec4(.085,.04,.01,.58*smoothstep(0.,.78,1.-d));return;
          }
          if(mode==0)color*=.60+.49*max(lum,0.)+.19*pow(max(lum,0.),10.);
          if(style>=3 && mode==0) {
            float shine=pow(max(0.,dot(normalize(norm),normalize(vec3(.3,-.25,.84)))),36.);
            color+=vec3(shine*(style==3?.36:.105));
            if(style==4)color*=.93+.055*sin(48.*u.z+6.*sin(u.x*15.))+ .06*cos(8.*u.x+u.z*22.);
            if(style==5 && (u.z>1.92))color*=.38;
          }
          if(style==4 && mode==1) {
            vec2 d=u.xy-lamp;
            color+=vec3(.11*exp(-.27*dot(d,d)));
            vec2 l=abs(d)-vec2(.68,.70);
            color+=vec3(.76*exp(-23.*dot(l,l)));
          }
          result=vec4(color,1.);
        }""",
        )
        p["style"].value = style
        p["side"].value = tex.width / 100
        self.vaos = {}
        for name, m in obj.items():
            vn = np.column_stack([m.vertices, m.vertex_normals]).astype("f4")
            self.vaos[name] = c.vertex_array(
                p, [(c.buffer(vn), "3f 3f", "v", "n")], c.buffer(m.faces.astype("i4"))
            )
        self.fb = c.simple_framebuffer((528, 576))
        self.fb.use()
        c.blend_func = gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA

    def draw(self, t, pos, color, mode=0, scale=(1, 1, 1), rotation=0, tip=0):
        m = np.diag([*scale, 1.0]).astype("f4")
        m[:3, 3] = pos
        if rotation:
            m[:3, :3] = (
                m[:3, :3]
                @ tm.transformations.rotation_matrix(rotation, [0, 0, 1])[:3, :3]
            )
        if tip:
            m[:3, :3] = (
                tm.transformations.rotation_matrix(tip, [0, 1, 0])[:3, :3] @ m[:3, :3]
            )
        p = self.program
        p["model"].write(m.T.copy())
        p["mode"] = mode
        p["rgb"].value = tuple(i / 255 for i in color)
        self.vaos[t].render()

    @staticmethod
    def projection(tilt, azimuth, drift, zoom):
        t, a = np.radians([tilt, azimuth])
        R = np.array(
            [
                [np.cos(a), np.sin(a), 0],
                [-np.sin(a) * np.cos(t), np.cos(a) * np.cos(t), np.sin(t)],
                [np.sin(a) * np.sin(t), -np.cos(a) * np.sin(t), np.cos(t)],
            ]
        )
        width = abs(math.cos(a)) + abs(math.sin(a))
        dist = 16.5
        f = zoom * dist / (5.13 * width)
        proj = np.array(
            [[f, 0, 0, 0], [0, f * 528 / 576, 0, 0], [0, 0, -1.1, -2.1], [0, 0, -1, 0]]
        )
        v = np.eye(4)
        v[:3, :3] = R
        v[:3, 3] = [*drift, -dist]
        return proj @ v

    def frame(self, pieces, tilt, azimuth, drift, reach, fall=None, zoom=1):
        mat = self.projection(tilt, azimuth, drift, zoom)
        t, a = np.radians([tilt, azimuth])
        self.program["view"].write(mat.T.astype("f4").copy())
        self.program["light"].value = (0.32, -0.48, 0.817)
        self.program["lamp"].value = (
            math.sin(a) * 2 + drift[0] * 2,
            math.cos(t) * 2 - 1 + drift[1] * 2,
        )
        if self.environment:
            self.program["light"].value = [
                (-0.51, 0.1, 0.85),
                (0.3, 0.45, 0.84),
                (-0.38, -0.55, 0.74),
                (0.50, -0.28, 0.82),
            ][self.environment - 3]
        c = self.ctx
        c.enable_only(gl.DEPTH_TEST)
        self.fb.clear(0.6, 0.5, 0.4)
        self.draw("table", [0, 0, 0], (147, 114, 84), self.environment)
        self.draw(
            "board",
            [0, 0, 0],
            sets.paint[self.style - 3][2] if self.style >= 3 else (98, 49, 27),
        )
        self.draw("face", [0, 0, 0], (0, 0, 0), 1)
        c.enable_only(gl.BLEND)
        for pos, _, _ in pieces:
            self.draw(
                "hand", pos + [-0.079, 0.122, 0], (0, 0, 0), 2, (0.49, 0.62, 0.001)
            )
        c.enable_only(gl.DEPTH_TEST)
        for pos, t, color in pieces:
            self.draw(t, pos, self.palette[color], rotation=0 if color else math.pi)
        if fall is not None:
            pos, color, angle = fall
            self.draw("r", pos, self.palette[color], tip=angle)
        if reach is not None:
            # Simplified fingers and palm form a moving occluder.
            skin = (187, 128, 92)
            for x in [-0.36, 0.32]:
                self.draw("hand", reach + [x, 0, 1.01], skin, scale=(0.23, 0.29, 0.88))
            self.draw(
                "hand", reach + [0.12, -0.97, 1.76], skin, scale=(0.87, 1.31, 0.53)
            )
            self.draw("hand", reach + [0.12, -3.8, 1.77], skin, scale=(0.76, 2.4, 0.51))
        img = np.frombuffer(self.fb.read(components=3, alignment=1), np.uint8).reshape(
            (576, 528, 3)
        )[::-1, :, ::-1]
        return img


games = [
    "e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#",
    "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#",
    "e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#",
    "d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4+ Nbd2 Qe7 a3 Ngxe5 axb4 Nd3#",
    "e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5 Nxf7 Qxg2 Rf1 Qxe4+ Be2 Nf3#",
    "d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4+ Bd2 Qxb2 Bc3 Bb4 Qd2 Bxc3 Qxc3 Qc1#",
    "h3 a6 a3 h6 f3 e5 g4 Qh4#",
]
# Style, tilt from overhead, azimuth, light, vibration amplitude, displacement, game
cases = {
    "wood": (0, 14, 0, 1, 0.015, 0.07, 0),
    "corner": (0, 28, 42, 0.95, 0.047, 0.1, 1),
    "night": (0, 23, 176, 0.36, 0.025, 0.11, 3),
    "green": (1, 18, 14, 1, 0.025, 0.1, 1),
    "tall": (2, 38, -67, 0.82, 0.055, 0.14, 3),
    "idle": (0, 26, 38, 0.96, 0.04, 0.12, None),
    "wide": (1, 32, 220, 0.76, 0.045, 0.12, 0),
    "quiet": (2, 16, 6, 0.86, 0.02, 0.08, None),
    "contact": (0, 27, 42, 0.92, 0.047, 0.11, -1),
    "contact2": (1, 21, 6, 0.84, 0.042, 0.14, -1),
    "contact3": (2, 22, -24, 0.72, 0.036, 0.13, -1),
    "extra1": (1, 24, -29, 0.67, 0.041, 0.14, 4),
    "extra2": (2, 31, 114, 0.88, 0.064, 0.125, 0),
    "extra3": (0, 21, 155, 0.53, 0.037, 0.13, -1),
    "trial1": (0, 25, -146, 0.47, 0.041, 0.12, -1),
    "trial2": (1, 21, 69, 0.78, 0.031, 0.1, -1),
    "trial3": (2, 27, -18, 0.94, 0.036, 0.13, -1),
    "trial4": (0, 34, 128, 0.72, 0.053, 0.1, 4),
    "fall": (0, 20, -32, 0.92, 0.04, 0.1, -2),
    "fall2": (1, 29, 55, 0.78, 0.04, 0.1, -2),
}


# Paired runs for comparing how the same game looks on different sets.
# Roam tests reframing. Challenge runs use an additional game and new angles.
for suffix, specs in [
    (
        "Game",
        [
            (20, 4, 1, 0.028, 0.11, 0),
            (20, 4, 1, 0.028, 0.11, 0),
            (26, 137, 0.78, 0.043, 0.115, 4),
            (26, 137, 0.78, 0.043, 0.115, 4),
        ],
    ),
    (
        "Bump",
        [
            (24, 105, 0.80, 0.047, 0.14, -1),
            (24, 105, 0.80, 0.047, 0.14, -1),
            (18, -30, 0.55, 0.035, 0.12, -1),
            (18, -30, 0.55, 0.035, 0.12, -1),
        ],
    ),
    (
        "Dim",
        [
            (32, -35, 0.42, 0.048, 0.12, 3),
            (32, -35, 0.42, 0.048, 0.12, 3),
            (23, 178, 0.37, 0.036, 0.13, 2),
            (23, 178, 0.37, 0.036, 0.13, 2),
        ],
    ),
    (
        "Drop",
        [
            (16, 207, 0.92, 0.026, 0.10, -2),
            (16, 207, 0.92, 0.026, 0.10, -2),
            (34, 46, 0.71, 0.043, 0.14, -2),
            (34, 46, 0.71, 0.043, 0.14, -2),
        ],
    ),
    (
        "Roam",
        [
            (15, 8, 0.95, 0.033, 0.1, 2),
            (15, 8, 0.95, 0.033, 0.1, 2),
            (19, 151, 0.84, 0.042, 0.1, 2),
            (19, 151, 0.84, 0.042, 0.1, 2),
        ],
    ),
    (
        "Challenge",
        [
            (28, 58, 0.65, 0.057, 0.12, 5),
            (21, 108, 0.8, 0.034, 0.1, 5),
            (35, -158, 0.75, 0.041, 0.14, 5),
            (29, -127, 0.56, 0.054, 0.14, 5),
        ],
    ),
]:
    for k, spec in enumerate(specs):
        cases[sets.names[k] + suffix] = (3 + k, *spec)


# Separate edge-pawn test, added after choosing the 3.0 tracker.
for k, (tilt, azimuth) in enumerate([(23, 138), (16, 160), (20, 133), (26, 142)]):
    cases[sets.names[k] + "Edge"] = (k + 3, tilt, azimuth, 0.8, 0.041, 0.10, 6)


# Opposite side of the board, camera near a8 and h1 on the far edge.
cases["TravelA8"] = (6, 28, -135, 0.72, 0.042, 0.1, 6)


def trial(out, name, geometry=None):
    style, t, a, gain, jiggle, amount, game = cases[name]
    rng = np.random.default_rng(793 + list(cases).index(name))
    cam = Camera(style, out) if geometry is None else None
    roam = name.endswith("Roam")
    challenge = name.endswith("Challenge")
    if cam and name.endswith("Edge"):
        cam.environment = 3 + (style + 1) % 4
    if cam and (roam or challenge):
        cam.environment = style if roam else 3 + (style - 1) % 4
    # Large ornate bases leave less room for initial scatter.
    if style >= 3:
        rng = np.random.default_rng(945 + list(cases).index(name) // 4)
    folder = out / name
    folder.mkdir(exist_ok=True)
    b = chess.Board()
    offsets = rng.uniform(-0.064, 0.064, (64, 3))
    offsets[:, 2] = 0
    if style >= 3:
        offsets *= 0.6
    events = []

    def record(label, count, reach=None, missing=None, falling=False):
        pieces = [
            (location(i) + offsets[i], p.symbol().lower(), p.color)
            for i, p in b.piece_map().items()
            if i != missing
        ]
        events.append(
            dict(start=record.i + 1, end=record.i + count, label=label, fen=b.fen())
        )
        for j in range(count):
            record.i += 1
            r = record.i
            drift = rng.normal(size=2) * jiggle * 0.36 + jiggle * np.sin(
                [r * 0.66, r * 0.41]
            )
            if style >= 3:
                # A damped disturbance as a hand leaves the field.
                drift += (
                    np.array([1.0, -0.7])
                    * jiggle
                    * 1.6
                    * math.cos(1.7 * j)
                    * math.exp(-j * 0.6)
                )
            fall = None
            if falling:
                # A staged sideways shove, tip and drop, then rest on the table.
                # Base pivots about the rim until it clears the board edge.
                sign = 1 if missing % 8 == 7 else -1
                angle = min(1.0, (max(0, j - 3) / 4) ** 2) * math.pi / 2
                pos = location(missing)
                pos[0] += sign * min(1.7, j * 0.245)
                pos[2] = 0.34 * math.sin(angle) - 0.25 * min(
                    1.0, (max(0, j - 6) / 2) ** 2
                )
                fall = (pos, b.piece_at(missing).color, sign * angle)
            roll = tilt = 0
            zoom = 1
            if roam or challenge:
                drift += np.array(
                    [0.19 * math.sin(0.083 * r), 0.11 * math.cos(0.096 * r)]
                )
                roll = 2.1 * math.sin(0.062 * r)
                tilt = 2.7 * math.sin(0.032 * r)
                zoom = 1 + 0.038 * math.sin(0.066 * r)
            if roam:
                # A bumped stand, then a short loss of the board and a new view.
                roll += min(1, max(0, (r - 31) / 6)) * 12
                if 61 <= r <= 73:
                    drift[0] += 13 * math.sin(math.pi * (r - 61) / 12)
                if r >= 67:
                    roll += 57
                    tilt += 8
                    zoom *= 0.93
            if geometry is not None:
                # Replay the same random stream without rendering. Training
                # only. Ground truth projection is never used by replay.cjs.
                geometry.append(
                    Camera.projection(
                        t + tilt + 0.16 * math.cos(r * 0.18),
                        a + roll + 0.24 * math.sin(r * 0.15),
                        drift,
                        zoom,
                    )
                )
                rng.normal(size=(576, 528))
                continue
            frame = cam.frame(
                pieces,
                t + tilt + 0.16 * math.cos(r * 0.18),
                a + roll + 0.24 * math.sin(r * 0.15),
                drift,
                reach,
                fall,
                zoom,
            )
            if style >= 3:
                # Slowly varying exposure plus a lateral lighting gradient.
                factor = (
                    1
                    + 0.06 * math.sin(0.044 * r)
                    + 0.1 * np.linspace(-1, 1, 528, dtype="f4")
                )
                if roam or challenge:
                    frame = frame.astype("f4") * np.array(
                        [
                            [0.91, 1, 1.08],
                            [1.08, 1, 0.92],
                            [1.03, 1, 1.04],
                            [0.97, 1, 1.05],
                        ][cam.environment - 3],
                        dtype="f4",
                    )
                if label == "shadow":
                    x = np.arange(528, dtype="f4") - (-170 + 870 * j / 15)
                    factor *= 1 - 0.41 * np.exp(-((x / 94) ** 2))
                if label == "reframe" and 61 <= r <= 73:
                    frame = cv2.blur(frame, (13, 3))
                frame = np.minimum(frame * factor[None, :, None], 255).astype("uint8")
            frame = cv2.GaussianBlur(frame, (3, 3), 0.58 if gain > 0.5 else 0.9)
            noise = rng.normal(0, 1.4 if gain > 0.5 else 3.1, frame.shape[:2]).astype(
                "f4"
            )
            frame = np.clip(
                frame.astype("f4") * gain + noise[:, :, None], 0, 255
            ).astype("uint8")
            cv2.imwrite(str(folder / f"{r}.jpg"), frame, [cv2.IMWRITE_JPEG_QUALITY, 91])

    record.i = 0
    record("start", 12)
    if game is None:
        for i in range(14):
            sq = int(rng.choice(list(b.piece_map())))
            offsets[sq, :2] = rng.uniform(-amount, amount, 2)
            record("bump", 9)
        for sq in [chess.H1, chess.A7, chess.D2]:
            prev = offsets[sq].copy()
            record("hand", 4, location(sq))
            offsets[sq, 0] += 0.43
            record("displaced", 12)
            offsets[sq] = prev
            record("missing", 14, missing=sq)
            record("restored", 12)
    elif game == -2:
        for sq in [chess.H1, chess.A8]:
            record("fall", 26, missing=sq, falling=True)
            record("restored", 14)
        # Verify that a real move is accepted after the board is restored.
        b.push_san("e4")
        record("e4", 16)
    elif game == -1:
        for san in "e4 e5 Nf3 Nc6 Bc4 Bc5".split():
            b.push_san(san)
            record(san, 12)
        # Bumped pairs include real legal captures. Neither piece leaves.
        for pair in ["f3e5", "c4f7", "c4c5", "e4e5", "d2c2", "f3e5"]:
            for sq in [chess.parse_square(pair[:2]), chess.parse_square(pair[2:])]:
                offsets[sq, :2] = rng.choice([-1, 1], 2) * rng.uniform(0.10, 0.24, 2)
            record("collision", 14)
            offsets[:] = 0
            record("restored", 9)
        for sq in [chess.F3, chess.C4, chess.E4]:
            record("missing", 15, missing=sq)
            record("restored", 11)
        b.push_san("O-O")
        record("O-O", 15)
    else:
        for ply, san in enumerate(games[game].split()):
            if roam and ply == 1:
                record("shift", 16)
            if roam and ply == 2:
                record("reframe", 28)
            if roam and ply == 4:
                record("shadow", 26)
            m = b.parse_san(san)
            record("hand", 2, location(m.from_square))
            b.push(m)
            dst = m.to_square
            offsets[dst, :2] = rng.uniform(-0.115, 0.115, 2)
            near = [i for i in b.piece_map() if chess.square_distance(i, dst) == 1]
            if near:
                offsets[rng.choice(near), :2] = rng.uniform(-amount, amount, 2)
            record("hand", 2, location(dst))
            record(san, 12)
        assert b.is_checkmate()
    if geometry is not None:
        return events
    (folder / "truth.json").write_text(json.dumps(events, indent=2))
    print(name, record.i, flush=True)


if __name__ == "__main__":
    out = Path(sys.argv[1])
    out.mkdir(exist_ok=True, parents=True)
    for name in sys.argv[2:] or cases:
        trial(out, name)
