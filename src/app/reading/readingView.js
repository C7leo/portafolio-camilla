import { spread } from '../../book/domain/spreadOrder.js';
import { tr } from '../../shared/i18n/language';
import { setTheme, themeModes } from '../../shared/theme/themeControls.js';

const messages = {
  unavailable: ['El cuaderno 3D no está disponible. Puedes seguir leyendo aquí.', 'The 3D book is unavailable. You can continue reading here.'],
  lost: ['La vista 3D se interrumpió. Puedes seguir leyendo aquí.', 'The 3D view was interrupted. You can continue reading here.'],
  restored: ['La vista 3D está disponible de nuevo.', 'The 3D view is available again.'],
};

export function createReadingView({ language, contact, onOpen, onClose }) {
  const reading = document.getElementById('reading');
  const openLink = document.getElementById('reading-open');
  const menuButton = document.getElementById('reading-menu');
  const back = document.getElementById('reading-return');
  const switchLanguage = document.getElementById('reading-language');
  const theme = document.getElementById('reading-theme');
  const status = document.getElementById('reading-status');
  const origin = document.getElementById('contact-form-origin');
  const sections = [...reading.querySelectorAll('[data-reading-language]')];
  let active = false;
  let ready = false;
  let state;
  let returnFocus;
  let focusBeforeLoss;
  let contactReady = false;
  let contactUnavailable = false;

  function currentContent() {
    return sections.find(content => content.lang === document.documentElement.lang);
  }

  function placeForm() {
    if (!active || !contactReady) return;
    const slot = currentContent().querySelector('[data-reading-contact]');
    if (contact.form.parentElement !== slot) slot.append(contact.form);
    contact.form.hidden = false;
  }

  function relabel() {
    const content = currentContent();
    const currentHeading = document.activeElement?.dataset.readingSection;
    for (const group of sections) group.hidden = group !== content;
    openLink.textContent = menuButton.textContent = tr('Leer el cuaderno en HTML', 'Read the book in HTML');
    switchLanguage.textContent = tr('English', 'Español');
    switchLanguage.lang = tr('en', 'es');
    back.textContent = tr('Volver al cuaderno 3D', 'Return to the 3D book');
    theme.labels[0].textContent = tr('Iluminación', 'Lighting');
    for (const [value, es, en] of themeModes) theme.querySelector(`[value="${value}"]`).textContent = tr(es, en);
    status.textContent = state ? tr(...messages[state]) : '';
    contact.relabel();
    for (const slot of reading.querySelectorAll('[data-reading-contact]')) {
      let notice = slot.querySelector('p');
      if (contactUnavailable && !notice) notice = slot.appendChild(document.createElement('p'));
      if (notice) {
        notice.hidden = !contactUnavailable;
        notice.textContent = tr('El formulario no se pudo cargar. Puedes escribir por LinkedIn.', 'The form could not load. You can get in touch on LinkedIn.');
      }
    }
    placeForm();
    if (active && currentHeading) content.querySelector(`[data-reading-section="${currentHeading}"]`)?.focus();
  }

  function setStatus(next) {
    state = next;
    status.textContent = next ? tr(...messages[next]) : '';
    back.hidden = !ready;
  }

  function show({ reason, step, trigger } = {}) {
    if (reason) setStatus(reason);
    if (active) {
      if (reason && back === document.activeElement) currentContent().querySelector('h1').focus();
      return;
    }
    returnFocus = trigger;
    focusBeforeLoss = reason ? document.activeElement : null;
    const focusedField = contact.form.contains(focusBeforeLoss) ? focusBeforeLoss : null;
    document.getElementById('opciones-luz').hidePopover?.();
    active = true;
    document.body.dataset.reading = 'active';
    onOpen();
    contact.form.removeAttribute('style');
    theme.value = document.body.dataset.luz ?? 'dia';
    const name = Object.keys(spread).find(section => spread[section] === step);
    const heading = currentContent().querySelector('[data-reading-section="' + name + '"]')
      ?? currentContent().querySelector('h1');
    if (reason) heading.setAttribute('aria-describedby', status.id);
    if (!focusedField) heading.focus();
    contactReady = contact.connected;
    placeForm();
    if (focusedField && contactReady) focusedField.focus();
    contact.connect().then(() => {
      contactReady = true;
      contactUnavailable = false;
      placeForm();
    }).catch(() => {
      contactUnavailable = true;
      relabel();
    });
  }

  function open(event) {
    event.preventDefault();
    show({ trigger: event.currentTarget === menuButton ? document.getElementById('ambiente') : openLink });
  }
  openLink.addEventListener('click', open);
  menuButton.addEventListener('click', open);
  switchLanguage.addEventListener('click', language.change);
  theme.addEventListener('change', () => setTheme(theme.value));
  back.addEventListener('click', () => {
    if (!ready) return;
    contact.form.hidden = true;
    origin.before(contact.form);
    active = false;
    delete document.body.dataset.reading;
    setStatus();
    const target = returnFocus ?? (focusBeforeLoss?.closest('[data-espera]') ? focusBeforeLoss : null) ?? openLink;
    if (onClose() !== false) target.focus({ preventScroll: true });
  });
  reading.addEventListener('click', event => {
    const href = event.target.closest('a')?.getAttribute('href');
    if (!href?.startsWith('#reading-')) return;
    const heading = document.getElementById(href.slice(1));
    if (!heading) return;
    event.preventDefault();
    heading.focus();
    heading.scrollIntoView({ block: 'start' });
  });
  language.subscribe(relabel);
  relabel();
  return {
    get active() { return active; },
    show,
    setAvailable(value, reason) {
      const backFocused = document.activeElement === back;
      ready = value;
      setStatus(reason);
      if (!ready && backFocused) currentContent().querySelector('h1').focus();
    },
  };
}
