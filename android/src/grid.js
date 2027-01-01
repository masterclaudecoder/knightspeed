// Projective map in square units. Fit all matched intersections, including
// the ones in the empty middle ranks when pieces obscure the back ranks.
export function fit(matches) {
  const a = Array.from({ length: 8 }, () => new Float64Array(9));
  function add(row) {
    for (let i = 0; i < 8; i++)
      if (row[i]) for (let j = 0; j < 9; j++) a[i][j] += row[i] * row[j];
  }
  for (const [u, v, x, y] of matches) {
    add([u, v, 1, 0, 0, 0, -u * x, -v * x, x]);
    add([0, 0, 0, u, v, 1, -u * y, -v * y, y]);
  }
  for (let i = 0; i < 8; i++) {
    let p = i;
    for (let k = i + 1; k < 8; k++)
      if (Math.abs(a[k][i]) > Math.abs(a[p][i])) p = k;
    if (Math.abs(a[p][i]) < 1e-7) return null;
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i];
    for (let j = i; j < 9; j++) a[i][j] /= d;
    for (let k = 0; k < 8; k++)
      if (k !== i) {
        const f = a[k][i];
        for (let j = i; j < 9; j++) a[k][j] -= f * a[i][j];
      }
  }
  return a.map((r) => r[8]);
}
export function point(h, u, v) {
  const z = 1 + h[6] * u + h[7] * v;
  return [(h[0] * u + h[1] * v + h[2]) / z, (h[3] * u + h[4] * v + h[5]) / z];
}
const corners = [
  [0, 0],
  [8, 0],
  [8, 8],
  [0, 8],
];
export const quad = (h) => corners.map(([u, v]) => point(h, u, v));
export const fromCorners = (p) =>
  fit(corners.map(([u, v], i) => [u, v, ...p[i]]));
