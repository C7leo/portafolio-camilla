import { Group, MathUtils, Mesh, PlaneGeometry } from 'three';
import { createMousepad } from './mousepad.js';
import { createDeskAccessories } from './deskAccessories.js';
import { createDeskTools } from './deskTools.js';
import { disposeResources } from '../render/disposeResources.js';

export function createDesk({ scene, marmol, blancoPapel, bookmarkOuterEdge, isMobile, reportPageError, signal }) {
  marmol.color.copy(blancoPapel).multiplyScalar(0.94);
  const suelo = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), marmol);
  suelo.position.set(0, -.08, 0);
  suelo.receiveShadow = true;
  scene.add(suelo);
  let mousepad;
  let teclado;
  let taza;
  let deskTools;
  let cargaAccesorios;
  const accesorios = [];
  function cargarAccesorios() {
    cargaAccesorios ??= Promise.allSettled([
      createMousepad(suelo.position.y),
      createDeskAccessories(suelo.position.y),
      createDeskTools(suelo.position.y, bookmarkOuterEdge),
    ]).then(results => {
      for (const result of results) {
        if (result.status === 'rejected') reportPageError(result.reason);
      }
      mousepad = results[0].value;
      ({ teclado, taza } = results[1].value ?? {});
      deskTools = results[2].value;
      accesorios.push(...[mousepad?.group, teclado?.group, taza?.group, ...(deskTools?.groups ?? [])].filter(Boolean));
      if (signal.aborted) {
        const pending = new Group();
        pending.add(...accesorios);
        disposeResources(pending);
        return;
      }
      for (const grupo of accesorios) {
        grupo.visible = !isMobile();
        scene.add(grupo);
      }
    });
    return cargaAccesorios;
  }


  function ajustarDecoracion(camera, campoVertical) {
    const limitar = MathUtils.clamp;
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

  return {
    load: cargarAccesorios,
    setMobile(vistaMovil) {
      accesorios.forEach(grupo => { grupo.visible = !vistaMovil; });
    },
    fit({ camera, campoVertical, altoVistaBase, altoVista, altoMesa, vistaMovil, margenMesa, centroCerrado, redimensionar }) {
      if (!vistaMovil) {
        mousepad?.fit(camera, campoVertical);
        ajustarDecoracion(camera, campoVertical);
        if (deskTools) deskTools.fit(camera, centroCerrado);
        else if (!cargaAccesorios) cargarAccesorios().then(redimensionar);
      }
      const anchoMesa = (vistaMovil ? altoMesa : altoVista) * camera.aspect + 3.3;
      suelo.scale.set(anchoMesa + margenMesa, 1, altoMesa + margenMesa);

      // Cada mosaico conserva un tamaño cuadrado en el plano, incluso al redimensionarlo.
      const ladoMosaico = (altoVistaBase + 0.3) / 2;
      for (const mapa of [marmol.map, marmol.normalMap, marmol.roughnessMap]) {
        if (!mapa) continue;
        mapa.repeat.set(suelo.scale.x / ladoMosaico, suelo.scale.z / ladoMosaico);
        mapa.offset.set((1 - mapa.repeat.x) / 2, (1 - mapa.repeat.y) / 2);
      }
    },
    updateDecor(blend) {
      teclado?.update(blend);
      taza?.update(blend);
    },
    updateTools(front, back, blend) {
      deskTools?.update(front, back, blend);
    },
  };
}
