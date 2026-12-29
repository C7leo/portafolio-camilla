import { textureVariant } from '../../../shared/infrastructure/textureVariant';
import { tr } from '../../../shared/i18n/language';
import * as THREE from 'three';

const pins = [
  ['experience-banbif-team.webp', 194, 220, 124, -11],
  ['experience-banbif-nuevo.webp', 410, 913, 116, 9],
  ['experience-banbif-negro.webp', 658, 358, 110, -6],
  ['experience-bcp-diversidad.webp', 1310, 136, 186, 10],
  ['experience-bcp-cio.webp', 1378, 392, 154, -8],
  ['experience-bcp-gracias.webp', 1273, 908, 150, 7],
];

// Outer contour sampled from the alpha channel of the cropped CIO PNG.
const cioContour = [
  [8, 242], [16, 213], [36, 186], [19, 157], [13, 137], [12, 100],
  [17, 80], [29, 56], [49, 33], [77, 16], [101, 9], [135, 8],
  [159, 14], [184, 29], [204, 50], [251, 21], [296, 10], [351, 10],
  [390, 17], [456, 15], [497, 25], [548, 15], [594, 17], [640, 34],
  [672, 59], [698, 100], [707, 133], [707, 197], [691, 261], [664, 312],
  [627, 348], [619, 468], [599, 496], [575, 507], [234, 507],
  [216, 503], [191, 484], [180, 461], [183, 346], [169, 334],
  [120, 353], [92, 353], [57, 341], [34, 322], [17, 297], [8, 265],
];
const cioAspect = 515 / 716;

function projectUVs(geometry, width, height) {
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, .5 + position.getX(i) / width, .5 - position.getZ(i) / height);
  }
  return geometry;
}

function buttonGeometry() {
  // Reference profile, normalized to a unit diameter and closed at the back.
  const profile = [
    [0, 0], [.34, 0], [.338, .03], [.322, .052],
    [.29, .066], [.2, .076], [.001, .082], [0, .082],
  ].map(([r, y]) => new THREE.Vector2(r / .68, y / .68));
  return projectUVs(new THREE.LatheGeometry(profile, 64), 1.035, 1.035);
}

function cioGeometry() {
  const shape = new THREE.Shape(cioContour.map(([x, y]) =>
    new THREE.Vector2(x / 716 - .5, (.5 - y / 515) * cioAspect)));
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: .043, bevelSize: .008, bevelThickness: .007, bevelSegments: 2, steps: 1,
  }).rotateX(-Math.PI / 2).translate(0, .007, 0);
  return projectUVs(geometry, 1, cioAspect);
}

