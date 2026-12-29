// Appareil procedural (electronique : smartphone ou tablette) : chassis metal, vitre avant + ecran allume
// (photo de la boutique), dos en verre laque, module photo a objectifs, boutons lateraux.
import { BoxGeometry, CircleGeometry, CylinderGeometry, PlaneGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  FLOOR_Y,
  assemble,
  coverTexture,
  createDarkMaterial,
  createPrintMaterial,
  createTintedGlassMaterial,
  loadProductTexture,
  mesh,
  part,
} from './stageKit.js'

const FORMS = {
  phone: { width: 1.2, height: 2.3, depth: 0.13, radius: 0.16, lenses: [[-0.11, 0.11], [0.11, 0.11], [-0.11, -0.11]], module: 0.5 },
  tablet: { width: 1.8, height: 2.4, depth: 0.09, radius: 0.12, lenses: [[0, 0]], module: 0.3 },
}

export async function createDeviceModel(materials, { product, signal, options = {} } = {}) {
  const form = FORMS[options.form] || FORMS.phone
  const { width: W, height: H, depth: T, radius } = form
  const centerY = FLOOR_Y + H / 2 + 0.02
  const { texture, aspect } = await loadProductTexture(product, signal)
  const dark = createDarkMaterial('device_dark')

  // Chassis metal
  const frame = part('frame', 0, centerY, 0)
  frame.add(mesh(new RoundedBoxGeometry(W, H, T, 6, radius), materials.metal, 'frame_body'))

  // Dos en verre laque (recolore)
  const back = part('back', 0, centerY, -T / 2 - 0.006)
  back.add(mesh(new RoundedBoxGeometry(W - 0.04, H - 0.04, 0.02, 4, radius - 0.02), materials.shell, 'back_glass'))

  // Ecran : vitre noire + affichage (photo, eclairage propre) + capteur frontal
  const screen = part('screen', 0, centerY, T / 2 + 0.006)
  screen.add(mesh(new RoundedBoxGeometry(W - 0.04, H - 0.04, 0.02, 4, radius - 0.02), dark, 'screen_cover'))
  const displayWidth = W - 0.14
  const displayHeight = H - 0.18
  coverTexture(texture, aspect, displayWidth / displayHeight)
  screen.add(mesh(new PlaneGeometry(displayWidth, displayHeight), createPrintMaterial(texture, { emissive: true, name: 'screen_display' }), 'screen_display', [0, 0, 0.0106]))
  screen.add(mesh(new RoundedBoxGeometry(W * 0.24, 0.075, 0.006, 2, 0.03), dark, 'screen_sensor', [0, H / 2 - 0.16, 0.013]))

  // Module photo (dos, en haut a gauche) : plaque + objectifs + bagues d'accent
  const moduleSize = form.module
  const camera = part('camera', -W / 2 + moduleSize / 2 + 0.1, centerY + H / 2 - moduleSize / 2 - 0.1, -T / 2 - 0.035)
  camera.add(mesh(new RoundedBoxGeometry(moduleSize, moduleSize, 0.05, 4, Math.min(0.12, moduleSize / 3)), materials.shell, 'camera_plate'))
  const lensGlass = createTintedGlassMaterial('#0b1220', 0.85, 'camera_lens')
  for (const [index, [x, y]] of form.lenses.entries()) {
    const barrel = mesh(new CylinderGeometry(0.085, 0.09, 0.06, 32), dark, `camera_barrel_${index}`, [x, y, -0.045])
    barrel.rotation.x = Math.PI / 2
    const glass = mesh(new CircleGeometry(0.06, 32), lensGlass, `camera_glass_${index}`, [x, y, -0.076])
    glass.rotation.y = Math.PI
    const ring = mesh(new TorusGeometry(0.088, 0.012, 8, 40), materials.accent, `camera_ring_${index}`, [x, y, -0.074])
    camera.add(barrel, glass, ring)
  }

  // Boutons : marche (droite) et volume (gauche)
  const buttons = part('buttons', W / 2 + 0.008, centerY + H * 0.14, 0)
  buttons.add(mesh(new BoxGeometry(0.03, H * 0.13, T * 0.42), materials.metal, 'buttons_power'))
  const volume = part('volume', -W / 2 - 0.008, centerY + H * 0.18, 0)
  volume.add(
    mesh(new BoxGeometry(0.03, H * 0.08, T * 0.42), materials.metal, 'volume_up', [0, 0.1, 0]),
    mesh(new BoxGeometry(0.03, H * 0.08, T * 0.42), materials.metal, 'volume_down', [0, -0.12, 0]),
  )

  return assemble(`device_${options.form || 'phone'}`, { frame, back, screen, camera, buttons, volume }, {
    screen: { part: 'screen', position: [displayWidth * 0.28, displayHeight * 0.3, 0.02], normal: [0, 0, 1] },
    buttons: { part: 'buttons', position: [0.02, 0, 0], normal: [1, 0, 0.5] },
    camera: { part: 'camera', position: [form.lenses[0][0], form.lenses[0][1], -0.09], normal: [0, 0, -1] },
  })
}
