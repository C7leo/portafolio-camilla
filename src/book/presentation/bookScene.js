import * as THREE from 'three';
import '@fontsource/instrument-sans/latin-400.css';
import { drawPaperFibers } from '../../portfolio/presentation/canvasArtwork.ts';
import { drawBackCover, drawCover, frontCoverColor, prepareFrontCover } from '../../portfolio/presentation/frontCover.ts';
import { connectLighting } from '../../desk/presentation/lighting.ts';
import { createMousepad } from '../../desk/presentation/mousepad.js';
import { bookmarkOuterEdge, createBookmarks } from './bookmarks.js';
import { createDeskAccessories } from '../../desk/presentation/deskAccessories.js';
import { createDeskTools } from '../../desk/presentation/deskTools.js';
import { toggleLanguage, tr } from '../../shared/presentation/language.ts';
import { leafTarget, spread, spansMobileGutter, usesOriginalMobileSpread } from '../domain/spreadOrder.js';
import { createBookNavigation } from '../application/navigation.js';
import { createSurfaceTextures } from '../../shared/infrastructure/surfaceTextures.js';
import { surfaceDirectory } from '../../shared/infrastructure/surfacePaths';
import { createMobileBook } from './mobileBook.js';
import { createMobileCamera } from './mobileCamera.js';
import { mobilePixelRatio, mobileViewport } from '../../shared/presentation/mobileViewport';


const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.setAttribute('aria-hidden', 'true');
renderer.domElement.className = 'escena-libro';
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

let escenaLista = false;
const manager = new THREE.LoadingManager();
manager.onProgress = () => invalidar();
const loader = new THREE.TextureLoader(manager);
const portadaLista = prepareFrontCover();
const { texture: textura, material } = createSurfaceTextures(loader, (ruta, mapa) => {
  // Retira la textura fallida para que no oscurezca el libro.
  scene.traverse(o => ['map', 'normalMap', 'roughnessMap'].forEach(k => {
    if (o.material && o.material[k] === mapa) { o.material[k] = null; o.material.needsUpdate = true; }
  }));
  document.getElementById('aviso').textContent = 'No se pudo cargar ' + ruta + '.';
});
const granoCubierta = textura(surfaceDirectory.leather, 'NormalGL', .4);
const grano = textura(surfaceDirectory.paper, 'NormalGL');
const rugosidadPapel = textura(surfaceDirectory.paper, 'Roughness');
// Compensa la luz cálida en las superficies blancas.
const blancoPapel = new THREE.Color().setRGB(1, 1.27, 1.72);

