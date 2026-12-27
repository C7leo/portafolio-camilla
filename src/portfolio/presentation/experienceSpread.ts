import { loadEditorialImage } from '../../shared/infrastructure/editorialImages'
import { drawHighlight, handwriting } from './canvasArtwork'
import { tr } from '../../shared/presentation/language'

export const experienceSpreadWidth = 1536
export const experienceSpreadHeight = 1024

let timeline: HTMLImageElement | undefined
let banbif: HTMLImageElement | undefined
let bcp: HTMLImageElement | undefined
export async function prepareExperience() {
  [timeline, banbif, bcp] = await Promise.all([
    loadEditorialImage('portfolio/experience/timeline.svg'),
    loadEditorialImage('portfolio/experience/banbif.svg'),
    loadEditorialImage('portfolio/experience/bcp.svg'),
  ])
}

export function drawExperienceSpread(g: CanvasRenderingContext2D) {
  const width = experienceSpreadWidth
  const height = experienceSpreadHeight
  const ink = '#24283a'
  g.fillStyle = '#fff'
  g.fillRect(0, 0, width, height)
  if (timeline) g.drawImage(timeline, 0, 0, width, height)

  const title = tr('EXPERIENCIA', 'EXPERIENCE')
  const titleY = 211
  g.font = `700 128px ${handwriting}`
  const titleWidth = g.measureText(title).width
  const titleX = (width - titleWidth) / 2
  drawHighlight(g, titleX, titleY + 13, titleWidth, 47, '#ffe16d')
  g.fillStyle = ink
  g.fillText(title, titleX, titleY)

  const entry = (logo: HTMLImageElement | undefined, name: string, x: number, top: number,
    date: string, role: string[], description: string[]) => {
    if (logo) {
      const scale = Math.min(255 / logo.naturalWidth, 74 / logo.naturalHeight)
      const logoHeight = logo.naturalHeight * scale
      g.drawImage(logo, x, top + 74 - logoHeight, logo.naturalWidth * scale, logoHeight)
    } else {
      g.font = `700 68px ${handwriting}`
      g.fillText(name, x, top + 66)
    }
    g.font = `700 38px ${handwriting}`
    g.fillText(date, x, top + 132)
    g.font = `700 36px ${handwriting}`
    role.forEach((line, index) => g.fillText(line, x, top + 195 + index * 42))
    g.font = `400 34px ${handwriting}`
    description.forEach((line, index) => g.fillText(line, x, top + 300 + index * 42))
  }

  entry(banbif, 'BanBif', 116, 319, tr('Agosto 2025 – Enero 2026', 'August 2025 – January 2026'), tr([
    'Practicante preprofesional',
    'de Mesa de Servicios TI.',
  ], ['IT Service Desk Intern.']), tr([
    'Gestión de incidencias, solicitudes,',
    'accesos y documentación de procesos.',
  ], ['Handled incidents, requests, access,', 'and process documentation.']))
  entry(bcp, 'BCP', 959, 426, tr('Febrero 2026 – Actualidad', 'February 2026 – Present'), tr([
    'Practicante preprofesional',
    'de Gobierno de Datos.',
  ], ['Data Governance Intern.']), tr([
    'Procesamiento, integración',
    'y análisis de datos mediante',
    'Python, SQL y Microsoft Fabric.',
  ], ['Processed, integrated and analyzed', 'data with Python, SQL', 'and Microsoft Fabric.']))
}
