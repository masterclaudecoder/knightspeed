// Preserve the spatial arrangement that a sorted brightness histogram loses.
// A small pawn can occupy only a fraction of a foreshortened square.
export function texture(sample) {
  const out = new Float32Array(20);
  for (let channel = 0; channel < 2; channel++) {
    const start = channel * 10;
    for (let y = 0; y < 3; y++)
      for (let x = 0; x < 3; x++) {
        let total = 0;
        for (let j = 0; j < 3; j++)
          for (let i = 0; i < 3; i++)
            total += sample[channel][(y * 3 + j) * 9 + x * 3 + i];
        out[start + y * 3 + x] = total / 9;
      }
    out[start + 9] =
      out[start + 4] -
      (out[start] + out[start + 2] + out[start + 6] + out[start + 8]) / 4;
  }
  return out;
}
export function localChanges(before, after) {
  const median = (a) => a.sort((x, y) => x - y)[32];
  const bias = [0, 10].map((c) =>
    median(before.map((s, i) => s.texture[c + 4] - after[i].texture[c + 4])),
  );
  const delta = before.map((s, i) => {
    const a = s.texture,
      b = after[i].texture;
    let sum = 0;
    for (let j = 0; j < 9; j++) {
      const d =
        Math.abs(a[j] - b[j] - bias[0]) +
        0.45 * Math.abs(a[10 + j] - b[10 + j] - bias[1]);
      sum += Math.min(60, d) ** 2;
    }
    return (
      Math.sqrt(sum / 9) +
      0.32 * Math.abs(a[9] - b[9]) +
      0.13 * Math.abs(a[19] - b[19])
    );
  });
  const noise = median([...delta]);
  return delta.map((d) => Math.max(0, d - noise));
}
const index = (s) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
// Only rescue an unambiguous legal move with two independently changed
// endpoints. Castles, en passant and promotions use the full matcher.
export function subtleMove(diff, spatial, moves) {
  const strength = spatial.map((s, i) =>
    Math.max(diff[i], Math.min(s, 1.3 * diff[i])),
  );
  const peaks = strength
    .map((s, i) => i)
    .sort((a, b) => strength[b] - strength[a]);
  const [a, b, c] = peaks;
  if (
    strength[a] < 8 ||
    strength[b] < 5 ||
    strength[b] < strength[c] * 1.55 ||
    strength[c] > 10
  )
    return;
  if (Math.min(spatial[a], spatial[b]) < 4 || Math.min(diff[a], diff[b]) < 2.5)
    return;
  const candidates = moves().filter(
    (m) =>
      !/[ekqp]/.test(m.flags) &&
      ((index(m.from) === a && index(m.to) === b) ||
        (index(m.from) === b && index(m.to) === a)),
  );
  if (candidates.length === 1) return candidates[0];
}

// A hand or sleeve usually crosses a connected swath of the board.
// Avoid dependence on skin tone. Legal moves change at most four squares.
export function covered(diff) {
  const seen = new Set();
  function flood(i) {
    if (i < 0 || i >= 64 || seen.has(i) || diff[i] < 17) return 0;
    seen.add(i);
    return (
      1 +
      flood(i - 8) +
      flood(i + 8) +
      (i % 8 ? flood(i - 1) : 0) +
      (i % 8 < 7 ? flood(i + 1) : 0)
    );
  }
  return diff.some((_, i) => flood(i) >= 5);
}

// Camera drift moves the edge of a piece much more than its centre.
// Suppress moderate rim changes only when the centre is still the same.
export function settledChanges(before, after, diff) {
  const offsets = [4, 14].map(
    (k) =>
      before
        .map((s, i) => s.texture[k] - after[i].texture[k])
        .sort((a, b) => a - b)[32],
  );
  const centerChange = (i) =>
    Math.abs(before[i].texture[4] - after[i].texture[4] - offsets[0]) +
    0.45 * Math.abs(before[i].texture[14] - after[i].texture[14] - offsets[1]);
  // At low contrast, a tiny shift at a distant piece's rim can be as
  // strong as an entire pawn move. Only suppress that noise if exactly
  // two centres have independent evidence and the board is otherwise calm.
  const weakPair =
    Math.max(...diff) < 11 &&
    diff.filter((d, i) => d >= 4 && centerChange(i) >= 6).length === 2;
  return diff.map((d, i) => {
    if (d < 2.5 || d > 42) return d;
    const center = centerChange(i);
    if (weakPair && d < 7 && center < 1.5) return center;
    if (d < 5) return d;
    return center < 5 && center < d * 0.26 ? Math.min(d, center + 2) : d;
  });
}

