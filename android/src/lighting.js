// Boost the upper midtones of the board area, ignoring isolated highlights.
// Filter adjacent pixels only within the sensor noise floor to preserve seams.
let gain = 1;
export function resetLight() {
  gain = 1;
}
export function normalize(data, w, h, freeze) {
  if (!freeze) {
    const hist = new Uint32Array(256);
    let count = 0;
    for (let y = h >> 2; y < h * 0.75; y += 6)
      for (let x = w >> 3; x < w * 0.875; x += 6) {
        hist[data[(w * y + x) * 4 + 1]]++;
        count++;
      }
    let level = 0,
      n = 0;
    while (level < 255 && n < count * 0.87) n += hist[level++];
    const target = Math.min(3.6, Math.max(1, 145 / Math.max(1, level)));
    gain = target;
  }
  if (gain < 1.12) return 1;
  const table = Uint8ClampedArray.from({ length: 256 }, (_, i) => i * gain);
  for (let i = 0; i < data.length; i += 4) {
    for (let k = i; k < i + 3; k++) {
      const v = data[k],
        next = data[k + 4];
      data[k] = table[Math.abs(v - next) < 7 ? (v * 3 + next + 2) >> 2 : v];
    }
  }
  return gain;
}

export function canLight(track) {
  const torch = track?.getCapabilities?.()?.torch;
  return (
    !!track?.applyConstraints &&
    (torch === true || torch?.includes?.(true) === true)
  );
}
export async function lamp(track, on) {
  if (!canLight(track)) return false;
  try {
    await track.applyConstraints({ advanced: [{ torch: on }] });
    const state = track.getSettings?.()?.torch;
    return state === undefined || state === on;
  } catch {
    return false;
  }
}
