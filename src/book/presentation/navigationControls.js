export function connectNavigationControls(canvas, { turn, selectCanvas, isReading, signal }) {
  const arrows = document.querySelectorAll('.flecha-libro');
  for (const arrow of arrows) {
    arrow.addEventListener('click', event => {
      event.stopPropagation();
      turn(Number(arrow.dataset.direccion));
    }, { signal });
  }
  canvas.addEventListener('click', selectCanvas, { signal });
  addEventListener('keydown', event => {
    if (isReading() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]')) return;
    if (event.key === 'ArrowRight') turn(1);
    if (event.key === 'ArrowLeft') turn(-1);
  }, { signal });
  return function updateArrows({ canGoBack, canGoForward }) {
    for (const arrow of arrows) {
      arrow.disabled = Number(arrow.dataset.direccion) < 0 ? !canGoBack : !canGoForward;
    }
  };
}
