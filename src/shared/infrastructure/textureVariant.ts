import { mobilePixelRatio, mobileViewport } from '../presentation/mobileViewport'

// Choose a texture tier based on the initial viewport and its pixel density.
const density = mobileViewport.matches ? mobilePixelRatio() : Math.min(devicePixelRatio, 1.5)
export const textureVariant = innerWidth * density <= 800 ? '-small' : ''
