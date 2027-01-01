"""Render side by side simulations and their actual tracker log. Pass the output directory from table.py with release-CASE logs alongside each case directory."""

import sys, json, re, subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(sys.argv[1])
font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
small, title = [ImageFont.truetype(font_path, n) for n in (19, 26)]


def run(name):
    t = json.loads((root / name / "truth.json").read_text())
    log = (root / ("release-" + name)).read_text()
    changes = {
        int(k): v.split() for k, v in re.findall(r"^move (\d+) (.+)$", log, re.M)
    }
    assert "history:" in log
    past = []
    for event in t:
        for i in range(event["start"], event["end"] + 1):
            if i in changes:
                past = changes[i]
            yield root / name / f"{i}.jpg", event["label"], past


events = {
    "start": "Starting position",
    "hand": "Hand passes",
    "collision": "Neighbouring pieces bumped",
    "restored": "Pieces restored",
    "missing": "Piece removed",
    "shift": "Mount bumped",
    "reframe": "Camera repositioned",
    "shadow": "Moving shadow",
    "fall": "Rook tipped off the board",
    "O-O": "Kingside castle",
}
clips = [
    ("Opera Game", "corner", "Wood   /   28° tilt", "green", "Green   /   18° tilt"),
    (
        "Contact test",
        "contact",
        "Wood   /   27° tilt",
        "contact3",
        "Tall pieces   /   22° tilt",
    ),
    ("Drop test", "fall", "Wood   /   20° tilt", "fall2", "Green   /   29° tilt"),
]
output = "Knightspeed-simulation.mp4"
if "--limits" in sys.argv:
    output = "Knightspeed-limits.mp4"
    clips = [
        (
            "Low light and tilt",
            "night",
            "Wood   /   23° tilt",
            "tall",
            "Tall pieces   /   38° tilt",
        ),
        (
            "Castling error",
            "trial1",
            "Dim   /   25° tilt",
            "trial2",
            "Green   /   21° tilt",
        ),
        (
            "Grid error",
            "trial4",
            "Wood   /   34° tilt",
            "extra1",
            "Green   /   24° tilt",
        ),
    ]
if "--sets" in sys.argv:
    output = "Knightspeed-3.0-sets.mp4"
    clips = [
        ("Camera movement", "TravelRoam", "Travel", "OrnateRoam", "Ornate"),
        ("Camera movement", "ClubRoam", "Club", "MarbleRoam", "Marble"),
        ("Piece displacement", "TravelBump", "Travel", "MarbleBump", "Marble"),
        ("Glare and vibration", "ClubGame", "Club", "MarbleGame", "Marble"),
        ("Across a corner", "TravelGame", "Travel", "OrnateGame", "Ornate"),
        ("Low light", "ClubDim", "Club", "MarbleDim", "Marble"),
        ("Drop test", "TravelDrop", "Travel", "OrnateDrop", "Ornate"),
    ]
with subprocess.Popen(
    [
        "ffmpeg",
        "-loglevel",
        "error",
        "-y",
        "-f",
        "rawvideo",
        "-s",
        "1080x720",
        "-pix_fmt",
        "rgb24",
        "-framerate",
        "15",
        "-i",
        "-",
        "-an",
        "-vcodec",
        "libx264",
        "-preset",
        "veryfast",
        "-threads",
        "2",
        "-crf",
        "19",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        str(root / output),
    ],
    stdin=subprocess.PIPE,
) as pipe:
    for label, a, left, b, right in clips:
        for pair in zip(run(a), run(b), strict=True):
            canvas = Image.new("RGB", (1080, 720), "#242320")
            d = ImageDraw.Draw(canvas)

            def text(x, y, s, color="#f7f5eb", font=small, anchor="lm"):
                d.text((x, y), s, color, font, anchor=anchor)

            text(22, 31, "Knightspeed", "#a6d966", title)
            text(239, 31, label, font=title)
            text(1056, 31, "3D simulation", "#c8c6b9", anchor="rm")
            for (file, event, moves), x, head in zip(pair, (8, 544), (left, right)):
                text(x + 14, 81, head, "#d7d4ca")
                text(
                    x + 514,
                    81,
                    events.get(event, "Played " + event),
                    "#f4cb86",
                    anchor="rm",
                )
                with Image.open(file) as im:
                    canvas.paste(im, (x, 103))
                text(x + 14, 700, "Tracker", "#c8c6b9")
                text(
                    x + 514,
                    700,
                    (
                        "  ".join(moves[-5:])
                        or ("No moves yet" if "--limits" in sys.argv else "Ready")
                    ),
                    "#afe572",
                    anchor="rm",
                )
            pipe.stdin.write(canvas.tobytes())
        for _ in range(20):
            pipe.stdin.write(canvas.tobytes())
    pipe.stdin.close()
    if pipe.wait():
        raise RuntimeError("video encoding failed")
