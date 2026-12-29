import { mobileViewport } from '../shared/ui/mobileViewport';
import { connectLanguageControls } from './languageControls.js';
import { createContactControls } from './contactControls.js';
import { createReadingView } from './reading/readingView.js';

const sombras = document.getElementById('sombras-escritorio');
const language = connectLanguageControls();
const contact = createContactControls();
let scene;
const reading = createReadingView({
  language,
  contact,
  onOpen: () => scene?.pause(),
  onClose: () => scene?.resume(),
});

const actualizarVista = () => document.body.toggleAttribute('data-libro-movil', mobileViewport.matches);
actualizarVista();
mobileViewport.addEventListener('change', actualizarVista);

async function iniciarLibro() {
  sombras.replaceWith(sombras.content);
  try {
    const { mountPortfolio } = await import('./mountPortfolio.js');
    performance.mark('portfolio:scene-module');
    scene = await mountPortfolio({
      language, contact,
      isReading: () => reading.active,
      onUnavailable(reason, step) {
        if (reason === 'unavailable') scene = undefined;
        reading.setAvailable(false, reason);
        reading.show({ reason, step });
      },
      onRestored() { reading.setAvailable(true, 'restored'); },
    });
    if (!scene) return;
    habilitarControles();
    performance.mark('portfolio:interactive');
    reading.setAvailable(scene.available, scene.available ? undefined : 'lost');
  } catch (error) {
    console.warn('3D portfolio unavailable', error);
    reading.setAvailable(false, 'unavailable');
    reading.show({ reason: 'unavailable' });
  }
}

function habilitarControles() {
  document.body.dataset.escena = 'lista';
  document.querySelectorAll('[data-espera]').forEach(control => { control.inert = false; });
}

async function startAfterPreview() {
  const image = document.querySelector('.vista-previa img');
  let timeout;
  let frame;
  let expired = false;
  try {
    const painted = await Promise.race([
      image.decode().catch(() => {}).then(() => new Promise(resolve => {
        if (expired) return resolve(false);
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => resolve(true));
        });
      })),
      new Promise(resolve => {
        timeout = setTimeout(() => {
          expired = true;
          resolve(false);
        }, 1800);
      }),
    ]);
    if (painted) performance.mark('portfolio:preview-painted');
    else performance.mark('portfolio:preview-deadline');
  } finally {
    clearTimeout(timeout);
    if (frame !== undefined) cancelAnimationFrame(frame);
  }
  void iniciarLibro();
}

void startAfterPreview();