function crear(w, h, dibujar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  dibujar(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const texturasDeIdioma = new Map();
function crearTexto(w, h, dibujar, localizar = true) {
  const pintar = g => {
    g.clearRect(0, 0, w, h);
    g.save();
    dibujar(g);
    g.restore();
  };
  const textura = crear(w, h, pintar);
  if (localizar) texturasDeIdioma.set(textura.source, pintar);
  return textura;
}
const paginas = new Map();
const anchoPaginaDoble = 1536;
const altoPagina = 1024;

const prepareHandwriting = () => import('../../portfolio/presentation/handwriting').then(module => module.prepareHandwriting());

function crearPagina(paso, cargar, invertir = true) {
  let dibujar = g => {
    g.fillStyle = '#fffdf8';
    g.fillRect(0, 0, anchoPaginaDoble, altoPagina);
    g.fillStyle = '#eee9df';
    for (const x of [90, 858]) {
      for (const [y, width] of [[222, 435], [380, 545], [445, 510], [510, 375]]) {
        g.beginPath();
        g.roundRect(x, y, width, 23, 10);
        g.fill();
      }
    }
  };
  const izquierda = crearTexto(anchoPaginaDoble, altoPagina, g => dibujar(g), false);
  const derecha = izquierda.clone();
  izquierda.repeat.x = invertir ? -.5 : .5;
  izquierda.offset.x = invertir ? .5 : 0;
  derecha.repeat.x = .5;
  derecha.offset.x = .5;
  paginas.set(paso, {
    texturas: [izquierda, derecha],
    cargar: async () => {
      try {
        const [arte] = await Promise.all([cargar(), prepareHandwriting()]);
        paginas.get(paso).arte = arte;
        dibujar = g => {
          g.clearRect(0, 0, anchoPaginaDoble, altoPagina);
          g.save();
          arte(g);
          g.restore();
        };
        texturasDeIdioma.set(izquierda.source, dibujar);
        dibujar(izquierda.source.data.getContext('2d'));
        izquierda.needsUpdate = derecha.needsUpdate = true;
      } catch (error) {
        paginas.get(paso).lista = undefined;
        console.error(error);
        document.getElementById('aviso').textContent = tr('No se pudo cargar esta p?gina.', 'This page could not load.');
      }
      invalidar();
    },
  });
  return [izquierda, derecha];
}

const [introduccionIzquierda, introduccionDerecha] = crearPagina(spread.introduction, async () =>
  (await import('../../portfolio/presentation/introductionSpread')).drawIntroductionSpread, false);
const [aboutIzquierda, aboutDerecha] = crearPagina(spread.about, async () => {
  const pagina = await import('../../portfolio/presentation/editorial');
  await pagina.prepareArtwork();
  return pagina.drawAboutSpread;
});
const [serviciosIzquierda, serviciosDerecha] = crearPagina(spread.services, async () => {
  const pagina = await import('../../portfolio/presentation/servicesSpread');
  await pagina.prepareServices();
  return pagina.drawServicesSpread;
});
const [projectsIzquierda, projectsDerecha] = crearPagina(spread.projects, async () => {
  const pagina = await import('../../portfolio/presentation/projectsSpread');
  await pagina.prepareProjects();
  enlacesProyectos = pagina.projectLinks.map(link => crearEnlace(link, 'enlace-proyecto'));
  actualizarIdioma();
  return pagina.drawProjectsSpread;
});
const [experienciaIzquierda, experienciaDerecha] = crearPagina(spread.experience, async () => {
  const [pagina, { createExperiencePins }] = await Promise.all([
    import('../../portfolio/presentation/experienceSpread'),
    import('../../portfolio/presentation/experiencePins'),
  ]);
  await pagina.prepareExperience();
  pinesExperiencia = createExperiencePins({ book: libro, leaves: hojas, loader, createTexture: crear, pageAngle: anguloHoja, camera });
  return pagina.drawExperienceSpread;
});
const [contactoIzquierda, contactoDerecha] = crearPagina(spread.contact, async () => {
  const [pagina, { connectContactForm }, { contactEndpoint, sendContactMessage }] = await Promise.all([
    import('../../contact/presentation/contactSpread'),
    import('../../contact/presentation/contactForm'),
    import('../../contact/infrastructure/formspree'),
  ]);
  await pagina.prepareContact();
  copiaContacto = { form: pagina.formCopy, cv: pagina.cvCopy };
  enlacesContacto = pagina.contactLinks.map(link => crearEnlace(link, 'enlace-contacto'));
  actualizarEstadoFormulario = connectContactForm(formularioContacto, contactEndpoint, sendContactMessage);
  actualizarIdioma();
  return pagina.drawContactSpread;
});

const acabadoCubierta = {
  color: blancoPapel,
  normalMap: granoCubierta,
  normalScale: new THREE.Vector2(1.43, 1.43),
  roughness: .91,
  transparent: true,
};
const cantoCubierta = new THREE.MeshStandardMaterial({
  ...acabadoCubierta,
  color: blancoPapel.clone().multiply(new THREE.Color(frontCoverColor)),
  transparent: false,
});
function tapaRedonda() {
  const f = new THREE.Shape();
  f.moveTo(-1.56, -2.1); f.lineTo(1.34, -2.1);
  f.quadraticCurveTo(1.56, -2.1, 1.56, -1.88); f.lineTo(1.56, 1.88);
  f.quadraticCurveTo(1.56, 2.1, 1.34, 2.1); f.lineTo(-1.56, 2.1);
  return new THREE.ExtrudeGeometry(f, { depth: 0.12, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -0.06, 0);
}
// recorte que redondea las esquinas exteriores de cada hoja
const RADIO = 0.18; // súbelo para esquinas más redondas
const recorte = new THREE.CanvasTexture((() => {
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 768, 1024);
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-100, 0, 868, 1024, RADIO * 256); g.fill();
  return c;
})());
const recorteIzq = recorte.clone();
recorteIzq.repeat.x = -1; recorteIzq.offset.x = 1;
function bloqueRedondo(alto) {
  const f = new THREE.Shape(), r = RADIO;
  f.moveTo(-1.5, -2); f.lineTo(1.5 - r, -2);
  f.quadraticCurveTo(1.5, -2, 1.5, -2 + r); f.lineTo(1.5, 2 - r);
  f.quadraticCurveTo(1.5, 2, 1.5 - r, 2); f.lineTo(-1.5, 2);
  return new THREE.ExtrudeGeometry(f, { depth: alto, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, -alto / 2, 0);
}
const papel = (mapa, lado = THREE.FrontSide, alfa = recorte) => new THREE.MeshStandardMaterial({
  map: mapa, color: blancoPapel, normalMap: grano, normalScale: new THREE.Vector2(1.15, 1.15),
  roughnessMap: rugosidadPapel, roughness: 0.95, side: lado, alphaMap: alfa, alphaTest: 0.5
});
function malla(geo, mat, x, y, padre = scene) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, 0);
  m.castShadow = m.receiveShadow = true;
  padre.add(m);
  return m;
}
const plano = (w, h) => new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2);

// Mesa fija
const marmol = material(surfaceDirectory.marble, 2);
marmol.color.copy(blancoPapel).multiplyScalar(0.94);
const suelo = malla(plano(1, 1), marmol, 0, -0.08);
suelo.castShadow = false;
let mousepad;
let teclado;
let taza;
let deskTools;
let cargaAccesorios;
const accesorios = [];
function cargarAccesorios() {
  cargaAccesorios ??= Promise.all([
    createMousepad(suelo.position.y),
    createDeskAccessories(suelo.position.y),
    createDeskTools(suelo.position.y, bookmarkOuterEdge),
  ]).then(([pad, decoracion, herramientas]) => {
    mousepad = pad;
    ({ teclado, taza } = decoracion);
    deskTools = herramientas;
    accesorios.push(...[mousepad?.group, teclado?.group, taza?.group, ...deskTools.groups].filter(Boolean));
    for (const grupo of accesorios) {
      grupo.visible = !mobileViewport.matches;
      scene.add(grupo);
    }
  });
  return cargaAccesorios;
}