// A small third change (e.g. a shifted shadow) can outrank a faint endpoint.
// Score all legal pairs and require independent support at both ends.
// The caller requires the same winner across four settled observations.
export function faintPair(diff, spatial, moves) {
  const scores = diff.map((n, i) => Math.min(n * 1.35, spatial[i], 22));
  const peak = Math.max(...scores);
  if (peak < 5 || scores.filter((x) => x >= 3).length > 5) return;
  const pairs = [];
  for (const m of moves()) {
    if (/[ekqp]/.test(m.flags)) continue;
    const a = index(m.from),
      b = index(m.to);
    const lo = Math.min(scores[a], scores[b]),
      hi = Math.max(scores[a], scores[b]);
    if (hi < peak * 0.95 || lo < 2.5) continue;
    if (diff.some((n, i) => i !== a && i !== b && n > 10)) continue;
    pairs.push({ m, lo, hi });
  }
  pairs.sort((a, b) => b.lo - a.lo);
  if (!pairs.length) return;
  const { m, lo, hi } = pairs[0];
  if (lo < 3.2 || lo + hi < 9 || lo < (pairs[1]?.lo || 0) * 1.8) return;
  return m;
}

// A capture can bump a nearby piece off centre. Rank legal endpoints
// separately from the stricter checks required to record without asking.
export function captureEvidence(diff, moves, board, before, after) {
  const peak = Math.max(...diff);
  if (peak < 16) return;
  const pairs = [];
  for (const m of moves) {
    if (/[ekqp]/.test(m.flags)) continue;
    const a = index(m.from),
      b = index(m.to);
    const lo = Math.min(diff[a], diff[b]),
      hi = Math.max(diff[a], diff[b]);
    if (lo >= 7 && hi >= peak * 0.85)
      pairs.push({ m, a, b, score: lo + hi * 0.45 });
  }
  pairs.sort((a, b) => b.score - a.score);
  if (!pairs.length || pairs[0].score < (pairs[1]?.score || 0) * 1.25) return;
  const { m, a, b } = pairs[0];
  const hint = { move: m, safe: false };
  if (Math.min(diff[a], diff[b]) < 22) return hint;
  if (!m.captured) {
    // A shadow or a small exposure shift may change several other cells.
    // Require two dominant endpoints, with an empty-looking source after
    // and an empty-looking destination before. Reject unrelated strong changes.
    const min = Math.min(diff[a], diff[b]);
    const extras = diff.filter((d, i) => i !== a && i !== b && d >= 10);
    if (
      min < peak * 0.6 ||
      extras.length > 6 ||
      extras.some((d) => d > Math.min(32, min * 0.43))
    )
      return hint;
    if (after[a][68] - after[a][0] > 38 || before[b][68] - before[b][0] > 38)
      return hint;
    const departure = before[a].texture[4] - after[a].texture[4];
    const arrival = after[b].texture[4] - before[b].texture[4];
    if (Math.min(Math.abs(departure), Math.abs(arrival)) < 18) return hint;
    if (
      m.color === "b" &&
      (departure > -18 ||
        arrival > -18 ||
        after[b].texture[4] > before[a].texture[4] + 42)
    )
      return hint;
    if (Math.abs(before[a].texture[4] - after[b].texture[4]) > 65) return hint;
    return { move: m, safe: true };
  }
  // The vacated square should look flat, and the target should have
  // switched from a dark piece to a light one or vice versa.
  const sign = m.color === "w" ? 1 : -1;
  if (
    after[a][68] - after[a][0] > 34 ||
    sign * (after[b][34] - before[b][34]) < 26
  )
    return hint;
  let extras = 0;
  for (let i = 0; i < 64; i++) {
    if (i === a || i === b || diff[i] < 10) continue;
    const neighbor = [a, b].some(
      (j) =>
        Math.abs((i >> 3) - (j >> 3)) <= 1 && Math.abs((i % 8) - (j % 8)) <= 1,
    );
    if (
      !neighbor ||
      !board[i] ||
      ++extras > 2 ||
      diff[i] >= Math.min(diff[a], diff[b])
    )
      return hint;
    // A shifted piece should retain a patch of its original colour.
    const k = board[i].color === "b" ? 4 : 64;
    if (Math.abs(before[i][k] - after[i][k]) > 24) return hint;
  }
  return { move: m, safe: true };
}

