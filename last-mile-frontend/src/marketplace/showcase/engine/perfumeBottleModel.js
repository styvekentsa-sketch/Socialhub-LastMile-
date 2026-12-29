// Flacon de parfum procedural (beaute) : flacon en verre epais, jus colore, tube plongeur, col metal,
// bouchon et etiquette imprimee avec la photo de la boutique. Parties nommees pour la vue eclatee.
import { CylinderGeometry, PlaneGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  FLOOR_Y,
  assemble,
  coverTexture,
  createGlassMaterial,
  createPrintMaterial,
  createTintedGlassMaterial,
  loadProductTexture,
  mesh,
  part,
} from './stageKit.js'

const BODY = { width: 1.5, height: 1.7, depth: 0.85 }
const BODY_Y = FLOOR_Y + BODY.height / 2
const BODY_TOP = FLOOR_Y + BODY.height

export async function createPerfumeBottleModel(materials, { product, signal } = {}) {
  const { texture, aspect } = await loadProductTexture(product, signal)

  // Flacon : verre epais + fond massif
  const glass = createGlassMaterial('bottle_glass')
  const bottle = part('bottle', 0, BODY_Y, 0)
  const body = mesh(new RoundedBoxGeometry(BODY.width, BODY.height, BODY.depth, 6, 0.2), glass, 'bottle_glass')
  body.renderOrder = 2
  const base = mesh(new RoundedBoxGeometry(BODY.width - 0.08, 0.22, BODY.depth - 0.08, 4, 0.08), glass, 'bottle_base', [0, -BODY.height / 2 + 0.13, 0])
  base.renderOrder = 2
  bottle.add(body, base)

  // Jus (recolore par la variante)
  const liquid = part('liquid', 0, BODY_Y - 0.06, 0)
  const juice = mesh(new RoundedBoxGeometry(BODY.width - 0.18, BODY.height - 0.4, BODY.depth - 0.18, 5, 0.14), materials.shell, 'liquid_juice')
  juice.renderOrder = 1
  liquid.add(juice)

  // Tube plongeur
  const tube = part('tube', 0, BODY_Y, 0)
  const straw = mesh(new CylinderGeometry(0.025, 0.025, 1.45, 12), createTintedGlassMaterial('#e5e7eb', 0.55, 'tube_glass'), 'tube_straw', [0, -0.05, 0])
  straw.renderOrder = 3
  tube.add(straw)

  // Col : bague metal + jonc d'accent
  const collar = part('collar', 0, BODY_TOP, 0)
  const neck = mesh(new CylinderGeometry(0.19, 0.21, 0.2, 48), materials.metal, 'collar_neck', [0, 0.1, 0])
  const ring = mesh(new TorusGeometry(0.215, 0.022, 12, 64), materials.accent, 'collar_ring', [0, 0.02, 0])
  ring.rotation.x = Math.PI / 2
  collar.add(neck, ring)

  // Bouchon : cylindre metal + bande d'accent + disque sommital
  const cap = part('cap', 0, BODY_TOP + 0.15, 0)
  const capBody = mesh(new CylinderGeometry(0.34, 0.34, 0.62, 64), materials.metal, 'cap_body', [0, 0.31, 0])
  const capBand = mesh(new CylinderGeometry(0.346, 0.346, 0.06, 64), materials.accent, 'cap_band', [0, 0.1, 0])
  const capTop = mesh(new CylinderGeometry(0.3, 0.32, 0.03, 64), materials.accent, 'cap_top', [0, 0.635, 0])
  cap.add(capBody, capBand, capTop)

  // Etiquette : papier + impression de la photo publiee par la boutique (recadree, sans deformation)
  const labelZ = BODY.depth / 2 + 0.012
  const label = part('label', 0, BODY_Y - 0.05, labelZ)
  label.add(mesh(new RoundedBoxGeometry(0.94, 0.66, 0.018, 2, 0.008), materials.cushion, 'label_paper'))
  coverTexture(texture, aspect, 0.82 / 0.54)
  label.add(mesh(new PlaneGeometry(0.82, 0.54), createPrintMaterial(texture, { name: 'label_print' }), 'label_print', [0, 0, 0.0102]))

  return assemble('perfume_bottle', { bottle, liquid, tube, collar, cap, label }, {
    cap: { part: 'cap', position: [0.25, 0.44, 0.24], normal: [0.7, 0.2, 0.7] },
    label: { part: 'label', position: [0.3, 0.17, 0.03], normal: [0, 0, 1] },
    glass: { part: 'bottle', position: [-0.73, 0.5, 0.3], normal: [-0.8, 0.2, 0.6] },
  })
}