await Promise.all([portadaLista, mobileViewport.matches ? undefined : cargarAccesorios()]);
const densidadCubierta = mobileViewport.matches && mobilePixelRatio() >= 2 ? 1.25 : 1;
const portada = crearTexto(768 * densidadCubierta, 1024 * densidadCubierta, g => drawCover(g, densidadCubierta));

const libro = new THREE.Group();
scene.add(libro);
// El conjunto de la contratapa conserva su pivote original sobre el lomo.
const atras = new THREE.Group();
libro.add(atras);
malla(tapaRedonda(), cantoCubierta, 1.56, 0, atras);
const canto = new THREE.MeshStandardMaterial({ color: blancoPapel, roughness: 1 });
malla(bloqueRedondo(0.25), canto, 1.5, 0.185, atras);
for (let i = 1; i < 8; i++) // líneas del canto
  malla(bloqueRedondo(0.004).scale(1.001, 1, 1.001), new THREE.MeshStandardMaterial({ color: blancoPapel.clone().multiplyScalar(.76) }), 1.5, 0.06 + i * 0.031, atras);
const guardaContacto = malla(plano(3, 4), papel(contactoDerecha), 1.5, 0.312, atras);
for (const pieza of atras.children) pieza.position.y -= 0.2;
atras.position.y = 0.2;
const contraportada = crear(768 * densidadCubierta, 1024 * densidadCubierta, g => drawBackCover(g, densidadCubierta));
malla(plano(3.04, 4.1).rotateZ(Math.PI), new THREE.MeshStandardMaterial({
  ...acabadoCubierta, map: contraportada,
}), 1.54, -0.262, atras).castShadow = false;

let dibujarPostit = false;
const postit = crearTexto(768, 768, g => {
  if (!dibujarPostit) return;
  const tono = g.createLinearGradient(0, 50, 0, 744);
  tono.addColorStop(0, '#dddddd');
  tono.addColorStop(.22, '#f7f7f7');
  tono.addColorStop(.78, '#ffffff');
  tono.addColorStop(1, '#e3e3e3');
  g.fillStyle = tono;
  g.fillRect(24, 50, 720, 694);
  g.save();
  g.beginPath();
  g.rect(24, 50, 720, 694);
  g.clip();
  drawPaperFibers(g);
  g.restore();
  g.fillStyle = '#ffffffa8';
  g.fillRect(264, 14, 240, 82);
  g.fillStyle = '#412736';
  g.textAlign = 'center';
  const letra = '"Segoe Print", "Comic Sans MS", cursive';
  g.font = 'bold 115px ' + letra;
  g.fillText(tr('¡Gracias!', 'Thank you!'), 384, 285, 640);
  g.font = '65px ' + letra;
  g.fillText(tr('No olvides', "Don't forget"), 384, 426, 640);
  g.fillText(tr('contactarme', 'to get in touch'), 384, 530, 640);
});

const geoPostit = new THREE.PlaneGeometry(2.3, 2.3, 30, 30).rotateX(-Math.PI / 2).rotateZ(Math.PI);
const verticesPostit = geoPostit.attributes.position;
for (let i = 0; i < verticesPostit.count; i++) {
  const x = verticesPostit.getX(i) / 1.15;
  const levante = Math.max(0, (verticesPostit.getZ(i) / 1.15 + .4) / 1.4);
  verticesPostit.setY(i, -levante * levante * (.12 + .22 * x * x));
}
geoPostit.rotateY(.07).computeVertexNormals();

const sombraPostit = crear(512, 512, g => {
  g.filter = 'blur(18px)';
  g.fillStyle = '#39243578';
  g.fillRect(46, 70, 420, 400);
});
const sombraNota = malla(plano(2.55, 2.55).rotateZ(Math.PI).rotateY(.07), new THREE.MeshBasicMaterial({
  map: sombraPostit, transparent: true, depthWrite: false,
}), 1.54, -.270, atras);
sombraNota.position.z = .13;
sombraNota.castShadow = false;
malla(geoPostit, new THREE.MeshStandardMaterial({
  map: postit, color: blancoPapel, normalMap: grano, normalScale: new THREE.Vector2(1.85, 1.85),
  roughness: .98, transparent: true, alphaTest: .1,
}), 1.54, -.278, atras).name = 'Post-it de la contraportada';

function prepararPostit() {
  if (dibujarPostit) return;
  prepareHandwriting().then(() => {
    if (dibujarPostit) return;
    dibujarPostit = true;
    texturasDeIdioma.get(postit.source)(postit.source.data.getContext('2d'));
    postit.needsUpdate = true;
    invalidar();
  });
}


const lomo = malla(new THREE.CylinderGeometry(0.23, 0.23, 4.2, 32).rotateX(Math.PI / 2), cantoCubierta, 0, 0.2, libro);
lomo.scale.x = 0.4;

