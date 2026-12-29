export function createFrameLoop(draw) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let ready = false;
  let frame;
  let previous;

  function request() {
    if (ready && frame === undefined) frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = undefined;
    const dt = reducedMotion.matches ? 1 : Math.min(.05, (now - (previous ?? now - 16)) / 1000);
    previous = now;
    if (draw(now, dt)) request();
    else previous = undefined;
  }

  return {
    get ready() { return ready; },
    request,
    start() {
      if (ready) return;
      ready = true;
      tick(performance.now());
    },
    pause() {
      ready = false;
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = previous = undefined;
    },
  };
}