export function rotate(h, n) {
  const p = quad(h);
  return fromCorners(p.map((_, i) => p[(i + n) % 4]));
}
export function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}
function valid(h, w, height) {
  if (!h) return false;
  const p = quad(h);
  return p.every(([x, y], i) => {
    const [a, b] = p[(i + 1) % 4],
      [c, d] = p[(i + 2) % 4];
    return (
      x >= -2 &&
      x < w + 2 &&
      y >= -2 &&
      y < height + 2 &&
      (a - x) * (d - b) - (b - y) * (c - a) > w * height * 0.045
    );
  });
}
// Opposite quadrants around a chess intersection have similar brightness.
// Test multiple ring orientations so the board can roll with the camera.
function features(g, w, h, spread) {
  const scores = new Float32Array(w * h),
    peaks = [];
  const offsets = Array.from(
    { length: 16 },
    (_, i) =>
      Math.round(5 * Math.cos((i * Math.PI) / 8)) +
      w * Math.round(5 * Math.sin((i * Math.PI) / 8)),
  );
  for (let y = 6; y < h - 6; y += 2)
    for (let x = 6; x < w - 6; x += 2) {
      const k = y * w + x;
      let best = 0;
      for (let j = 0; j < 4; j++) {
        const a = g[k + offsets[j]],
          b = g[k + offsets[j + 4]],
          c = g[k + offsets[j + 8]],
          d = g[k + offsets[j + 12]];
        const contrast =
          Math.abs(a + c - b - d) - 1.5 * (Math.abs(a - c) + Math.abs(b - d));
        if (contrast > best) best = contrast;
      }
      if (best > 38) scores[k] = best;
    }
  for (let y = 6; y < h - 6; y += 2)
    for (let x = 6; x < w - 6; x += 2) {
      const k = y * w + x;
      if (!scores[k]) continue;
      let sx = 0,
        sy = 0,
        n = 0,
        peak = true;
      for (let j = -4; j <= 4; j += 2)
        for (let i = -4; i <= 4; i += 2) {
          const q = k + i + w * j,
            s = scores[q];
          if (s > scores[k] || (s === scores[k] && q < k)) peak = false;
          sx += i * s;
          sy += j * s;
          n += s;
        }
      if (peak) peaks.push([x + sx / n + 0.5, y + sy / n + 0.5, n]);
    }
  peaks.sort((a, b) => b[2] - a[2]);
  if (!spread) return peaks.slice(0, 125);
  // Glossy pieces can consume the whole feature budget. On recovery
  // spread candidate intersections over the image before fitting.
  const selected = [];
  const radius2 = (Math.max(w, h) / 50) ** 2;
  for (const p of peaks) {
    if (
      selected.every((q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > radius2)
    )
      selected.push(p);
    if (selected.length === 145) break;
  }
  return selected;
}
// Quantize each feature in inverse board coordinates, with at most one
// observation per grid point. Reject points too far from the fitted lattice.
function correspond(h, pts, radius, lo, hi) {
  const found = new Map();
  for (const [x, y] of pts) {
    const a = h[0] - h[6] * x,
      b = h[1] - h[7] * x,
      c = h[3] - h[6] * y,
      d = h[4] - h[7] * y;
    const det = a * d - b * c;
    const u = ((x - h[2]) * d - (y - h[5]) * b) / det,
      v = ((y - h[5]) * a - (x - h[2]) * c) / det;
    const i = Math.round(u),
      j = Math.round(v),
      err = (i - u) ** 2 + (j - v) ** 2;
    if (!(err < radius * radius && i >= lo && i <= hi && j >= lo && j <= hi))
      continue;
    const key = 16 * j + i;
    if (!found.has(key) || found.get(key)[4] > err)
      found.set(key, [i, j, x, y, err]);
  }
  return [...found.values()];
}
function refine(h, pts, radius) {
  for (const r of [radius, 0.13, 0.09]) {
    const matches = correspond(h, pts, r, 1, 7);
    if (matches.length < 8) return null;
    h = fit(matches);
    if (!h) return null;
  }
  return h;
}
function score(h, g, w, height) {
  if (!valid(h, w, height)) return 0;
  function read(u, v) {
    const [x, y] = point(h, u, v);
    return g[Math.floor(y) * w + Math.floor(x)];
  }
  let total = 0,
    reverse = 0;
  for (let j = 1; j <= 7; j++)
    for (let i = 1; i <= 7; i++) {
      const a = read(i - 0.13, j - 0.13),
        b = read(i + 0.13, j - 0.13),
        c = read(i + 0.13, j + 0.13),
        d = read(i - 0.13, j + 0.13);
      const diff = (a + c - b - d) * ((i + j) % 2 ? -1 : 1);
      if (-diff > 35 && -diff > Math.abs(a - c) + Math.abs(b - d)) reverse++;
      if (diff > 35 && diff > Math.abs(a - c) + Math.abs(b - d)) total++;
    }
  return Math.max(total, reverse);
}
function discover(pts, g, w, height) {
  const seeds = [];
  for (const [x, y] of pts.slice(0, 55)) {
    const neighbors = pts
      .map(([a, b]) => [a - x, b - y, Math.hypot(a - x, b - y)])
      .filter((p) => p[2] > 10 && p[2] < Math.max(w, height) / 5)
      .sort((a, b) => a[2] - b[2]);
    const right = neighbors
      .filter(([a, b]) => a > Math.abs(b) * 0.8)
      .slice(0, 3);
    const down = neighbors
      .filter(([a, b]) => b > Math.abs(a) * 0.8)
      .slice(0, 3);
    for (const [a, b, l] of right)
      for (const [c, d, m] of down) {
        if (a * d - b * c < 0.63 * l * m || l > 3 * m || m > 3 * l) continue;
        const h = [a, c, x, b, d, y, 0, 0];
        const near = correspond(h, pts, 0.21, -2, 2);
        if (near.length >= 8)
          seeds.push({
            h,
            near,
            value: near.reduce((v, p) => v + 1 - 12 * p[4], 0),
          });
      }
  }
  let best = null,
    high = 13;
  for (const seed of seeds.sort((a, b) => b.value - a.value).slice(0, 24)) {
    let h = fit(seed.near);
    for (const n of [3, 5, 6]) {
      if (!h) break;
      const m = correspond(h, pts, 0.16, -n, n);
      h = m.length >= 9 ? fit(m) : null;
    }
    if (!h) continue;
    const m = correspond(h, pts, 0.12, -6, 6);
    if (m.length < 12) continue;
    const options = [];
    for (let a = 1; a <= 7; a++)
      for (let b = 1; b <= 7; b++) {
        const count = m.filter(
          ([i, j]) => i + a >= 1 && i + a <= 7 && j + b >= 1 && j + b <= 7,
        ).length;
        if (count >= 12) options.push([count, a, b]);
      }
    for (const [, a, b] of options.sort((x, y) => y[0] - x[0]).slice(0, 8)) {
      const p = fromCorners(corners.map(([i, j]) => point(h, i - a, j - b)));
      if (!valid(p, w, height)) continue;
      const q = refine(p, pts, 0.16);
      if (!q) continue;
      const s = score(q, g, w, height);
      // A solid dark frame can mimic an extra rank. Trust a nearly complete
      // interior lattice and let anchor check the actual alternating edge colours.
      if (s > high && (s >= 44 || !spills(q, pts))) {
        high = s;
        best = q;
      }
      if (high >= 45) return best;
    }
  }
  return best;
}
// A translated lattice can lock one file off. True interior intersections
// at the predicted outer border give away this shift.
function spills(h, pts) {
  const tally = [0, 0, 0, 0];
  for (const [x, y] of correspond(h, pts, 0.095, 0, 8)) {
    if (x === 0) tally[0]++;
    if (x === 8) tally[1]++;
    if (y === 0) tally[2]++;
    if (y === 8) tally[3]++;
  }
  return Math.max(...tally) >= 4;
}
export function locate(gray, w, h, last, scan = true, spread = false) {
  const pts = features(gray, w, h, spread);
  if (last) {
    const q = refine(last, pts, 0.36);
    if (q && score(q, gray, w, h) >= 12 && !spills(q, pts)) return q;
  }
  if (!scan && !last) return null;
  const q = lineGrid(gray, w, h) || (scan ? discover(pts, gray, w, h) : null);
  if (!q || !last) return q;
  const old = quad(last);
  return [q, rotate(q, 1), rotate(q, 2), rotate(q, 3)].sort(
    (a, b) => cost(a) - cost(b),
  )[0];
  function cost(t) {
    return quad(t).reduce((s, p, i) => s + distance(p, old[i]), 0);
  }
}

// On engraved boards the black seams obscure the alternating corners.
// Vote for long dark ridges, then fit nine evenly spaced lines on each
// axis. The shorter strips with printed coordinates fall outside the fit.
function seams(g, w, h, vertical) {
  const width = vertical ? w : h,
    height = vertical ? h : w,
    step = vertical ? 1 : w;
  const xs = [],
    ys = [],
    strength = [];
  for (let y = 2; y < height - 2; y += 3) {
    for (let x = 5; x < width - 5; x++) {
      const k = vertical ? y * w + x : x * w + y;
      const v = g[k];
      if (v > 145 || g[k - step] < v || g[k + step] <= v) continue;
      const contrast = Math.min(g[k - 5 * step], g[k + 5 * step]) - v;
      if (contrast < 24) continue;
      xs.push(x);
      ys.push(y - height / 2);
      strength.push(Math.min(contrast, 95));
    }
  }
  if (xs.length < 100) return;
  const best = new Float32Array(width),
    angles = new Float32Array(width),
    votes = new Float32Array(width + 8);
  for (let s = -95; s <= 95; s++) {
    const slope = s * 0.01;
    votes.fill(0);
    for (let i = 0; i < xs.length; i++) {
      const a = Math.round(xs[i] - ys[i] * slope);
      if (a >= 0 && a < width) votes[a + 4] += strength[i];
    }
    for (let a = 1; a < width - 1; a++) {
      const sum =
        votes[a + 4] +
        0.8 * (votes[a + 3] + votes[a + 5]) +
        0.4 * (votes[a + 2] + votes[a + 6]);
      if (sum > best[a]) {
        best[a] = sum;
        angles[a] = slope;
      }
    }
  }
  const peaks = [];
  for (let i = 4; i < width - 4; i++) {
    if (best[i] < height * 1.35) continue;
    let peak = true;
    for (let k = i - 4; k <= i + 4; k++)
      if (best[k] > best[i] || (best[k] === best[i] && k < i)) peak = false;
    if (peak) peaks.push({ x: i, s: angles[i], weight: best[i] });
  }
  const lines = peaks.sort((a, b) => b.weight - a.weight).slice(0, 22);
  let winner,
    high = 0;
  for (const a of lines)
    for (const b of lines) {
      const pitch = (b.x - a.x) / 8;
      if (pitch < Math.min(w, h) * 0.044 || Math.abs(a.s - b.s) > 0.45)
        continue;
      let score = 0,
        group = [];
      for (let i = 0; i <= 8; i++) {
        const x = a.x + i * pitch,
          s = a.s + ((b.s - a.s) * i) / 8;
        let match,
          cost = 1;
        for (const p of lines) {
          const loss =
            Math.abs(p.x - x) / (0.24 * pitch) + Math.abs(p.s - s) * 6;
          if (loss < cost) {
            match = p;
            cost = loss;
          }
        }
        if (match) {
          group.push([i, match]);
          score += 1 - cost * 0.6 + Math.min(match.weight / (height * 10), 1);
        }
      }
      if (group.length >= 7 && score > high) {
        winner = group;
        high = score;
      }
    }
  return winner;
}
function lineGrid(g, w, h) {
  const xs = seams(g, w, h, true);
  if (!xs) return;
  const ys = seams(g, w, h, false);
  if (!ys) return;
  const matches = [];
  for (const [i, a] of xs)
    for (const [j, b] of ys) {
      const x = (a.x + a.s * (b.x - h / 2 - (b.s * w) / 2)) / (1 - a.s * b.s);
      matches.push([i, j, x, b.x + b.s * (x - w / 2)]);
    }
  const q = fit(matches);
  if (score(q, g, w, h) >= 10) return q;
}

// A manual lock uses the user's exact playing area as its own reference.
// Track local image patches instead of asking the automatic detector to
// approve those same corners. Retain the reference through occlusion.
export function follow(reference, gray, w, height, last) {
  const matches = [];
  for (let i = 1; i < 8; i++)
    for (let j = 1; j < 8; j++) {
      const [u, v] = point(reference.grid, i, j).map(Math.round);
      const [x, y] = point(last, i, j).map(Math.round);
      const k = v * w + u;
      let best = Infinity,
        dx = 0,
        dy = 0;
      const radius = Math.min(
        15,
        Math.round(distance(point(last, i + 1, j), [x, y]) * 0.34),
      );
      for (let a = -radius; a <= radius; a++)
        for (let b = -radius; b <= radius; b++) {
          if (x + a < 7 || x + a >= w - 7 || y + b < 7 || y + b >= height - 7)
            continue;
          const q = (y + b) * w + x + a;
          let cost = (a * a + b * b) * 0.2;
          for (let r = -6; r <= 6 && cost < best; r += 3)
            for (let c = -6; c <= 6; c += 3) {
              const offset = r * w + c;
              cost += Math.abs(gray[q + offset] - reference.gray[k + offset]);
            }
          if (cost < best) {
            best = cost;
            dx = a;
            dy = b;
          }
        }
      if (best < 25 * 26) matches.push([i, j, x + dx, y + dy]);
    }
  if (matches.length < 14) return null;
  let h = fit(matches);
  for (const max of [7, 4]) {
    if (!h) return null;
    const good = matches.filter(
      ([i, j, x, y]) => distance(point(h, i, j), [x, y]) < max,
    );
    if (good.length < 12) return null;
    h = fit(good);
  }
  return valid(h, w, height) ? h : null;
}

// An interior corner has four alternating quadrants. A coordinate strip
// has just two, even when the ink continues through the whole border.
// Compare neighbouring 8x8 windows to correct integer-square slips.
export function anchor(map, g, w, h) {
  if (!map) return null;
  function read(i, j) {
    const [x, y] = point(map, i, j);
    if (!(x >= 0 && y >= 0 && x < w && y < h)) return NaN;
    return g[Math.floor(y) * w + Math.floor(x)];
  }
  const cells = new Int8Array(121);
  for (let y = -1; y <= 9; y++)
    for (let x = -1; x <= 9; x++) {
      let v = 0;
      for (const d of [0.14, 0.21]) {
        const a = read(x - d, y - d),
          b = read(x + d, y - d),
          c = read(x + d, y + d),
          e = read(x - d, y + d);
        const contrast = (a + c - b - e) * ((x + y) % 2 ? -1 : 1);
        if (Math.abs(contrast) > 38 + Math.abs(a - c) + Math.abs(b - e))
          v += Math.sign(contrast);
      }
      cells[(y + 1) * 11 + x + 1] = v;
    }
  const at = (x, y) => cells[(y + 1) * 11 + x + 1];
  let max = -Infinity,
    best;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      let votes = 0,
        edges = [0, 0, 0, 0];
      for (let j = 1; j <= 7; j++) {
        for (let i = 1; i <= 7; i++) votes += at(i + dx, j + dy);
        edges[0] += at(dx, j + dy);
        edges[1] += at(8 + dx, j + dy);
        edges[2] += at(j + dx, dy);
        edges[3] += at(j + dx, 8 + dy);
      }
      const spill = Math.max(...edges.map((e) => e * Math.sign(votes)));
      const value =
        Math.abs(votes) -
        Math.max(0, spill) * 1.7 -
        (Math.abs(dx) + Math.abs(dy)) * 2;
      if (value > max) {
        max = value;
        best = { dx, dy, spill, votes };
      }
    }
  if (max < 16 || best.spill >= 9) return null;
  const { dx, dy, votes } = best;
  const q =
    dx || dy
      ? fromCorners(corners.map(([x, y]) => point(map, x + dx, y + dy)))
      : map;
  if (!valid(q, w, h)) return null;
  return { grid: q, light: votes * ((dx + dy) % 2 ? -1 : 1) > 0 };
}

