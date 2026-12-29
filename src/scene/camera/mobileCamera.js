import { MathUtils } from 'three';

const minZoom = .8;
const maxZoom = 2;
const maxPan = 2.25;

export function createMobileCamera() {
  let previousStep = 0;
  let requestedSide = -1;
  let side = -1;
  let start = side;
  let target = side;
  let elapsed = 0;
  let duration = 0;
  let turning = false;
  let zoom = 1;
  let panX = 0;
  let panZ = 0;
  let recentering = false;
  let viewport;
  let lastView;

  function limitPan(offset, size) {
    // At higher zoom, allow the user to reach the edges of the original framing.
    const limit = Math.min(maxPan, size / viewport.scale * (.12 + Math.max(0, 1 - 1 / zoom) / 2));
    return MathUtils.clamp(offset, -limit, limit);
  }

  function reset(step, nextSide) {
    previousStep = step;
    requestedSide = nextSide;
    start = target = side = nextSide;
    elapsed = duration = 0;
    turning = false;
  }

  return {
    reset,
    resetView() {
      zoom = 1;
      panX = panZ = 0;
      recentering = false;
      lastView = undefined;
    },
    recenter() {
      recentering = true;
    },
    adjust(previous, current) {
      if (!viewport) return;
      const { width, height, readingHeight, scale } = viewport;
      const nextZoom = MathUtils.clamp(zoom * current.distance / previous.distance, minZoom, maxZoom);
      // Keep the point under the two-finger midpoint anchored while pinching.
      panX = anchoredOffset(panX, previous.x - width / 2, current.x - width / 2);
      panZ = anchoredOffset(panZ, previous.y - height / 2, current.y - height / 2);
      zoom = nextZoom;
      panX = limitPan(panX, width);
      panZ = limitPan(panZ, readingHeight);
      recentering = false;

      function anchoredOffset(offset, from, to) {
        return offset + (from / zoom - to / nextZoom) / scale;
      }
    },
    frame(scale, width, height, readingHeight, dt) {
      viewport = { scale, width, height, readingHeight };
      if (recentering) {
        const settle = value => Math.abs(value) < .001 || dt === 1 ? 0 : value * Math.exp(-16 * dt);
        zoom = 1 + settle(zoom - 1);
        panX = settle(panX);
        panZ = settle(panZ);
        recentering = zoom !== 1 || panX !== 0 || panZ !== 0;
      }
      panX = limitPan(panX, width);
      panZ = limitPan(panZ, readingHeight);
      const changed = zoom !== lastView?.zoom || panX !== lastView?.panX || panZ !== lastView?.panZ;
      lastView = { zoom, panX, panZ };
      return { ...lastView, changed, moving: recentering };
    },
    deskScale(scale) {
      return scale * minZoom;
    },
    deskPadding: 2 * maxPan,
    update(step, lastStep, nextSide, dt) {
      if (nextSide !== requestedSide || step !== previousStep) {
        const open = step > 0 && step < lastStep;
        const wasOpen = previousStep > 0 && previousStep < lastStep;
        if (!open) {
          reset(step, side);
          requestedSide = nextSide;
        } else if (!wasOpen) {
          reset(step, nextSide);
        } else {
          turning = previousStep !== step;
          previousStep = step;
          requestedSide = nextSide;
          start = side;
          target = nextSide;
          duration = turning ? .88 : .48;
          elapsed = 0;
        }
      }
      elapsed = Math.min(elapsed + dt, duration);
      const progress = duration ? elapsed / duration : 1;
      side = MathUtils.lerp(start, target, MathUtils.smoothstep(progress, turning ? .12 : 0, 1));
      return {
        side,
        moving: progress < 1,
        pullback: turning ? Math.sin(Math.PI * progress) ** 2 * .14 : 0,
      };
    },
  };
}