// A wood piece on a dark square may change texture but hardly change colour.
// Score occupancy transitions independently of predicted piece type or colour.
// Only vote for an ordinary move with one unambiguous vacated / filled pair.
export function occupancyMove(diff, spatial, moves, prior, current) {
  const peak = Math.max(...diff);
  if (peak < 18 || diff.filter((d) => d >= 10).length > 5) return;
  let found;
  for (const m of moves) {
    if (m.captured || /[ekqp]/.test(m.flags)) continue;
    const a = index(m.from),
      b = index(m.to);
    if (
      Math.max(diff[a], diff[b]) < peak * 0.95 ||
      Math.min(diff[a], diff[b]) < 4 ||
      Math.min(spatial[a], spatial[b]) < 7
    )
      continue;
    if (
      diff.some((n, i) => i !== a && i !== b && n > Math.min(22, peak * 0.32))
    )
      continue;
    if (
      prior(a).empty > 0.28 ||
      current(a).empty < 0.68 ||
      prior(b).empty < 0.68 ||
      current(b).empty > 0.28
    )
      continue;
    if (found) return;
    found = m;
  }
  return found;
}

// Fit a local appearance model to the last accepted board. Each light or
// dark square competes with examples from the same surface in that frame.
export function surfaceMove(diff, moves, board, before, after) {
  const tone = (i) => (i + (i >> 3)) % 2;
  const peak = Math.max(...diff);
  if (peak < 18) return;
  const cache = [];
  function read(i) {
    if (cache[i]) return cache[i];
    const scores = { w: Infinity, b: Infinity, empty: Infinity };
    for (let j = 0; j < 64; j++) {
      if (tone(i) !== tone(j)) continue;
      const category = board[j]?.color || "empty";
      const a = before[j],
        b = after[i];
      let d = 0;
      for (let k = 4; k < 70; k += 10)
        d += Math.abs(a[k] - b[k]) + 0.5 * Math.abs(a[k + 1] - b[k + 1]);
      scores[category] = Math.min(scores[category], d / 7);
    }
    return (cache[i] = scores);
  }
  const list = [];
  for (const m of moves) {
    if (/[ekqp]/.test(m.flags)) continue;
    const a = index(m.from),
      b = index(m.to);
    if (
      Math.max(diff[a], diff[b]) < peak * 0.8 ||
      Math.min(diff[a], diff[b]) < 6
    )
      continue;
    const src = read(a),
      dst = read(b);
    if (
      src.empty > 22 ||
      src.empty + 4 > src[m.color] ||
      dst[m.color] > 32 ||
      dst[m.color] + 5 > Math.min(dst.empty, dst[m.color === "w" ? "b" : "w"])
    )
      continue;
    list.push(m);
  }
  if (list.length === 1) return list[0];
}

// Consider a legal move amid incidental changes only if the two signals
// do not contradict each other. Four strong cells may be two plies.
export function settledMove(diff, surface, occupancy, ranked) {
  const hints = [surface, occupancy, ranked].filter(Boolean);
  if (!hints.length || hints.some((m) => m.lan !== hints[0].lan)) return;
  const move = hints[0],
    a = index(move.from),
    b = index(move.to);
  const low = Math.min(diff[a], diff[b]),
    high = Math.max(diff[a], diff[b]);
  const extras = diff.filter((_, i) => i !== a && i !== b);
  // One shifted neighbour can be nearly as prominent as the move.
  const spikes = extras.filter((d) => d > Math.max(14, high * 0.5));
  if (
    spikes.length &&
    !(spikes.length === 1 && ranked && spikes[0] < low * 0.8)
  )
    return;
  if (
    !surface &&
    !occupancy &&
    (low < 12 ||
      low < high * (move.captured ? 0.42 : 0.5) ||
      Math.max(...extras) > low * 0.8)
  )
    return;
  return move;
}

