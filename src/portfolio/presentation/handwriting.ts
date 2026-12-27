import '@fontsource/kalam/latin-400.css'
import '@fontsource/kalam/latin-700.css'

let ready: Promise<FontFace[][]> | undefined

export function prepareHandwriting() {
  return ready ??= Promise.all([
    document.fonts.load('400 36px Kalam'),
    document.fonts.load('700 110px Kalam'),
  ])
}
