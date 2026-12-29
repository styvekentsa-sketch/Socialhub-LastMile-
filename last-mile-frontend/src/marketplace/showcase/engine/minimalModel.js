// Volume 3D minimaliste (repli pour tout produit sans modele dedie) : boite cylindrique laquee, bandeau
// d'accent, couvercle metal et medaillon frappe de la photo (ou des initiales) du produit.
import { CircleGeometry, CylinderGeometry, TorusGeometry } from 'three'
import { FLOOR_Y, assemble, coverTexture, createPrintMaterial, loadProductTexture, mesh, part } from './stageKit.js'

const RADIUS = 0.82
const HEIGHT = 1.25
const LID_HEIGHT = 0.34
const EMBLEM_RADIUS = 0.26

export async function createMinimalModel(materials, { product, signal } = {}) {
  const { texture, aspect } = await loadProductTexture(product, signal)

  const base = part('base', 0, FLOOR_Y + HEIGHT / 2, 0)
  base.add(mesh(new CylinderGeometry(RADIUS, RADIUS, HEIGHT, 96), materials.shell, 'base_body'))

  const band = part('band', 0, FLOOR_Y + HEIGHT - 0.32, 0)
  band.add(mesh(new CylinderGeometry(RADIUS + 0.014, RADIUS + 0.014, 0.08, 96, 1, true), materials.accent, 'band_strip'))

  const lid = part('lid', 0, FLOOR_Y + HEIGHT - 0.1, 0)
  lid.add(mesh(new CylinderGeometry(RADIUS + 0.035, RADIUS + 0.035, LID_HEIGHT, 96), materials.metal, 'lid_body', [0, LID_HEIGHT / 2, 0]))
  const seal = mesh(new TorusGeometry(RADIUS - 0.18, 0.02, 10, 96), materials.accent, 'lid_seal', [0, LID_HEIGHT + 0.005, 0])
  seal.rotation.x = Math.PI / 2
  lid.add(seal)

  // Medaillon : cerclage metal + impression de la photo du produit (initiales si absente)
  const emblem = part('emblem', 0, FLOOR_Y + 0.52, RADIUS - 0.02)
  const rim = mesh(new CylinderGeometry(EMBLEM_RADIUS, EMBLEM_RADIUS, 0.06, 64), materials.metal, 'emblem_rim')
  rim.rotation.x = Math.PI / 2
  coverTexture(texture, aspect, 1)
  emblem.add(rim, mesh(new CircleGeometry(EMBLEM_RADIUS - 0.035, 64), createPrintMaterial(texture, { name: 'emblem_print' }), 'emblem_print', [0, 0, 0.031]))

  return assemble('minimal_volume', { base, band, lid, emblem }, {
    lid: { part: 'lid', position: [0.45, LID_HEIGHT * 0.6, 0.64], normal: [0.5, 0.4, 0.8] },
    emblem: { part: 'emblem', position: [0.13, 0.14, 0.04], normal: [0, 0, 1] },
    band: { part: 'band', position: [-0.6, 0, 0.58], normal: [-0.7, 0, 0.7] },
  })
}
