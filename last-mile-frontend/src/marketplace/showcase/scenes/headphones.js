// Scene « Casque Bluetooth Studio » : scene 3D complete (modele procedural modulaire, vue eclatee,
// reperes, coloris, 5 chapitres pilotes par le defilement). Pure configuration : aucun import three.js,
// ce fichier peut etre lu par l'accueil ou la fiche produit sans charger le moteur 3D.

const SHOWCASE_PRODUCT = {
  // Produit reel du catalogue (boutique de demonstration) : sert au CTA « Ajouter au panier »
  name: 'Casque Bluetooth Studio',
  shopSlug: 'boutique-demo',
}

/**
 * Modele GLB facultatif. Pour l'utiliser : deposer le fichier dans public/ (ex. public/models/casque-studio.glb)
 * puis renseigner son chemin ici. Il est alors charge et decoupe par noms de meshes (voir PARTS[].match) ;
 * s'il est absent ou illisible, le modele procedural modulaire prend le relais.
 * Aucun fichier n'est fourni : null = modele procedural direct, sans aucune requete (pas de 404 en production).
 */
const MODEL_URL = null

/**
 * Parties nommees du casque. Un mesh GLB est rattache a une partie si son nom (ou celui d'un parent)
 * commence par l'une des cles de « match » (insensible a la casse). Les autres meshes restent dans « body ».
 * explode : deplacement de la partie en vue eclatee (unites de la scene).
 */
const PARTS = [
  { id: 'headband', match: ['headband', 'arceau'], explode: [0, 0.75, 0] },
  { id: 'slider_left', match: ['slider_left', 'slider_l'], explode: [-0.42, 0.32, 0] },
  { id: 'slider_right', match: ['slider_right', 'slider_r'], explode: [0.42, 0.32, 0] },
  { id: 'cup_left', match: ['cup_left', 'cup_l', 'earcup_left'], explode: [-0.85, -0.12, -0.1] },
  { id: 'cup_right', match: ['cup_right', 'cup_r', 'earcup_right'], explode: [0.85, -0.12, -0.1] },
  { id: 'driver_left', match: ['driver_left', 'driver_l'], explode: [-0.35, -0.05, 0.55] },
  { id: 'driver_right', match: ['driver_right', 'driver_r'], explode: [0.35, -0.05, 0.55] },
  { id: 'cushion_left', match: ['cushion_left', 'cushion_l', 'pad_left'], explode: [0.32, 0.02, 0.32] },
  { id: 'cushion_right', match: ['cushion_right', 'cushion_r', 'pad_right'], explode: [-0.32, 0.02, 0.32] },
]

/**
 * Reperes 3D : ancre locale dans une partie + normale (le repere est masque quand il tourne le dos a la camera).
 */
const HOTSPOTS = [
  { id: 'cushion', part: 'cushion_left', position: [-0.05, 0.24, 0.28], normal: [0.2, 0.4, 1] },
  { id: 'driver', part: 'driver_right', position: [0.02, 0.05, 0.08], normal: [0, 0, 1] },
  { id: 'battery', part: 'cup_right', position: [0.12, 0.22, 0.38], normal: [0.6, 0.3, 1] },
  { id: 'wireless', part: 'headband', position: [0, 1.13, 0.07], normal: [0, 1, 0.7] },
]

/**
 * Variantes de coloris (apercu visuel). accent : couleur de la marque appliquee aux anneaux du casque,
 * a la lumiere de contour, a l'onde et au CTA de la page. onAccent : couleur du texte sur l'accent.
 */
const VARIANTS = [
  { id: 'amber', shell: '#1f2937', cushion: '#111827', metal: '#cbd5e1', accent: '#f59e0b', onAccent: '#090d16' },
  { id: 'emerald', shell: '#0f2a24', cushion: '#0b1f1a', metal: '#d1d5db', accent: '#10b981', onAccent: '#04140f' },
  { id: 'graphite', shell: '#374151', cushion: '#1f2937', metal: '#9ca3af', accent: '#e5e7eb', onAccent: '#111827' },
  { id: 'ivory', shell: '#e7e2d7', cushion: '#cfc6b6', metal: '#b8a27a', accent: '#d97706', onAccent: '#090d16' },
]
const DEFAULT_VARIANT = 'amber'

/**
 * Chapitres de la sequence pilotee par le defilement (progression 0 -> 1 sur la piste).
 * camera / target : position et point vise a la fin du chapitre ; explode : 0 assemble, 1 eclate.
 */
const CHAPTERS = [
  { id: 'intro', start: 0, end: 0.18, camera: [0, 0.15, 5.4], target: [0, -0.2, 0], explode: 0 },
  { id: 'macro', start: 0.18, end: 0.38, camera: [-0.15, -0.3, 2.3], target: [-0.95, -0.68, 0.1], explode: 0 },
  { id: 'exploded', start: 0.38, end: 0.62, camera: [0.6, 0.6, 7], target: [0, -0.05, 0], explode: 1 },
  { id: 'assembly', start: 0.62, end: 0.8, camera: [2.4, 0.45, 4.2], target: [0, -0.25, 0], explode: 0 },
  { id: 'configure', start: 0.8, end: 1, camera: [2.7, 0.5, 3.9], target: [0, -0.3, 0], explode: 0 },
]

/** Hauteur de la piste de defilement, en hauteurs d'ecran (plus haut = scrub plus lent). */
const TRACK_SCREENS = 5

export default {
  id: 'casque-studio',
  /** Scene complete (moteur 3D). Les produits sans scene utilisent l'apercu leger 2D. */
  kind: 'scene',
  /** Prefixe des textes (i18n.js) : titres de chapitres, reperes, coloris, texte surdimensionne */
  i18n: 'showcase',
  /** Rattachement aux produits du catalogue : nom exact (insensible a la casse) */
  match: { names: [SHOWCASE_PRODUCT.name] },
  product: SHOWCASE_PRODUCT,
  model: { url: MODEL_URL, procedural: 'headphones' },
  parts: PARTS,
  hotspots: HOTSPOTS,
  variants: VARIANTS,
  defaultVariant: DEFAULT_VARIANT,
  chapters: CHAPTERS,
  trackScreens: TRACK_SCREENS,
}
