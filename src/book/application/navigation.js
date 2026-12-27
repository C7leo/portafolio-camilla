import { backCoverStep, frontCoverStep } from '../domain/spreadOrder.js';

export function createBookNavigation(leafCount, onChange) {
  const lastStep = backCoverStep(leafCount);
  let step = frontCoverStep;
  let viaBookmark = false;

  function goTo(destination, bookmark) {
    viaBookmark = bookmark;
    const next = Math.max(frontCoverStep, Math.min(destination, lastStep));
    const changed = next !== step;
    step = next;
    onChange({
      changed,
      canGoBack: step > frontCoverStep,
      canGoForward: step < lastStep,
    });
  }

  return {
    get step() { return step; },
    get viaBookmark() { return viaBookmark; },
    lastStep,
    turn(direction) { goTo(step + direction, false); },
    jumpTo(destination) { goTo(destination, true); },
  };
}