// A tall piece can cast a stronger shadow on an empty neighbour than
// the change at its own base. Require both endpoints to change and
// discount that neighbour only when it is weaker than the main peak.
export function rankedMove(diff, spatial, moves, board, full) {
  const peak = Math.max(...diff);
  if (peak < (full ? 8 : 24)) return;
  const pairs = [];
  for (const m of moves) {
    if (/[ekq]/.test(m.flags) || (m.promotion && m.promotion !== "q")) continue;
    const a = index(m.from),
      b = index(m.to);
    const lo = Math.min(diff[a], diff[b]),
      hi = Math.max(diff[a], diff[b]);
    if (
      hi < peak * (full ? 0.7 : 0.92) ||
      lo <
        (full
          ? Math.min(spatial[a], spatial[b]) > 22 && hi > 35
            ? 1
            : 3.5
          : 9) ||
      Math.min(spatial[a], spatial[b]) < (full ? 3 : 6)
    )
      continue;
    let shadow = 0,
      other = 0;
    for (let i = 0; i < 64; i++) {
      if (i === a || i === b) continue;
      if (
        !board[i] &&
        diff[i] < hi * 0.5 &&
        [a, b].some(
          (j) =>
            Math.abs((i >> 3) - (j >> 3)) + Math.abs((i % 8) - (j % 8)) === 1,
        )
      ) {
        shadow = Math.max(shadow, diff[i]);
      } else other = Math.max(other, diff[i]);
    }
    if (!full && (shadow < 10 || other > Math.max(8, lo * 0.73))) continue;
    const score =
      (full && lo < 12 ? lo * 0.4 + 7.2 : lo) +
      0.35 * hi +
      (full
        ? 0.62 * Math.min(spatial[a], spatial[b], 48)
        : 0.3 * Math.min(spatial[a], spatial[b], lo)) -
      0.55 * other;
    if (score > 0) pairs.push({ m, score });
  }
  pairs.sort((a, b) => b.score - a.score);
  if (pairs.length && (full || pairs[0].score > (pairs[1]?.score || 0) * 1.25))
    return pairs[0].m;
}

// On a dark square the only large signal may be the shadow of a tall
// piece. Require a shadow to disappear and reappear at the SAME offset
// from the two bases, and a local texture change at the faint endpoint.
export function shadowMove(diff, spatial, moves, board, before, after, full) {
  const peak = Math.max(...diff);
  if (peak < 35) return;
  const candidates = [];
  for (const m of moves) {
    if (/[ekqp]/.test(m.flags)) continue;
    const a = index(m.from),
      b = index(m.to);
    if (
      Math.max(diff[a], diff[b]) < peak * 0.95 ||
      Math.min(spatial[a], spatial[b]) < (full && m.captured ? 5 : 8)
    )
      continue;
    for (const d of [-8, -1, 1, 8]) {
      const x = a + d,
        y = b + d;
      if (
        x < 0 ||
        y < 0 ||
        x >= 64 ||
        y >= 64 ||
        board[x] ||
        board[y] ||
        x === b ||
        y === a
      )
        continue;
      if (Math.abs(d) === 1 && (x >> 3 !== a >> 3 || y >> 3 !== b >> 3))
        continue;
      const leaving = after[x][34] - before[x][34],
        arriving = before[y][34] - after[y][34];
      const both =
        Math.min(diff[x], diff[y]) >= 8 &&
        Math.max(diff[x], diff[y]) >= 16 &&
        leaving >= 6 &&
        arriving >= 6;
      // On a capture the opponent's own shadow may already occupy y.
      const capture =
        full &&
        m.captured &&
        diff[b] >= 55 &&
        leaving > 18 &&
        diff[x] > 22 &&
        (after[b][34] - before[b][34]) * (m.color === "b" ? -1 : 1) > 35;
      if (!both && !capture) continue;
      if (
        diff.some(
          (n, i) => n > Math.max(12, peak * 0.12) && ![a, b, x, y].includes(i),
        )
      )
        continue;
      candidates.push(m);
      break;
    }
  }
  if (candidates.length === 1) return candidates[0];
}

