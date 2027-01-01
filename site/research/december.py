"""Reproduce the counts in DESIGN.md with Python 3. No third-party packages."""
import csv
import hashlib
import io
import sys
import urllib.request
from collections import Counter, defaultdict
from pathlib import Path

REV = "85487706d5473571c131c4c76d1f9dadb06749bc"
URL = f"https://huggingface.co/datasets/dailydotdev/slop-bench/resolve/{REV}/first-screen/metadata.csv"
expected = "0454e729f0e349f3cd21a189fd3d005fa310802b7290a18a3915e7cb3736f833"
if len(sys.argv) > 1:
    data = Path(sys.argv[1]).read_bytes()
else:
    with urllib.request.urlopen(URL, timeout=30) as f:
        data = f.read()
if hashlib.sha256(data).hexdigest() != expected:
    raise ValueError("Unexpected dataset revision")
rows = list(csv.DictReader(io.StringIO(data.decode())))
assert len(set(r["page_id"] for r in rows)) == len(rows) == 2600
assert all(r["built"] == "true" for r in rows)
land = [r for r in rows if r["brief"] == "landing"]
groups = defaultdict(list)
for r in land:
    groups[r["model"], r["setup"]].append(r)
assert len(groups) == 104 and all(len(group) == 5 for group in groups.values())

def flags(r):
    return int(r["slopcop_flagged"])

def traits(r):
    values = set(r["slopcop_patterns"].split())
    assert len(values) == flags(r)
    return values

def quality(label, subset):
    n = len(subset)
    print(label, "n", n, "broken", sum(r["broken"] == "true" for r in subset),
          "overflow", sum(r["phone_overflow"] == "true" for r in subset),
          "serious or critical", sum(int(r["axe_serious"]) > 0 for r in subset))

quality("All pages", rows)
quality("All pages without visual flags", [r for r in rows if flags(r) == 0])
quality("Landing", land)
quality("Landing with 0 to 2 flags", [r for r in land if flags(r) < 3])
quality("Landing with 3+ flags", [r for r in land if flags(r) >= 3])
print("Flag, pages, percent of landing pages, groups with flag in all five attempts")
for t, count in Counter(t for r in land for t in traits(r)).most_common():
    repeated = sum(all(t in traits(r) for r in group) for group in groups.values())
    print(t, count, f"{100 * count / len(land):.1f}%", repeated)
ranges = Counter(max(map(flags, g)) - min(map(flags, g)) for g in groups.values())
print("Range in flag count within each model and setup", sorted(ranges.items()))
print("Range of two or more", sum(v for k, v in ranges.items() if k >= 2))
