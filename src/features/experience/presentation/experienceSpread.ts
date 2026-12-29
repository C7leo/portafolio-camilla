import { experience } from '../domain/experience'
import { loadEditorialImage } from '../../../shared/infrastructure/editorialImages'
import { drawHighlight, handwriting } from '../../../shared/graphics/canvasArtwork'
import { tr } from '../../../shared/i18n/language'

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

  const locations = [[banbif, 116, 319], [bcp, 959, 426]] as const
  experience.forEach(({ company, start, end, role, description }, index) => {
    const [logo, x, y] = locations[index]
    entry(logo, company, x, y, tr(...start[1]) + ' – ' + tr(...end[1]), tr(...role), tr(...description))
  })
}