// Search perpendicular to each projected line in board coordinates. A
// dark seam gives a trough, while an unlined board gives a brightness step.
// Sample between intersections so that the cross itself can't mask either.
export function trackGrid(last, g, w, h) {
  if (!last) return null;
  const matches = [];
  function peak(u, v, ax, ay, bx, by) {
    const line = new Float32Array(23),
      opposite = new Float32Array(23);
    for (const t of [-0.32, -0.17, 0.17, 0.32]) {
      let x = u + t * bx - 11 * ax,
        y = v + t * by - 11 * ay;
      for (let k = 0; k < 23; k++, x += ax, y += ay) {
        const i = Math.round(x),
          j = Math.round(y);
        if (i < 0 || j < 0 || i >= w || j >= h) return null;
        const pixel = g[j * w + i];
        line[k] += pixel;
        opposite[k] += t < 0 ? pixel : -pixel;
      }
    }
    let best = 0,
      index = 0;
    for (let k = 2; k <= 20; k++) {
      const a = line[k - 2],
        b = line[k + 2];
      const strength =
        Math.max(
          Math.min(a, b) - line[k],
          Math.abs(a - b) * 0.54,
          Math.abs(opposite[k + 2] - opposite[k - 2]) * 0.54,
        ) -
        Math.abs(k - 11) * 4;
      if (strength > best) {
        best = strength;
        index = k;
      }
    }
    if (best < 68) return null;
    // Centre a broad valley, or the steepest part of a step.
    let sum = 0,
      mass = 0;
    for (let k = index - 2; k <= index + 2; k++) {
      const val = Math.max(
        0,
        Math.max(line[index - 2], line[index + 2]) - line[k],
      );
      const ridge =
        Math.min(line[index - 2], line[index + 2]) - line[index] > best * 0.65;
      const wt = ridge
        ? val
        : Math.max(
            ...[line, opposite].map((data) =>
              Math.abs(data[Math.min(22, k + 1)] - data[Math.max(0, k - 1)]),
            ),
          );
      mass += wt;
      sum += wt * (k - 11);
    }
    return mass ? sum / mass : null;
  }
  for (let j = 0; j <= 8; j++)
    for (let i = 0; i <= 8; i++) {
      const [x, y] = point(last, i, j),
        [a, b] = point(last, i + 1, j),
        [c, d] = point(last, i, j + 1);
      const dx = a - x,
        dy = b - y,
        ex = c - x,
        ey = d - y;
      const u = peak(x, y, dx / 32, dy / 32, ex, ey);
      if (u === null) continue;
      const v = peak(x, y, ex / 32, ey / 32, dx, dy);
      if (v === null) continue;
      matches.push([
        i,
        j,
        x + (dx * u + ex * v) / 32,
        y + (dy * u + ey * v) / 32,
      ]);
    }
  if (matches.length < 18) return null;
  let map = fit(matches);
  for (const radius of [0.15, 0.085, 0.055]) {
    if (!map) return null;
    const good = matches.filter(([i, j, x, y]) => {
      const p = point(map, i, j);
      return (
        distance(p, [x, y]) <
        Math.max(1.7, radius * distance(p, point(map, i + 1, j)))
      );
    });
    // A clipped board can still match dozens of intersections on one
    // side. Require support across both axes before extrapolating corners.
    if (
      good.length < 16 ||
      [0, 1].some(
        (axis) =>
          good.filter((p) => p[axis] <= 2).length < 2 ||
          good.filter((p) => p[axis] >= 6).length < 2,
      )
    )
      return null;
    map = fit(good);
  }
  if (!map || quad(map).some((p, i) => distance(p, quad(last)[i]) > w * 0.073))
    return null;
  return anchor(map, g, w, h);
}