// A checking move and the forced response may both happen between clear
// frames. Look for an independent change on both squares of the reply.
export function forcedPair(first, replies, diff, spatial) {
  if (replies.length !== 1) return;
  const second = replies[0];
  const cells = [first.from, first.to, second.from, second.to].map(index);
  if (new Set(cells).size !== 4 || /[ekqp]/.test(first.flags + second.flags))
    return;
  const [a, b, x, y] = cells;
  if (
    Math.min(diff[a], diff[b]) < 15 ||
    Math.max(diff[x], diff[y]) < 25 ||
    Math.min(spatial[x], spatial[y]) < 5
  )
    return;
  if (
    diff.some((n, i) => !cells.includes(i) && n > Math.max(20, diff[x] * 0.4))
  )
    return;
  return [first, second];
}

// An adjacent shadow can clear as a long-range piece leaves, resembling
// a one-square move. Compare texture along the same legal ray before voting.
export function alongRay(move, moves, diff, spatial, before, after) {
  if (!/[rbq]/.test(move.piece) || move.captured) return move;
  const a = index(move.from),
    b = index(move.to);
  const x = (b % 8) - (a % 8),
    y = (b >> 3) - (a >> 3);
  if (
    Math.max(Math.abs(x), Math.abs(y)) !== 1 ||
    diff[a] < 35 ||
    diff[b] >= diff[a] * 0.5 ||
    after[b][34] - before[b][34] < 8
  )
    return move;
  const choices = moves.filter((m) => {
    if (m.from !== move.from) return false;
    const c = index(m.to);
    return (
      Math.sign((c % 8) - (a % 8)) === x &&
      Math.sign((c >> 3) - (a >> 3)) === y &&
      diff[c] >= 4 &&
      spatial[c] > Math.max(28, spatial[b] * 1.55)
    );
  });
  return choices.length === 1 ? choices[0] : move;
}

// A rook landing next to the king can be part of a castle. Tolerate a
// bumped neighbour but insist on all four endpoints and both departures.
export function castleEvidence(moves, diff, spatial, before, after) {
  for (const m of moves) {
    if (!/[kq]/.test(m.flags)) continue;
    const rank = m.from[1],
      king = m.flags.includes("k");
    const cells = [
      m.from,
      m.to,
      (king ? "h" : "a") + rank,
      (king ? "f" : "d") + rank,
    ].map(index);
    // A king on a similarly coloured square can change the range of
    // brightness without moving its median. Require the texture to depart
    // AND arrive, alongside a clear rook transfer (or vice versa).
    if (
      before &&
      after &&
      cells.every((i) => diff[i] >= 5 && spatial[i] >= 7) &&
      diff.every((d, i) => cells.includes(i) || d < 10)
    ) {
      const range = (s) => s[68] - s[0];
      for (const [a, b, c, d] of [
        cells,
        [cells[2], cells[3], cells[0], cells[1]],
      ]) {
        if (
          Math.min(diff[c], diff[d]) >= 32 &&
          range(before[a]) - range(after[a]) >= 7 &&
          range(after[b]) - range(before[b]) >= 7
        )
          return m;
      }
    }
    if (cells.some((i) => diff[i] < 7 || spatial[i] < 8)) continue;
    const sorted = cells.map((i) => diff[i]).sort((a, b) => a - b);
    // King and rook start on opposite colours. One can be almost the
    // same shade as both its squares. Look for its changed spatial pattern
    // at both ends while requiring two clear changes from the other piece.
    if (sorted[3] < 24) continue;
    if (sorted[1] < 16) {
      if (sorted[2] < 24 || cells.some((i) => diff[i] < 16 && spatial[i] < 12))
        continue;
      if (cells.filter((i) => spatial[i] >= 18).length < 3) continue;
    }
    const other = diff.filter((d, i) => !cells.includes(i) && d > 12);
    if (
      other.length <= 3 &&
      other.every((d) => d < Math.max(14, sorted[2] * 0.52))
    )
      return m;
  }
}

