import { Vector3 } from 'three';

export function createPageProjection(camera, pageWidth, pageHeight) {
  const point = new Vector3();

  function screenPoint() {
    point.project(camera);
    return { x: (1 + point.x) * innerWidth / 2, y: (1 - point.y) * innerHeight / 2 };
  }

  function box(a, b) {
    return { left: a.x, top: a.y, width: b.x - a.x, height: b.y - a.y };
  }

  return {
    area(area, surface, centerX = 0) {
      const project = (x, y) => {
        point.set(3 * (2 * x / pageWidth - 1) - centerX, 0, 4 * y / pageHeight - 2);
        surface.localToWorld(point);
        return screenPoint();
      };
      return box(project(area.x, area.y), project(area.x + area.width, area.y + area.height));
    },
    readingArea(surface, side, bookX) {
      const { y } = surface.getWorldPosition(point);
      camera.updateMatrixWorld();
      const corner = (x, z) => {
        point.set(bookX + x, y, z);
        return screenPoint();
      };
      return box(corner(side === -1 ? -3 : 0, -2), corner(side === -1 ? 0 : 3, 2));
    },
  };
}
