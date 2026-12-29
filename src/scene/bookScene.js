import * as THREE from 'three';
import '@fontsource/instrument-sans/latin-400.css';
import { createSceneLighting } from './desk/lighting.ts';
import { createDesk } from './desk/desk.js';
import { createBookMesh } from './book/bookMesh.js';
import { createPageTextures, anchoPaginaDoble, altoPagina } from './book/pageTextures.js';
import { createFrameLoop } from './render/frameLoop.js';
import { disposeResources } from './render/disposeResources.js';
import { bookmarkOuterEdge } from './book/bookmarks.js';
import { tr } from '../shared/i18n/language.ts';
import { connectNavigationControls } from '../book/presentation/navigationControls.js';
import { createPageOverlays } from '../book/presentation/pageOverlays.js';
import { createPageProjection } from './camera/pageProjection.js';
import { spread, spansMobileGutter, usesOriginalMobileSpread } from '../book/domain/spreadOrder.js';
import { createBookNavigation } from '../book/application/navigation.js';
import { createBookMotion } from '../book/application/motion.js';
import { createSurfaceTextures } from '../shared/infrastructure/surfaceTextures.js';
import { surfaceDirectory } from '../shared/infrastructure/surfacePaths';
import { createMobileBook } from '../book/presentation/mobileBook.js';
import { createBookFraming } from './camera/bookFraming.js';
import { connectMobileGestures } from '../book/presentation/mobileGestures.js';
import { mobilePixelRatio, mobileViewport } from '../shared/ui/mobileViewport';

export async function mountBookScene(options) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  performance.mark('portfolio:webgl');
  const scene = new THREE.Scene();
  const controller = new AbortController();
  const { signal } = controller;
  const extraTextures = new Set();
  const release = [];
  function dispose() {
    if (signal.aborted) return;
    controller.abort();
    for (const cleanup of release) cleanup();
    disposeResources(scene, extraTextures);
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  try {
    return await initializeBookScene({ ...options, renderer, scene, signal, dispose, release, extraTextures });
  } catch (error) {
    dispose();
    throw error;
  }
}

