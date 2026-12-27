import { mobileViewport } from '../../shared/presentation/mobileViewport';

const aviso = document.getElementById('aviso');
const sombras = document.getElementById('sombras-escritorio');

const actualizarVista = () => document.body.toggleAttribute('data-libro-movil', mobileViewport.matches);
actualizarVista();
mobileViewport.addEventListener('change', actualizarVista);

async function iniciarLibro() {
  sombras.replaceWith(sombras.content);
  try {
    await import('./bookScene');
  } catch (error) {
    console.error(error);
    aviso.textContent = 'No se pudo abrir el libro interactivo.';
  }
}

requestAnimationFrame(() => requestAnimationFrame(iniciarLibro));
