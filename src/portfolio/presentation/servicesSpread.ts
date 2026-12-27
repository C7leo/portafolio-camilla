import { loadEditorialImage } from '../../shared/infrastructure/editorialImages'
import {
  siAngular, siDotnet, siFlutter, siGit, siKotlin, siPostman,
  siSpringboot, siSwagger, siTypescript, siVuedotjs,
} from 'simple-icons'
import { drawHighlight, handwriting } from './canvasArtwork'
import { tr } from '../../shared/presentation/language'

export const servicesSpreadWidth = 1536
export const servicesSpreadHeight = 1024

let illustration: HTMLImageElement | undefined
let arrows: HTMLImageElement | undefined
let fabric: HTMLImageElement | undefined
let sqlServer: HTMLImageElement | undefined
let python: HTMLImageElement | undefined
let postgres: HTMLImageElement | undefined
let docker: HTMLImageElement | undefined

export async function prepareServices() {
  [illustration, arrows, fabric, sqlServer, python, postgres, docker] = await Promise.all([
    loadEditorialImage('portfolio/services/stickers/services.webp'),
    loadEditorialImage('portfolio/services/arrows.svg'),
    loadEditorialImage('shared/stickers/about-microsoft-fabric.webp'),
    loadEditorialImage('shared/icons/microsoftsqlserver.svg'),
    loadEditorialImage('portfolio/services/stickers/services-python.webp'),
    loadEditorialImage('portfolio/services/stickers/services-postgresql.webp'),
    loadEditorialImage('portfolio/services/stickers/services-docker.webp'),
  ])
}

