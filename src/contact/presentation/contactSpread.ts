import { loadEditorialImage } from '../../shared/infrastructure/editorialImages'
import { drawHighlight, handwriting } from '../../portfolio/presentation/canvasArtwork'
import { tr } from '../../shared/presentation/language'

export const contactWidth = 1536
export const contactHeight = 1024
export const formCopy = {
  heading: ['Escríbeme', 'Get in touch'],
  name: ['Nombre', 'Name'],
  email: ['Correo electrónico', 'Email address'],
  message: ['Mensaje', 'Message'],
  submit: ['Enviar mensaje', 'Send message'],
} as const
export const cvCopy = ['Descargar CV', 'Download CV'] as const
export const contactLinks = [
  { name: 'Descargar CV', url: './assets/contact/CV_Camilla_Espinoza.pdf', download: true, x: 114, y: 497, width: 495, height: 91 },
  { name: 'LinkedIn', url: 'https://www.linkedin.com/in/camilla-leonor-espinoza-vivas-4ba5b2361/', download: false, x: 114, y: 611, width: 395, height: 91 },
  { name: 'GitHub', url: 'https://github.com/C7leo', download: false, x: 114, y: 725, width: 355, height: 91 },
]

let curve: HTMLImageElement | undefined
let github: HTMLImageElement | undefined
export async function prepareContact() {
  [curve, github] = await Promise.all([
    loadEditorialImage('contact/curve.svg'),
    loadEditorialImage('shared/stickers/about-github.webp'),
  ])
}

function sticker(g: CanvasRenderingContext2D, index: number, x: number, y: number, density: number) {
  g.save()
  g.translate(x, y)
  g.rotate([-.075, .048, -.065][index])
  g.shadowColor = 'rgba(36, 29, 26, .29)'
  g.shadowBlur = 13 * density
  g.shadowOffsetY = 7 * density
  if (index === 2 && github) {
    g.drawImage(github, -43, -43, 86, 86 * github.naturalHeight / github.naturalWidth)
    g.restore()
    return
  }
  g.fillStyle = '#fff'
  g.beginPath()
  g.roundRect(-42, -42, 84, 84, index === 2 ? 42 : 18)
  g.fill()
  g.shadowColor = 'transparent'
  if (index === 0) {
    g.fillStyle = '#d3294b'
    g.fill(new Path2D('M-22 -29 H7 L23 -13 V27 H-22 Z'))
    g.strokeStyle = '#fff'
    g.lineWidth = 3
    g.stroke(new Path2D('M6 -27 V-12 H21'))
    g.fillStyle = '#fff'
    g.font = '700 17px system-ui'
    g.fillText('PDF', -17, 13)
  } else {
    g.fillStyle = index === 1 ? '#0867c5' : '#191a20'
    g.beginPath()
    g.roundRect(-35, -35, 70, 70, index === 1 ? 13 : 35)
    g.fill()
    g.fillStyle = '#fff'
    g.font = '800 51px system-ui'
    g.textAlign = 'center'
    g.fillText(index === 1 ? 'in' : 'GH', 0, 19, 60)
  }
  g.restore()
}

export function drawContactSpread(g: CanvasRenderingContext2D, density = 1) {
  const half = contactWidth / 2
  g.fillStyle = '#fff'
  g.fillRect(0, 0, contactWidth, contactHeight)
  g.fillStyle = '#DCC7F3'
  g.fillRect(0, 0, half, contactHeight)
  if (curve) g.drawImage(curve, 0, 0, contactWidth, contactHeight)

  const ink = '#191a20'
  const title = tr('CONTACTO', 'CONTACT')
  g.font = `700 118px ${handwriting}`
  drawHighlight(g, 82, 247, g.measureText(title).width, 59)
  g.fillStyle = ink
  g.fillText(title, 82, 239)
  g.font = `700 65px ${handwriting}`
  g.fillText(tr('¿Construimos', 'Shall we build'), 115, 368)
  g.fillText(tr('algo juntos?', 'something together?'), 141, 437, 580)

  for (const [index, link] of contactLinks.entries()) {
    const y = link.y + link.height / 2
    sticker(g, index, link.x + 52, y, density)
    g.font = `700 53px ${handwriting}`
    const x = link.x + 134
    g.fillStyle = ink
    const label = link.download ? tr(...cvCopy) : link.name
    g.fillText(label, x, y + 16)
    g.save()
    g.translate(x + g.measureText(label).width + 25, y + 2)
    g.strokeStyle = ink
    g.lineWidth = 4
    g.lineCap = g.lineJoin = 'round'
    g.stroke(new Path2D(index === 0 ? 'M13 -14 V11 M3 3 L13 13 L23 3 M2 19 H24' : 'M0 13 L24 -11 M9 -11 H24 V4'))
    g.restore()
  }

  g.fillStyle = ink
  g.font = `700 74px ${handwriting}`
  g.fillText(tr(...formCopy.heading), half + 56, 198)
  g.strokeStyle = '#C4A1ED'
  g.lineWidth = 6
  g.lineCap = 'round'
  g.stroke(new Path2D('M 824 222 Q 960 185 1110 207'))
  g.font = `700 36px ${handwriting}`
  g.fillText(tr(...formCopy.name), half + 56, 293)
  g.fillText(tr(...formCopy.email), half + 56, 398)
  g.fillText(tr(...formCopy.message), half + 56, 503)
  g.lineWidth = 2.7
  g.strokeStyle = '#a879cb'
  for (const y of [345, 450, 575, 621, 667, 713]) {
    g.beginPath()
    g.moveTo(half + 56, y)
    g.lineTo(contactWidth - 56, y)
    g.stroke()
  }

  g.fillStyle = '#60276D'
  g.beginPath()
  g.roundRect(half + 56, 763, 396, 79, 24)
  g.fill()
  g.fillStyle = '#fff'
  g.font = `700 39px ${handwriting}`
  g.fillText(tr(...formCopy.submit), half + 84, 817)
  g.save()
  g.translate(half + 380, 785)
  g.strokeStyle = '#fff'
  g.lineWidth = 3.5
  g.lineJoin = 'round'
  g.stroke(new Path2D('M1 16 L40 1 L29 38 L16 26 L1 16 Z M16 26 L40 1 M12 31 L7 39'))
  g.restore()
}
