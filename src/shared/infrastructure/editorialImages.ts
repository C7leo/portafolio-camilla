import { textureVariant } from './textureVariant'
import { tr } from '../presentation/language'

const images = new Map<string, Promise<HTMLImageElement | undefined>>()

export function loadEditorialImage(filename: string) {
  const pending = images.get(filename) ?? decodeEditorialImage(filename)
  images.set(filename, pending)
  return pending
}

async function decodeEditorialImage(filename: string) {
  const image = new Image()
  const path = './assets/' + filename.replace(/\.webp$/, textureVariant + '.webp')
  image.src = path
  try {
    await image.decode()
    return image
  } catch {
    images.delete(filename)
    console.warn(`No se pudo cargar la imagen ${path}.`)
    const notice = document.getElementById('aviso')
    if (notice) notice.textContent = tr(`No se pudo cargar ${path}.`, `Could not load ${path}.`)
  }
}