// During calibration two occupied ranks at each end provide an independent
// compass. Use a trimmed mean to limit the effect of shadows and missing men.
export function startingTurn(map, gray, w, light) {
  const ranks = [];
  for (let side = 0; side < 4; side++) {
    const h = rotate(map, side),
      samples = [];
    for (let i = 0; i < 8; i++)
      for (const y of [0.5, 1.5]) {
        let s = 0;
        for (const [a, b] of [
          [0, 0],
          [0.12, 0],
          [-0.12, 0],
          [0, 0.12],
          [0, -0.12],
        ]) {
          const [x, t] = point(h, i + 0.5 + a, y + b);
          s += gray[Math.floor(t) * w + Math.floor(x)];
        }
        samples.push(s / 5);
      }
    ranks.push(
      samples
        .sort((a, b) => a - b)
        .slice(2, 14)
        .reduce((a, b) => a + b) / 12,
    );
  }
  const allowed = light ? [0, 2] : [1, 3];
  const [a, b] = allowed;
  if (Math.abs(ranks[a] - ranks[b]) > 23) return ranks[a] < ranks[b] ? a : b;
  return null;
}

// A board viewed across a corner can leave both line families outside the
// default search cones. Retry in a rolled coordinate system on acquisition,
// then verify the fit against the original pixels.
export function diagonal(gray, w, h, angle = Math.PI / 4, spread = false) {
  const side = Math.max(w, h),
    cx = side / 2;
  const c = Math.cos(angle),
    s = Math.sin(angle),
    img = new Uint8Array(side * side);
  for (let y = 0; y < side; y++) {
    let u = w / 2 - c * cx - s * (y - cx),
      v = h / 2 - s * cx + c * (y - cx);
    for (let x = 0; x < side; x++, u += c, v += s) {
      if (u >= 0 && v >= 0 && u < w && v < h)
        img[y * side + x] = gray[(v | 0) * w + (u | 0)];
    }
  }
  const q = locate(img, side, side, null, true, spread);
  if (!q) return;
  const p = fromCorners(
    quad(q).map(([x, y]) => [
      w / 2 + c * (x - cx) - s * (y - cx),
      h / 2 + s * (x - cx) + c * (y - cx),
    ]),
  );
  if (!valid(p, w, h)) return;
  return trackGrid(p, gray, w, h) || anchor(p, gray, w, h);
}

