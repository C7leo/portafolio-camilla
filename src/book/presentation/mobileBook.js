import { spread, spansMobileGutter, usesOriginalMobileSpread } from '../domain/spreadOrder.js';
import { tr } from '../../shared/i18n/language';
import './mobileBook.css';

const sectionIcons = {
  [spread.about]: '<circle cx="12" cy="8" r="3.5"/><path d="M5 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2"/>',
  [spread.services]: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m9 9-3 3 3 3m6-6 3 3-3 3m-2-7-2 8"/>',
  [spread.projects]: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  [spread.experience]: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12a16 16 0 0 0 18 0m-9 2v2"/>',
  [spread.contact]: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>',
};
const lineIcon = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export function createMobileBook(navigation, { bookmarks, loadReading, applyPrint, prepareOriginal, hideInteractions, invalidate, recenter }) {
  const nav = document.getElementById('book-navigation');
  const stage = document.createElement('div');
  stage.className = 'escenario-movil';
  const paper = document.createElement('article');
  paper.className = 'pagina-movil lectura-movil';
  paper.tabIndex = 0;
  paper.hidden = true;
  stage.append(paper);
  document.querySelector('main').append(stage);

  const tabs = document.createElement('div');
  tabs.className = 'pestanas-moviles';
  tabs.setAttribute('role', 'group');
  const status = document.createElement('div');
  status.className = 'pagina-movil-estado';
  const pageLabel = document.createElement('span');
  pageLabel.setAttribute('aria-live', 'polite');
  const overviewButton = document.createElement('button');
  overviewButton.className = 'encuadre-movil';
  overviewButton.type = 'button';
  overviewButton.hidden = true;
  overviewButton.innerHTML = lineIcon('<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>');
  status.append(pageLabel, overviewButton);
  nav.prepend(tabs);
  nav.querySelector('[data-direccion="1"]').before(status);

  let side = -1;
  let visiblePage;
  let renderId = 0;
  let selection = 0;
  let loaded;
  let printQueue = Promise.resolve();
  let language = document.documentElement.lang;
  let relabeling = false;
  let preparing = false;
  let moving = false;
  let queuedDirection;
  let overview = false;
  const prints = new Map();
  const tabsByStep = bookmarks.map(([english, spanish, step, , color]) => {
    const button = document.createElement('button');
    const label = document.createElement('span');
    button.type = 'button';
    button.style.setProperty('--pestana', color);
    button.innerHTML = lineIcon(sectionIcons[step]);
    button.append(label);
    button.addEventListener('click', () => jumpTo(step));
    tabs.append(button);
    return { button, label, english, spanish, step };
  });

  const pageOpen = step => step > 0 && step < navigation.lastStep;

  function prepare(step) {
    if (!pageOpen(step)) return undefined;
    if (usesOriginalMobileSpread(step)) return prepareOriginal(step);
    if (prints.has(step)) return prints.get(step);
    const task = printQueue.then(async () => {
      if (prints.get(step) !== task) return;
      loaded ??= loadReading();
      const { print } = await loaded;
      const canvas = await print(step);
      if (prints.get(step) === task) applyPrint(step, canvas);
    }).catch(error => {
      if (prints.get(step) === task) {
        prints.delete(step);
        applyPrint(step);
      }
      console.error(error);
    });
    prints.set(step, task);
    printQueue = task;
    return task;
  }

  function updateControls() {
    const { step } = navigation;
    tabs.setAttribute('aria-label', tr('Marcadores', 'Bookmarks'));
    for (const tab of tabsByStep) {
      tab.label.textContent = tr(tab.spanish, tab.english);
      if (tab.step === step) tab.button.setAttribute('aria-current', 'page');
      else tab.button.removeAttribute('aria-current');
    }
    if (pageOpen(step)) {
      const tab = tabsByStep.find(entry => entry.step === step);
      const name = tab ? tr(tab.spanish, tab.english) : tr('Introducción', 'Introduction');
      pageLabel.textContent = overview ? name : `${name} · ${side === -1 ? '1' : '2'}/2`;
    } else {
      pageLabel.textContent = step === 0 ? tr('Portada', 'Cover') : tr('Contraportada', 'Back cover');
    }
    overviewButton.hidden = !spansMobileGutter(step);
    overviewButton.setAttribute('aria-pressed', String(overview));
    const overviewName = tr('Ver el pliego completo', 'View the full spread');
    overviewButton.setAttribute('aria-label', overviewName);
    overviewButton.title = overviewName;
  }

  overviewButton.addEventListener('click', () => {
    if (preparing || moving) return;
    overview = !overview;
    moving = true;
    recenter();
    updateControls();
    invalidate();
  });

  function conceal() {
    renderId++;
    visiblePage = undefined;
    paper.hidden = true;
    hideInteractions();
  }

  async function select(step, nextSide, bookmark) {
    const id = ++selection;
    if (bookmark) queuedDirection = undefined;
    preparing = step !== navigation.step;
    if (preparing) {
      let preparedLanguage;
      do {
        preparedLanguage = language;
        await prepare(step);
        if (id !== selection) return;
      } while (preparedLanguage !== language);
      preparing = false;
    }
    side = nextSide;
    overview = false;
    moving = true;
    recenter();
    conceal();
    if (bookmark) navigation.jumpTo(step);
    else navigation.turn(step - navigation.step);
    updateControls();
  }

  function turn(direction) {
    if (preparing || moving) {
      queuedDirection = direction;
      return;
    }
    const { step, lastStep } = navigation;
    if (step + direction < 0 || step + direction > lastStep) return;
    if (pageOpen(step) && side !== direction) {
      select(step, direction, false);
    } else {
      const next = step + direction;
      select(next, direction > 0 ? -1 : 1, false);
    }
  }

  function jumpTo(step) {
    if (navigation.step !== step || side !== -1 || preparing) select(step, -1, true);
  }

  function settle() {
    if (preparing) return;
    moving = false;
    if (queuedDirection) {
      const direction = queuedDirection;
      queuedDirection = undefined;
      queueMicrotask(() => turn(direction));
    }
  }

  function prefetch(step) {
    for (const printed of prints.keys()) {
      if (Math.abs(printed - step) > 1) {
        prints.delete(printed);
        applyPrint(printed, null);
      }
    }
    prepare(step + 1);
  }

  async function show(area) {
    const { step } = navigation;
    if (area) paper.style.transform = `translate(${area.left}px, ${area.top}px) scale(${area.width / 384}, ${area.height / 512})`;
    if (relabeling) return;
    const key = `${step}:${side}:${language}`;
    if (visiblePage === key) return;
    visiblePage = key;
    if (usesOriginalMobileSpread(step)) {
      prefetch(step);
      return;
    }
    const request = ++renderId;
    try {
      loaded ??= loadReading();
      const { mobilePage } = await loaded;
      if (request !== renderId) return;
      const focused = paper.contains(document.activeElement) ? document.activeElement : null;
      const { markup, theme } = mobilePage(step, side);
      paper.dataset.tema = theme;
      paper.dataset.lado = side;
      paper.innerHTML = markup;
      paper.querySelector('h2').id = 'titulo-pagina-movil';
      paper.setAttribute('aria-labelledby', 'titulo-pagina-movil');
      paper.hidden = false;
      prefetch(step);
      if (focused?.isConnected) focused.focus({ preventScroll: true });
    } catch (error) {
      loaded = undefined;
      if (request !== renderId) return;
      visiblePage = undefined;
      console.error(error);
      document.getElementById('aviso').textContent = tr('No se pudo cargar el texto de la página.', 'The page text could not load.');
    }
  }

  return {
    get side() { return side; },
    get overview() { return overview; },
    stage,
    settle,
    show,
    prefetch,
    async relabel() {
      const nextLanguage = document.documentElement.lang;
      if (language === nextLanguage) return;
      language = nextLanguage;
      relabeling = true;
      renderId++;
      prints.clear();
      await prepare(navigation.step);
      if (language !== nextLanguage) return;
      relabeling = false;
      visiblePage = undefined;
    },
    turn,
    jumpTo,
    updateControls,
    enter() {
      language = document.documentElement.lang;
      side = -1;
      overview = false;
      updateControls();
      prepare(navigation.step);
    },
    leave() {
      selection++;
      preparing = moving = relabeling = false;
      overview = false;
      queuedDirection = undefined;
      prints.clear();
      conceal();
    },
    dispose() {
      this.leave();
      stage.remove();
      tabs.remove();
      status.remove();
    },
  };
}
