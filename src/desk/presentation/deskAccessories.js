import * as THREE from 'three';
import { textureVariant } from '../../shared/infrastructure/textureVariant';

const dayColor = new THREE.Color(0xffffff);
const defaultLighting = {
  tarde: dayColor,
  noche: new THREE.Color().setScalar(.60),
};
const accessoryLighting = {
  tarde: new THREE.Color(0xffd2a8),
  noche: new THREE.Color(0x8e9fd1),
};

function canvas(width, height) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return image;
}

export async function loadImage(name) {
  const image = new Image();
  const path = './assets/desk/props/' + name.replace('.webp', textureVariant + '.webp');
  image.src = path;
  try {
    await image.decode();
    return image;
  } catch {
    document.getElementById('aviso').textContent = 'No se pudo cargar ' + path + '.';
  }
}

function cupFrame(sheet, frame = 0, shift = 0) {
  const size = sheet.naturalHeight;
  const image = canvas(size, size);
  const ctx = image.getContext('2d');
  ctx.drawImage(sheet, frame * size, 0, size, size, shift * size, 0, size, size);
  if (frame) {
    const x = .465 * size;
    const y = .494 * size;
    const fade = ctx.createRadialGradient(x, y, .288 * size, x, y, .307 * size);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, '#0000');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, size, size);
  }
  return image;
}

export function createProp(image, deskHeight, { drinks = [], lighting = defaultLighting } = {}) {
  const width = image.width;
  const height = image.height;
  const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const group = new THREE.Group();
  group.position.y = deskHeight + .003;

  function layer(source, order, opacity = 1) {
    const map = new THREE.CanvasTexture(source);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
      map, opacity, transparent: true, depthWrite: false, alphaTest: .005,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }));
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  }

  const art = layer(image, -2);
  const overlays = drinks.map(drink => layer(drink, -1, 0));
  const margin = Math.ceil(width * .055);
  const silhouette = canvas(width + margin * 2, height + margin * 2);
  const outline = silhouette.getContext('2d');
  outline.filter = 'brightness(0)';
  outline.drawImage(image, margin, margin);
  const soft = canvas(silhouette.width, silhouette.height);
  const pen = soft.getContext('2d');
  pen.filter = `blur(${width * .012}px)`;
  pen.drawImage(silhouette, 0, 0);
  const shadow = layer(soft, -3, .36);
  shadow.position.set(.018, -.001, .024);
  shadow.scale.set(soft.width / width, 1, soft.height / height);

  return {
    group,
    place(camera, field, left, top, screenWidth) {
      const screenHeight = screenWidth * height / width;
      const unit = (camera.position.y - group.position.y) * field / innerHeight;
      group.scale.set(screenWidth * unit, 1, screenHeight * unit);
      group.position.x = (left + screenWidth / 2 - innerWidth / 2) * unit;
      group.position.z = (top + screenHeight / 2 - innerHeight / 2) * unit;
    },
    update(mode, dt, reducedMotion) {
      const adjust = (start, end) => reducedMotion || Math.abs(start - end) < .001
        ? end : THREE.MathUtils.damp(start, end, 12, dt);
      const night = mode === 'noche';
      const afternoon = mode === 'tarde';
      const target = night ? lighting.noche : afternoon ? lighting.tarde : dayColor;
      const color = art.material.color;
      color.setRGB(adjust(color.r, target.r), adjust(color.g, target.g), adjust(color.b, target.b));
      overlays.forEach((mesh, index) => {
        mesh.material.color.copy(color);
        mesh.material.opacity = adjust(mesh.material.opacity, (afternoon && index === 0) || (night && index === 1) ? 1 : 0);
        mesh.visible = mesh.material.opacity > 0;
      });
      shadow.material.opacity = adjust(shadow.material.opacity, night ? .48 : afternoon ? .39 : .36);
      shadow.position.x = adjust(shadow.position.x, night && !drinks.length ? -.016 : afternoon ? .029 : .018);
      shadow.position.z = adjust(shadow.position.z, night ? .022 : afternoon ? .021 : .024);
    },
  };
}

export async function createDeskAccessories(deskHeight) {
  const [keyboard, coffee] = await Promise.all([loadImage('teclado.webp'), loadImage('cafe.webp')]);
  const teclado = keyboard && createProp(keyboard, deskHeight, { lighting: accessoryLighting });
  const taza = coffee && createProp(cupFrame(coffee), deskHeight, {
    lighting: accessoryLighting,
    drinks: [cupFrame(coffee, 1, .021), cupFrame(coffee, 2, .042)],
  });
  if (teclado) teclado.group.name = 'Teclado';
  if (taza) taza.group.name = 'Taza';
  return { teclado, taza };
}
