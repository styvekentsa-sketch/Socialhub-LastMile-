// Boite a outils commune des modeles 3D procéduraux par categorie (flacon, coffret, appareil, montre,
// lunettes, sac, volume minimal) : materiaux PBR recolorables, materiaux fixes (verre, verre teinte,
// caoutchouc, papier de soie), texture de la photo du produit et petits assistants de construction.
// Chaque modele est decoupe en parties nommees (Group) : vue eclatee, ressort et reperes du moteur commun.
import {
  CanvasTexture,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  TextureLoader,
} from 'three'
import { createBrushedBumpMap, createLeatherBumpMap } from './proceduralTextures.js'

/** Hauteur du sol : tous les modeles reposent a cette hauteur (ombre de contact du moteur juste dessous). */
export const FLOOR_Y = -1.25

const TEXTURE_TIMEOUT_MS = 8000

/**
 * Reglages PBR des quatre materiaux recolorables, par type d'objet. Les cles (shell, cushion, metal, accent)
 * sont celles que le moteur recolore a chaque changement de variante.
 */
const PROFILES = {
  default: {
    shell: { roughness: 0.34, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.2 },
    cushion: { roughness: 0.86, metalness: 0, bumpScale: 0.7 },
  },
  // Flacon : « shell » = le jus (liquide translucide), « cushion » = papier de l'etiquette
  perfume: {
    shell: { roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0.86 },
    cushion: { roughness: 0.72, metalness: 0, bumpScale: 0.15 },
  },
  // Appareil : dos en verre laque
  device: {
    shell: { roughness: 0.18, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 },
    cushion: { roughness: 0.8, metalness: 0, bumpScale: 0.3 },
  },
  // Sac et montre : cuir au grain marque
  bag: {
    shell: { roughness: 0.4, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.3 },
    cushion: { roughness: 0.78, metalness: 0, bumpScale: 1.3 },
  },
  watch: {
    shell: { roughness: 0.2, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 },
    cushion: { roughness: 0.82, metalness: 0, bumpScale: 1.1 },
  },
}

/**
 * Materiaux recolorables par variante. Les materiaux non utilises par un modele sont liberes par
 * loadModel (aucune ressource orpheline).
 */
export function createProductMaterials(variant, kind = 'default') {
  const profile = { ...PROFILES.default, ...PROFILES[kind] }
  const { bumpScale: cushionBump, ...cushion } = profile.cushion
  return {
    shell: new MeshPhysicalMaterial({ name: 'shell', color: variant.shell, ...profile.shell }),
    cushion: new MeshStandardMaterial({ name: 'cushion', color: variant.cushion, ...cushion, bumpMap: createLeatherBumpMap(), bumpScale: cushionBump }),
    metal: new MeshStandardMaterial({ name: 'metal', color: variant.metal, roughness: 0.28, metalness: 1, bumpMap: createBrushedBumpMap(), bumpScale: 0.5 }),
    accent: new MeshStandardMaterial({ name: 'accent', color: variant.accent, roughness: 0.22, metalness: 0.6, emissive: variant.accent, emissiveIntensity: 0.16 }),
  }
}

// ---------- Materiaux fixes (jamais recolores) ----------

/** Verre clair (flacon, vitre d'ecran) : transparent, sans ecriture de profondeur (tri correct). */
export const createGlassMaterial = (name = 'glass') => new MeshPhysicalMaterial({
  name, color: '#ffffff', roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02,
  transparent: true, opacity: 0.26, depthWrite: false, envMapIntensity: 1.6,
})

/** Verre teinte (verres de lunettes, objectifs). */
export const createTintedGlassMaterial = (color = '#1f2937', opacity = 0.62, name = 'lens') => new MeshPhysicalMaterial({
  name, color, roughness: 0.06, metalness: 0.1, clearcoat: 1, transparent: true, opacity, depthWrite: false, envMapIntensity: 1.4,
})

/** Caoutchouc / plastique sombre mat (boutons, joints). */
export const createDarkMaterial = (name = 'dark') => new MeshStandardMaterial({ name, color: '#14161b', roughness: 0.62, metalness: 0.2 })

/** Papier (papier de soie, carton interieur). */
export const createPaperMaterial = (color = '#f4f1ea', name = 'paper') => new MeshStandardMaterial({ name, color, roughness: 0.92, metalness: 0 })

