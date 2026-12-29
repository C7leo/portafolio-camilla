import { textureVariant } from './textureVariant'
import { tr } from '../i18n/language'
import { decodeImage } from './decodeImage'

const images = new Map<string, Promise<HTMLImageElement | undefined>>()

export function loadEditorialImage(filename: string) {
  const pending = images.get(filename) ?? decodeEditorialImage(filename)
  images.set(filename, pending)
  return pending
}

async function decodeEditorialImage(filename: string) {
  const path = './assets/' + filename.replace(/\.webp$/, textureVariant + '.webp')
  try {
    return await decodeImage(path)
  } catch {
    images.delete(filename)
    console.warn(`No se pudo cargar la imagen ${path}.`)
    const notice = document.getElementById('aviso')
    if (notice) notice.textContent = tr(
      'Una imagen no se pudo cargar. Puedes leer el cuaderno en HTML.',
      'An image could not load. You can read the book in HTML.',
    )
  }
}