// Tapa delantera con título y guarda
const tapa = new THREE.Group();
libro.add(tapa);
malla(tapaRedonda(), cantoCubierta, 1.56, 0, tapa);
malla(plano(3.04, 4.1), new THREE.MeshStandardMaterial({
  ...acabadoCubierta, map: portada,
}), 1.54, 0.062, tapa).castShadow = false;
const guarda = malla(plano(3, 4).rotateZ(Math.PI), papel(introduccionIzquierda, THREE.FrontSide, recorteIzq), 1.5, -0.062, tapa);
// bloque de hojas del lado izquierdo: crece al abrir el libro
const bloqueIzq = malla(bloqueRedondo(0.25), canto, 1.5, -0.06, tapa);

// Hojas: cada una tiene dos caras
const caras = [
  [introduccionDerecha, aboutIzquierda],
  [aboutDerecha, serviciosIzquierda],
  [serviciosDerecha, projectsIzquierda],
  [projectsDerecha, experienciaIzquierda],
  [experienciaDerecha, contactoIzquierda],
];
const n = caras.length;
const hojas = [];
for (const [frente, dorso] of caras) {
  const geo = plano(3, 4);
  geo.copy(new THREE.PlaneGeometry(3, 4, 30, 1)).rotateX(-Math.PI / 2).translate(1.5, 0, 0);
  const grupo = new THREE.Group();
  libro.add(grupo);
  malla(geo, papel(frente), 0, 0, grupo);
  malla(geo, papel(dorso, THREE.BackSide), 0, 0, grupo);
  hojas.push({ geo, grupo, base: geo.attributes.position.array.slice(), t: 0 });
}

const centroCerrado = new THREE.Box3().setFromObject(libro, true).getCenter(new THREE.Vector3()).x;
const superficies = new Map();
libro.traverse(objeto => {
  if (objeto.material?.map) superficies.set(objeto.material.map, objeto);
});
const marcadores = createBookmarks(libro, hojas, crearTexto, anguloHoja);
let pinesExperiencia;
let enlacesProyectos = [];
let enlacesContacto = [];
let copiaContacto;
let actualizarEstadoFormulario;
let libroMovil;
let vistaMovil = false;
const formularioContacto = document.getElementById('formulario-contacto');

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

const botonIdioma = document.getElementById('idioma');
function actualizarIdioma() {
  document.documentElement.lang = tr('es', 'en');
  document.title = tr('Camilla Espinoza — Portafolio personal', 'Camilla Espinoza — Personal portfolio');
  botonIdioma.textContent = tr('EN', 'ES');
  botonIdioma.setAttribute('aria-label', tr('Cambiar a inglés', 'Switch to Spanish'));
  document.querySelector('nav').setAttribute('aria-label', tr('Páginas del libro', 'Book pages'));
  document.querySelector('[data-direccion="-1"]').setAttribute('aria-label', tr('Página anterior', 'Previous page'));
  document.querySelector('[data-direccion="1"]').setAttribute('aria-label', tr('Página siguiente', 'Next page'));
  const opcionesLuz = document.getElementById('opciones-luz');
  opcionesLuz.setAttribute('aria-label', tr('Modos de iluminación', 'Lighting modes'));
  for (const [modo, nombre] of [['dia', tr('Día', 'Day')], ['tarde', tr('Tarde', 'Afternoon')], ['noche', tr('Noche', 'Night')]]) {
    opcionesLuz.querySelector(`[data-modo="${modo}"]`).textContent = nombre;
  }
  const modoActivo = opcionesLuz.querySelector('[aria-pressed="true"]').textContent;
  document.getElementById('ambiente').setAttribute('aria-label', tr('Iluminación del escritorio. ', 'Desk lighting. ') + modoActivo);
  if (copiaContacto) {
    const { form } = copiaContacto;
    formularioContacto.setAttribute('aria-label', tr(...form.heading));
    for (const campo of ['name', 'email', 'message']) {
      formularioContacto.querySelector(`[name="${campo}"]`).labels[0].textContent = tr(...form[campo]);
    }
    formularioContacto.querySelector('button').textContent = tr(...form.submit);
    actualizarEstadoFormulario();
  }
  for (const { name, anchor } of enlacesProyectos) {
    anchor.setAttribute('aria-label', tr(`Ver ${name} en GitHub (pestaña nueva)`, `View ${name} on GitHub (new tab)`));
  }
  for (const { name, download, anchor } of enlacesContacto) {
    anchor.setAttribute('aria-label', download ? tr(...copiaContacto.cv) : tr(`Abrir ${name} (pestaña nueva)`, `Open ${name} (new tab)`));
  }
  if (vistaMovil) {
    libroMovil.updateControls();
    libroMovil.relabel();
  }
}
botonIdioma.addEventListener('click', event => {
  event.stopPropagation();
  toggleLanguage();
  for (const [source, pintar] of texturasDeIdioma) pintar(source.data.getContext('2d'));
  libro.traverse(objeto => {
    const mapa = objeto.material?.map;
    if (mapa && texturasDeIdioma.has(mapa.source)) mapa.needsUpdate = true;
  });
  actualizarIdioma();
  invalidar();
});
actualizarIdioma();
const puntoEnlace = new THREE.Vector3();
let enlacesColocados = false;

function ocultarInteracciones() {
  for (const { anchor } of [...enlacesProyectos, ...enlacesContacto]) anchor.hidden = true;
  formularioContacto.hidden = true;
  enlacesColocados = false;
}

