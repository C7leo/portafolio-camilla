export const handwriting = '"Kalam", "Segoe Print", "Comic Sans MS", cursive'

export function drawHighlight(g: CanvasRenderingContext2D, x: number, baseline: number, span: number, thickness: number, color = 'rgba(255, 211, 63, .58)') {
  g.fillStyle = color
  g.beginPath()
  g.moveTo(x - 6, baseline - thickness)
  g.quadraticCurveTo(x + span * .5, baseline - thickness - 2, x + span + 8, baseline - thickness - 3)
  g.lineTo(x + span + 5, baseline + 2)
  g.quadraticCurveTo(x + span * .46, baseline + 4, x - 9, baseline + 6)
  g.closePath()
  g.fill()
}

export function drawPaperFibers(g: CanvasRenderingContext2D) {
  const { width, height } = g.canvas
  let seed = width + height
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  g.save()
  g.globalCompositeOperation = 'soft-light'
  g.lineCap = 'round'
  g.lineWidth = 1.4
  for (const color of ['#ffffffbb', '#3428389c']) {
    g.strokeStyle = color
    g.beginPath()
    for (let i = 0; i < width * height / 100; i++) {
      const x = random() * width
      const y = random() * height
      const angle = random() * Math.PI
      const length = 1.5 + random() * 6
      g.moveTo(x, y)
      g.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
    }
    g.stroke()
  }
  g.restore()
}