/** Materiau imprime (photo du produit) ; emissive = petit eclairage propre (ecran). */
export const createPrintMaterial = (texture, { emissive = false, name = 'print' } = {}) => new MeshPhysicalMaterial({
  name,
  map: texture,
  roughness: emissive ? 0.22 : 0.5,
  metalness: 0,
  clearcoat: emissive ? 1 : 0.3,
  clearcoatRoughness: 0.15,
  ...(emissive ? { emissive: '#ffffff', emissiveMap: texture, emissiveIntensity: 0.45 } : {}),
})

// ---------- Textures ----------

const canvasTexture = (draw, width = 512, height = 512) => {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

const initialsOf = (label = '') => label.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]?.toUpperCase()).join('') || 'LM'

/** Texture de remplacement (produit sans photo ou photo illisible) : initiales sur un degrade sobre. */
export const createPlaceholderTexture = (label = '') => canvasTexture((context, size) => {
  const gradient = context.createLinearGradient(0, 0, size, size)
  gradient.addColorStop(0, '#1f2937')
  gradient.addColorStop(1, '#111827')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  context.fillStyle = '#f59e0b'
  context.font = `700 ${Math.round(size * 0.32)}px system-ui, sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(initialsOf(label), size / 2, size / 2)
})

/** Cadran de montre dessine (heure fixe 10:09, anneaux d'activite neutres) : aucune image externe. */
export const createWatchFaceTexture = () => canvasTexture((context, size) => {
  context.fillStyle = '#05070b'
  context.fillRect(0, 0, size, size)
  const center = size / 2
  const rings = [['#f8fafc', 0.36, 0.78], ['#94a3b8', 0.29, 0.62], ['#475569', 0.22, 0.48]]
  context.lineCap = 'round'
  for (const [color, radius, amount] of rings) {
    context.strokeStyle = 'rgba(148,163,184,0.18)'
    context.lineWidth = size * 0.05
    context.beginPath()
    context.arc(center, center * 1.12, size * radius, 0, Math.PI * 2)
    context.stroke()
    context.strokeStyle = color
    context.beginPath()
    context.arc(center, center * 1.12, size * radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * amount)
    context.stroke()
  }
  context.fillStyle = '#f8fafc'
  context.font = `600 ${Math.round(size * 0.13)}px system-ui, sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText('10:09', center, size * 0.14)
}, 512, 512)

/** Photo du produit en texture (CORS anonyme) ; null si absente, refusee ou trop lente. */
function loadPhotoTexture(url, signal) {
  if (!url) return Promise.resolve(null)
  return new Promise((resolve) => {
    let settled = false
    const finish = (texture) => {
      if (settled) {
        texture?.dispose()
        return
      }
      settled = true
      window.clearTimeout(timer)
      resolve(texture)
    }
    const timer = window.setTimeout(() => finish(null), TEXTURE_TIMEOUT_MS)
    signal?.addEventListener('abort', () => finish(null), { once: true })
    const loader = new TextureLoader()
    loader.setCrossOrigin('anonymous')
    loader.load(url, (texture) => {
      texture.colorSpace = SRGBColorSpace
      texture.anisotropy = 4
      finish(texture)
    }, undefined, () => finish(null))
  })
}

/** Photo du produit, ou initiales si elle manque : { texture, aspect }. */
export async function loadProductTexture(product, signal) {
  const texture = (await loadPhotoTexture(product?.image_url, signal)) || createPlaceholderTexture(product?.name)
  const image = texture.image
  const aspect = image?.width && image?.height ? image.width / image.height : 1
  return { texture, aspect }
}

/** Recadrage « cover » d'une texture sur une surface de proportions donnees (sans deformation). */
export function coverTexture(texture, imageAspect, surfaceAspect) {
  if (imageAspect > surfaceAspect) {
    texture.repeat.set(surfaceAspect / imageAspect, 1)
    texture.offset.set((1 - texture.repeat.x) / 2, 0)
  } else {
    texture.repeat.set(1, imageAspect / surfaceAspect)
    texture.offset.set(0, (1 - texture.repeat.y) / 2)
  }
}

// ---------- Construction ----------

export const mesh = (geometry, material, name, position = null) => {
  const item = new Mesh(geometry, material)
  item.name = name
  if (position) item.position.set(...position)
  return item
}

/** Partie nommee (Group) : unite de la vue eclatee. */
export const part = (name, x = 0, y = 0, z = 0) => {
  const group = new Group()
  group.name = name
  group.position.set(x, y, z)
  return group
}

/**
 * Assemble le resultat d'un modele : root contenant toutes les parties ; anchors = reperes ancres sur
 * une piece ({ part, position, normal } en coordonnees locales de la piece).
 */
export function assemble(name, parts, anchors = {}) {
  const root = new Group()
  root.name = name
  root.add(...Object.values(parts))
  return { root, parts, anchors }
}
