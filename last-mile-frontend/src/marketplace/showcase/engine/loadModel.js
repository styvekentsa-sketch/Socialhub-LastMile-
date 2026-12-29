// Chargement du modele : GLB facultatif decoupe par noms de meshes, sinon modele procedural modulaire.
import { Box3, Group, Mesh, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { createHeadphoneMaterials, createProceduralHeadphones } from './headphonesModel.js'
import { createBagModel } from './bagModel.js'
import { createBoxPackagingModel } from './boxPackagingModel.js'
import { createDeviceModel } from './deviceModel.js'
import { disposeObject3D } from './dispose.js'
import { createEyewearModel } from './eyewearModel.js'
import { createMinimalModel } from './minimalModel.js'
import { createPerfumeBottleModel } from './perfumeBottleModel.js'
import { createProductMaterials } from './stageKit.js'
import { createWatchModel } from './watchModel.js'

/**
 * Modeles proceduraux disponibles (cle = scene.model.procedural). Chaque entree fournit des materiaux
 * recolorables par variante et un modele decoupe en parties nommees (vue eclatee, reperes).
 */
const PROCEDURAL_MODELS = {
  headphones: { createMaterials: createHeadphoneMaterials, createModel: createProceduralHeadphones },
  // Objets 3D multi-pieces par categorie (scenes/products.js choisit le modele selon le produit)
  perfume: { createMaterials: (variant) => createProductMaterials(variant, 'perfume'), createModel: createPerfumeBottleModel },
  box: { createMaterials: (variant) => createProductMaterials(variant), createModel: createBoxPackagingModel },
  device: { createMaterials: (variant) => createProductMaterials(variant, 'device'), createModel: createDeviceModel },
  watch: { createMaterials: (variant) => createProductMaterials(variant, 'watch'), createModel: createWatchModel },
  eyewear: { createMaterials: (variant) => createProductMaterials(variant), createModel: createEyewearModel },
  bag: { createMaterials: (variant) => createProductMaterials(variant, 'bag'), createModel: createBagModel },
  // Repli : volume minimaliste (jamais un simple cadre photo)
  minimal: { createMaterials: (variant) => createProductMaterials(variant), createModel: createMinimalModel },
}

/**
 * Libere les materiaux recolorables qu'un modele n'utilise pas (et leurs textures) : dispose() du moteur
 * parcourt la scene, un materiau absent de la scene resterait sinon orphelin.
 */
function releaseUnusedMaterials(root, materials) {
  const used = new Set()
  root.traverse((object) => {
    for (const material of [object.material].flat()) if (material) used.add(material)
  })
  const unused = new Group()
  for (const [key, material] of Object.entries(materials)) {
    if (used.has(material)) continue
    unused.add(new Mesh(undefined, material))
    delete materials[key]
  }
  if (unused.children.length) disposeObject3D(unused)
}

const TARGET_WIDTH = 2.7

/**
 * Le fichier existe-t-il vraiment ? En developpement, Vite renvoie index.html (200) pour un chemin inconnu :
 * on verifie donc le type de contenu, pas seulement le statut. Aucune requete GLTF sur un faux fichier.
 */
async function probeModel(url, signal) {
  if (!url) return false
  try {
    const response = await fetch(url, { method: 'HEAD', signal })
    const type = response.headers.get('content-type') || ''
    return response.ok && !type.includes('text/html')
  } catch {
    return false
  }
}

const findPart = (object, partsConfig) => {
  for (let node = object; node; node = node.parent) {
    const name = (node.name || '').toLowerCase()
    const match = partsConfig.find((config) => config.match.some((prefix) => name.startsWith(prefix)))
    if (match) return match.id
  }
  return null
}

/** Decoupe la scene GLB : chaque mesh rejoint le Group de sa partie (transformation monde conservee). */
function splitByMeshNames(gltfScene, partsConfig) {
  const root = new Group()
  root.name = 'showcase_gltf'
  root.add(gltfScene)
  gltfScene.updateMatrixWorld(true)

  // Mise a l'echelle et centrage (le modele peut etre exporte a n'importe quelle echelle)
  const box = new Box3().setFromObject(gltfScene)
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  const scale = TARGET_WIDTH / Math.max(size.x, size.y, size.z, 1e-3)
  gltfScene.scale.setScalar(scale)
  gltfScene.position.sub(center.multiplyScalar(scale))
  root.updateMatrixWorld(true)

  const parts = {}
  const meshes = []
  gltfScene.traverse((object) => { if (object.isMesh) meshes.push(object) })
  for (const meshObject of meshes) {
    const partId = findPart(meshObject, partsConfig) || 'body'
    if (!parts[partId]) {
      const group = new Group()
      group.name = partId
      root.add(group)
      parts[partId] = group
    }
    // attach() conserve la transformation monde en changeant de parent
    parts[partId].attach(meshObject)
  }
  return { root, parts }
}

/**
 * Retourne { root, parts, materials, source } ; source = 'gltf' | 'procedural'.
 * materials : materiaux recolorables par variante (procedural) ; pour un GLB, ceux dont le nom
 * contient shell / cushion / metal / accent.
 */
export async function loadShowcaseModel({ model: modelConfig, partsConfig, variant, signal }) {
  const url = modelConfig?.url
  const procedural = PROCEDURAL_MODELS[modelConfig?.procedural]
  if (!procedural) throw new Error(`Modele procedural inconnu : ${modelConfig?.procedural}`)

  if (url && await probeModel(url, signal)) {
    try {
      const gltf = await new GLTFLoader().loadAsync(url)
      const { root, parts } = splitByMeshNames(gltf.scene, partsConfig)
      const materials = {}
      root.traverse((object) => {
        const material = object.material
        if (!material?.name) return
        for (const key of ['shell', 'cushion', 'metal', 'accent']) {
          if (material.name.toLowerCase().includes(key)) materials[key] = material
        }
      })
      return { root, parts, materials, source: 'gltf' }
    } catch (error) {
      console.warn('[Vitrine] Modele GLB illisible, repli sur le modele procedural :', error?.message || error)
    }
  }
  const materials = procedural.createMaterials(variant)
  // createModel peut etre asynchrone (photo du produit chargee en texture)
  let built
  try {
    built = await procedural.createModel(materials, { product: modelConfig.product, options: modelConfig.options, signal })
  } catch (error) {
    // Construction interrompue : les materiaux deja crees ne doivent pas rester orphelins
    releaseUnusedMaterials(new Group(), materials)
    throw error
  }
  const { root, parts, anchors = {} } = built
  releaseUnusedMaterials(root, materials)
  // anchors : reperes ancres sur une piece du modele ({ part, position, normal } locaux a la piece)
  return { root, parts, materials, anchors, source: 'procedural' }
}
