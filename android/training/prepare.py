"""Decode the board photographs for the same grid detector as the phone."""

from PIL import Image
import pyarrow.parquet as pq, io, json, sys
from pathlib import Path

root = Path(sys.argv[1])
for split in ("test", "train", "valid"):
    if (root / "squares" / f"{split}0.json").exists():
        continue
    for idx, row in enumerate(
        pq.read_table(root / f"dominique-{split}.pq").to_pylist()
    ):
        path = root / "squares" / f"{split}{idx}"
        im = Image.open(io.BytesIO(row["image"]["bytes"]))
        im.draft("L", (512, 512))
        im.thumbnail((600, 600))
        im = im.convert("L")
        path.with_suffix(".gray").write_bytes(im.tobytes())
        a = row["annotations"]
        path.with_suffix(".json").write_text(
            json.dumps(
                [
                    im.width,
                    im.height,
                    list(
                        zip(
                            *[
                                a[n]
                                for n in (
                                    "class_id",
                                    "x_center",
                                    "y_center",
                                    "width",
                                    "height",
                                )
                            ]
                        )
                    ),
                ]
            )
        )
