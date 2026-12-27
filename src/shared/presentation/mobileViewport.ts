export const mobileViewport = matchMedia(
  '(max-width: 767px) and (orientation: portrait), (max-width: 950px) and (max-height: 590px) and (pointer: coarse)',
);

export const mobilePixelRatio = () => Math.min(devicePixelRatio, 2.25, Math.sqrt(2_000_000 / (innerWidth * innerHeight)));
