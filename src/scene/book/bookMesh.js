import * as THREE from 'three';
import { tr } from '../../shared/i18n/language';
import { createBookmarks } from './bookmarks.js';

export function createBookMesh({
  scene, cover, densidadCubierta, blancoPapel, granoCubierta, grano, rugosidadPapel,
  introduccionIzquierda, contactoDerecha, caras, leafProgress, bookmarks,
  crear, crearTexto, repaintTexture, drawPaperFibers, prepareHandwriting, invalidar, invalidarSombras,
}) {
  const { drawCover, drawBackCover, frontCoverColor } = cover;
  const n = caras.length;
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
      repaintTexture(postit);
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

  const hojas = [];
  for (const [indice, [frente, dorso]] of caras.entries()) {
    const geo = plano(3, 4);
    geo.copy(new THREE.PlaneGeometry(3, 4, 30, 1)).rotateX(-Math.PI / 2).translate(1.5, 0, 0);
    const grupo = new THREE.Group();
    libro.add(grupo);
    malla(geo, papel(frente), 0, 0, grupo);
    malla(geo, papel(dorso, THREE.BackSide), 0, 0, grupo);
    hojas.push({ geo, grupo, base: geo.attributes.position.array.slice(), get t() { return leafProgress(indice); } });
  }

  const centroCerrado = new THREE.Box3().setFromObject(libro, true).getCenter(new THREE.Vector3()).x;
  const superficies = new Map();
  libro.traverse(objeto => {
    if (objeto.material?.map) superficies.set(objeto.material.map, objeto);
  });
  const marcadores = createBookmarks(libro, hojas, crearTexto, anguloHoja, bookmarks);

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

  function update(s, c, coversChanged) {
    atras.rotation.z = c * Math.PI;
    tapa.rotation.z = s * Math.PI;
    tapa.position.y = 0.4 * (1 - s);
    bloqueIzq.visible = s > 0;
    bloqueIzq.scale.y = Math.max(s, 0.001);
    bloqueIzq.position.y = -0.06 - 0.125 * s;
    guarda.position.y = -0.062 - 0.25 * s;
    lomo.scale.set(0.4, 1 - 0.8 * s * (1 - c), 1);
    lomo.position.y = 0.2 * (1 - s * (1 - c));
    if (coversChanged) invalidarSombras();
    hojas.forEach((h, i) => {
      if (h.t !== h.curvatura) {
        curvar(h, i);
        h.curvatura = h.t;
        invalidarSombras();
      }
    });
    marcadores.update();
    libro.position.x = centroCerrado * (s + c - 1);
  }

  return { libro, hojas, centroCerrado, superficies, guardaContacto, marcadores, prepararPostit, anguloHoja, update };
}
