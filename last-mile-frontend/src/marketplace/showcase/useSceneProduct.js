import { useEffect, useState } from 'react'
import { fetchMarketplaceProducts, isRequestCancelled } from '../services/marketplaceApi.js'

/**
 * Produit reel du catalogue associe a une scene (prefere la boutique indiquee dans la scene).
 * Sert au prix et au CTA « Ajouter au panier » : la vitrine vend toujours le vrai produit de la boutique.
 */
export default function useSceneProduct(scene) {
  const name = scene.product.name
  // Scene generique : le produit est deja charge par la route, aucune recherche
  const preloaded = scene.product.data || null
  const shopSlug = scene.product.shopSlug
  const [state, setState] = useState({ key: null, status: 'loading', product: null })

  useEffect(() => {
    if (preloaded) return undefined
    const controller = new AbortController()
    fetchMarketplaceProducts({ q: name, limit: 12 }, { signal: controller.signal })
      .then((data) => {
        const items = (data.items || []).filter((item) => item.name === name)
        const product = items.find((item) => item.shop?.slug === shopSlug) || items[0] || null
        setState({ key: name, status: 'ready', product })
      })
      .catch((error) => {
        if (!isRequestCancelled(error)) setState({ key: name, status: 'error', product: null })
      })
    return () => controller.abort()
  }, [name, shopSlug, preloaded])

  // Etat d'une scene precedente : considere comme en chargement (pas de setState synchrone dans l'effet)
  if (preloaded) return { status: 'ready', product: preloaded }
  return state.key === name ? state : { status: 'loading', product: null }
}
