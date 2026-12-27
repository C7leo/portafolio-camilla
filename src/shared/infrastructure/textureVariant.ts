// Choose a texture tier based on the initial viewport and its pixel density.
export const textureVariant = innerWidth * Math.min(devicePixelRatio, 1.5) <= 800 ? '-small' : ''