// An opening array gives two additional landmarks independent of board trim
// and lettering. The middle ranks alternate and the home ranks separate by
// piece colour. Compare neighbouring windows too, including clipped ones, so
// a missing file cannot be silently replaced with a strip of table.
function centers(map, gray, w, h) {
  const values = new Float32Array(100);
  for (let y = -1; y < 9; y++)
    for (let x = -1; x < 9; x++) {
      let sum = 0;
      for (const [a, b] of [
        [0, 0],
        [0.14, 0],
        [-0.14, 0],
        [0, 0.14],
        [0, -0.14],
      ]) {
        const [u, v] = point(map, x + 0.5 + a, y + 0.5 + b);
        sum +=
          u >= 0 && u < w && v >= 0 && v < h
            ? gray[Math.floor(u) + w * Math.floor(v)]
            : NaN;
      }
      values[(y + 1) * 10 + x + 1] = sum / 5;
    }
  return values;
}
export function openingGrid(lock, gray, w, h) {
  const values = centers(lock.grid, gray, w, h);
  let best;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const k = 11 + dy * 10 + dx;
      for (const [axis, step] of [
        [10, 1],
        [1, 10],
      ]) {
        let ranks = 0,
          center = 0,
          paired = 0,
          alternating = 0;
        for (let i = 0; i < 8; i++) {
          const start = k + i * step;
          for (let j = 0; j < 2; j++) {
            const d = values[start + (7 - j) * axis] - values[start + j * axis];
            if (Number.isFinite(d)) {
              ranks += Math.max(-1, Math.min(1, d / 65));
              if (Math.abs(d) > 23) paired++;
            }
            const a = start + (2 + 2 * j) * axis;
            const delta = (values[a] - values[a + axis]) * (i % 2 ? -1 : 1);
            if (Number.isFinite(delta)) {
              center += Math.max(-1, Math.min(1, delta / 55));
              if (Math.abs(delta) > 20) alternating++;
            }
          }
        }
        if (
          paired < 10 ||
          alternating < 11 ||
          Math.abs(ranks) < 8 ||
          Math.abs(center) < 9
        )
          continue;
        const score =
          Math.abs(ranks) +
          Math.abs(center) -
          1.4 * (Math.abs(dx) + Math.abs(dy));
        if (!best || score > best.score)
          best = {
            score,
            dx,
            dy,
            turn: axis === 10 ? (ranks > 0 ? 0 : 2) : ranks > 0 ? 3 : 1,
          };
      }
    }
  if (!best) return;
  const { dx, dy, turn } = best;
  const grid =
    dx || dy
      ? fromCorners(corners.map(([x, y]) => point(lock.grid, x + dx, y + dy)))
      : lock.grid;
  return { grid, turn };
}

// When a printed rim looks like another rank the fitted lines can jump a
// whole cell even on a stationary camera. Compare the 8x8 window with the
// last accepted appearance, limiting the influence of a move or a hand.
export function recoverWindow(map, gray, w, h, baseline) {
  const values = centers(map, gray, w, h);
  let cost = Infinity,
    original = Infinity,
    best = map;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const start = 11 + dy * 10 + dx;
      for (const [offset, u, v] of [
        [0, 1, 10],
        [7, 10, -1],
        [77, -1, -10],
        [70, -10, 1],
      ]) {
        let total = 0;
        for (let j = 0; j < 64; j++) {
          const d = Math.abs(
            values[start + offset + (j % 8) * u + (j >> 3) * v] -
              baseline[j][34],
          );
          total += Math.min(50, d);
        }
        if (!dx && !dy && total < original) original = total;
        if (total >= cost || !(total < 64 * 16)) continue;
        const q =
          dx || dy
            ? fromCorners(corners.map(([x, y]) => point(map, x + dx, y + dy)))
            : map;
        if (!valid(q, w, h)) continue;
        cost = total;
        best = q;
      }
    }
  return cost + 64 * 4 < original * 0.72 ? best : map;
}
