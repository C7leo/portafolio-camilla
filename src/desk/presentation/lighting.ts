import { Color, type DirectionalLight, type HemisphereLight, type SpotLight } from 'three'
import { tr } from '../../shared/presentation/language'

const presets = {
  dia: { sky: new Color(0xfff4e5), ground: new Color(0x2a201a), ambient: 1.2, sun: new Color(0xffd9a8), direct: 2.05 },
  tarde: { sky: new Color(0xffdfc7), ground: new Color(0x382132), ambient: 1.07, sun: new Color(0xffbc83), direct: 2.05 },
  noche: { sky: new Color(0xa5bfff), ground: new Color(0x2f3b70), ambient: .88, sun: new Color(0xffd083), direct: 0 },
} as const
const duration = 400
type Mode = keyof typeof presets
type Blend = Record<Mode, number>

function isPreset(value: string): value is Mode {
  return value === 'dia' || value === 'tarde' || value === 'noche'
}

export function connectLighting(ambient: HemisphereLight, sun: DirectionalLight, bulb: SpotLight, requestFrame: () => void) {
  const button = document.querySelector<HTMLButtonElement>('#ambiente')
  const popover = document.querySelector<HTMLElement>('#opciones-luz')
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const blend: Blend = { dia: 1, tarde: 0, noche: 0 }
  let selected: Mode = 'dia'
  let transition: { from: Blend; started: number } | undefined
  document.body.style.setProperty('--duracion-luz', `${duration}ms`)

  function update(now: number) {
    if (!transition) return false
    const { from, started } = transition
    const progress = reducedMotion.matches ? 1 : Math.max(0, Math.min(1, (now - started) / duration))
    const ease = progress * progress * (3 - 2 * progress)
    for (const mode of ['dia', 'tarde', 'noche'] as const) {
      blend[mode] = from[mode] * (1 - ease) + Number(mode === selected) * ease
    }

    const { dia, tarde, noche } = presets
    const mix = (day: number, afternoon: number, night: number) => day * blend.dia + afternoon * blend.tarde + night * blend.noche
    const color = (target: Color, day: Color, afternoon: Color, night: Color) => target.setRGB(
      mix(day.r, afternoon.r, night.r), mix(day.g, afternoon.g, night.g), mix(day.b, afternoon.b, night.b),
    )
    color(ambient.color, dia.sky, tarde.sky, noche.sky)
    color(ambient.groundColor, dia.ground, tarde.ground, noche.ground)
    color(sun.color, dia.sun, tarde.sun, noche.sun)
    ambient.intensity = mix(dia.ambient, tarde.ambient, noche.ambient)
    sun.intensity = mix(dia.direct, tarde.direct, noche.direct)
    bulb.intensity = 178 * blend.noche

    // Night fades the sun out with its day shadow intact. Only afternoon changes its angle.
    const x = -4.5 + (-6.4 + 4.5) * blend.tarde
    const y = 8.5 + (6.7 - 8.5) * blend.tarde
    if (sun.position.x !== x || sun.position.y !== y) {
      sun.position.set(x, y, -3.5)
      sun.shadow.needsUpdate = true
    }
    if (progress === 1) transition = undefined
    return progress < 1
  }

  const lighting = { blend, update }
  if (!button || !popover) return lighting

  // The book uses window clicks and arrow keys to turn its pages.
  const control = button.closest('.selector-luz')
  control?.addEventListener('click', event => event.stopPropagation())
  control?.addEventListener('keydown', event => event.stopPropagation())
  const options = popover.querySelectorAll<HTMLButtonElement>('[data-modo]')
  options.forEach(option => option.addEventListener('click', () => {
    const mode = option.dataset.modo
    if (!mode || !isPreset(mode)) return
    if (mode !== selected) {
      selected = mode
      transition = { from: { ...blend }, started: performance.now() }
      document.body.dataset.luz = mode
      requestFrame()
    }
    options.forEach(item => item.setAttribute('aria-pressed', String(item === option)))
    button.setAttribute('aria-label', tr('Iluminación del escritorio. ', 'Desk lighting. ') + option.textContent?.trim())
    popover.hidePopover()
    button.focus()
  }))
  return lighting
}
