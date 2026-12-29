// Scenes 3D par categorie pour les produits sans scene dediee : chaque produit est route vers un vrai objet
// 3D multi-pieces (flacon, coffret, appareil, montre, lunettes, sac) ou, a defaut, vers un volume
// minimaliste. Pure configuration (aucun import three.js) : pieces + vecteurs d'eclatement, reperes,
// coloris, plans camera. Les modeles correspondants sont dans engine/ (cle model.procedural).

/** Coloris communs (coque, cuir/tissu, metal, accent). onAccent : texte sur l'accent (CTA). */
const COMMON_VARIANTS = [
  { id: 'night', shell: '#111827', cushion: '#1f2937', metal: '#cbd5e1', accent: '#f59e0b', onAccent: '#090d16' },
  { id: 'emerald', shell: '#0f2a24', cushion: '#13352d', metal: '#d1d5db', accent: '#10b981', onAccent: '#04140f' },
  { id: 'ivory', shell: '#ede8dd', cushion: '#d9d1c1', metal: '#b8a27a', accent: '#d97706', onAccent: '#090d16' },
  { id: 'graphite', shell: '#374151', cushion: '#4b5563', metal: '#9ca3af', accent: '#e5e7eb', onAccent: '#111827' },
]

/** Flacon : shell = couleur du jus, cushion = papier de l'etiquette, metal = bouchon. */
const PERFUME_VARIANTS = [
  { id: 'amber', shell: '#d97706', cushion: '#f5efe4', metal: '#d4b483', accent: '#f59e0b', onAccent: '#090d16' },
  { id: 'rose', shell: '#f472b6', cushion: '#fdf2f8', metal: '#e5e7eb', accent: '#ec4899', onAccent: '#1a0510' },
  { id: 'emerald', shell: '#059669', cushion: '#ecfdf5', metal: '#d1d5db', accent: '#10b981', onAccent: '#04140f' },
  { id: 'ocean', shell: '#0284c7', cushion: '#f0f9ff', metal: '#cbd5e1', accent: '#38bdf8', onAccent: '#04121c' },
]

const partsOf = (entries) => entries.map(([id, explode]) => ({ id, match: [id], explode }))

/**
 * Plans camera communs, decales sur le centre du modele ; le gros plan est propre a chaque objet.
 * Le moteur recule la camera par boite englobante (hors gros plan) : aucune piece ne sort du champ.
 */
const chaptersFor = (center, macro) => {
  const at = (offset) => offset.map((value, axis) => value + center[axis])
  return [
    { id: 'intro', start: 0, end: 0.3, camera: at([0, 0.35, 6]), target: center, explode: 0 },
    { id: 'macro', start: 0.3, end: 0.55, ...macro, explode: 0 },
    { id: 'exploded', start: 0.55, end: 0.78, camera: at([3, 1.1, 5.2]), target: center, explode: 1 },
    { id: 'configure', start: 0.78, end: 1, camera: at([1.5, 0.5, 5.6]), target: center, explode: 0 },
  ]
}

/**
 * Objets 3D : pieces (vecteurs d'eclatement), reperes (ancres fournies par le modele, sur ses pieces),
 * coloris, cadrage. Les identifiants de reperes correspondent aux textes showcaseObjects.<objet>.hotspot_*.
 */
