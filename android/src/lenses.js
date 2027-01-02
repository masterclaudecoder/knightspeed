const sleep = (n) => new Promise((r) => setTimeout(r, n));
export const rearCamera = () =>
  navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: { ideal: "environment" },
      frameRate: { ideal: 60 },
      width: { ideal: 1280 },
      height: { ideal: 960 },
    },
    audio: false,
  });
export function lensOptions(track) {
  const min = track.getCapabilities?.()?.zoom?.min;
  if (min > 0 && min < 1 && track.applyConstraints)
    return { min, route: "track" };
  const wide = window.KnightLens?.minimum();
  if (wide > 0 && wide < 1 && HTMLCanvasElement.prototype.captureStream)
    return { min: wide, route: "native" };
  return { min: 1, route: "default" };
}

// Keep the same MediaStream interface for live inference, preview and scan.
// Never expose native frames to any origin other than the bundled Android app.
async function nativeStream(valid, failed) {
  const rotation = window.KnightLens.start();
  if (rotation < 0) throw Error("Lens busy");
  const source = document.createElement("canvas");
  const ctx = source.getContext("2d", { alpha: false });
  let stream,
    last = performance.now(),
    stopped = false;
  async function pump() {
    while (valid() && !stopped) {
      if (performance.now() - last > 2200)
        throw Error("Wide camera unavailable");
      const response = await fetch("wide-frame", { cache: "no-store" });
      if (!valid() || stopped) return;
      if (response.status === 204) {
        await sleep(14);
        continue;
      }
      if (!response.ok) throw Error("Camera closed");
      const image = await createImageBitmap(await response.blob());
      if (!valid() || stopped) {
        image.close();
        return;
      }
      if (!stream) {
        source.width = rotation % 180 ? image.height : image.width;
        source.height = rotation % 180 ? image.width : image.height;
        ctx.translate(source.width / 2, source.height / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        stream = source.captureStream(30);
      }
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
      image.close();
      last = performance.now();
      if (stream) return stream;
    }
  }
  const first = await pump();
  if (!first) return;
  async function loop() {
    try {
      while (valid() && !stopped) {
        await sleep(12);
        await pump();
      }
    } catch {
      if (valid() && !stopped) failed();
    }
  }
  loop();
  return {
    stream,
    dispose() {
      stopped = true;
      window.KnightLens.stop();
    },
  };
}

export function zoomSession(initial, callbacks) {
  let current = initial;
  let { min, route } = lensOptions(current.getVideoTracks()[0]);
  let alive = true,
    working = false,
    dispose,
    requested = 0,
    physical = 1;
  callbacks.range(min);
  function close() {
    alive = false;
    dispose?.();
    if (working && route === "native") window.KnightLens.stop();
    current?.getTracks().forEach((t) => t.stop());
  }
  function unavailable() {
    min = 1;
    callbacks.range(1, true);
    set(1);
  }
  async function update() {
    if (working || !alive) return;
    const goal = requested || 1;
    const wide = goal < 1;
    if ((wide && physical < 1) || (!wide && physical === 1)) {
      callbacks.crop(requested ? Math.max(1, goal / physical) : 0);
      return;
    }
    working = true;
    callbacks.wait(true);
    try {
      if (route === "track") {
        const t = current.getVideoTracks()[0];
        await t.applyConstraints({ advanced: [{ zoom: wide ? min : 1 }] });
        const actual = t.getSettings?.()?.zoom;
        if (!actual || (wide ? actual >= 1 : Math.abs(actual - 1) > 0.02))
          throw Error("Unsupported zoom");
        physical = actual;
      } else {
        dispose?.();
        dispose = null;
        current.getTracks().forEach((t) => {
          t.onended = null;
          t.stop();
        });
        await sleep(145);
        if (!alive) return;
        if (wide) {
          const next = await nativeStream(() => alive, unavailable);
          if (!alive || !next) return;
          current = next.stream;
          dispose = next.dispose;
          physical = min;
        } else {
          current = await rearCamera();
          physical = 1;
        }
        if (!alive) {
          current.getTracks().forEach((t) => t.stop());
          return;
        }
        await callbacks.swap(current);
      }
    } catch {
      if (!alive) return;
      if (route === "native") window.KnightLens.stop();
      dispose?.();
      dispose = null;
      current.getTracks().forEach((t) => t.stop());
      try {
        await sleep(175);
        if (!alive) return;
        current = await rearCamera();
        if (!alive) {
          current.getTracks().forEach((t) => t.stop());
          return;
        }
        await callbacks.swap(current);
        physical = 1;
        unavailable();
      } catch {
        if (alive) {
          close();
          callbacks.lost();
        }
      }
    } finally {
      working = false;
      if (alive) {
        callbacks.wait(false);
        update();
      }
    }
  }
  function set(value) {
    requested = value ? Math.max(value, min) : 0;
    update();
  }
  return { set, close };
}
