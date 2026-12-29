import { backCoverStep, frontCoverStep, leafTarget } from '../domain/spreadOrder.js';

const approach = (current, target, delta) => current
  + Math.sign(target - current) * Math.min(Math.abs(target - current), delta);

export function createBookMotion(leafCount) {
  const leaves = Array(leafCount).fill(0);
  const lastStep = backCoverStep(leafCount);
  let front = 0;
  let back = 0;

  return {
    get front() { return front; },
    get back() { return back; },
    leaf(index) { return leaves[index]; },
    advance(step, viaBookmark, dt) {
      const opens = step > frontCoverStep;
      const showsBack = step === lastStep;
      const previousFront = front;
      const previousBack = back;

      if (opens || leaves.every(progress => progress === 0)) front = approach(front, Number(opens), dt);
      if (!showsBack || leaves.every(progress => progress === 1)) back = approach(back, Number(showsBack), dt);

      // Neighbors are read in page order, including progress made earlier in this frame.
      for (let index = 0; index < leafCount; index++) {
        const progress = leaves[index];
        const target = leafTarget(step, index);
        const waitsForClosing = !opens && leaves[index + 1] > .6;
        const waitsForBookmark = viaBookmark && (target
          ? progress === 0 && leaves[index - 1] < .4
          : progress === 1 && leaves[index + 1] > .6);
        if (!waitsForClosing && !waitsForBookmark && back === 0 && (front === 1 || !opens)) {
          leaves[index] = approach(progress, target, dt * 1.2);
        }
      }

      return {
        coversChanged: front !== previousFront || back !== previousBack,
        settled: front === Number(opens) && back === Number(showsBack)
          && leaves.every((progress, index) => progress === leafTarget(step, index)),
      };
    },
  };
}