export const PRODUCT_OBJECTS = {
  perfume: {
    parts: partsOf([['cap', [0, 1.0, 0]], ['collar', [0, 0.55, 0]], ['tube', [0, 0.75, 0]], ['label', [0, 0, 0.85]], ['liquid', [0, 0, -1.0]], ['bottle', [0, 0, 0]]]),
    hotspots: [{ id: 'cap', part: 'cap' }, { id: 'label', part: 'label' }, { id: 'glass', part: 'bottle' }],
    variants: PERFUME_VARIANTS,
    defaultVariant: 'amber',
    chapters: chaptersFor([0, 0, 0], { camera: [0.55, 0.85, 2.7], target: [0, 0.5, 0.15] }),
  },
  box: {
    parts: partsOf([['ribbon', [0, 1.65, -0.15]], ['lid', [0, 1.15, -0.15]], ['insert', [0, 0.55, 0]], ['tag', [0.35, 0.1, 0.9]], ['base', [0, 0, 0]]]),
    hotspots: [{ id: 'lid', part: 'lid' }, { id: 'insert', part: 'insert' }, { id: 'tag', part: 'tag' }],
    variants: COMMON_VARIANTS,
    defaultVariant: 'night',
    chapters: chaptersFor([0, -0.55, 0], { camera: [0.45, 0.7, 2.8], target: [0, -0.3, 0.2] }),
  },
  device: {
    parts: partsOf([['screen', [0, 0, 0.9]], ['frame', [0, 0, 0]], ['back', [0, 0, -0.6]], ['camera', [-0.35, 0.25, -1.15]], ['buttons', [0.5, 0, 0]], ['volume', [-0.5, 0, 0]]]),
    hotspots: [{ id: 'screen', part: 'screen' }, { id: 'buttons', part: 'buttons' }, { id: 'camera', part: 'camera' }],
    variants: COMMON_VARIANTS,
    defaultVariant: 'night',
    chapters: chaptersFor([0, -0.05, 0], { camera: [0.9, 0.7, 2.7], target: [0.1, 0.35, 0.1] }),
  },
  watch: {
    parts: partsOf([['screen', [0, 0, 0.75]], ['case', [0, 0, 0.35]], ['crown', [0.55, 0.1, 0.35]], ['strap_top', [0, 0.5, -0.15]], ['strap_bottom', [0, -0.12, -0.25]], ['buckle', [0, -0.1, -0.7]]]),
    hotspots: [{ id: 'screen', part: 'screen' }, { id: 'crown', part: 'crown' }, { id: 'strap', part: 'strap_top' }],
    variants: COMMON_VARIANTS,
    defaultVariant: 'night',
    chapters: chaptersFor([0, -0.38, 0], { camera: [0.75, -0.1, 3.2], target: [0.2, -0.38, 0.8] }),
  },
  eyewear: {
    parts: partsOf([['lenses', [0, 0, 0.7]], ['rims', [0, 0, 0]], ['bridge', [0, 0.45, 0.1]], ['hinges', [0, 0.32, -0.2]], ['temple_left', [-0.55, 0, -0.3]], ['temple_right', [0.55, 0, -0.3]]]),
    hotspots: [{ id: 'lenses', part: 'lenses' }, { id: 'hinge', part: 'hinges' }, { id: 'temple', part: 'temple_left' }],
    variants: COMMON_VARIANTS,
    defaultVariant: 'night',
    chapters: chaptersFor([0, -0.65, -0.6], { camera: [1.05, -0.35, 2.6], target: [0.35, -0.6, 0] }),
  },
  bag: {
    parts: partsOf([['handle', [0, 0.9, 0]], ['rings', [0, 0.5, 0]], ['flap', [0, 0.45, 0.55]], ['clasp', [0, 0.1, 1.1]], ['body', [0, 0, 0]]]),
    hotspots: [{ id: 'clasp', part: 'clasp' }, { id: 'handle', part: 'handle' }, { id: 'leather', part: 'body' }],
    variants: COMMON_VARIANTS,
    defaultVariant: 'night',
    chapters: chaptersFor([0, -0.3, 0], { camera: [0.5, -0.2, 2.9], target: [0.1, -0.5, 0.45] }),
  },
  minimal: {
    parts: partsOf([['lid', [0, 0.8, 0]], ['band', [0, 0.38, 0]], ['emblem', [0, 0, 0.8]], ['base', [0, 0, 0]]]),
    hotspots: [{ id: 'lid', part: 'lid' }, { id: 'emblem', part: 'emblem' }, { id: 'band', part: 'band' }],
    variants: COMMON_VARIANTS,
    defaultVariant: 'night',
    chapters: chaptersFor([0, -0.5, 0], { camera: [0.6, -0.45, 3.0], target: [0.2, -0.73, 0.8] }),
  },
}

/**
 * Routage produit -> objet 3D. Le nom prime (beaucoup de produits n'ont pas de categorie), puis la
 * categorie ; l'ordre compte (« Montre connectee » = montre, « Sac » avant les autres articles de mode).
 */
const OBJECT_RULES = [
  { object: 'perfume', names: /parfum|eau de (toilette|parfum)|cologne|fragrance|flacon|lotion|s[eé]rum|huile/i, categories: ['beauté', 'beaute'] },
  { object: 'watch', names: /montre|watch|bracelet connect/i },
  { object: 'device', names: /iphone|smartphone|t[eé]l[eé]phone|galaxy|\bpad\b|ipad|tablette|tablet/i, categories: ['électronique', 'electronique'] },
  { object: 'eyewear', names: /lunette|glasses|sunglass/i },
  { object: 'bag', names: /\bsac\b|sacoche|pochette|handbag|\bbag\b|cartable/i },
  { object: 'box', names: /veste|chemise|robe|sneaker|chaussure|basket|air force|t-shirt|pantalon|jean|pull|v[eê]tement|shoe/i, categories: ['mode'] },
]

const TABLET = /\bpad\b|ipad|tablette|tablet/i

export function resolveProductObject(product) {
  const name = product?.name || ''
  const category = (product?.category || '').trim().toLowerCase()
  return OBJECT_RULES.find((rule) => rule.names.test(name))?.object
    || OBJECT_RULES.find((rule) => rule.categories?.includes(category))?.object
    || 'minimal'
}

/** Mot surdimensionne : premier mot significatif du nom. */
const oversizedWordOf = (name = '') => (name.split(/\s+/).find((word) => word.length > 2) || name || 'Last-Mile').toUpperCase()

/**
 * Scene 3D d'un produit du catalogue (fiche /api/marketplace/products/:id). textVars alimente les textes
 * i18n (showcaseObjects.<objet>.*) : nom, categorie, boutique, mot geant.
 */
export function createProductScene(product) {
  const object = resolveProductObject(product)
  const config = PRODUCT_OBJECTS[object]
  return {
    id: `produit-${product.id}`,
    kind: 'scene',
    i18n: `showcaseObjects.${object}`,
    object,
    match: {},
    // Produit deja charge par la route : aucune recherche supplementaire
    product: { name: product.name, shopSlug: product.shop?.slug, data: product },
    textVars: {
      name: product.name,
      category: product.category || '',
      shop: product.shop?.name || '',
      word: oversizedWordOf(product.name),
    },
    model: {
      url: null,
      procedural: object,
      options: object === 'device' ? { form: TABLET.test(product.name || '') ? 'tablet' : 'phone' } : {},
      product: { name: product.name, image_url: product.image_url },
    },
    parts: config.parts,
    hotspots: config.hotspots,
    variants: config.variants,
    defaultVariant: config.defaultVariant,
    chapters: config.chapters,
    trackScreens: 4,
  }
}