function proyectarArea(area, ancho, alto, superficie, centroX = 0) {
  const proyectar = (x, y) => {
    puntoEnlace.set(3 * (2 * x / ancho - 1) - centroX, 0, 4 * y / alto - 2);
    superficie.localToWorld(puntoEnlace).project(camera);
    return { x: (1 + puntoEnlace.x) * innerWidth / 2, y: (1 - puntoEnlace.y) * innerHeight / 2 };
  };
  const a = proyectar(area.x, area.y);
  const b = proyectar(area.x + area.width, area.y + area.height);
  return { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y };
}

function colocarEnlace(enlace, area) {
  for (const [propiedad, valor] of Object.entries(area)) enlace.anchor.style[propiedad] = `${valor}px`;
  enlace.anchor.hidden = false;
}

function colocarEnlacesProyectos(lado = 0) {
  for (const enlace of enlacesProyectos) {
    const izquierda = enlace.x < anchoPaginaDoble / 2;
    if (lado && izquierda !== (lado < 0)) continue;
    const hoja = hojas[spread.projects - (izquierda ? 2 : 1)].grupo;
    const area = proyectarArea(enlace, anchoPaginaDoble, altoPagina, hoja);
    if (lado) {
      const width = Math.max(area.width, 44);
      const height = Math.max(area.height, 44);
      area.left = THREE.MathUtils.clamp(area.left - (width - area.width) / 2, 0, innerWidth - width);
      area.top -= (height - area.height) / 2;
      area.width = width;
      area.height = height;
    }
    colocarEnlace(enlace, area);
  }
  enlacesColocados = true;
}

function colocarContacto(lado = 0) {
  if (lado <= 0) {
    for (const enlace of enlacesContacto) {
      colocarEnlace(enlace, proyectarArea(enlace, anchoPaginaDoble, altoPagina, hojas[n - 1].grupo));
    }
  }
  if (lado >= 0) {
    const mitad = anchoPaginaDoble / 2;
    const area = proyectarArea({ x: mitad, y: 0, width: mitad, height: altoPagina }, anchoPaginaDoble, altoPagina, guardaContacto, 1.5);
    formularioContacto.style.left = `${area.left}px`;
    formularioContacto.style.top = `${area.top}px`;
    formularioContacto.style.transform = `scale(${area.width / mitad}, ${area.height / altoPagina})`;
    formularioContacto.hidden = false;
  }
  enlacesColocados = true;
}
function anguloHoja(t, distancia) {
  return t * Math.PI - Math.sin(t * Math.PI) * distancia * 0.6;
}

function curvar(h, i) {
  const p = h.geo.attributes.position;
  for (let v = 0; v < p.count; v++) {
    const d = h.base[v * 3] / 3;
    const a = anguloHoja(h.t, d);
    p.setXY(v, Math.cos(a) * d * 3, Math.sin(a) * d * 3);
  }
  p.needsUpdate = true;
  h.geo.computeVertexNormals();
  h.geo.computeBoundingSphere();
  h.grupo.position.y = THREE.MathUtils.lerp(0.315 + (n - i) * 0.004, 0.315 + i * 0.004, h.t);
}

const ambiente = new THREE.HemisphereLight(0xfff4e5, 0x2a201a, 1.2);
scene.add(ambiente);
const luz = new THREE.DirectionalLight(0xffd9a8, 2.05);
luz.position.set(-4.5, 8.5, -3.5);
luz.castShadow = true;
luz.shadow.autoUpdate = false;
luz.shadow.needsUpdate = true;
luz.shadow.mapSize.setScalar(innerWidth < 768 ? 1024 : 2048);
luz.shadow.normalBias = 0.02;
scene.add(luz);
const foco = new THREE.SpotLight(0xffd083, 0, 0, 0.65, 0.72, 2);
foco.position.set(-2.2, 8.4, -1.8);
foco.target.position.set(0, 0, 0);
foco.shadow.mapSize.set(1024, 1024);
foco.shadow.camera.far = 18;
foco.shadow.normalBias = 0.025;
// Keep both lights and shadow maps in the same shader layout in every theme.
foco.castShadow = true;
foco.shadow.autoUpdate = false;
foco.shadow.needsUpdate = true;
scene.add(foco, foco.target);
const iluminacion = connectLighting(ambiente, luz, foco, solicitarCuadro);

let abierto = 0;
const flechas = document.querySelectorAll('.flecha-libro');
const navegacion = createBookNavigation(n, ({ changed, canGoBack, canGoForward }) => {
  if (changed) {
    ocultarInteracciones();
    const pagina = paginas.get(navegacion.step);
    if (pagina && !vistaMovil) pagina.lista ??= pagina.cargar();
    if (navegacion.step === navegacion.lastStep) prepararPostit();
    invalidar();
  }
  for (const flecha of flechas) {
    flecha.disabled = Number(flecha.dataset.direccion) < 0 ? !canGoBack : !canGoForward;
  }
  if (vistaMovil) invalidar();
});
const avanzar = direccion => vistaMovil ? libroMovil.turn(direccion) : navegacion.turn(direccion);
for (const flecha of flechas) {
  flecha.addEventListener('click', e => {
    e.stopPropagation();
    avanzar(Number(flecha.dataset.direccion));
  });
}
let cierre = 0;
renderer.domElement.addEventListener('click', e => {
  const destino = marcadores.stickerEn(e, camera, renderer.domElement);
  if (vistaMovil) {
    if (destino) libroMovil.jumpTo(destino);
    else if (navegacion.step === 0) avanzar(1);
    else if (navegacion.step === navegacion.lastStep) avanzar(-1);
    return;
  }
  if (destino) {
    navegacion.jumpTo(destino);
  } else {
    avanzar(e.clientX > innerWidth / 2 ? 1 : -1);
  }
});
addEventListener('keydown', e => {
  if (e.key === 'ArrowRight') avanzar(1);
  if (e.key === 'ArrowLeft') avanzar(-1);
});

