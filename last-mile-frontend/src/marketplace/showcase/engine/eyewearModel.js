// Lunettes procedurales (accessoires) : face en acetate laque, verres teintes, pont, charnieres metal,
// branches avec embouts. Les branches s'ecartent en vue eclatee.
import { BoxGeometry, CircleGeometry, CylinderGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { FLOOR_Y, assemble, createTintedGlassMaterial, mesh, part } from './stageKit.js'

const RIM_X = 0.62
const RIM_RADIUS = 0.5
const RIM_SQUASH = 0.78 // cercles legerement aplatis (verres ovales)
const FRONT_Y = FLOOR_Y + 0.6
const TEMPLE_LENGTH = 1.75
const OUTER_X = RIM_X + RIM_RADIUS + 0.06

export function createEyewearModel(materials) {
  // Face : deux cercles + tenons lateraux
  const rims = part('rims', 0, FRONT_Y, 0)
  for (const side of [-1, 1]) {
    const rim = mesh(new TorusGeometry(RIM_RADIUS, 0.055, 16, 72), materials.shell, `rims_${side < 0 ? 'left' : 'right'}`, [side * RIM_X, 0, 0])
    rim.scale.set(1, RIM_SQUASH, 1.4)
    const endpiece = mesh(new RoundedBoxGeometry(0.16, 0.14, 0.12, 2, 0.03), materials.shell, `rims_endpiece_${side < 0 ? 'left' : 'right'}`, [side * (OUTER_X - 0.04), 0.16, -0.02])
    rims.add(rim, endpiece)
  }

  // Verres teintes
  const lenses = part('lenses', 0, FRONT_Y, 0)
  const lensMaterial = createTintedGlassMaterial('#1e293b', 0.58, 'lenses_tint')
  for (const side of [-1, 1]) {
    const lens = mesh(new CircleGeometry(RIM_RADIUS - 0.02, 64), lensMaterial, `lenses_${side < 0 ? 'left' : 'right'}`, [side * RIM_X, 0, 0])
    lens.scale.set(1, RIM_SQUASH, 1)
    lens.renderOrder = 2
    lenses.add(lens)
  }

  // Pont metal + plaquettes
  const bridge = part('bridge', 0, FRONT_Y + 0.12, 0)
  const arch = mesh(new TorusGeometry(0.15, 0.03, 10, 32, Math.PI), materials.metal, 'bridge_arch', [0, -0.04, 0])
  bridge.add(arch)
  for (const side of [-1, 1]) {
    const pad = mesh(new RoundedBoxGeometry(0.06, 0.12, 0.04, 2, 0.015), materials.cushion, `bridge_pad_${side < 0 ? 'left' : 'right'}`, [side * 0.17, -0.3, -0.08])
    pad.rotation.z = side * -0.4
    bridge.add(pad)
  }

  // Charnieres
  const hinges = part('hinges', 0, FRONT_Y + 0.16, -0.1)
  for (const side of [-1, 1]) {
    const barrel = mesh(new CylinderGeometry(0.035, 0.035, 0.16, 16), materials.metal, `hinges_${side < 0 ? 'left' : 'right'}`, [side * OUTER_X, 0, 0])
    hinges.add(barrel)
  }

  // Branches : tige droite + embout incline + filet d'accent
  const temples = {}
  for (const side of [-1, 1]) {
    const name = `temple_${side < 0 ? 'left' : 'right'}`
    const temple = part(name, side * OUTER_X, FRONT_Y + 0.16, -0.12)
    temple.rotation.y = side * 0.06
    const arm = mesh(new BoxGeometry(0.05, 0.1, TEMPLE_LENGTH), materials.shell, `${name}_arm`, [0, 0, -TEMPLE_LENGTH / 2])
    const inlay = mesh(new BoxGeometry(0.052, 0.025, TEMPLE_LENGTH * 0.55), materials.accent, `${name}_inlay`, [0, 0.012, -TEMPLE_LENGTH * 0.32])
    const tip = mesh(new RoundedBoxGeometry(0.05, 0.09, 0.5, 2, 0.02), materials.shell, `${name}_tip`, [0, -0.17, -TEMPLE_LENGTH - 0.15])
    tip.rotation.x = 0.75
    temple.add(arm, inlay, tip)
    temples[name] = temple
  }

  return assemble('eyewear', { rims, lenses, bridge, hinges, ...temples }, {
    lenses: { part: 'lenses', position: [RIM_X + 0.2, 0.18, 0.03], normal: [0, 0, 1] },
    hinge: { part: 'hinges', position: [OUTER_X + 0.02, 0.05, 0], normal: [0.7, 0.3, 0.6] },
    temple: { part: 'temple_left', position: [-0.04, 0.05, -0.6], normal: [-1, 0.3, 0.2] },
  })
}