export function drawServicesSpread(g: CanvasRenderingContext2D, density = 1) {
  const width = servicesSpreadWidth
  const height = servicesSpreadHeight
  const ink = '#191a20'
  g.fillStyle = '#fff'
  g.fillRect(0, 0, width, height)

  if (illustration) {
    const scale = Math.min(width * .48 / illustration.naturalWidth, height * .8 / illustration.naturalHeight)
    const imageWidth = illustration.naturalWidth * scale
    const imageHeight = illustration.naturalHeight * scale
    g.save()
    g.shadowColor = 'rgba(36, 29, 26, .29)'
    g.shadowBlur = 13 * density
    g.shadowOffsetY = 7 * density
    g.drawImage(illustration, (width - imageWidth) / 2 - 22, height * .194, imageWidth, imageHeight)
    g.restore()
  }
  if (arrows) g.drawImage(arrows, 0, 0, width, height)

  const title = tr('SERVICIOS', 'SERVICES')
  const titleX = 66
  const titleY = 174
  const titleSize = 114
  g.font = `700 ${titleSize}px ${handwriting}`
  drawHighlight(g, titleX, titleY + 8, g.measureText(title).width, titleSize * .5)
  g.fillStyle = ink
  g.fillText(title, titleX, titleY)

  type ToolIcon = { path: string; hex: string } | HTMLImageElement
  type ToolSticker = { icon: ToolIcon | undefined; vinyl?: string; ink?: string; cut?: 'round' | 'shield' }
  const note = (x: number, y: number, heading: string[], body: string[], tools: ToolSticker[]) => {
    g.fillStyle = ink
    g.font = `700 57px ${handwriting}`
    heading.forEach((line, index) => g.fillText(line, x, y + 55 * index, 330))
    g.font = `400 31px ${handwriting}`
    body.forEach((line, index) => g.fillText(line, x, y + 103 + index * 36, 330))
    const top = y + 103 + (body.length - 1) * 36 + 26
    tools.forEach(({ icon, vinyl, ink: stickerInk, cut }, index) => {
      if (!icon) return
      const size = [65, 67, 63, 66, 64, 68, 64][index]
      const row = Math.floor(index / 4)
      const left = x + (index % 4) * 80 + row * 24
      const angle = [-9, 7, -5, 10, 6, -10, 5][index]
      const stagger = [0, 6, -2, 5, 1, -4, 2][index]
      g.save()
      g.translate(left + 30, top + 33 + row * 81 + stagger)
      g.rotate(angle * Math.PI / 180)
      g.shadowColor = 'rgba(36, 29, 26, .34)'
      g.shadowBlur = 9 * density
      g.shadowOffsetY = 5 * density
      if (vinyl) {
        const half = size / 2
        g.beginPath()
        if (cut === 'round') {
          g.arc(0, 0, half - 3, 0, Math.PI * 2)
        } else if (cut === 'shield') {
          g.moveTo(0, -half)
          g.quadraticCurveTo(5, -half, half - 5, -half + 11)
          g.quadraticCurveTo(half, -half + 13, half - 2, -half + 21)
          g.lineTo(half - 7, half - 14)
          g.quadraticCurveTo(half - 8, half - 9, 4, half - 1)
          g.quadraticCurveTo(0, half + 2, -5, half - 2)
          g.quadraticCurveTo(-half + 10, half - 9, -half + 7, half - 15)
          g.lineTo(-half + 2, -half + 21)
          g.quadraticCurveTo(-half, -half + 13, -half + 5, -half + 11)
          g.quadraticCurveTo(-5, -half, 0, -half)
          g.closePath()
        } else {
          g.roundRect(-half, -half + 3, size, size - 6, 13)
        }
        g.strokeStyle = '#fff'
        g.lineWidth = 8
        g.lineJoin = 'round'
        g.stroke()
        g.shadowColor = 'transparent'
        g.fillStyle = vinyl
        g.fill()
      }
      const graphicSize = vinyl ? size * .64 : size
      if ('path' in icon) {
        g.translate(-graphicSize / 2, -graphicSize / 2)
        g.scale(graphicSize / 24, graphicSize / 24)
        g.fillStyle = stickerInk ?? '#' + icon.hex
        g.fill(new Path2D(icon.path))
      } else {
        const scale = graphicSize / Math.max(icon.naturalWidth, icon.naturalHeight)
        const width = icon.naturalWidth * scale
        const height = icon.naturalHeight * scale
        g.drawImage(icon, -width / 2, -height / 2, width, height)
      }
      g.restore()
    })
  }
  note(69, 326, tr(['Desarrollo', 'de software'], ['Software', 'development']), tr([
    'Aplicaciones web y móviles,',
    'backend y APIs REST.',
  ], ['Web and mobile apps,', 'backends and REST APIs.']), [
    { icon: siTypescript, vinyl: '#cfe9ff', ink: '#1764a0' },
    { icon: siAngular, vinyl: '#ffe2ec', ink: '#b01950', cut: 'shield' },
    { icon: siVuedotjs, vinyl: '#d7f7e2', ink: '#157854', cut: 'shield' },
    { icon: siSpringboot, vinyl: '#e4f5c9', ink: '#3b761d', cut: 'round' },
    { icon: siDotnet, vinyl: '#eee3ff' },
    { icon: siFlutter, vinyl: '#def3ff', ink: '#09699e' },
    { icon: siKotlin, vinyl: '#eee2ff' },
  ])
  note(1180, 147, tr(['Ingeniería', 'de datos'], ['Data', 'engineering']), tr([
    'Integración, transformación',
    'y modelado de datos.',
  ], ['Data integration,', 'transformation and modeling.']), [{ icon: python }, { icon: postgres }, { icon: sqlServer, vinyl: '#ffe8e1' }, { icon: fabric }])
  note(1156, 521, tr(['Arquitectura', 'y calidad'], ['Architecture', 'and quality']), tr([
    'Sistemas modulares,',
    'documentación, pruebas',
    'y CI/CD.',
  ], ['Modular systems,', 'documentation, testing', 'and CI/CD.']), [
    { icon: siGit, vinyl: '#ffe3d7', cut: 'shield' },
    { icon: docker },
    { icon: siPostman, vinyl: '#ffd9bf', ink: '#ba3c15', cut: 'round' },
    { icon: siSwagger, vinyl: '#ddf7aa', ink: '#365b15', cut: 'round' },
  ])
}
