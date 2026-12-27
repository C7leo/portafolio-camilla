import type { DirectionalLight, HemisphereLight, SpotLight } from 'three'
import { tr } from '../../shared/presentation/language'

const presets = {
  dia: { sky: 0xfff4e5, ground: 0x2a201a, ambient: 1.2, sun: 0xffd9a8, direct: 2.05, direction: [-4.5, 8.5, -3.5] },
  tarde: { sky: 0xffdfc7, ground: 0x382132, ambient: 1.07, sun: 0xffbc83, direct: 2.05, direction: [-6.4, 6.7, -3.5] },
  noche: { sky: 0xa5bfff, ground: 0x2f3b70, ambient: .88, sun: 0xffd083, direct: 0, direction: [-2.2, 8.4, -1.8] },
} as const

function isPreset(value: string): value is keyof typeof presets {
  return value === 'dia' || value === 'tarde' || value === 'noche'
}

export function connectLighting(ambient: HemisphereLight, sun: DirectionalLight, bulb: SpotLight, onFrame: () => void) {
  const button = document.querySelector<HTMLButtonElement>('#ambiente')
  const popover = document.querySelector<HTMLElement>('#opciones-luz')
  if (!button || !popover) return

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  let animation = 0

  const apply = (mode: keyof typeof presets) => {
    const next = presets[mode]
    document.body.dataset.luz = mode
    cancelAnimationFrame(animation)

    const startSky = ambient.color.clone()
    const startGround = ambient.groundColor.clone()
    const startSun = sun.color.clone()
    const startPosition = sun.position.clone()
    const startAmbient = ambient.intensity
    const startDirect = sun.intensity
    const startBulb = bulb.intensity
    const endBulb = mode === 'noche' ? 178 : 0
    const endSky = startSky.clone().setHex(next.sky)
    const endGround = startGround.clone().setHex(next.ground)
    const endSun = startSun.clone().setHex(next.sun)
    const [x, y, z] = next.direction
    const endPosition = startPosition.clone().set(x, y, z)
    const started = performance.now()

    function draw(now: number) {
      const progress = reducedMotion.matches ? 1 : Math.min(1, (now - started) / 440)
      const ease = progress * progress * (3 - 2 * progress)
      ambient.color.lerpColors(startSky, endSky, ease)
      ambient.groundColor.lerpColors(startGround, endGround, ease)
      sun.color.lerpColors(startSun, endSun, ease)
      sun.position.lerpVectors(startPosition, endPosition, ease)
      ambient.intensity = startAmbient + (next.ambient - startAmbient) * ease
      sun.intensity = startDirect + (next.direct - startDirect) * ease
      bulb.intensity = startBulb + (endBulb - startBulb) * ease
      bulb.visible = bulb.intensity > 0
      bulb.castShadow = bulb.intensity >= 89
      sun.castShadow = !bulb.castShadow
      onFrame()
      if (progress < 1) animation = requestAnimationFrame(draw)
    }

    if (reducedMotion.matches) draw(started)
    else animation = requestAnimationFrame(draw)
  }

  // The book uses window clicks and arrow keys to turn its pages.
  const control = button.closest('.selector-luz')
  control?.addEventListener('click', event => event.stopPropagation())
  control?.addEventListener('keydown', event => event.stopPropagation())
  const options = popover.querySelectorAll<HTMLButtonElement>('[data-modo]')
  options.forEach(option => option.addEventListener('click', () => {
    const mode = option.dataset.modo
    if (!mode || !isPreset(mode)) return
    apply(mode)
    options.forEach(item => item.setAttribute('aria-pressed', String(item === option)))
    button.setAttribute('aria-label', tr('Iluminación del escritorio. ', 'Desk lighting. ') + option.textContent?.trim())
    popover.hidePopover()
    button.focus()
  }))
}
