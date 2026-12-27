import html2canvas from 'html2canvas';
import { mobilePage } from './mobilePages.js';

export { mobilePage };

export async function printSpread(step) {
  const spread = document.createElement('div');
  spread.className = 'impresion-movil';
  spread.setAttribute('aria-hidden', 'true');
  spread.inert = true;
  for (const side of [-1, 1]) {
    const { markup, theme } = mobilePage(step, side);
    const paper = document.createElement('article');
    paper.className = 'pagina-movil';
    paper.dataset.tema = theme;
    paper.dataset.lado = side;
    paper.innerHTML = markup;
    spread.append(paper);
  }
  document.body.append(spread);
  try {
    await Promise.all([
      document.fonts.ready,
      ...Array.from(spread.querySelectorAll('img'), img => img.decode().catch(() => {})),
    ]);
    return await html2canvas(spread, {
      scale: Math.min(2.5, Math.max(1.75, devicePixelRatio)),
      logging: false,
      backgroundColor: '#fffdf8',
      ignoreElements: element => element.parentElement === document.body && element !== spread,
    });
  } finally {
    spread.remove();
  }
}