async function initializeBookScene({
  renderer, scene, signal, dispose, release, extraTextures, isReading, onUnavailable, onRestored,
  subscribeLanguage, prepareContact, connectTheme, cover, coverAssets, drawPaperFibers, bookmarks, sections, loadReading, prepareHandwriting,
}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  renderer.domElement.className = 'escena-libro';
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);

  const cuadros = createFrameLoop((now, dt) => {
    try {
      return dibujarEscena(now, dt);
    } catch (error) {
      console.warn('3D portfolio rendering interrupted', error);
      onUnavailable('unavailable', navegacion.step);
      dispose();
      return false;
    }
  });
  release.push(cuadros.pause);
  let restored = !renderer.getContext().isContextLost();
  let initialized = false;
  let pageCached = false;
  addEventListener('pagehide', event => {
    if (!event.persisted) dispose();
    else {
      pageCached = true;
      cuadros.pause();
    }
  }, { signal });
  let currentStep = () => 0;
  renderer.domElement.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    restored = false;
    cuadros.pause();
    onUnavailable('lost', currentStep());
  }, { signal });
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    restored = true;
    if (initialized) onRestored();
  }, { signal });
  const solicitarCuadro = cuadros.request;
  const manager = new THREE.LoadingManager();
  manager.onProgress = () => invalidar();
  const loader = new THREE.TextureLoader(manager);
  const portadaLista = coverAssets.then(error => { if (error) reportPageError(error); });
  const failedMaps = new Set();
  const stripFailedMaps = () => {
    scene.traverse(({ material }) => {
      for (const key of ['map', 'normalMap', 'roughnessMap']) {
        if (failedMaps.has(material?.[key])) {
          material[key] = null;
          material.needsUpdate = true;
        }
      }
    });
  };
  const { texture: textura, material } = createSurfaceTextures(loader, (_ruta, mapa) => {
    if (signal.aborted) return;
    // Retira la textura fallida para que no oscurezca el libro.
    extraTextures.add(mapa);
    failedMaps.add(mapa);
    stripFailedMaps();
    reportPageError();
  });
  const granoCubierta = textura(surfaceDirectory.leather, 'NormalGL', .4);
  const grano = textura(surfaceDirectory.paper, 'NormalGL');
  const rugosidadPapel = textura(surfaceDirectory.paper, 'Roughness');
  // Compensa la luz cálida en las superficies blancas.
  const blancoPapel = new THREE.Color().setRGB(1, 1.27, 1.72);

  const texturas = createPageTextures({
    prepareHandwriting, presentarSeccion, invalidar,
    surfaceFor: original => superficies.get(original),
    isMobile: () => vistaMovil,
    printDensity: () => mobilePixelRatio() >= 2 ? 1.25 : 1,
    reportPageError, signal,
  });
  release.push(() => {
    for (const texture of texturas.release()) extraTextures.add(texture);
  });
  const { pages: paginas, createTexture: crear, createTextTexture: crearTexto } = texturas;

  function reportPageError(error) {
    if (signal.aborted) return;
    if (error) console.warn('3D portfolio resource unavailable', error);
    document.getElementById('aviso').textContent = tr(
      'Algunos recursos visuales no se pudieron cargar. Puedes leer el cuaderno en HTML.',
      'Some visual resources could not load. You can read the book in HTML.',
    );
  }

  async function presentarSeccion({ draw, links, decorate, contact }) {
    if (links) {
      overlays.setProjects(links);
      overlays.relabel();
    }
    if (decorate) {
      try {
        pinesExperiencia = decorate({ book: libro, leaves: hojas, loader, createTexture: crear, pageAngle: anguloHoja, camera, signal });
      } catch (error) { reportPageError(error); }
    }
    if (contact) {
      await prepareContact();
      if (signal.aborted) return;
      overlays.setContact(contact);
      overlays.relabel();
    }
    return draw;
  }

  for (const [step, { load, mirrored }] of Object.entries(sections)) {
    texturas.addPage(Number(step), load, mirrored);
  }
  const [introduccionIzquierda, introduccionDerecha] = paginas.get(spread.introduction).texturas;
  const [aboutIzquierda, aboutDerecha] = paginas.get(spread.about).texturas;
  const [serviciosIzquierda, serviciosDerecha] = paginas.get(spread.services).texturas;
  const [projectsIzquierda, projectsDerecha] = paginas.get(spread.projects).texturas;
  const [experienciaIzquierda, experienciaDerecha] = paginas.get(spread.experience).texturas;
  const [contactoIzquierda, contactoDerecha] = paginas.get(spread.contact).texturas;

  const escritorio = createDesk({
    scene, marmol: material(surfaceDirectory.marble, 2), blancoPapel, bookmarkOuterEdge,
    isMobile: () => mobileViewport.matches, reportPageError, signal,
  });
  await Promise.all([portadaLista, mobileViewport.matches ? undefined : escritorio.load()]);
  performance.mark('portfolio:cover-assets');
  if (signal.aborted) return;
  const densidadCubierta = mobileViewport.matches && mobilePixelRatio() >= 2 ? 1.25 : 1;
  // Hojas: cada una tiene dos caras
  const caras = [
    [introduccionDerecha, aboutIzquierda],
    [aboutDerecha, serviciosIzquierda],
    [serviciosDerecha, projectsIzquierda],
    [projectsDerecha, experienciaIzquierda],
    [experienciaDerecha, contactoIzquierda],
  ];
  const n = caras.length;
  const movimiento = createBookMotion(n);
  const modelo = createBookMesh({
    scene, cover, densidadCubierta, blancoPapel, granoCubierta, grano, rugosidadPapel,
    introduccionIzquierda, contactoDerecha, caras, leafProgress: movimiento.leaf, bookmarks,
    crear, crearTexto, repaintTexture: texturas.repaintTexture, drawPaperFibers, prepareHandwriting, invalidar, invalidarSombras,
  });
  const { libro, hojas, centroCerrado, superficies, guardaContacto, marcadores, prepararPostit, anguloHoja } = modelo;
  stripFailedMaps();
  performance.mark('portfolio:mesh');
  let pinesExperiencia;
  let libroMovil;
  let vistaMovil = false;
  const projection = createPageProjection(camera, anchoPaginaDoble, altoPagina);
  const overlays = createPageOverlays({
    projection, isReading,
    pageWidth: anchoPaginaDoble,
    pageHeight: altoPagina,
    projectSurface: izquierda => hojas[spread.projects - (izquierda ? 2 : 1)].grupo,
    contactLinksSurface: hojas[n - 1].grupo,
    contactFormSurface: guardaContacto,
  });
  release.push(overlays.dispose);
  release.push(subscribeLanguage(() => {
    texturas.repaint(libro);
    overlays.relabel();
    if (vistaMovil) {
      libroMovil.updateControls();
      libroMovil.relabel();
    }
    invalidar();
  }));

  const iluminacion = createSceneLighting(scene, innerWidth < 768 ? 1024 : 2048);
  connectTheme(iluminacion.select, solicitarCuadro, iluminacion.duration, signal);

  const navegacion = createBookNavigation(n, ({ changed, canGoBack, canGoForward }) => {
    if (changed) {
      overlays.hide();
      const pagina = paginas.get(navegacion.step);
      if (pagina && !vistaMovil) pagina.lista ??= pagina.cargar();
      if (navegacion.step === navegacion.lastStep) prepararPostit();
      invalidar();
    }
    actualizarFlechas({ canGoBack, canGoForward });
    if (vistaMovil) invalidar();
  });
  const avanzar = direccion => vistaMovil ? libroMovil.turn(direccion) : navegacion.turn(direccion);
  currentStep = () => navegacion.step;
  const actualizarFlechas = connectNavigationControls(renderer.domElement, {
    isReading, signal,
    turn: avanzar,
    selectCanvas: seleccionarLibro,
  });
  function seleccionarLibro(e) {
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
  }

  const encuadre = createBookFraming(camera, bookmarkOuterEdge);
  const camaraMovil = encuadre.mobile;
  let gestosMoviles;

  function cambiarEncuadre() {
    if (vistaMovil === mobileViewport.matches) return;
    overlays.hide();
    vistaMovil = mobileViewport.matches;
    if (vistaMovil) {
      libroMovil ??= createMobileBook(navegacion, {
        bookmarks,
        loadReading,
        applyPrint: texturas.applyPrint,
        prepareOriginal: texturas.prepareOriginal,
        hideInteractions: overlays.hide,
        invalidate: invalidar,
        recenter: camaraMovil.recenter,
      });
      encuadre.resetLayout(spansMobileGutter(navegacion.step));
      libroMovil.enter();
      camaraMovil.reset(navegacion.step, libroMovil.side);
      camaraMovil.resetView();
      gestosMoviles = connectMobileGestures({
        turn: avanzar,
        adjust: (anterior, actual) => {
          camaraMovil.adjust(anterior, actual);
          solicitarCuadro();
        },
      });
    } else {
      gestosMoviles.disconnect();
      gestosMoviles = undefined;
      libroMovil.leave();
      for (const [paso, pagina] of paginas) {
        if (pagina.impresion) texturas.applyPrint(paso, null);
      }
      const pagina = paginas.get(navegacion.step);
      if (pagina) pagina.lista ??= pagina.cargar();
    }
    escritorio.setMobile(vistaMovil);
    iluminacion.invalidateSunShadow();
  }

  function areaPaginaMovil(paso, lado) {
    const pagina = paginas.get(paso);
    const superficie = superficies.get(pagina.texturas[lado === -1 ? 0 : 1]);
    return projection.readingArea(superficie, lado, libro.position.x);
  }

  function ajustar() {
    gestosMoviles?.reset();
    cambiarEncuadre();
    overlays.hide();
    renderer.setPixelRatio(vistaMovil ? mobilePixelRatio() : Math.min(devicePixelRatio, innerWidth < 768 ? 1.5 : 1.75));
    renderer.setSize(innerWidth, innerHeight);
    const { field: campoVertical, baseHeight: altoVistaBase, viewHeight: altoVista } = encuadre.fit(innerWidth, innerHeight);
    let altoMesa = altoVista + 0.3;
    if (vistaMovil) {
      altoMesa = encuadre.measureMobile(libroMovil.stage.getBoundingClientRect());
      const lectura = camaraMovil.update(navegacion.step, navegacion.lastStep, libroMovil.side, 0);
      encuadre.frameMobile(THREE.MathUtils.smoothstep(movimiento.front, 0, 1), THREE.MathUtils.smoothstep(movimiento.back, 0, 1), lectura);
    }
    escritorio.fit({
      camera, campoVertical, altoVistaBase, altoVista, altoMesa, vistaMovil,
      margenMesa: vistaMovil ? camaraMovil.deskPadding : 0, centroCerrado, redimensionar,
    });
  }

  function invalidar() {
    if (!cuadros.ready) return;
    invalidarSombras();
    solicitarCuadro();
  }

  function invalidarSombras() {
    iluminacion.invalidateShadows();
  }

  function dibujarEscena(ahora, dt) {
    const { step: paso, viaBookmark: saltoMarcador, lastStep } = navegacion;
    const iluminando = iluminacion.update(ahora);
    const { blend } = iluminacion;
    if (!vistaMovil) escritorio.updateDecor(blend);
    const { coversChanged, settled: terminado } = movimiento.advance(paso, saltoMarcador, dt);
    const s = THREE.MathUtils.smoothstep(movimiento.front, 0, 1);
    const c = THREE.MathUtils.smoothstep(movimiento.back, 0, 1);
    modelo.update(s, c, coversChanged);
    pinesExperiencia?.update(s, c, blend);
    let desplazando = false;
    let cambioVista = false;
    let ajustandoVista = false;
    if (vistaMovil) {
      const lectura = camaraMovil.update(paso, lastStep, libroMovil.side, dt);
      const cambiandoVista = encuadre.advanceLayout(libroMovil.overview, spansMobileGutter(paso), dt);
      desplazando = lectura.moving || cambiandoVista;
      const vista = encuadre.frameMobile(s, c, lectura, dt);
      cambioVista = vista.changed;
      ajustandoVista = vista.moving;
      if (terminado && !desplazando) {
        libroMovil.settle();
        if (paginas.has(paso)) {
          libroMovil.show(usesOriginalMobileSpread(paso) ? undefined : areaPaginaMovil(paso, libroMovil.side));
        }
      }
    } else {
      escritorio.updateTools(s, c, blend);
    }
    renderer.render(scene, camera);
    if (vistaMovil && terminado && !desplazando && (!overlays.placed || cambioVista)) {
      if (paso === spread.projects && overlays.hasProjects) overlays.showProjects(libroMovil.side);
      if (paso === spread.contact && overlays.hasContact) overlays.showContact(libroMovil.side);
    }
    if (!vistaMovil && !overlays.placed && terminado) {
      if (paso === spread.projects && overlays.hasProjects) overlays.showProjects();
      if (paso === spread.contact && overlays.hasContact) overlays.showContact();
    }
    return !terminado || desplazando || ajustandoVista || iluminando;
  }

  const redimensionar = () => {
    if (signal.aborted || (initialized && (isReading() || !restored || pageCached))) return;
    ajustar();
    invalidar();
  };
  function pause() {
    gestosMoviles?.reset();
    cuadros.pause();
  }
  function resume() {
    if (signal.aborted || !restored || pageCached || isReading()) return false;
    try {
      ajustar();
      invalidarSombras();
      cuadros.start();
    } catch (error) {
      console.warn('3D portfolio rendering interrupted', error);
      onUnavailable('unavailable', navegacion.step);
      dispose();
    }
    return !signal.aborted;
  }
  release.push(() => {
    gestosMoviles?.disconnect();
    libroMovil?.dispose();
  });
  addEventListener('resize', redimensionar, { signal });
  mobileViewport.addEventListener('change', redimensionar, { signal });
  addEventListener('pageshow', event => {
    if (!event.persisted) return;
    pageCached = false;
    resume();
  }, { signal });
  ajustar();
  document.getElementById('book-view').append(renderer.domElement);
  // Let input and paint run between CPU-side mesh construction and the first GPU pass.
  await new Promise(resolve => setTimeout(resolve, 0));
  if (signal.aborted) return;
  initialized = true;
  if (!isReading() && !pageCached && restored) cuadros.start();
  performance.mark('portfolio:first-draw');
  if (signal.aborted) throw new Error('Could not start the 3D scene');
  return { pause, resume, get available() { return restored; } };
}
