// Sac a main procedural (mode, maroquinerie) : corps en cuir graine, rabat lisse avec passepoil,
// fermoir tournant, anse et anneaux metal. Le rabat s'ouvre et l'anse se souleve en vue eclatee.
import { BoxGeometry, CylinderGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { FLOOR_Y, assemble, mesh, part } from './stageKit.js'

const W = 2.0
const H = 1.3
const D = 0.72
const TOP = FLOOR_Y + H
const HANDLE_RADIUS = 0.55

export function createBagModel(materials) {
  // Corps : cuir graine (recolore)
  const body = part('body', 0, FLOOR_Y + H / 2, 0)
  body.add(mesh(new RoundedBoxGeometry(W, H, D, 6, 0.16), materials.cushion, 'body_leather'))
  for (const side of [-1, 1]) {
    // Soufflets lateraux legerement en retrait
    body.add(mesh(new RoundedBoxGeometry(0.04, H - 0.2, D - 0.2, 2, 0.015), materials.shell, `body_gusset_${side < 0 ? 'left' : 'right'}`, [side * (W / 2 + 0.005), 0, 0]))
  }

  // Rabat : dessus + retombee avant, cuir lisse, passepoil d'accent
  const flap = part('flap', 0, TOP, D / 2)
  flap.add(
    mesh(new RoundedBoxGeometry(W + 0.04, 0.05, D + 0.04, 2, 0.02), materials.shell, 'flap_top', [0, 0.025, -D / 2]),
    mesh(new RoundedBoxGeometry(W + 0.04, 0.64, 0.05, 2, 0.02), materials.shell, 'flap_front', [0, -0.3, 0.025]),
    mesh(new BoxGeometry(W + 0.02, 0.022, 0.02), materials.accent, 'flap_piping', [0, -0.615, 0.055]),
  )

  // Fermoir tournant
  const clasp = part('clasp', 0, TOP - 0.55, D / 2 + 0.065)
  const plate = mesh(new RoundedBoxGeometry(0.38, 0.24, 0.04, 3, 0.012), materials.metal, 'clasp_plate')
  const inset = mesh(new RoundedBoxGeometry(0.26, 0.12, 0.02, 2, 0.008), materials.accent, 'clasp_inset', [0, 0, 0.025])
  const knob = mesh(new CylinderGeometry(0.045, 0.045, 0.05, 24), materials.metal, 'clasp_knob', [0, 0, 0.045])
  knob.rotation.x = Math.PI / 2
  clasp.add(plate, inset, knob)

  // Anse (arc) + anneaux de fixation
  const handle = part('handle', 0, TOP + 0.08, 0)
  handle.add(mesh(new TorusGeometry(HANDLE_RADIUS, 0.05, 14, 64, Math.PI), materials.shell, 'handle_strap'))
  const rings = part('rings', 0, TOP + 0.06, 0)
  for (const side of [-1, 1]) {
    const ring = mesh(new TorusGeometry(0.075, 0.018, 10, 32), materials.metal, `rings_${side < 0 ? 'left' : 'right'}`, [side * HANDLE_RADIUS, 0, 0])
    ring.rotation.y = Math.PI / 2
    rings.add(ring)
  }

  return assemble('handbag', { body, flap, clasp, handle, rings }, {
    clasp: { part: 'clasp', position: [0.13, 0.07, 0.04], normal: [0, 0, 1] },
    handle: { part: 'handle', position: [0.32, HANDLE_RADIUS * 0.82, 0.05], normal: [0.3, 1, 0.6] },
    leather: { part: 'body', position: [-0.72, -0.32, D / 2 + 0.01], normal: [0, 0, 1] },
  })
}
