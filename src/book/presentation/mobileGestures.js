const sceneTarget = '.escena-libro, .lectura-movil a, .enlace-proyecto, .enlace-contacto';
const onScene = touch => touch.target instanceof Element && touch.target.closest(sceneTarget);

function midpoint([first, second]) {
  return {
    x: (first.clientX + second.clientX) / 2,
    y: (first.clientY + second.clientY) / 2,
    distance: Math.max(12, Math.hypot(first.clientX - second.clientX, first.clientY - second.clientY)),
  };
}

export function connectMobileGestures({ turn, adjust }) {
  const controller = new AbortController();
  const { signal } = controller;
  const options = { passive: false, signal };
  let mode;
  let start;
  let previous;
  let dragged;

  function reset() {
    mode = undefined;
  }

  window.addEventListener('touchstart', event => {
    const touches = Array.from(event.touches);
    if (touches.length === 1) {
      reset();
      if (!onScene(touches[0])) return;
      mode = 'swipe';
      start = touches[0];
      dragged = false;
    } else if (touches.length === 2 && touches.every(onScene) && mode !== 'blocked') {
      mode = 'camera';
      previous = midpoint(touches);
      event.preventDefault();
    } else if (mode) {
      mode = 'blocked';
    }
  }, options);

  window.addEventListener('touchmove', event => {
    if (mode === 'camera') {
      const current = midpoint(Array.from(event.touches));
      event.preventDefault();
      adjust(previous, current);
      previous = current;
    } else if (mode === 'swipe') {
      const touch = event.touches[0];
      dragged ||= Math.hypot(touch.clientX - start.clientX, touch.clientY - start.clientY) >= 10;
      if (dragged) event.preventDefault();
    }
  }, options);

  window.addEventListener('touchend', event => {
    if (!mode) return;
    if (mode === 'swipe') {
      const touch = event.changedTouches[0];
      const dx = touch.clientX - start.clientX;
      const dy = touch.clientY - start.clientY;
      if (dragged) event.preventDefault();
      const threshold = Math.min(52, innerWidth * .1);
      if (Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.35) {
        event.preventDefault();
        turn(dx < 0 ? 1 : -1);
      }
    } else if (Array.from(event.changedTouches).some(onScene)) {
      event.preventDefault();
    }
    // A finger left behind after a pinch cannot become a swipe.
    mode = event.touches.length ? 'blocked' : undefined;
  }, options);

  window.addEventListener('touchcancel', event => {
    if (mode) mode = event.touches.length ? 'blocked' : undefined;
  }, { signal });
  window.addEventListener('blur', reset, { signal });
  return { reset, disconnect: () => controller.abort() };
}
