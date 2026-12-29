// Coffret cadeau procedural (mode : vetements, chaussures) : base a parois, calage en carton + papier de soie,
// couvercle a jupe, ruban croise avec noeud, etiquette suspendue imprimee avec la photo de la boutique.
import { BoxGeometry, CylinderGeometry, PlaneGeometry, TorusGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  FLOOR_Y,
  assemble,
  coverTexture,
  createPaperMaterial,
  createPrintMaterial,
  loadProductTexture,
  mesh,
  part,
} from './stageKit.js'

const W = 2.2
const D = 1.5
const H = 0.9
const WALL = 0.05
const LID_SKIRT = 0.24
const LID_W = W + 0.07
const LID_D = D + 0.07

export async function createBoxPackagingModel(materials, { product, signal } = {}) {
  const { texture, aspect } = await loadProductTexture(product, signal)

  // Base : fond + quatre parois laquees
  const base = part('base', 0, FLOOR_Y, 0)
  base.add(
    mesh(new BoxGeometry(W, WALL, D), materials.shell, 'base_floor', [0, WALL / 2, 0]),
    mesh(new BoxGeometry(W, H, WALL), materials.shell, 'base_wall_front', [0, H / 2, D / 2 - WALL / 2]),
    mesh(new BoxGeometry(W, H, WALL), materials.shell, 'base_wall_back', [0, H / 2, -D / 2 + WALL / 2]),
    mesh(new BoxGeometry(WALL, H, D - WALL * 2), materials.shell, 'base_wall_left', [-W / 2 + WALL / 2, H / 2, 0]),
    mesh(new BoxGeometry(WALL, H, D - WALL * 2), materials.shell, 'base_wall_right', [W / 2 - WALL / 2, H / 2, 0]),
  )

  // Calage : plateau en carton + deux feuilles de papier de soie froissees
  const insert = part('insert', 0, FLOOR_Y, 0)
  const tray = mesh(new BoxGeometry(W - WALL * 2 - 0.02, 0.42, D - WALL * 2 - 0.02), createPaperMaterial('#cdb994', 'insert_card'), 'insert_tray', [0, WALL + 0.21, 0])
  const tissue = createPaperMaterial('#f7f4ee', 'insert_tissue')
  const sheetA = mesh(new RoundedBoxGeometry(W - 0.2, 0.03, D - 0.22, 2, 0.012), tissue, 'insert_tissue_a', [-0.04, 0.5, 0.02])
  sheetA.rotation.set(0.04, 0.03, -0.05)
  const sheetB = mesh(new RoundedBoxGeometry(W - 0.34, 0.03, D - 0.3, 2, 0.012), tissue, 'insert_tissue_b', [0.06, 0.55, -0.03])
  sheetB.rotation.set(-0.05, -0.06, 0.06)
  insert.add(tray, sheetA, sheetB)

  // Couvercle : plateau + jupe (recouvre le haut des parois)
  const lid = part('lid', 0, FLOOR_Y + H - LID_SKIRT + 0.04, 0)
  lid.add(
    mesh(new RoundedBoxGeometry(LID_W, 0.05, LID_D, 2, 0.015), materials.shell, 'lid_top', [0, LID_SKIRT - 0.025, 0]),
    mesh(new BoxGeometry(LID_W, LID_SKIRT, 0.035), materials.shell, 'lid_skirt_front', [0, LID_SKIRT / 2, LID_D / 2 - 0.0175]),
    mesh(new BoxGeometry(LID_W, LID_SKIRT, 0.035), materials.shell, 'lid_skirt_back', [0, LID_SKIRT / 2, -LID_D / 2 + 0.0175]),
    mesh(new BoxGeometry(0.035, LID_SKIRT, LID_D - 0.07), materials.shell, 'lid_skirt_left', [-LID_W / 2 + 0.0175, LID_SKIRT / 2, 0]),
    mesh(new BoxGeometry(0.035, LID_SKIRT, LID_D - 0.07), materials.shell, 'lid_skirt_right', [LID_W / 2 - 0.0175, LID_SKIRT / 2, 0]),
  )

  // Ruban croise + noeud (accent)
  const ribbonY = FLOOR_Y + H + 0.04
  const ribbon = part('ribbon', 0, ribbonY, 0)
  const band = 0.16
  ribbon.add(
    mesh(new BoxGeometry(LID_W + 0.012, 0.012, band), materials.accent, 'ribbon_band_x', [0, 0.006, 0]),
    mesh(new BoxGeometry(band, 0.014, LID_D + 0.012), materials.accent, 'ribbon_band_z', [0, 0.007, 0]),
    mesh(new BoxGeometry(0.012, LID_SKIRT, band), materials.accent, 'ribbon_drop_left', [-LID_W / 2 - 0.006, -LID_SKIRT / 2, 0]),
    mesh(new BoxGeometry(0.012, LID_SKIRT, band), materials.accent, 'ribbon_drop_right', [LID_W / 2 + 0.006, -LID_SKIRT / 2, 0]),
    mesh(new BoxGeometry(band, LID_SKIRT, 0.012), materials.accent, 'ribbon_drop_front', [0, -LID_SKIRT / 2, LID_D / 2 + 0.006]),
    mesh(new BoxGeometry(band, LID_SKIRT, 0.012), materials.accent, 'ribbon_drop_back', [0, -LID_SKIRT / 2, -LID_D / 2 - 0.006]),
  )
  for (const side of [-1, 1]) {
    const loop = mesh(new TorusGeometry(0.17, 0.04, 12, 40), materials.accent, `ribbon_loop_${side < 0 ? 'left' : 'right'}`, [side * 0.17, 0.11, 0])
    loop.rotation.set(Math.PI / 2 - 0.5, 0, side * 0.35)
    loop.scale.set(1, 0.55, 1)
    ribbon.add(loop)
  }
  ribbon.add(mesh(new CylinderGeometry(0.07, 0.08, 0.1, 24), materials.accent, 'ribbon_knot', [0, 0.06, 0]))

  // Etiquette suspendue : carton + impression de la photo, appuyee contre la face avant
  const tag = part('tag', 0.58, FLOOR_Y + 0.44, D / 2 + 0.05)
  tag.rotation.set(-0.1, -0.12, 0.08)
  const tagPaper = createPaperMaterial('#f4f1ea', 'tag_card')
  tag.add(mesh(new RoundedBoxGeometry(0.52, 0.72, 0.014, 2, 0.006), tagPaper, 'tag_card'))
  coverTexture(texture, aspect, 0.44 / 0.48)
  tag.add(mesh(new PlaneGeometry(0.44, 0.48), createPrintMaterial(texture, { name: 'tag_print' }), 'tag_print', [0, -0.07, 0.0085]))
  const eyelet = mesh(new TorusGeometry(0.035, 0.01, 8, 24), materials.metal, 'tag_eyelet', [0, 0.29, 0.008])
  tag.add(eyelet)

  return assemble('box_packaging', { base, insert, lid, ribbon, tag }, {
    lid: { part: 'lid', position: [-0.72, LID_SKIRT * 0.55, LID_D / 2 + 0.01], normal: [0, 0.3, 1] },
    // Calage visible seulement couvercle ouvert (vue eclatee)
    insert: { part: 'insert', position: [-0.55, 0.58, 0.35], normal: [0, 1, 0.4], minExplode: 0.45 },
    tag: { part: 'tag', position: [0.13, 0.16, 0.02], normal: [0, 0, 1] },
  })
}
