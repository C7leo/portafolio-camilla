import { MathUtils } from 'three';
import { createMobileCamera } from './mobileCamera.js';

const approach = (current, target, dt) => current + Math.sign(target - current) * Math.min(Math.abs(target - current), dt);

export function createBookFraming(camera, bookmarkEdge) {
  const mobile = createMobileCamera();
  let width;
  let height;
  let closedScale;
  let openScale;
  let centerY;
  let readingHeight;
  let overview = 0;
  let overlap = 0;
  const verticalField = () => 2 * Math.tan(MathUtils.degToRad(camera.fov / 2));

  return {
    mobile,
    fit(screenWidth, screenHeight) {
      width = screenWidth;
      height = screenHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      const field = verticalField();
      const baseHeight = 8.28 * field;
      const viewHeight = Math.max(baseHeight, 5.64 / .94, 7.64 / (.94 * camera.aspect));
      camera.position.set(0, viewHeight / field, 0);
      camera.up.set(0, 0, -1);
      camera.lookAt(0, 0, 0);
      return { field, baseHeight, viewHeight };
    },
    measureMobile(area) {
      readingHeight = Math.max(area.height - 12, 120);
      closedScale = Math.min(width * .91 / 3.16, readingHeight / 4.2);
      openScale = Math.min(width * .95 / 3, readingHeight / 4.05);
      centerY = area.top + area.height / 2;
      const minimumScale = mobile.deskScale(Math.min(closedScale, openScale, width * .94 / (bookmarkEdge * 2)) * .85);
      return (height + Math.abs(height - 2 * centerY)) / minimumScale + .9;
    },
    resetLayout(sharedGutter) {
      overview = 0;
      overlap = Number(sharedGutter);
    },
    advanceLayout(fullSpread, sharedGutter, dt) {
      const overviewTarget = Number(fullSpread);
      const overlapTarget = Number(sharedGutter);
      overview = approach(overview, overviewTarget, dt * 2.4);
      overlap = approach(overlap, overlapTarget, dt * 2.4);
      return overview !== overviewTarget || overlap !== overlapTarget;
    },
    frameMobile(front, back, reading, dt = 0) {
      const field = verticalField();
      const open = front * (1 - back);
      const progress = MathUtils.smoothstep(open, .04, 1);
      const openingPullback = Math.sin(Math.PI * open) ** 2 * .12;
      const spreadBlend = MathUtils.smoothstep(overview, 0, 1);
      const gutterBlend = MathUtils.smoothstep(overlap, 0, 1);
      const spreadScale = Math.min(openScale, width * .94 / (bookmarkEdge * 2));
      // Keep artwork that crosses the gutter in both page views.
      const gutterScale = Math.min(openScale, width / 4.94);
      const pageScale = MathUtils.lerp(openScale, gutterScale, gutterBlend);
      const readingScale = MathUtils.lerp(pageScale, spreadScale, spreadBlend);
      const scale = MathUtils.lerp(closedScale, readingScale, progress) * (1 - openingPullback - reading.pullback);
      const view = mobile.frame(scale, width, height, readingHeight, dt);
      const surface = MathUtils.lerp(.44, .33, progress);
      const focus = MathUtils.lerp(1.5, .74, gutterBlend);
      const x = reading.side * focus * progress * (1 - spreadBlend) + view.panX;
      const z = (height / 2 - centerY) / scale + view.panZ;
      camera.position.set(x, surface + height / (scale * view.zoom * field), z);
      camera.lookAt(x, 0, z);
      return view;
    },
  };
}
