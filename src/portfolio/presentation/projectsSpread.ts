import { loadEditorialImage } from '../../shared/infrastructure/editorialImages'
import { siGithub } from 'simple-icons'
import { drawHighlight, handwriting } from './canvasArtwork'
import { tr } from '../../shared/presentation/language'

export const projectsSpreadWidth = 1536
export const projectsSpreadHeight = 1024

// The title and SmartCampus open the spread, followed by alternating photo and caption cells.
const projects: [string, [string, string], string, string, number, number, number][] = [
  ['SmartCampus', ['Gestión académica con microservicios', 'Academic management with microservices'], 'smartcampus', 'SmartCampus-Grupo1-FundamentoArqui/lumina-smartcampus-backendV2', 0, 3, 2],
  ['Veyra', ['Coordinación de cuidados', 'Care coordination'], 'veyra', 'upc-pre-1ASI0732-2610-16880-NovaTech/Veyra-Frontend-Application', 1, 0, 1],
  ['Courtly', ['Reservas deportivas', 'Sports court reservations'], 'courtly', 'UPC-1ACC0238-202610-3248-Courtly/courtly_mobile_app', 1, 2, 3],
  ['Harmonix', ['Finanzas compartidas', 'Shared finances'], 'harmonix', '1ASI0730-2520-7432-G1-Harmonix/BackEnd', 2, 1, 0],
  ['NutriSend', ['Servicios nutricionales', 'Nutrition services'], 'nutrisend', 'Open-Source-SI729-2402-SV54/nutrisend-platform', 2, 3, 2],
  ['SpotFinder', ['Estacionamientos conectados', 'Connected parking'], 'spotfinder', 'Emergentes-Trackmind/BackEnd-SpotFinder', 3, 0, 1],
  ['EduSpace', ['Reuniones educativas', 'Educational meetings'], 'eduspace', 'FullStack-Fury/eduspace-frontend', 3, 2, 3],
]

const columnWidth = projectsSpreadWidth / 4
const rowHeight = projectsSpreadHeight / 4
const captionInset = 42
const linkInset = 8
const linkWidth = 68
const linkHeight = 68
const photos = new Map<string, HTMLImageElement>()
let githubSticker: HTMLImageElement | undefined

const projectEntries = projects.map(([name, description, image, repository, row, photoColumn, textColumn], index) => ({
    name, description, image, photoColumn, row,
    stickerAngle: [-8, 6, -5, 7, -7, 5, -6][index] * Math.PI / 180,
    link: {
      name, url: 'https://github.com/' + repository,
      x: textColumn * columnWidth + captionInset - linkInset, y: row * rowHeight + 166,
      width: linkWidth, height: linkHeight,
    },
}))

export const projectLinks = projectEntries.map(entry => entry.link)

export async function prepareProjects() {
  await Promise.all([
    loadEditorialImage('shared/stickers/about-github.webp').then(image => { githubSticker = image }),
    ...projectEntries.map(async ({ image }) => {
      const photo = await loadEditorialImage(`portfolio/projects/${image}-640.webp`)
      if (photo) photos.set(image, photo)
    }),
  ])
}

export function drawProjectsSpread(g: CanvasRenderingContext2D, density = 1) {
  const github = new Path2D(siGithub.path)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, projectsSpreadWidth, projectsSpreadHeight)

  const title = tr('PROYECTOS', 'PROJECTS')
  const titleX = 48
  const titleWidth = 2 * columnWidth - 2 * titleX
  g.font = `700 100px ${handwriting}`
  const titleSize = Math.floor(100 * titleWidth / g.measureText(title).width)
  g.font = `700 ${titleSize}px ${handwriting}`
  const titleMetrics = g.measureText(title)
  const titleY = (rowHeight + titleMetrics.actualBoundingBoxAscent - titleMetrics.actualBoundingBoxDescent) / 2
  drawHighlight(g, titleX, titleY + 7, titleMetrics.width, titleSize * .5)
  g.fillStyle = '#111'
  g.fillText(title, titleX, titleY)
  g.font = `400 38px ${handwriting}`
  g.fillText(tr('Académicos', 'Academic'), titleX + 5, titleY + 56)

  for (const { name, description, image, photoColumn, row, link, stickerAngle } of projectEntries) {
    const photo = photos.get(image)
    if (photo) {
      const scale = Math.max(columnWidth / photo.naturalWidth, rowHeight / photo.naturalHeight)
      const width = columnWidth / scale
      const height = rowHeight / scale
      // Preserve the logos printed at the left of the wider project images.
      g.drawImage(photo, 0, (photo.naturalHeight - height) / 2,
        width, height, photoColumn * columnWidth, row * rowHeight, columnWidth, rowHeight)
    }

    const y = row * rowHeight
    const x = link.x + linkInset
    const captionWidth = columnWidth - 2 * captionInset
    g.font = `700 42px ${handwriting}`
    g.fillText(name, x, y + 92, captionWidth)
    g.font = `400 30px ${handwriting}`
    let line = ''
    let baseline = y + 130
    for (const word of tr(...description).split(' ')) {
      const next = line ? line + ' ' + word : word
      if (line && g.measureText(next).width > captionWidth) {
        g.fillText(line, x, baseline)
        line = word
        baseline += 31
      } else {
        line = next
      }
    }
    g.fillText(line, x, baseline)

    g.save()
    g.translate(link.x + linkWidth / 2, link.y + linkHeight / 2)
    g.rotate(stickerAngle)
    if (githubSticker) {
      const width = 58
      const height = width * githubSticker.naturalHeight / githubSticker.naturalWidth
      g.shadowColor = 'rgba(47,35,27,.34)'
      g.shadowBlur = 6 * density
      g.shadowOffsetY = 3 * density
      g.drawImage(githubSticker, -width / 2, -height / 2, width, height)
    } else {
      g.translate(-21, -21)
      g.scale(1.75, 1.75)
      g.fill(github)
    }
    g.restore()
  }
}
