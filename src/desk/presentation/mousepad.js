import * as THREE from 'three';
import { loadImage } from './deskAccessories.js';

function canvas(width, height) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}

export function trimTransparency(image) {
  const source = canvas(image.naturalWidth, image.naturalHeight);
  const ctx = source.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { width, height } = source;
  const { data } = ctx.getImageData(0, 0, width, height);
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 8) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < left) return source;
  const cropped = canvas(right - left + 1, bottom - top + 1);
  cropped.getContext('2d').drawImage(source, -left, -top);
  return cropped;
}

export async function createMousepad(deskHeight) {
  const image = await loadImage('mousepad.webp');
  if (!image) return;

  const cropped = trimTransparency(image);
  const map = new THREE.CanvasTexture(cropped);
  map.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pad = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    map, roughness: 1, transparent: true, alphaTest: 0.03,
  }));
  pad.position.y = deskHeight + 0.002;
  // Draw the mat before the transparent desktop props and book details.
  pad.renderOrder = -5;
  pad.receiveShadow = true;
  pad.name = 'Mouse pad';

  const margin = 30;
  const shadowCanvas = canvas(cropped.width + 2 * margin, cropped.height + 2 * margin);
  const ctx = shadowCanvas.getContext('2d');
  ctx.filter = 'brightness(0)';
  ctx.drawImage(cropped, margin, margin);
  const blurred = canvas(shadowCanvas.width, shadowCanvas.height);
  const blur = blurred.getContext('2d');
  blur.filter = 'blur(12px)';
  blur.drawImage(shadowCanvas, 0, 0);
  const shadow = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(blurred), transparent: true, opacity: 0.2,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
  }));
  shadow.position.y = deskHeight + 0.001;
  shadow.renderOrder = -6;

  const group = new THREE.Group();
  group.add(shadow, pad);
  return {
    group,
    fit(camera, verticalField) {
      const viewHeight = (camera.position.y - pad.position.y) * verticalField;
      const aspect = cropped.width / cropped.height;
      // En pantallas estrechas, el recorte lateral permite que la base quede fuera de la vista.
      const width = Math.max(viewHeight * camera.aspect * 0.95, viewHeight * 0.515 * aspect);
      const height = width / aspect;
      pad.scale.set(width, 1, height);
      shadow.scale.set(width * blurred.width / cropped.width, 1, height * blurred.height / cropped.height);
      group.position.z = height / 2;
    },
  };
}
