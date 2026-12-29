import { MathUtils } from 'three';
import { tr } from '../../shared/i18n/language';

export function createPageOverlays({ projection, pageWidth, pageHeight, projectSurface, contactLinksSurface, contactFormSurface, isReading }) {
  const formularioContacto = document.getElementById('formulario-contacto');
  let enlacesProyectos = [];
  let enlacesContacto = [];
  let copiaContacto;
  let enlacesColocados = false;

  function crearEnlace(link, clase) {
    const anchor = document.createElement('a');
    anchor.className = clase;
    anchor.href = link.url;
    if (link.download) anchor.download = 'CV_Camilla_Espinoza.pdf';
    else {
      anchor.target = '_blank';
      anchor.rel = 'noopener noreferrer';
    }
    anchor.hidden = true;
    anchor.addEventListener('click', e => e.stopPropagation());
    document.body.appendChild(anchor);
    return { ...link, anchor };
  }

  function relabel() {
    if (copiaContacto) {
      for (const { name, download, anchor } of enlacesContacto) {
        anchor.setAttribute('aria-label', download ? tr(...copiaContacto.cv) : tr(`Abrir ${name} (pestaña nueva)`, `Open ${name} (new tab)`));
      }
    }
    for (const { name, anchor } of enlacesProyectos) {
      anchor.setAttribute('aria-label', tr(`Ver ${name} en GitHub (pestaña nueva)`, `View ${name} on GitHub (new tab)`));
    }
  }

  function ocultarInteracciones() {
    for (const { anchor } of [...enlacesProyectos, ...enlacesContacto]) anchor.hidden = true;
    if (!isReading()) formularioContacto.hidden = true;
    enlacesColocados = false;
  }

  function colocarEnlace(enlace, area) {
    for (const [propiedad, valor] of Object.entries(area)) enlace.anchor.style[propiedad] = `${valor}px`;
    enlace.anchor.hidden = false;
  }

  function colocarEnlacesProyectos(lado = 0) {
    for (const enlace of enlacesProyectos) {
      const izquierda = enlace.x < pageWidth / 2;
      if (lado && izquierda !== (lado < 0)) continue;
      const hoja = projectSurface(izquierda);
      const area = projection.area(enlace, hoja);
      if (lado) {
        if (area.left >= innerWidth || area.left + area.width <= 0 || area.top >= innerHeight || area.top + area.height <= 0) {
          enlace.anchor.hidden = true;
          continue;
        }
        const width = Math.max(area.width, 44);
        const height = Math.max(area.height, 44);
        area.left = MathUtils.clamp(area.left - (width - area.width) / 2, 0, innerWidth - width);
        area.top -= (height - area.height) / 2;
        area.width = width;
        area.height = height;
      }
      colocarEnlace(enlace, area);
    }
    enlacesColocados = true;
  }

  function colocarContacto(lado = 0) {
    if (isReading()) return;
    if (lado <= 0) {
      for (const enlace of enlacesContacto) {
        colocarEnlace(enlace, projection.area(enlace, contactLinksSurface));
      }
    }
    if (lado >= 0) {
      const mitad = pageWidth / 2;
      const area = projection.area({ x: mitad, y: 0, width: mitad, height: pageHeight }, contactFormSurface, 1.5);
      formularioContacto.style.left = `${area.left}px`;
      formularioContacto.style.top = `${area.top}px`;
      formularioContacto.style.transform = `scale(${area.width / mitad}, ${area.height / pageHeight})`;
      formularioContacto.hidden = false;
    }
    enlacesColocados = true;
  }
  return {
    relabel,
    hide: ocultarInteracciones,
    showProjects: colocarEnlacesProyectos,
    showContact: colocarContacto,
    get placed() { return enlacesColocados; },
    get hasProjects() { return enlacesProyectos.length > 0; },
    get hasContact() { return Boolean(copiaContacto); },
    setProjects(links) {
      enlacesProyectos = links.map(link => crearEnlace(link, 'enlace-proyecto'));
    },
    dispose() {
      ocultarInteracciones();
      for (const { anchor } of [...enlacesProyectos, ...enlacesContacto]) anchor.remove();
    },
    setContact({ links, cv }) {
      copiaContacto = { cv };
      enlacesContacto = links.map(link => crearEnlace(link, 'enlace-contacto'));
    },
  };
}
