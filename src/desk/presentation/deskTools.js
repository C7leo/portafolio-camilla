import * as THREE from 'three';
import { createProp, loadImage } from './deskAccessories.js';
import { trimTransparency } from './mousepad.js';

const tools = [
  { file: 'marcador.webp', name: 'Resaltador', side: -1, angle: .41, length: 1.66, z: 1.56 },
  { file: 'mouse.webp', name: 'Mouse', side: 1, angle: -.17, length: 1.54, z: 1.48 },
];

export async function createDeskTools(deskHeight, bookmarkOuterEdge) {
  const items = (await Promise.all(tools.map(async tool => {
    const source = await loadImage(tool.file);
    if (!source) return undefined;
    const image = trimTransparency(source);
    const prop = createProp(image, deskHeight);
    prop.group.name = tool.name;
    prop.group.rotation.y = tool.angle;
    const height = tool.length;
    const width = height * image.width / image.height;
    prop.group.scale.set(width, 1, height);
    prop.group.position.z = tool.z;
    const cos = Math.abs(Math.cos(tool.angle));
    const sin = Math.abs(Math.sin(tool.angle));
    return {
      side: tool.side, prop,
      radiusX: (width * cos + height * sin) / 2,
    };
  }))).filter(Boolean);

  let framing;
  return {
    groups: items.map(({ prop }) => prop.group),
    fit(camera, closedCenterOffset) {
      // Project the book's edge onto the desk plane for clearance, even off-screen.
      const projection = (camera.position.y - deskHeight) / (camera.position.y - .34);
      framing = {
        closedEdge: (bookmarkOuterEdge - closedCenterOffset) * projection,
        openEdge: bookmarkOuterEdge * projection,
      };
    },
    update(opened, rearClosed, mode, dt, reducedMotion) {
      if (!framing) return;
      const { openEdge, closedEdge } = framing;
      const opening = opened * (1 - rearClosed);
      const coverSweep = 4 * opening * (1 - opening) * .19;
      for (const { prop, side, radiusX } of items) {
        const offset = THREE.MathUtils.lerp(closedEdge + .28, openEdge + .16, opening);
        prop.group.position.x = side * (offset + radiusX + coverSweep);
        prop.update(mode, dt, reducedMotion);
      }
    },
  };
}
