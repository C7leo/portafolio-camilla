const aviso = document.getElementById('aviso');
const sombras = document.getElementById('sombras-escritorio');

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
