import { toggleLanguage, tr } from '../shared/i18n/language';
import { relabelThemeControls } from '../shared/theme/themeControls.js';

export function connectLanguageControls() {
  const button = document.getElementById('idioma');
  const subscribers = new Set();

  function relabel() {
    document.documentElement.lang = tr('es', 'en');
    document.title = tr('Camilla Espinoza — Portafolio personal', 'Camilla Espinoza — Personal portfolio');
    button.textContent = tr('EN', 'ES');
    button.setAttribute('aria-label', tr('EN, cambiar a inglés', 'ES, switch to Spanish'));
    document.getElementById('book-navigation').setAttribute('aria-label', tr('Páginas del libro', 'Book pages'));
    document.querySelector('[data-direccion="-1"]').setAttribute('aria-label', tr('Página anterior', 'Previous page'));
    document.querySelector('[data-direccion="1"]').setAttribute('aria-label', tr('Página siguiente', 'Next page'));
    relabelThemeControls();
  }

  function change() {
    toggleLanguage();
    relabel();
    for (const notify of subscribers) notify();
  }
  button.addEventListener('click', change);
  relabel();
  return {
    change,
    subscribe(notify) {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
  };
}