function sombraPin(createTexture) {
  return createTexture(128, 128, ctx => {
    const gradient = ctx.createRadialGradient(64, 64, 41, 64, 64, 61);
    gradient.addColorStop(0, 'rgba(35,23,19,.42)');
    gradient.addColorStop(.58, 'rgba(35,23,19,.19)');
    gradient.addColorStop(1, 'rgba(35,23,19,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  });
}

function silhouetteShadow(texture, image) {
  const ctx = texture.image.getContext('2d');
  ctx.save();
  ctx.filter = 'blur(4px)';
  ctx.drawImage(image, 13, (128 - 102 * cioAspect) / 2, 102, 102 * cioAspect);
  ctx.filter = 'none';
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = 'rgba(35,23,19,.4)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.restore();
  texture.needsUpdate = true;
}

export function createExperiencePins({ book, leaves, loader, createTexture, pageAngle, camera, step, signal }) {
  const disc = buttonGeometry();
  const cio = cioGeometry();
  const contactPlane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const radialShadow = sombraPin(createTexture);
  const cioShadow = createTexture(128, 128, () => {});
  const rim = new THREE.MeshStandardMaterial({ color: '#abbcca', roughness: .22, metalness: .32 });
  const printColor = new THREE.Color().setRGB(1.08, 1.31, 1.7);
  const surfaces = leaves.map(leaf => leaf.grupo.children.slice(0, 2));

  const objects = pins.map(([file, x, y, pixelWidth, rotation]) => {
    const isCio = file === 'experience-bcp-cio.webp';
    const isBack = x < 768;
    const leafIndex = step - (isBack ? 2 : 1);
    const leaf = leaves[leafIndex];
    const adjacent = leaves[isBack ? leafIndex + 1 : leafIndex - 1];
    const occluders = surfaces[isBack ? leafIndex + 1 : leafIndex - 1];
    const width = pixelWidth / 256;
    const distance = Math.abs(x - 768) / 256;
    const z = (y - 512) / 256;
    const pinState = { failed: false };
    const texture = loader.load('./assets/portfolio/experience/pins/' + file.replace('.webp', textureVariant + '.webp'), map => {
      if (!signal.aborted && isCio) silhouetteShadow(cioShadow, map.image);
    }, undefined, () => {
      if (signal.aborted) return;
      pinState.failed = true;
      mount.visible = false;
      document.getElementById('aviso').textContent = tr('No se pudo cargar una insignia.', 'A badge could not load.');
    });
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    const face = new THREE.MeshPhysicalMaterial({
      map: texture, color: printColor,
      emissiveMap: texture, emissive: '#ffffff', emissiveIntensity: .12,
      roughness: .14, metalness: .1, clearcoat: .66, clearcoatRoughness: .17,
      alphaTest: isCio ? .08 : .03,
    });
    const body = new THREE.Mesh(isCio ? cio : disc, isCio ? [face, rim] : face);
    body.scale.setScalar(width);
    body.castShadow = body.receiveShadow = true;

    const shadow = new THREE.Mesh(contactPlane, new THREE.MeshBasicMaterial({
      map: isCio ? cioShadow : radialShadow, transparent: true, depthWrite: false,
    }));
    shadow.scale.set(width * 1.25, 1, width * 1.25);
    shadow.position.set(.008, -.001, .012);
    const pin = new THREE.Group();
    pin.rotation.y = -THREE.MathUtils.degToRad(rotation);
    pin.add(shadow, body);
    const mount = new THREE.Group();
    mount.name = file;
    mount.visible = false;
    mount.add(pin);
    leaf.grupo.add(mount);
    return { mount, body, shadow, leaf, adjacent, occluders, isBack, width, distance, z, pinState };
  });

  const ray = new THREE.Raycaster();
  const hits = [];
  const point = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const view = new THREE.Vector3();
  const positionAt = (t, distance, out) => {
    const angle = pageAngle(t, distance / 3);
    return out.set(Math.cos(angle) * distance, Math.sin(angle) * distance);
  };
  const center = new THREE.Vector2();
  const left = new THREE.Vector2();
  const right = new THREE.Vector2();
  const sample = new THREE.Vector2();
  const edgeSamples = [-.5, .5];
  const collisionSamples = [-.38, 0, .38];

  function moverPin(pin, allFlat, opened, closed, shadowOpacity) {
    const { mount, body, shadow, leaf, adjacent, occluders, isBack, width, distance, z } = pin;
    if (pin.pinState.failed || opened < .98 || closed > .01 || (allFlat &&
      (isBack ? leaf.t !== 1 || adjacent.t !== 0 : leaf.t !== 0 || adjacent.t !== 1))) {
      mount.visible = false;
      return;
    }

    const t = leaf.t;
    positionAt(t, distance, center);
    positionAt(t, distance - .01, left);
    positionAt(t, distance + .01, right);
    const tangent = Math.atan2(right.y - left.y, right.x - left.x);
    const rotation = tangent + (isBack ? Math.PI : 0);
    normal.set(-Math.sin(rotation), Math.cos(rotation), 0);
    point.set(center.x, center.y, z);
    leaf.grupo.localToWorld(point);
    view.subVectors(camera.position, point).normalize();
    if (view.dot(normal) < .12) {
      mount.visible = false;
      return;
    }

    // Raise the rigid base only enough to clear the curved paper under its footprint.
    let lift = .002;
    for (const offset of edgeSamples) {
      positionAt(t, distance + offset * width, sample);
      lift = Math.max(lift, (sample.x - center.x) * normal.x + (sample.y - center.y) * normal.y + .002);
    }
    if (!allFlat) {
      ray.far = lift + width * (body.geometry === disc ? .125 : .075) + .006;
      for (const offset of collisionSamples) {
        positionAt(t, distance + offset * width, sample);
        point.set(sample.x - normal.x * .001, sample.y - normal.y * .001, z);
        leaf.grupo.localToWorld(point);
        ray.set(point, normal);
        hits.length = 0;
        ray.intersectObjects(occluders, false, hits);
        if (hits.length) {
          mount.visible = false;
          return;
        }
      }
    }
    mount.position.set(center.x + normal.x * .002, center.y + normal.y * .002, z);
    mount.rotation.z = rotation;
    body.position.y = lift - .002;
    mount.visible = true;
    shadow.material.opacity = shadowOpacity * (allFlat ? 1 : .73);
  }

  return {
    update(opened, closed, { dia, tarde, noche }) {
      const allFlat = leaves.every(leaf => leaf.t === 0 || leaf.t === 1);
      if (!allFlat && opened >= .98 && closed <= .01) book.updateMatrixWorld(true);
      const shadowOpacity = .64 * dia + .73 * tarde + .6 * noche;
      for (const pin of objects) moverPin(pin, allFlat, opened, closed, shadowOpacity);
    },
  };
}