// Look for the old centre patch displaced inside the SAME square. Sorted
// luminance alone confuses a shifted base with a new piece. A narrow
// search keeps a neighbouring square's piece out of the comparison.
export function retained(prev, cur) {
  if (!prev?.patch || !cur?.patch) return false;
  const a = prev.patch,
    b = cur.patch;
  for (let u = -2; u <= 2; u++)
    for (let v = -2; v <= 2; v++) {
      let total = 0;
      for (let i = 2; i <= 6; i++)
        for (let j = 2; j <= 6; j++) {
          const x = 9 * i + j,
            y = x + 9 * u + v;
          total +=
            Math.abs(a[0][x] - b[0][y]) + 0.45 * Math.abs(a[1][x] - b[1][y]);
        }
      if (total < 25 * 11) return true;
    }
  return false;
}
// Is the board surface now visible? Compare empty squares of matching
// parity in the same frame so a reflection on a piece is not a departure.
export function exposed(samples, board, i) {
  const tile = samples[i];
  const distances = [];
  for (let j = 0; j < 64; j++) {
    if (board[j] || (i ^ (i >> 3) ^ j ^ (j >> 3)) & 1) continue;
    const ref = samples[j];
    distances.push(
      Math.abs(tile[34] - ref[34]) + 0.45 * Math.abs(tile[35] - ref[35]),
    );
  }
  distances.sort((a, b) => a - b);
  return distances[Math.floor(distances.length / 3)] < 24;
}
export function bumped(m, before, now, diff, spatial, board) {
  if (/[ekqp]/.test(m.flags)) return false;
  const a = index(m.from),
    b = index(m.to);
  // A neighbouring tall piece may have stopped obscuring this square.
  // If it cleared to bare board and the source still has texture, do
  // not interpret two shifts of the same silhouette as a relocation.
  if (
    !m.captured &&
    board &&
    before[b][68] - before[b][0] > 24 &&
    now[b][68] - now[b][0] < 0.4 * (before[b][68] - before[b][0]) &&
    now[a][68] - now[a][0] > 16 &&
    exposed(now, board, b)
  )
    return true;
  // A neighbouring shadow can also persist through a removal. Require
  // a new destination if another square changed more than either endpoint.
  if (
    !m.captured &&
    diff[b] < 12 &&
    before[b][68] - before[b][0] > 60 &&
    [0, 34, 68].every((k) => Math.abs(now[b][k] - before[b][k]) < 12) &&
    diff.some((d, i) => i !== a && i !== b && d > Math.max(diff[a], diff[b]))
  )
    return true;
  // A capture replaces one side with the other. If both patches are
  // still the old tone, weak changes to their edges are insufficient.
  if (m.captured) {
    const sign = m.color === "w" ? 1 : -1;
    const shift = sign * (now[b][34] - before[b][34]);
    const center = sign * (now[b].texture[4] - before[b].texture[4]);
    if (Math.max(shift, center) < 18 && diff[b] < 46) return true;
    // A bumped defender can expose the board on one side of its base.
    // Check whether both original piece tones survived on their own
    // squares, despite an increase in the destination's tonal range.
    const edge = sign > 0 ? 0 : 68;
    const contrast = sign * (before[a][34] - before[b][34]);
    if (
      contrast > 42 &&
      Math.abs(now[b][edge] - before[b][34]) < 15 &&
      shift < contrast * 0.55 &&
      ((now[b][68] - now[b][0] > 45 &&
        Math.abs(now[a][68 - edge] - before[a][34]) < 19) ||
        (sign * (now[b][68 - edge] - before[a][34]) < -4 &&
          Math.abs(now[a].texture[4] - before[a].texture[4]) < 15))
    )
      return true;
    if (retained(before[b], now[b])) {
      if (shift < 12) return true;
      // The defender's patch is still present. Require a clear departure
      // if the attacking piece's original colour also survives at source.
      if (
        now[a][68] - now[a][0] > 32 &&
        Math.abs(now[a][sign > 0 ? 0 : 68] - before[a][34]) < 15 &&
        shift < Math.abs(now[a][34] - before[b][34]) * 0.5
      )
        return true;
    }
  }
  if (Math.min(diff[a], diff[b]) > 42) return false;
  const stayed = retained(before[a], now[a]),
    unchanged = retained(before[b], now[b]);
  if (stayed && unchanged) {
    // When both signals are weaker than the patch tolerance the patch
    // comparison is inconclusive. Keep a clean, isolated non-capture
    // if both centres changed with the rest of the board stationary.
    const faint =
      !m.captured &&
      Math.max(diff[a], diff[b]) < 11 &&
      Math.min(diff[a], diff[b]) >= 4 &&
      [a, b].every(
        (i) => Math.abs(now[i].texture[4] - before[i].texture[4]) >= 4,
      ) &&
      diff.every((d, i) => i === a || i === b || d < 2.5);
    return !faint;
  }
  if (m.captured && stayed && diff[a] < 40 && now[a][68] - now[a][0] > 32) {
    const sameEdge = m.color === "w" ? 0 : 68;
    if (Math.abs(now[b][sameEdge] - before[b][sameEdge]) < 23) return true;
  }
  // A piece disappears, but the presumed destination has no new texture.
  if (unchanged && spatial[b] < 8 && diff[b] < 8 && diff[a] > 25) return true;
  if (stayed && diff[a] > 12 && diff[b] < 8 && spatial[b] < 8) return true;
  return false;
}

