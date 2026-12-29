// Modele procedural modulaire du casque (repli quand aucun .glb n'est fourni).
// Chaque sous-partie est un Group nomme (cf. PARTS dans showcaseConfig) : la vue eclatee et les reperes
// fonctionnent a l'identique avec un modele GLB decoupe par noms de meshes.
import {
  CircleGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  TorusGeometry,
} from 'three'
import { createBrushedBumpMap, createGrilleNormalMap, createLeatherBumpMap } from './proceduralTextures.js'

const CUP_X = 1.17
const CUP_Y = -0.72

/** Materiaux PBR partages (une seule instance par type : la variante de coloris les met a jour). */
export function createHeadphoneMaterials(variant) {
  const brushed = createBrushedBumpMap()
  const leather = createLeatherBumpMap()
  const grille = createGrilleNormalMap()
  return {
    shell: new MeshPhysicalMaterial({ name: 'shell', color: variant.shell, roughness: 0.38, metalness: 0.15, clearcoat: 0.7, clearcoatRoughness: 0.18 }),
    cushion: new MeshStandardMaterial({ name: 'cushion', color: variant.cushion, roughness: 0.82, metalness: 0, bumpMap: leather, bumpScale: 1.4 }),
    metal: new MeshStandardMaterial({ name: 'metal', color: variant.metal, roughness: 0.28, metalness: 1, bumpMap: brushed, bumpScale: 0.6 }),
    accent: new MeshStandardMaterial({ name: 'accent', color: variant.accent, roughness: 0.22, metalness: 0.65, emissive: variant.accent, emissiveIntensity: 0.12 }),
    grille: new MeshStandardMaterial({ name: 'grille', color: '#2b2f36', roughness: 0.45, metalness: 0.85, normalMap: grille, side: DoubleSide }),
  }
}

const mesh = (geometry, material, name) => {
  const item = new Mesh(geometry, material)
  item.name = name
  item.castShadow = false
  return item
}

const part = (name, x = 0, y = 0, z = 0) => {
  const group = new Group()
  group.name = name
  group.position.set(x, y, z)
  return group
}

/** Construit le casque ; side = -1 (gauche) ou 1 (droite) pour les pieces symetriques. */
export function createProceduralHeadphones(materials) {
  const root = new Group()
  root.name = 'headphones_procedural'
  const parts = {}

  // Arceau + coussin d'arceau
  const headband = part('headband')
  headband.add(mesh(new TorusGeometry(1.08, 0.075, 24, 120, Math.PI), materials.shell, 'headband_shell'))
  const pad = mesh(new TorusGeometry(1.0, 0.058, 18, 90, Math.PI * 0.7), materials.cushion, 'headband_pad')
  pad.rotation.z = Math.PI * 0.15
  headband.add(pad)
  parts.headband = headband

  for (const side of [-1, 1]) {
    const suffix = side < 0 ? 'left' : 'right'

    // Coulisse metallique
    const slider = part(`slider_${suffix}`, side * 1.08, -0.25, 0)
    slider.add(mesh(new CylinderGeometry(0.034, 0.034, 0.5, 20), materials.metal, `slider_${suffix}_rod`))
    parts[`slider_${suffix}`] = slider

    // Coque d'oreillette : coque, anneau d'accent, plaque logo
    const cup = part(`cup_${suffix}`, side * CUP_X, CUP_Y, 0)
    const shell = mesh(new CylinderGeometry(0.5, 0.46, 0.34, 72), materials.shell, `cup_${suffix}_shell`)
    shell.rotation.z = Math.PI / 2
    cup.add(shell)
    const ring = mesh(new TorusGeometry(0.475, 0.026, 14, 72), materials.accent, `cup_${suffix}_accent`)
    ring.rotation.y = Math.PI / 2
    ring.position.x = side * 0.17
    cup.add(ring)
    const plate = mesh(new CylinderGeometry(0.2, 0.2, 0.025, 48), materials.metal, `cup_${suffix}_plate`)
    plate.rotation.z = Math.PI / 2
    plate.position.x = side * 0.178
    cup.add(plate)
    parts[`cup_${suffix}`] = cup

    // Haut-parleur (grille perforee)
    const driver = part(`driver_${suffix}`, side * 0.95, CUP_Y, 0)
    const grille = mesh(new CircleGeometry(0.3, 56), materials.grille, `driver_${suffix}_grille`)
    grille.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2
    driver.add(grille)
    parts[`driver_${suffix}`] = driver

    // Coussinet en cuir perfore
    const cushion = part(`cushion_${suffix}`, side * 0.93, CUP_Y, 0)
    const ring2 = mesh(new TorusGeometry(0.36, 0.12, 28, 72), materials.cushion, `cushion_${suffix}_ring`)
    ring2.rotation.y = Math.PI / 2
    ring2.scale.set(1, 1, 0.75)
    cushion.add(ring2)
    parts[`cushion_${suffix}`] = cushion
  }

  Object.values(parts).forEach((group) => root.add(group))
  return { root, parts }
}
