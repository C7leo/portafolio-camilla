import { Color, DirectionalLight, HemisphereLight, SpotLight, type Scene } from 'three'

const presets = {
  dia: { sky: new Color(0xfff4e5), ground: new Color(0x2a201a), ambient: 1.2, sun: new Color(0xffd9a8), direct: 2.05 },
  tarde: { sky: new Color(0xffdfc7), ground: new Color(0x382132), ambient: 1.07, sun: new Color(0xffbc83), direct: 2.05 },
  noche: { sky: new Color(0xa5bfff), ground: new Color(0x2f3b70), ambient: .88, sun: new Color(0xffd083), direct: 0 },
} as const
const duration = 400
type Mode = keyof typeof presets
type Blend = Record<Mode, number>

function createLighting(ambient: HemisphereLight, sun: DirectionalLight, bulb: SpotLight) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const blend: Blend = { dia: 1, tarde: 0, noche: 0 }
  let selected: Mode = 'dia'
  let transition: { from: Blend; started: number } | undefined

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

  return {
    blend,
    update,
    select(mode: Mode) {
      if (mode === selected) return false
      selected = mode
      transition = { from: { ...blend }, started: performance.now() }
      return true
    },
  }
}

export function createSceneLighting(scene: Scene, shadowSize: number) {
  const ambiente = new HemisphereLight(0xfff4e5, 0x2a201a, 1.2);
  scene.add(ambiente);
  const luz = new DirectionalLight(0xffd9a8, 2.05);
  luz.position.set(-4.5, 8.5, -3.5);
  luz.castShadow = true;
  luz.shadow.autoUpdate = false;
  luz.shadow.needsUpdate = true;
  luz.shadow.mapSize.setScalar(shadowSize);
  luz.shadow.normalBias = 0.02;
  scene.add(luz);
  const foco = new SpotLight(0xffd083, 0, 0, 0.65, 0.72, 2);
  foco.position.set(-2.2, 8.4, -1.8);
  foco.target.position.set(0, 0, 0);
  foco.shadow.mapSize.set(1024, 1024);
  foco.shadow.camera.far = 18;
  foco.shadow.normalBias = 0.025;
  // Keep both lights and shadow maps in the same shader layout in every theme.
  foco.castShadow = true;
  foco.shadow.autoUpdate = false;
  foco.shadow.needsUpdate = true;
  scene.add(foco, foco.target);
  const iluminacion = createLighting(ambiente, luz, foco);
  return {
    ...iluminacion,
    duration,
    invalidateSunShadow() { luz.shadow.needsUpdate = true },
    invalidateShadows() { luz.shadow.needsUpdate = foco.shadow.needsUpdate = true },
  }
}
