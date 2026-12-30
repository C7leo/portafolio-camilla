import { contactDestinations, cvCopy, closingCopy, mailto } from '../domain/contactContent'
import { loadEditorialImage } from '../../../shared/infrastructure/editorialImages'
import { drawHighlight, handwriting } from '../../../shared/graphics/canvasArtwork'
import './contactLinks.css'
import { tr } from '../../../shared/i18n/language'

export const contactWidth = 1536
export const contactHeight = 1024
const linkAreas = [[114, 497, 495, 91], [114, 611, 395, 91], [114, 725, 355, 91]]
export const contactLinks = contactDestinations.map((link, index) => {
  const [x, y, width, height] = linkAreas[index]
  return { ...link, x, y, width, height }
})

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

  drawClosingPage(g, ink)
}

export const emailLink = {
  url: mailto, label: closingCopy.action,
  x: 972, y: 770, width: 360, height: 124,
}

function drawClosingPage(g: CanvasRenderingContext2D, ink: string) {
  g.save()
  g.translate(contactWidth * .75, 0)
  g.textAlign = 'center'
  g.fillStyle = ink
  g.font = `700 65px ${handwriting}`
  g.fillText(tr(...closingCopy.heading), 0, 174, 650)
  g.strokeStyle = '#C4A1ED'
  g.lineCap = g.lineJoin = 'round'
  g.lineWidth = 7
  g.stroke(new Path2D('M-150 194 Q-20 175 178 190'))

  const lines = tr<readonly string[]>(...closingCopy.body)
  g.font = `400 38px ${handwriting}`
  lines.forEach((line, i) => g.fillText(line, 0, 345 + (i - (lines.length - 1) / 2) * 49, 650))

  drawNotebook(g, ink)

  g.font = `700 43px ${handwriting}`
  g.fillText(tr(...closingCopy.question), 0, 760)
  g.font = `700 53px ${handwriting}`
  const action = tr(...closingCopy.action)
  const width = g.measureText(action).width
  drawHighlight(g, -width / 2 - 30, 848, width + 4, 27)
  g.fillStyle = '#60276D'
  g.fillText(action, -28, 843)
  g.translate(width / 2, 809)
  g.strokeStyle = g.fillStyle
  g.lineWidth = 4
  g.stroke(new Path2D('M0 0 H43 V31 H0 Z M1 2 L21 18 L42 2'))
  g.restore()
}

function drawNotebook(g: CanvasRenderingContext2D, ink: string) {
  g.save()
  g.translate(-12, 588)
  g.rotate(-.06)
  g.strokeStyle = ink
  g.lineWidth = 4
  function shape(path: string, color: string) {
    const outline = new Path2D(path)
    g.fillStyle = color
    g.fill(outline)
    g.stroke(outline)
  }

  // Two curved leaves, a ribbon and a paper plane lifting off the right page.
  shape('M-125 -38 Q-54 -48 0 -23 Q54 -48 125 -38 L143 67 Q63 57 0 84 Q-63 57 -143 67 Z', '#C4A1ED')
  for (const side of [1, -1]) {
    g.save()
    g.scale(side, 1)
    shape('M0 -25 Q44 -59 111 -52 L129 51 Q58 45 0 74 Z', '#fff')
    shape('M0 -25 Q38 -61 100 -64 L116 39 Q49 38 0 74 Z', '#fff')
    g.strokeStyle = '#C4A1ED'
    g.stroke(new Path2D('M20 -12 Q47 -32 82 -35 M22 7 Q46 -10 85 -15 M25 26 Q45 13 64 9'))
    g.restore()
  }
  shape('M-77 -60 L-57 -55 L-60 -12 L-70 -23 L-82 -17 Z', '#ffdc5e')
  g.setLineDash([6, 10])
  g.lineWidth = 3
  g.stroke(new Path2D('M79 14 C202 43 204 -46 163 -31 C133 -19 178 20 222 -48'))
  g.setLineDash([])
  g.translate(223, -50)
  shape('M-35 -14 L38 -35 L4 24 L-6 4 Z', '#DCC7F3')
  g.stroke(new Path2D('M-6 4 L38 -35'))
  g.translate(-416, 27)
  shape('M0 -29 Q2 -4 20 0 Q3 2 0 27 Q-3 3 -20 0 Q-3 -3 0 -29 Z', '#ffdc5e')
  g.stroke(new Path2D('M-36 18 V38 M-46 28 H-26 M28 -40 V-25 M21 -33 H35'))
  g.restore()
}
