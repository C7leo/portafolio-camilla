import '@fontsource/montserrat/latin-400.css'
import '@fontsource/montserrat/latin-700.css'
import '@fontsource/montserrat/latin-800.css'
import { loadEditorialImage } from '../../../shared/infrastructure/editorialImages'
import { profile } from '../domain/profile'

const { name } = profile
import { tr } from '../../../shared/i18n/language'

export const frontCoverColor = '#2438C6'
const yellow = '#FFD43B'
const ivory = '#FFF8E9'
const type = '"Montserrat", sans-serif'

const collage = [
  { file: 'cover-qlik.webp', x: 188, y: 365, width: 211, angle: -.085 },
  { file: 'cover-neo4j.webp', x: 448, y: 171, width: 266, angle: -.16 },
  { file: 'cover-oasis.webp', x: 608, y: 316, width: 224, angle: .115 },
  { file: 'cover-women-in-tech.webp', x: 396, y: 439, width: 243, angle: -.04 },
  { file: 'cover-atlan.webp', x: 583, y: 551, width: 293, angle: -.075 },
]
let stickerImages: (HTMLImageElement | undefined)[] = []

export async function prepareFrontCover() {
  const [, images] = await Promise.all([
    Promise.allSettled([
      document.fonts.load(`400 25px ${type}`),
      document.fonts.load(`700 33px ${type}`),
      document.fonts.load(`800 110px ${type}`),
    ]),
    Promise.all(collage.map(({ file }) => loadEditorialImage(`book/cover/stickers/${file}`))),
  ])
  stickerImages = images
}

function drawCoverStock(g: CanvasRenderingContext2D, back: boolean, width: number, height: number) {
  g.beginPath()
  g.roundRect(0, 0, width, height, back ? [42, 0, 0, 42] : [0, 42, 42, 0])
  g.clip()
  g.fillStyle = frontCoverColor
  g.fillRect(0, 0, width, height)
  g.fillStyle = yellow
  g.fillRect(back ? width - 23 : 0, 0, 23, height)

  const print = g.getImageData(0, 0, g.canvas.width, g.canvas.height)
  let seed = 546
  for (let i = 0; i < print.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const grain = (seed >>> 29) - 4
    print.data[i] += grain
    print.data[i + 1] += grain
    print.data[i + 2] += grain
  }
  g.putImageData(print, 0, 0)
}

export function drawCover(g: CanvasRenderingContext2D, density = 1) {
  g.save()
  g.scale(density, density)
  drawCoverStock(g, false, g.canvas.width / density, g.canvas.height / density)
  for (const [index, { x, y, width, angle }] of collage.entries()) {
    const image = stickerImages[index]
    if (!image) continue
    const height = width * image.naturalHeight / image.naturalWidth
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.shadowColor = 'rgba(13, 14, 43, .46)'
    g.shadowBlur = 13
    g.shadowOffsetY = 7
    g.filter = 'drop-shadow(2px 0 0 #fff8eb) drop-shadow(-2px 0 0 #fff8eb) drop-shadow(0 2px 0 #fff8eb) drop-shadow(0 -2px 0 #fff8eb)'
    g.drawImage(image, -width / 2, -height / 2, width, height)
    g.restore()
  }

  const left = 65
  g.fillStyle = '#fff'
  g.font = `700 30px ${type}`
  g.fillText(tr('PORTAFOLIO', 'PERSONAL'), left, 78)
  g.fillText(tr('PERSONAL', 'PORTFOLIO'), left, 115)
  g.fillStyle = yellow
  g.font = `800 36px ${type}`
  g.fillText('2026', left, 160)

  const [firstName, ...surname] = name.split(' ')
  g.fillStyle = ivory
  g.font = `800 114px ${type}`
  g.fillText(firstName.toUpperCase(), left, 752, 652)
  g.fillText(surname.join(' ').toUpperCase(), left, 861, 652)
  g.fillStyle = yellow
  g.font = `700 33px ${type}`
  g.fillText(tr('Ingeniería de software', 'Software engineering'), left, 929)
  g.fillStyle = '#fff'
  g.font = `400 25px ${type}`
  g.fillText(tr('Datos y arquitectura de software', 'Data and software architecture'), left, 969)
  g.restore()
}

export function drawBackCover(g: CanvasRenderingContext2D, density = 1) {
  const width = g.canvas.width / density
  const height = g.canvas.height / density
  g.save()
  g.scale(density, density)
  drawCoverStock(g, true, width, height)
  g.strokeStyle = '#d5dcffb0'
  g.lineWidth = 4
  g.setLineDash([16, 11])
  g.beginPath()
  g.roundRect(34, 32, width - 76, height - 64, 44)
  g.stroke()
  g.textAlign = 'center'
  g.fillStyle = ivory
  g.font = `700 36px ${type}`
  g.fillText(name.toUpperCase(), width / 2, 920, width - 110)
  g.restore()
}
