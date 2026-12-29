import { tr } from '../i18n/language';

function labelButton(button, name) {
  button.setAttribute('aria-label', tr('Iluminación del escritorio. ', 'Desk lighting. ') + name);
}

export function relabelThemeControls() {
  const options = document.getElementById('opciones-luz');
  options.setAttribute('aria-label', tr('Modos de iluminación', 'Lighting modes'));
  for (const [mode, es, en] of themeModes) {
    options.querySelector(`[data-modo="${mode}"]`).textContent = tr(es, en);
  }
  labelButton(document.getElementById('ambiente'), options.querySelector('[aria-pressed="true"]').textContent);
}

export const themeModes = [
  ['dia', 'Día', 'Day'], ['tarde', 'Tarde', 'Afternoon'], ['noche', 'Noche', 'Night'],
];

export function setTheme(mode) {
  const options = document.getElementById('opciones-luz');
  document.body.dataset.luz = mode;
  for (const option of options.querySelectorAll('[data-modo]')) {
    option.setAttribute('aria-pressed', String(option.dataset.modo === mode));
  }
  relabelThemeControls();
  document.dispatchEvent(new Event('portfolio-theme'));
}

export function connectThemeControls(select, requestFrame, duration, signal) {
  document.body.style.setProperty('--duracion-luz', `${duration}ms`);
  const button = document.getElementById('ambiente');
  const popover = document.getElementById('opciones-luz');
  if (!button || !popover) return;

  const control = button.closest('.selector-luz');
  control?.addEventListener('click', event => event.stopPropagation(), { signal });
  control?.addEventListener('keydown', event => event.stopPropagation(), { signal });
  const options = popover.querySelectorAll('[data-modo]');
  options.forEach(option => option.addEventListener('click', () => {
    setTheme(option.dataset.modo);
    popover.hidePopover();
    button.focus();
  }, { signal }));
  const apply = () => {
    if (select(document.body.dataset.luz ?? 'dia')) requestFrame();
  };
  document.addEventListener('portfolio-theme', apply, { signal });
  apply();
}
