import { handwriting } from '../../../shared/graphics/canvasArtwork'
import { tr } from '../../../shared/i18n/language'

export function drawIntroductionSpread(g: CanvasRenderingContext2D) {
  const { width, height } = g.canvas
  const gradient = g.createLinearGradient(0, 0, width * .81, height * .59)
  gradient.addColorStop(0, '#2438C6')
  gradient.addColorStop(.36, '#8F9DE8')
  gradient.addColorStop(.68, '#DCC7F3')
  gradient.addColorStop(1, '#FFFCF7')
  g.fillStyle = gradient
  g.fillRect(0, 0, width, height)

  const first = tr('Todo empieza', 'Everything starts')
  const prefix = tr('con una ', 'with an ')
  const second = prefix + 'idea.'
  const center = width * .75
  const lineY = height * .54
  g.font = `400 74px ${handwriting}`
  g.textAlign = 'center'
  g.fillStyle = '#161617'
  g.fillText(first, center, lineY - 82)
  g.fillText(second, center, lineY)

  const ideaStart = center - g.measureText(second).width / 2 + g.measureText(prefix).width
  const ideaWidth = g.measureText('idea').width
  g.strokeStyle = '#FFD43B'
  g.lineWidth = 7
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(ideaStart, lineY + 19)
  g.quadraticCurveTo(ideaStart + ideaWidth * .46, lineY + 4, ideaStart + ideaWidth, lineY + 9)
  g.stroke()
}