// A sole legal reply still needs physical evidence. A dark piece can
// uncover a dark square with almost no change in median brightness.
export function forcedArrival(moves, diff, spatial, before, after) {
  if (moves.length !== 1) return;
  const m = moves[0];
  if (m.captured || /[ekqp]/.test(m.flags)) return;
  const a = index(m.from),
    b = index(m.to);
  if (
    diff[b] < 45 ||
    spatial[b] < 28 ||
    spatial[a] < 10 ||
    diff.some((d, i) => i !== a && i !== b && d > 14)
  )
    return;
  const sign = m.color === "w" ? 1 : -1;
  if (
    sign * (after[b][34] - before[b][34]) >= 40 &&
    Math.abs(after[b][34] - before[a][34]) < 32
  )
    return m;
}

// A tall piece can obscure part of the next square. Its top should
// match the base while the far side still shows the original surface.
export function overhangMove(moves, board, diff, before, after) {
  const peak = Math.max(...diff);
  if (peak < 35) return;
  const x = diff.indexOf(peak);
  if (board[x] || after[x][68] - after[x][0] < 50) return;
  const candidates = moves.filter((m) => {
    if (m.captured || /[ekqp]/.test(m.flags)) return false;
    const a = index(m.from),
      b = index(m.to),
      edge = m.color === "w" ? 68 : 0;
    if (
      Math.abs((x >> 3) - (b >> 3)) + Math.abs((x % 8) - (b % 8)) !== 1 ||
      diff[a] < 18 ||
      diff[b] < 14 ||
      after[a][68] - after[a][0] > 32 ||
      Math.abs(before[a][34] - after[b][34]) > 17 ||
      Math.abs(after[x][edge] - after[b][34]) > 18 ||
      Math.abs(after[x][68 - edge] - before[x][34]) > 25
    )
      return false;
    return diff.every((v, i) => i === a || i === b || i === x || v < 18);
  });
  if (candidates.length === 1) return candidates[0];
}

// A view change can move reflections and brighten a whole rank. A fresh
// reference is safe only when the old occupants are still supported and
// no legal source and target both look like a transfer.
export function samePosition(board, moves, before, after, diff) {
  const changed = diff.filter((v) => v >= 12).length;
  if (changed < 3 || changed > 20) return false;
  for (let i = 0; i < 64; i++) {
    if (!board[i] || diff[i] < 12) continue;
    const color = Math.abs(before[i][35] - after[i][35]);
    const flat = after[i][68] - after[i][0] < 19;
    if (
      color > 32 ||
      (diff[i] > 18 && (flat || color > 16) && exposed(after, board, i))
    )
      return false;
  }
  for (const m of moves) {
    const a = index(m.from),
      b = index(m.to);
    if (diff[a] < 7 || diff[b] < 10) continue;
    // Both patches still show a plain empty tile in different lighting.
    if (
      !m.captured &&
      before[b][68] - before[b][0] < 8 &&
      after[b][68] - after[b][0] < 8 &&
      diff[b] < 18
    )
      continue;
    if (
      Math.abs(before[a][34] - after[b][34]) < 32 &&
      Math.abs(before[a][35] - after[b][35]) < 23
    )
      return false;
  }
  return true;
}

