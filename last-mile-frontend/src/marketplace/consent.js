// Consentement au stockage local du portail (bandeau de premiere visite, tiroir « Preferences »).
//
// Categories :
// - necessaire  : le choix de consentement lui-meme (mk_consent) et la langue de l'application ;
//                 toujours enregistres, sans eux le site ne peut pas respecter le choix du visiteur.
// - preferences : theme, devise d'affichage, quartier de livraison par defaut.
// - achats      : panier, favoris, comparateur, historique de recherche.
// Tant qu'aucun choix n'est fait, ou si une categorie est refusee, ses donnees ne sont pas ecrites
// dans le navigateur : elles restent valables pour l'onglet en cours uniquement.
export const CONSENT_KEY = 'mk_consent'
export const CONSENT_VERSION = 1
export const CONSENT_EVENT = 'mk-consent-change'

export const STORAGE_CATEGORIES = {
  preferences: ['mk_theme', 'last-mile-marketplace-currency', 'last-mile-marketplace-zone'],
  shopping: ['last-mile-marketplace-cart', 'last-mile-marketplace-wishlist', 'last-mile-marketplace-compare', 'last-mile-marketplace-searches'],
}

const categoryOf = (key) => Object.keys(STORAGE_CATEGORIES).find((category) => STORAGE_CATEGORIES[category].includes(key)) || null

/** Choix enregistre ({ version, preferences, shopping, decided_at }) ou null si aucun choix valide. */
export const readConsent = () => {
  try {
    const value = JSON.parse(window.localStorage.getItem(CONSENT_KEY) || 'null')
    return value && value.version === CONSENT_VERSION && typeof value.preferences === 'boolean' && typeof value.shopping === 'boolean'
      ? value
      : null
  } catch {
    return null
  }
}

/** Une cle de stockage du portail peut-elle etre ecrite ? (cles hors categories : toujours) */
export const isStorageAllowed = (key) => {
  const category = categoryOf(key)
  return category ? Boolean(readConsent()?.[category]) : true
}

const removeKeys = (keys) => keys.forEach((key) => {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Stockage indisponible : rien a effacer
  }
})

/**
 * Enregistre le choix du visiteur, efface les donnees des categories refusees
 * et previent les fournisseurs du portail (qui reecrivent alors leur etat si c'est autorise).
 */
export const saveConsent = ({ preferences, shopping }) => {
  const consent = { version: CONSENT_VERSION, preferences: Boolean(preferences), shopping: Boolean(shopping), decided_at: new Date().toISOString() }
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(consent))
  } catch {
    // Stockage indisponible : le choix vaut pour la session en cours
  }
  Object.entries(STORAGE_CATEGORIES).forEach(([category, keys]) => {
    if (!consent[category]) removeKeys(keys)
  })
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: consent }))
  return consent
}
