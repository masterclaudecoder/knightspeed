import io, json, sys, zipfile
from PIL import Image
from pathlib import Path

root = Path(sys.argv[1])
z = zipfile.ZipFile(root / "wood.zip")
out = root / "wood"
out.mkdir(exist_ok=True)
for path in sorted(z.namelist()):
    if path.startswith(("train/", "test/")) and path.endswith(".png"):
        info = json.loads(z.read(path.replace(".png", ".json")))
        im = Image.open(io.BytesIO(z.read(path))).resize((600, 450)).convert("L")
        (out / (path.split("/")[1][:-4] + ".gray")).write_bytes(im.tobytes())
        (out / (path.split("/")[1][:-4] + ".json")).write_text(json.dumps(info))
# Refine approximate corners against gradients at the internal grid lines.
import numpy as np
from scipy.optimize import minimize
from scipy.ndimage import gaussian_filter, map_coordinates


def transform(pts):
    rows = []
    for (x, y), (u, v) in zip(pts.reshape(4, 2), [(0, 0), (8, 0), (8, 8), (0, 8)]):
        rows.extend(
            [[u, v, 1, 0, 0, 0, -u * x, -v * x], [0, 0, 0, u, v, 1, -u * y, -v * y]]
        )
    return np.linalg.solve(rows, pts)


u, v = np.meshgrid(np.arange(1, 8), np.arange(0.1, 8, 0.08))
u, v = np.r_[u.flatten(), v.flatten()], np.r_[v.flatten(), u.flatten()]
for path in sorted(out.glob("*.gray")):
    im = np.fromfile(path, dtype="uint8").astype(float).reshape(450, 600)
    x0 = np.array([109, 51, 310, 51, 360, 255, 60, 255]) * 600 / 420
    x = x0.copy()
    for sigma in [5, 2, 1]:
        grad = np.hypot(*np.gradient(gaussian_filter(im, sigma)))

        def loss(pts):
            a, b, c, d, e, f, g, h = transform(pts)
            z = g * u + h * v + 1
            return -map_coordinates(
                grad, [(d * u + e * v + f) / z, (a * u + b * v + c) / z], order=1
            ).mean() + 0.00065 * np.mean((pts - x0) ** 2)

        x = minimize(loss, x, method="Powell", options={"maxiter": 8}).x
    path.with_suffix(".map").write_text(json.dumps(x.reshape(4, 2).tolist()))
