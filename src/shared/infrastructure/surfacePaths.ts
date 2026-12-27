import { textureVariant } from './textureVariant'

export const surfaceDirectory = {
  leather: 'book/materials/Leather037_1K-JPG',
  paper: 'book/materials/Paper001_1K-JPG',
  marble: 'desk/materials/Marble021_1K-JPG',
} as const

export function surfaceMapUrl(directory: string, map: 'Color' | 'NormalGL' | 'Roughness') {
  const material = directory.slice(directory.lastIndexOf('/') + 1)
  return `./assets/${directory}/${material}_${map}${textureVariant}.webp`
}