const camaraMovil = createMobileCamera();
let escalaCerradaMovil;
let escalaAbiertaMovil;
let centroVerticalMovil;
let amplitudMovil = 0;
let solapeMovil = 0;

function aplicarImpresion(paso, canvas, pintar) {
  const pagina = paginas.get(paso);
  if (pagina.impresion) {
    texturasDeIdioma.delete(pagina.impresion[0].source);
    pagina.impresion.forEach(mapa => mapa.dispose());
  }
  pagina.impresion = undefined;
  if (canvas) {
    const base = new THREE.CanvasTexture(canvas);
    base.colorSpace = THREE.SRGBColorSpace;
    base.anisotropy = 8;
    if (pintar) texturasDeIdioma.set(base.source, pintar);
    pagina.impresion = pagina.texturas.map((original, indice) => {
      const mapa = indice === 0 ? base : base.clone();
      mapa.repeat.copy(original.repeat);
      mapa.offset.copy(original.offset);
      return mapa;
    });
  } else if (canvas === undefined) {
    pagina.lista ??= pagina.cargar();
  }
  pagina.texturas.forEach((original, indice) => {
    superficies.get(original).material.map = vistaMovil && pagina.impresion ? pagina.impresion[indice] : original;
  });
  invalidar();
}

async function prepararOriginalMovil(paso) {
  const pagina = paginas.get(paso);
  pagina.lista ??= pagina.cargar();
  await pagina.lista;
  if (!vistaMovil || !pagina.arte || pagina.impresion) return;

  const densidad = mobilePixelRatio() >= 2 ? 1.25 : 1;
  const canvas = document.createElement('canvas');
  canvas.width = anchoPaginaDoble * densidad;
  canvas.height = altoPagina * densidad;
  const pintar = g => {
    g.save();
    g.scale(densidad, densidad);
    pagina.arte(g, densidad);
    g.restore();
  };
  pintar(canvas.getContext('2d'));
  aplicarImpresion(paso, canvas, pintar);
}

function cambiarEncuadre() {
  if (vistaMovil === mobileViewport.matches) return;
  ocultarInteracciones();
  vistaMovil = mobileViewport.matches;
  if (vistaMovil) {
    libroMovil ??= createMobileBook(navegacion, {
      applyPrint: aplicarImpresion,
      prepareOriginal: prepararOriginalMovil,
      hideInteractions: ocultarInteracciones,
      invalidate: invalidar,
    });
    amplitudMovil = 0;
    solapeMovil = Number(spansMobileGutter(navegacion.step));
    libroMovil.enter();
    camaraMovil.reset(navegacion.step, libroMovil.side);
  } else {
    libroMovil.leave();
    for (const [paso, pagina] of paginas) {
      if (pagina.impresion) aplicarImpresion(paso, null);
    }
    const pagina = paginas.get(navegacion.step);
    if (pagina) pagina.lista ??= pagina.cargar();
  }
  accesorios.forEach(grupo => { grupo.visible = !vistaMovil; });
  luz.shadow.needsUpdate = true;
}

function encuadrarMovil(apertura, contraportada, lectura) {
  const campoVertical = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const abierto = apertura * (1 - contraportada);
  const avance = THREE.MathUtils.smoothstep(abierto, .04, 1);
  const aperturaMedia = Math.sin(Math.PI * abierto) ** 2 * .12;
  const amplitud = THREE.MathUtils.smoothstep(amplitudMovil, 0, 1);
  const solape = THREE.MathUtils.smoothstep(solapeMovil, 0, 1);
  const escalaPliego = Math.min(escalaAbiertaMovil, innerWidth * .94 / (bookmarkOuterEdge * 2));
  // Keep artwork that crosses the gutter in both page views while preserving its layout.
  const escalaCompartida = Math.min(escalaAbiertaMovil, innerWidth / 4.94);
  const escalaPagina = THREE.MathUtils.lerp(escalaAbiertaMovil, escalaCompartida, solape);
  const escalaLectura = THREE.MathUtils.lerp(escalaPagina, escalaPliego, amplitud);
  const escala = THREE.MathUtils.lerp(escalaCerradaMovil, escalaLectura, avance) * (1 - aperturaMedia - lectura.pullback);
  const superficie = THREE.MathUtils.lerp(.44, .33, avance);
  const focoPagina = THREE.MathUtils.lerp(1.5, .74, solape);
  const x = lectura.side * focoPagina * avance * (1 - amplitud);
  const z = (innerHeight / 2 - centroVerticalMovil) / escala;
  camera.position.set(x, superficie + innerHeight / (escala * campoVertical), z);
  camera.lookAt(x, 0, z);
}

