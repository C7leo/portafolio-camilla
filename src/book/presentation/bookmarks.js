import * as THREE from 'three';
import { tr } from '../../shared/presentation/language';
import { spread } from '../domain/spreadOrder.js';

// Section labels, destination, adhesive face, and translucent ink.
export const MARCADORES = [
  ['About', 'Sobre mí', spread.about, THREE.FrontSide, '#37dacf'],
  ['Services', 'Servicios', spread.services, THREE.BackSide, '#bb9af9'],
  ['Projects', 'Proyectos', spread.projects, THREE.FrontSide, '#ff8397'],
  ['Experience', 'Experiencia', spread.experience, THREE.FrontSide, '#75a7ff'],
  ['Contact', 'Contacto', spread.contact, THREE.BackSide, '#ffdc5e'],
];

const width = 0.64;
const height = 0.62;
const spacing = 0.76;
const stackCenter = 0.14;
const edge = 3;
const tabCenter = 3.11;
export const bookmarkOuterEdge = tabCenter + width / 2;
const pageEdgeU = (edge - (tabCenter - width / 2)) / width;

function tabArtwork(ctx, name, color, reverse, startU) {
  const { width, height } = ctx.canvas;
  ctx.beginPath();
  ctx.rect(width * startU, 0, width * (1 - startU), height);
  ctx.clip();
  ctx.beginPath();
  ctx.roundRect(4, 4, width - 8, height - 8, 30);
  ctx.fillStyle = color + 'c4';
  ctx.fill();
  ctx.strokeStyle = color + 'ef';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.save();
  ctx.clip();
  const gloss = ctx.createLinearGradient(0, 0, width, height);
  gloss.addColorStop(0, '#ffffff75');
  gloss.addColorStop(.42, '#ffffff00');
  gloss.addColorStop(1, '#ffffff38');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  ctx.translate(width * .77, height / 2);
  if (reverse) ctx.scale(-1, 1);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#282036';
  ctx.font = '700 43px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, 0, 0, height - 42);
}

function moverSticker(tab, pageAngle) {
  const { leaf, geometry, flat } = tab;
  if (tab.lastProgress === leaf.t) return;
  tab.lastProgress = leaf.t;
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = flat[i * 3];
    const angle = pageAngle(leaf.t, Math.min(x, edge) / edge);
    positions.setXY(i, Math.cos(angle) * x, Math.sin(angle) * x);
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
}

export function createBookmarks(book, leaves, createTexture, pageAngle) {
  const pestanas = MARCADORES.map(([name, spanish, destino, adhesiveSide, color], index) => {
    const leaf = leaves[destino - (adhesiveSide === THREE.BackSide ? 2 : 1)];
    const geometry = new THREE.PlaneGeometry(width, height, 12, 1)
      .rotateX(-Math.PI / 2)
      .translate(tabCenter, 0, stackCenter + (index - (MARCADORES.length - 1) / 2) * spacing);
    for (const side of [THREE.FrontSide, THREE.BackSide]) {
      const startU = side === adhesiveSide ? 0 : pageEdgeU;
      const map = createTexture(224, 248, ctx => tabArtwork(ctx, tr(spanish, name), color, side === THREE.BackSide, startU));
      const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        map, side, transparent: true, depthWrite: false, alphaTest: .05,
        roughness: .55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      }));
      mesh.name = name;
      mesh.userData.bookmark = destino;
      mesh.userData.startU = startU;
      mesh.receiveShadow = true;
      leaf.grupo.add(mesh);
    }
    return { leaf, geometry, flat: geometry.attributes.position.array.slice(), lastProgress: 0 };
  });

  const rayo = new THREE.Raycaster();
  const raton = new THREE.Vector2();
  const corner = 30 / 224;

  return {
    update() {
      pestanas.forEach(tab => moverSticker(tab, pageAngle));
    },
    stickerEn(event, camera, canvas) {
      const rect = canvas.getBoundingClientRect();
      raton.set((event.clientX - rect.left) * 2 / rect.width - 1, 1 - (event.clientY - rect.top) * 2 / rect.height);
      rayo.setFromCamera(raton, camera);
      for (const hit of rayo.intersectObject(book, true)) {
        if (!hit.object.visible) continue;
        const destino = hit.object.userData.bookmark;
        if (!destino) return undefined;
        const { x, y } = hit.uv;
        if (x < hit.object.userData.startU) continue;
        const dx = Math.max(corner - x, x - 1 + corner, 0);
        const dy = Math.max(corner - y, y - 1 + corner, 0);
        if (dx * dx + dy * dy <= corner * corner) return destino;
      }
    },
  };
}
