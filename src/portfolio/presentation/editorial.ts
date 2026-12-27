import { drawHighlight, handwriting } from './canvasArtwork'
import { loadEditorialImage } from '../../shared/infrastructure/editorialImages'
import { profile } from '../domain/profile'
import { tr } from '../../shared/presentation/language'

const aboutStickers = [
  { file: 'shared/stickers/about-github.webp', x: 249, y: 735, width: 127, angle: -.15 },
  { file: 'shared/stickers/about-microsoft-fabric.webp', x: 1233, y: 766, width: 151, angle: .12 },
  { file: 'portfolio/about/stickers/about-data-science.webp', x: 450, y: 861, width: 183, angle: -.085 },
]

const artwork = new Map<string, HTMLImageElement>()
let aboutImage: HTMLImageElement | undefined

export async function prepareArtwork() {
  await Promise.all([
    loadEditorialImage('portfolio/about/about.webp').then(image => { aboutImage = image }),
    ...aboutStickers.map(async ({ file }) => {
      const image = await loadEditorialImage(file)
      if (image) artwork.set(file, image)
    }),
  ])
}

export function drawAboutSpread(g: CanvasRenderingContext2D, density = 1) {
  const width = g.canvas.width / density
  const height = g.canvas.height / density
  const lettering = '#263655'
  g.fillStyle = '#fff'
  g.fillRect(0, 0, width, height)

  g.save()
  g.strokeStyle = '#E938A0'
  g.lineWidth = width * .07
  g.beginPath()
  g.moveTo(-65, -23)
  g.bezierCurveTo(110, 198, 305, 251, 452, 307)
  g.bezierCurveTo(568, 351, 604, 418, 578, 475)
  g.bezierCurveTo(553, 530, 454, 567, 397, 622)
  g.bezierCurveTo(302, 714, 380, 807, 531, 866)
  g.bezierCurveTo(699, 932, 870, 880, 1014, 853)
  g.bezierCurveTo(1222, 814, 1415, 878, 1568, 1062)
  g.stroke()
  g.restore()

  if (aboutImage) {
    const scale = Math.min(530 / aboutImage.naturalWidth, 740 / aboutImage.naturalHeight)
    const imageWidth = aboutImage.naturalWidth * scale
    const imageHeight = aboutImage.naturalHeight * scale
    g.drawImage(aboutImage, (width - imageWidth) / 2, 166, imageWidth, imageHeight)
  }

  g.save()
  g.translate(width / 2, 157)
  g.rotate(-.052)
  g.textAlign = 'center'
  g.font = `700 110px ${handwriting}`
  const titleEnd = g.measureText(profile.name).width / 2
  const surnameWidth = g.measureText('Espinoza').width
  drawHighlight(g, titleEnd - surnameWidth, 6, surnameWidth, 28)
  g.fillStyle = lettering
  g.fillText(profile.name, 0, 0, width - 290)
  g.restore()

  const note = (x: number, y: number, angle: number, title: string, lines: string[], highlighted: string[]) => {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.fillStyle = lettering
    g.font = `700 53px ${handwriting}`
    g.fillText(title, 0, 0, 410)
    g.font = `36px ${handwriting}`
    lines.forEach((line, index) => {
      const baseline = 58 + index * 47
      if (highlighted.includes(line)) {
        drawHighlight(g, 0, baseline, g.measureText(line).width, 22)
      }
      g.fillStyle = lettering
      g.fillText(line, 0, baseline)
    })
    g.restore()
  }

  note(104, 366, -.055, tr('Sobre mí', 'About me'), tr([
    'Me gusta transformar',
    'ideas complejas en',
    'soluciones digitales',
    'fáciles de usar.',
  ], ['I like turning', 'complex ideas into', 'digital solutions', 'that are easy to use.']), [tr('soluciones digitales', 'digital solutions')])
  note(1050, 423, .049, tr('Lo que me mueve', 'What drives me'), tr([
    'Ingeniería de software',
    'Ingeniería de datos',
    'Arquitectura de software',
    'y cómo encajan entre sí.',
  ], ['Software engineering', 'Data engineering', 'Software architecture', 'and how they fit together.']), [
    tr('Ingeniería de datos', 'Data engineering'), tr('Arquitectura de software', 'Software architecture'),
  ])

  g.strokeStyle = lettering
  g.lineWidth = 4
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(304, 303)
  g.bezierCurveTo(350, 270, 411, 306, 527, 246)
  g.moveTo(501, 246)
  g.lineTo(527, 246)
  g.lineTo(514, 267)
  g.stroke()

  for (const { file, x, y, width, angle } of aboutStickers) {
    const image = artwork.get(file)
    if (!image) continue
    const height = width * image.naturalHeight / image.naturalWidth
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.shadowColor = 'rgba(36, 29, 26, .29)'
    g.shadowBlur = 13 * density
    g.shadowOffsetY = 7 * density
    g.drawImage(image, -width / 2, -height / 2, width, height)
    g.restore()
  }
}
