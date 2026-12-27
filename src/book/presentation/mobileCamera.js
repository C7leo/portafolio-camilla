import { MathUtils } from 'three';

export function createMobileCamera() {
  let previousStep = 0;
  let requestedSide = -1;
  let side = -1;
  let start = side;
  let target = side;
  let elapsed = 0;
  let duration = 0;
  let turning = false;

  function reset(step, nextSide) {
    previousStep = step;
    requestedSide = nextSide;
    start = target = side = nextSide;
    elapsed = duration = 0;
    turning = false;
  }

  return {
    reset,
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