function areaPaginaMovil(paso, lado) {
  const pagina = paginas.get(paso);
  const superficie = superficies.get(pagina.texturas[lado === -1 ? 0 : 1]);
  const { y } = superficie.getWorldPosition(puntoEnlace);
  camera.updateMatrixWorld();
  const esquina = (x, z) => {
    puntoEnlace.set(libro.position.x + x, y, z).project(camera);
    return { x: (1 + puntoEnlace.x) * innerWidth / 2, y: (1 - puntoEnlace.y) * innerHeight / 2 };
  };
  const inicio = esquina(lado === -1 ? -3 : 0, -2);
  const fin = esquina(lado === -1 ? 0 : 3, 2);
  return { left: inicio.x, top: inicio.y, width: fin.x - inicio.x, height: fin.y - inicio.y };
}

function ajustar() {
  cambiarEncuadre();
  ocultarInteracciones();
  renderer.setPixelRatio(vistaMovil ? mobilePixelRatio() : Math.min(devicePixelRatio, innerWidth < 768 ? 1.5 : 1.75));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  const campoVertical = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const altoVistaBase = 8.28 * campoVertical;
  // El encuadre depende de la ventana, no del estado del libro.
  const anchoEncuadre = 7.64;
  const altoEncuadre = 5.64;
  const altoVista = Math.max(altoVistaBase, altoEncuadre / .94, anchoEncuadre / (.94 * camera.aspect));
  camera.position.set(0, altoVista / campoVertical, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  let altoMesa = altoVista + 0.3;
  if (vistaMovil) {
    const espacio = libroMovil.stage.getBoundingClientRect();
    const altura = Math.max(espacio.height - 12, 120);
    escalaCerradaMovil = Math.min(innerWidth * .91 / 3.16, altura / 4.2);
    escalaAbiertaMovil = Math.min(innerWidth * .95 / 3, altura / 4.05);
    centroVerticalMovil = espacio.top + espacio.height / 2;
    const lectura = camaraMovil.update(navegacion.step, navegacion.lastStep, libroMovil.side, 0);
    encuadrarMovil(THREE.MathUtils.smoothstep(abierto, 0, 1), THREE.MathUtils.smoothstep(cierre, 0, 1), lectura);
    const escalaMinima = Math.min(escalaCerradaMovil, escalaAbiertaMovil, innerWidth * .94 / (bookmarkOuterEdge * 2)) * .85;
    altoMesa = (innerHeight + Math.abs(innerHeight - 2 * centroVerticalMovil)) / escalaMinima + .9;
  } else {
    mousepad?.fit(camera, campoVertical);
    ajustarDecoracion(campoVertical);
    if (deskTools) deskTools.fit(camera, centroCerrado);
    else if (!cargaAccesorios) cargarAccesorios().then(redimensionar);
  }
  const anchoMesa = (vistaMovil ? altoMesa : altoVista) * camera.aspect + 3.3;
  suelo.scale.set(anchoMesa, 1, altoMesa);

  // Cada mosaico conserva un tamaño cuadrado en el plano, incluso al redimensionarlo.
  const ladoMosaico = (altoVistaBase + 0.3) / 2;
  for (const mapa of [marmol.map, marmol.normalMap, marmol.roughnessMap]) {
    if (!mapa) continue;
    mapa.repeat.set(anchoMesa / ladoMosaico, altoMesa / ladoMosaico);
    mapa.offset.set((1 - mapa.repeat.x) / 2, (1 - mapa.repeat.y) / 2);
  }
}

function ajustarDecoracion(campoVertical) {
  const limitar = THREE.MathUtils.clamp;
  const escalaLibro = innerHeight / ((camera.position.y - 0.55) * campoVertical);
  const margenLateral = innerWidth / 2 - 3.12 * escalaLibro - 10;
  const margenSuperior = innerHeight / 2 - 2.1 * escalaLibro - 10;

  const tecladoPreferido = limitar(innerWidth * .70, 480, 1050);
  const cabeArriba = tecladoPreferido * .32 <= margenSuperior;
  const asomoPreferido = tecladoPreferido * .28;
  const asomoTeclado = cabeArriba ? asomoPreferido : limitar(margenLateral, 0, asomoPreferido);
  const anchoTeclado = limitar(asomoTeclado / .25, 480, tecladoPreferido);
  const asomo = Math.min(anchoTeclado * .28, asomoTeclado);
  teclado?.place(camera, campoVertical, asomo - anchoTeclado, -anchoTeclado * .18, anchoTeclado);

  const anchoPreferido = limitar(innerWidth * .23, 210, 310);
  // Debajo del recorte superior asoma cerca del 39 % de la imagen de la taza.
  const anchoTaza = Math.min(anchoPreferido, Math.max(145, (margenSuperior + 8) / .39));
  const bordeTaza = limitar(innerWidth * .015, 12, 24);
  taza?.place(camera, campoVertical, innerWidth - bordeTaza - anchoTaza, -anchoTaza * .49, anchoTaza);
}


const acercar = (actual, meta, dt) => actual + Math.sign(meta - actual) * Math.min(Math.abs(meta - actual), dt);
const movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
let cuadro = 0;
let ultimoCuadro;
function solicitarCuadro() {
  if (escenaLista && !cuadro) cuadro = requestAnimationFrame(dibujarEscena);
}

function invalidar() {
  if (!escenaLista) return;
  invalidarSombras();
  solicitarCuadro();
}

function invalidarSombras() {
  luz.shadow.needsUpdate = foco.shadow.needsUpdate = true;
}

function dibujarEscena(ahora) {
  cuadro = 0;
  const dt = movimientoReducido.matches ? 1 : Math.min(.05, (ahora - (ultimoCuadro ?? ahora - 16)) / 1000);
  ultimoCuadro = ahora;
  const { step: paso, viaBookmark: saltoMarcador, lastStep } = navegacion;
  const iluminando = iluminacion.update(ahora);
  const { blend } = iluminacion;
  if (!vistaMovil) {
    teclado?.update(blend);
    taza?.update(blend);
  }
  const aperturaAnterior = abierto;
  const cierreAnterior = cierre;
  // la tapa espera a que las hojas vuelvan antes de cerrarse
  if (paso > 0 || hojas.every(h => h.t === 0)) abierto = acercar(abierto, paso > 0 ? 1 : 0, dt);
  const s = THREE.MathUtils.smoothstep(abierto, 0, 1);
  // la contratapa espera a que la última hoja termine de pasar
  if (paso < lastStep || hojas.every(h => h.t === 1)) cierre = acercar(cierre, paso === lastStep ? 1 : 0, dt);
  const c = THREE.MathUtils.smoothstep(cierre, 0, 1);
  atras.rotation.z = c * Math.PI;
  tapa.rotation.z = s * Math.PI;
  tapa.position.y = 0.4 * (1 - s);
  bloqueIzq.visible = s > 0;
  bloqueIzq.scale.y = Math.max(s, 0.001);
  bloqueIzq.position.y = -0.06 - 0.125 * s;
  guarda.position.y = -0.062 - 0.25 * s;
  lomo.scale.set(0.4, 1 - 0.8 * s * (1 - c), 1);
  lomo.position.y = 0.2 * (1 - s * (1 - c));
  if (abierto !== aperturaAnterior || cierre !== cierreAnterior) invalidarSombras();
  hojas.forEach((h, i) => {
    // al cerrar, las hojas regresan una tras otra
    const meta = leafTarget(paso, i);
    const esperaCierre = paso === 0 && hojas[i + 1]?.t > 0.6;
    const esperaMarcador = saltoMarcador && (meta
      ? h.t === 0 && hojas[i - 1]?.t < 0.4
      : h.t === 1 && hojas[i + 1]?.t > 0.6);
    if (!esperaCierre && !esperaMarcador && cierre === 0 && (abierto === 1 || paso === 0)) h.t = acercar(h.t, meta, dt * 1.2);
    if (h.t !== h.curvatura) {
      curvar(h, i);
      h.curvatura = h.t;
      invalidarSombras();
    }
  });
  marcadores.update();
  libro.position.x = centroCerrado * (s + c - 1);
  pinesExperiencia?.update(s, c, blend);
  const terminado = abierto === Number(paso > 0) && cierre === Number(paso === lastStep)
    && hojas.every((hoja, indice) => hoja.t === leafTarget(paso, indice));
  let desplazando = false;
  if (vistaMovil) {
    const lectura = camaraMovil.update(paso, lastStep, libroMovil.side, dt);
    const amplitudObjetivo = Number(libroMovil.overview);
    const solapeObjetivo = Number(spansMobileGutter(paso));
    amplitudMovil = acercar(amplitudMovil, amplitudObjetivo, dt * 2.4);
    solapeMovil = acercar(solapeMovil, solapeObjetivo, dt * 2.4);
    desplazando = lectura.moving || amplitudMovil !== amplitudObjetivo || solapeMovil !== solapeObjetivo;
    encuadrarMovil(s, c, lectura);
    if (terminado && !desplazando) {
      libroMovil.settle();
      if (paginas.has(paso)) {
        libroMovil.show(usesOriginalMobileSpread(paso) ? undefined : areaPaginaMovil(paso, libroMovil.side));
      }
    }
  } else {
    deskTools?.update(s, c, blend);
  }
  renderer.render(scene, camera);
  if (vistaMovil && terminado && !desplazando && !enlacesColocados) {
    if (paso === spread.projects && enlacesProyectos.length) colocarEnlacesProyectos(libroMovil.side);
    if (paso === spread.contact && copiaContacto) colocarContacto(libroMovil.side);
  }
  if (!vistaMovil && !enlacesColocados && abierto === 1 && cierre === 0 && (paso === spread.projects || paso === spread.contact)) {
    const hojasEnPosicion = hojas.every((hoja, indice) => hoja.t === leafTarget(paso, indice));
    if (hojasEnPosicion && paso === spread.projects && enlacesProyectos.length) colocarEnlacesProyectos();
    if (hojasEnPosicion && paso === spread.contact && copiaContacto) colocarContacto();
  }
  if (!terminado || desplazando || iluminando) solicitarCuadro();
  else ultimoCuadro = undefined;
}

const redimensionar = () => {
  ajustar();
  invalidar();
};
addEventListener('resize', redimensionar);
mobileViewport.addEventListener('change', redimensionar);
ajustar();
await renderer.compileAsync(scene, camera);
document.querySelector('main').append(renderer.domElement);
escenaLista = true;
dibujarEscena(performance.now());
document.body.dataset.escena = 'lista';
document.querySelectorAll('[data-espera]').forEach(control => { control.inert = false; });