// A tall piece projects away from the camera, along the depth gradient
// of the board homography. Its silhouette can cover an entire adjacent
// square on arrival or reveal one on departure. Use that explanation
// only for a unique transfer of both piece and bare-square appearance.
export function projectedTransfer(moves, map, diff, spatial, before, after) {
  const peak = Math.max(...diff),
    x = diff.indexOf(peak);
  const dx = map[6],
    dy = map[7],
    depth = Math.hypot(dx, dy);
  if (peak < 32 || depth < 0.012) return;
  function beyond(i) {
    const u = (x % 8) - (i % 8),
      v = (x >> 3) - (i >> 3);
    return Math.abs(u) + Math.abs(v) === 1 && dx * u + dy * v > depth * 0.78;
  }
  const distance = (s, t) =>
    Math.abs(s[34] - t[34]) + 0.55 * Math.abs(s[35] - t[35]);
  let winner;
  for (const m of moves) {
    if (m.captured || /[ekqp]/.test(m.flags)) continue;
    const a = index(m.from),
      b = index(m.to);
    if (
      a === x ||
      b === x ||
      Math.min(diff[a], diff[b], spatial[a], spatial[b]) < 10
    )
      continue;
    if (!beyond(a) && !beyond(b)) continue;
    const error = distance(before[a], after[b]) + distance(before[b], after[a]);
    if (error > 0.55 * (diff[a] + diff[b]) || error > 26) continue;
    if (diff.some((d, i) => i !== a && i !== b && i !== x && d > 18)) continue;
    if (winner) return;
    winner = m;
  }
  return winner;
}

// Compare departures against empty squares of the same colour, measured
// independently in each frame. A passing shadow is not a vacated square.
export function resolveOrigin(
  match,
  moves,
  board,
  before,
  after,
  diff,
  spatial,
) {
  const metric = (a, b) =>
    Math.abs(a[34] - b[34]) +
    0.55 * Math.abs(a[35] - b[35]) +
    0.35 * Math.abs(a[68] - a[0] - (b[68] - b[0]));
  function surface(frame, i) {
    const peers = [];
    for (let j = 0; j < 64; j++)
      if (
        !board[j] &&
        j !== i &&
        diff[j] < 9 &&
        !((i ^ (i >> 3) ^ j ^ (j >> 3)) & 1)
      )
        peers.push(metric(frame[i], frame[j]));
    if (peers.length < 4) return Infinity;
    return peers.sort((a, b) => a - b)[Math.floor(peers.length * 0.24)];
  }
  const usable = moves.filter(
    (m) =>
      !/[ekqp]/.test(m.flags) &&
      (!match || m.to === match.to) &&
      Math.max(diff[index(m.to)], spatial[index(m.to)]) >= 5,
  );
  if (match && usable.length < 2) return match;
  const candidates = [];
  for (const m of usable) {
    const a = index(m.from),
      b = index(m.to);
    if (Math.min(spatial[a], spatial[b]) < 3 || diff[a] < 2.1 || diff[b] < 2.1)
      continue;
    const old = surface(before, a),
      bare = surface(after, a);
    if (
      !Number.isFinite(old) ||
      bare > Math.min(23, old * 0.53) ||
      old - bare < 4
    )
      continue;
    const gain = surface(after, b) - surface(before, b);
    if (!m.captured && (!(gain > 3) || !Number.isFinite(gain))) continue;
    const transfer = metric(before[a], after[b]);
    if (transfer > Math.max(28, 0.7 * (diff[a] + diff[b]))) continue;
    const score =
      (old - bare) * 0.55 +
      spatial[a] * 0.45 +
      Math.min(spatial[b], 24) * 0.4 -
      transfer * 0.32;
    candidates.push({ m, a, b, score });
  }
  candidates.sort((x, y) => y.score - x.score);
  const winner = candidates[0];
  if (!winner || winner.score < 7) return match;
  if (candidates[1] && candidates[1].score > winner.score * 0.65) return null;
  if (!match) {
    if (
      winner.m.captured ||
      diff.some((n, i) => i !== winner.a && i !== winner.b && n > 8)
    )
      return;
    return winner.m;
  }
  if (winner.m.from === match.from) return match;
  const orig = index(match.from);
  if (
    diff[orig] < 3 ||
    retained(before[orig], after[orig]) ||
    surface(after, orig) > surface(before, orig) * 0.8
  )
    return winner.m;
  return null;
}
