// Textures procedurales (aucun fichier image) : cartes de relief (bump) et cartes de normales
// pour les materiaux PBR du casque. Generees une fois sur un canvas puis transmises au GPU.
import { CanvasTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat } from 'three'

const createCanvas = (size) => {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  return canvas
}

// Generateur pseudo-aleatoire deterministe (rendu identique d'une session a l'autre)
const random = (seed) => () => {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

const toTexture = (canvas, repeat) => {
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = NoColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(repeat, repeat)
  texture.minFilter = LinearMipmapLinearFilter
  texture.magFilter = LinearFilter
  return texture
}

/** Metal brosse : stries fines (bump). */
export function createBrushedBumpMap(size = 256) {
  const canvas = createCanvas(size)
  const context = canvas.getContext('2d')
  const rand = random(7)
  context.fillStyle = '#808080'
  context.fillRect(0, 0, size, size)
  for (let y = 0; y < size; y += 1) {
    const shade = 110 + Math.floor(rand() * 40)
    context.fillStyle = `rgb(${shade},${shade},${shade})`
    context.fillRect(0, y, size, 1)
  }
  return toTexture(canvas, 2)
}

/** Cuir perfore des coussinets : grain + micro-perforations (bump). */
export function createLeatherBumpMap(size = 256) {
  const canvas = createCanvas(size)
  const context = canvas.getContext('2d')
  const rand = random(13)
  context.fillStyle = '#9a9a9a'
  context.fillRect(0, 0, size, size)
  for (let i = 0; i < 2600; i += 1) {
    const shade = 120 + Math.floor(rand() * 70)
    context.fillStyle = `rgba(${shade},${shade},${shade},0.5)`
    context.fillRect(rand() * size, rand() * size, 2, 2)
  }
  context.fillStyle = '#2a2a2a'
  for (let y = 8; y < size; y += 16) {
    for (let x = (y / 16) % 2 ? 8 : 0; x < size; x += 16) {
      context.beginPath()
      context.arc(x, y, 1.8, 0, Math.PI * 2)
      context.fill()
    }
  }
  return toTexture(canvas, 3)
}

/**
 * Grille du haut-parleur : carte de normales calculee a partir d'une carte de hauteur
 * (trous hexagonaux), par differences finies.
 */
export function createGrilleNormalMap(size = 128) {
  const height = new Float32Array(size * size)
  const spacing = 10
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const row = Math.round(y / spacing)
      const offset = row % 2 ? spacing / 2 : 0
      const cx = Math.round((x - offset) / spacing) * spacing + offset
      const cy = row * spacing
      const distance = Math.hypot(x - cx, y - cy)
      height[y * size + x] = distance < 3 ? 0 : 1
    }
  }
  const data = new Uint8Array(size * size * 4)
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)]
  const strength = 2.2
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength
      const length = Math.hypot(dx, dy, 1)
      const index = (y * size + x) * 4
      data[index] = Math.round(((-dx / length) * 0.5 + 0.5) * 255)
      data[index + 1] = Math.round(((-dy / length) * 0.5 + 0.5) * 255)
      data[index + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255)
      data[index + 3] = 255
    }
  }
  const texture = new DataTexture(data, size, size, RGBAFormat)
  texture.colorSpace = NoColorSpace
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.repeat.set(2, 2)
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** Ombre de contact douce (degrade radial) pour poser le produit. */
export function createContactShadowTexture(size = 128) {
  const canvas = createCanvas(size)
  const context = canvas.getContext('2d')
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(0,0,0,0.55)')
  gradient.addColorStop(0.55, 'rgba(0,0,0,0.18)')
  gradient.addColorStop(1, 'rgba(0,0,0,0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  return texture
}
