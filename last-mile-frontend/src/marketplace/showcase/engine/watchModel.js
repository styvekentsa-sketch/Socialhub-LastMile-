// Montre connectee procedurale : boitier laque, vitre + cadran dessine (heure, anneaux d'activite),
// couronne et bouton, bracelet en deux brins formant une boucle, ardillon/boucle metal a l'arriere.
import { BoxGeometry, CylinderGeometry, PlaneGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  FLOOR_Y,
  assemble,
  coverTexture,
  createDarkMaterial,
  createPrintMaterial,
  createWatchFaceTexture,
  mesh,
  part,
} from './stageKit.js'

const LOOP_RADIUS = 0.82
const STRAP_WIDTH = 0.5
const CENTER_Y = FLOOR_Y + LOOP_RADIUS + 0.07
const CASE = { width: 0.8, height: 0.95, depth: 0.24 }
const CASE_Z = LOOP_RADIUS + 0.06

/** Demi-boucle de bracelet (bande plate) ; upper = brin du haut, sinon brin du bas. */
function strapGeometry(upper) {
  const geometry = new TorusGeometry(LOOP_RADIUS, 0.045, 10, 72, Math.PI)
  if (!upper) geometry.rotateZ(Math.PI)
  geometry.scale(1, 1, STRAP_WIDTH / 0.09)
  geometry.rotateY(Math.PI / 2)
  return geometry
}

export function createWatchModel(materials) {
  const dark = createDarkMaterial('watch_dark')

  const strapTop = part('strap_top', 0, CENTER_Y, 0)
  strapTop.add(mesh(strapGeometry(true), materials.cushion, 'strap_top_band'))
  const strapBottom = part('strap_bottom', 0, CENTER_Y, 0)
  strapBottom.add(mesh(strapGeometry(false), materials.cushion, 'strap_bottom_band'))

  // Boucle a l'arriere du poignet
  const buckle = part('buckle', 0, CENTER_Y, -LOOP_RADIUS - 0.055)
  const frame = mesh(new TorusGeometry(0.24, 0.026, 8, 48), materials.metal, 'buckle_frame')
  frame.scale.set(1.2, 0.8, 1)
  const prong = mesh(new BoxGeometry(0.03, 0.34, 0.03), materials.metal, 'buckle_prong')
  buckle.add(frame, prong)

  // Boitier (recolore), monte sur l'avant de la boucle
  const watchCase = part('case', 0, CENTER_Y, CASE_Z)
  watchCase.add(mesh(new RoundedBoxGeometry(CASE.width, CASE.height, CASE.depth, 6, 0.15), materials.shell, 'case_body'))
  watchCase.add(mesh(new RoundedBoxGeometry(CASE.width - 0.1, CASE.height - 0.1, 0.03, 2, 0.01), dark, 'case_sensor', [0, 0, -CASE.depth / 2 - 0.006]))

  // Vitre + cadran (texture dessinee, eclairage propre)
  const screen = part('screen', 0, CENTER_Y, CASE_Z + CASE.depth / 2 + 0.006)
  screen.add(mesh(new RoundedBoxGeometry(CASE.width - 0.06, CASE.height - 0.06, 0.02, 4, 0.13), dark, 'screen_glass'))
  const faceWidth = CASE.width - 0.18
  const faceHeight = CASE.height - 0.2
  const face = createWatchFaceTexture()
  coverTexture(face, 1, faceWidth / faceHeight)
  screen.add(mesh(new PlaneGeometry(faceWidth, faceHeight), createPrintMaterial(face, { emissive: true, name: 'screen_face' }), 'screen_face', [0, 0, 0.0106]))

  // Couronne + bouton lateral (cote droit)
  const crown = part('crown', CASE.width / 2 + 0.035, CENTER_Y + 0.16, CASE_Z)
  const knob = mesh(new CylinderGeometry(0.075, 0.075, 0.08, 32), materials.metal, 'crown_knob')
  knob.rotation.z = Math.PI / 2
  const ring = mesh(new TorusGeometry(0.06, 0.012, 8, 32), materials.accent, 'crown_ring', [0.042, 0, 0])
  ring.rotation.y = Math.PI / 2
  const button = mesh(new RoundedBoxGeometry(0.04, 0.2, 0.08, 2, 0.015), materials.metal, 'crown_button', [-0.012, -0.32, 0])
  crown.add(knob, ring, button)

  return assemble('smart_watch', { strap_top: strapTop, strap_bottom: strapBottom, buckle, case: watchCase, screen, crown }, {
    screen: { part: 'screen', position: [faceWidth * 0.3, faceHeight * 0.32, 0.03], normal: [0, 0, 1] },
    crown: { part: 'crown', position: [0.06, 0, 0.02], normal: [1, 0, 0.5] },
    strap: { part: 'strap_top', position: [0.17, LOOP_RADIUS + 0.05, 0.12], normal: [0, 1, 0.35] },
  })
}
