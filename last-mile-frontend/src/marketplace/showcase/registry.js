// Registre des vitrines : quelles scenes 3D existent et a quels produits elles s'appliquent.
// Configuration pure (aucun import three.js) : lisible depuis l'accueil, la fiche produit ou la vitrine
// sans telecharger le moteur 3D. Ajouter une scene = ajouter un fichier dans scenes/ et l'inscrire ici.
//
// Produits sans scene dediee : vrai objet 3D multi-pieces par categorie (scenes/products.js, route
// /vitrine/produit/:id) : flacon, coffret, appareil, montre, lunettes, sac, ou volume minimaliste en repli.
// Modeles procéduraux uniquement : aucun .glb demande (pas de 404, pas d'asset manquant).
import headphones from './scenes/headphones.js'
import { createProductScene } from './scenes/products.js'

export const SHOWCASE_SCENES = [headphones]

/** Scene mise en avant sur l'accueil et servie par /vitrine. */
export const DEFAULT_SCENE = headphones

export const getScene = (id) => SHOWCASE_SCENES.find((scene) => scene.id === id) || null

const normalize = (value) => String(value || '').trim().toLowerCase()

/** Scene associee a un produit du catalogue (par nom exact, puis par categorie), ou null. */
export function findSceneForProduct(product) {
  if (!product) return null
  const name = normalize(product.name)
  const category = normalize(product.category)
  return SHOWCASE_SCENES.find((scene) => scene.match.names?.some((item) => normalize(item) === name))
    || SHOWCASE_SCENES.find((scene) => category && scene.match.categories?.some((item) => normalize(item) === category))
    || null
}

/**
 * Lien vitrine d'un produit : toujours /vitrine/produit/:id, qui ouvre la scene dediee ou generique
 * liee a CE produit (prix et panier de la boutique visitee). /vitrine/:sceneId reste la visite par defaut.
 */
export const showcasePathFor = (product) => `/vitrine/produit/${product.id}`

/**
 * Scene 3D d'un produit du catalogue : sa scene dediee (liee a CE produit : prix et panier de la boutique
 * visitee), sinon l'objet 3D de sa categorie (scenes/products.js), sinon le volume minimaliste.
 */
export function sceneForProduct(product) {
  const dedicated = findSceneForProduct(product)
  return dedicated
    ? { ...dedicated, id: `${dedicated.id}-${product.id}`, product: { ...dedicated.product, data: product } }
    : createProductScene(product)
}
