import { PackageSearch } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import EmptyState from '../components/EmptyState.jsx'
import { useMarketplaceText } from '../i18n.js'
import { fetchProductDetails, isRequestCancelled } from '../services/marketplaceApi.js'
import usePageTitle from '../usePageTitle.js'
import { sceneForProduct } from './registry.js'
import { SceneShowcase } from './ShowcasePage.jsx'

/**
 * /vitrine/produit/:productId : vraie scene 3D pour n'importe quel produit du catalogue.
 * - produit avec scene dediee (ex. casque) : cette scene, liee a CE produit (le CTA ajoute l'article de
 *   la boutique visitee, pas celui de la boutique de demonstration) ;
 * - sinon : vrai objet 3D multi-pieces choisi par categorie/nom (flacon, coffret, appareil, montre, lunettes,
 *   sac ; volume minimaliste en repli), memes garanties que la scene dediee (three.js charge a la demande, DPR <= 2, dispose() complet, repli 2D, mouvement reduit).
 */
export default function ShowcaseProductPage() {
  const { productId } = useParams()
  const { t } = useMarketplaceText()
  const [state, setState] = useState({ id: null, status: 'loading', product: null })

  useEffect(() => {
    const controller = new AbortController()
    fetchProductDetails(productId, { signal: controller.signal })
      .then((data) => setState({ id: productId, status: data.product ? 'ready' : 'error', product: data.product || null }))
      .catch((error) => {
        if (!isRequestCancelled(error)) setState({ id: productId, status: 'error', product: null })
      })
    return () => controller.abort()
  }, [productId])

  const current = state.id === productId ? state : { status: 'loading', product: null }
  const { product } = current
  // Scene stable pour un produit donne (une nouvelle scene recree le moteur)
  const scene = useMemo(() => (product ? sceneForProduct(product) : null), [product])
  // Meme titre que la scene (l'effet du parent s'execute apres celui de l'enfant)
  usePageTitle(current.status === 'error' ? t('productPage.notFoundTitle') : scene ? t(`${scene.i18n}.pageTitle`, scene.textVars) : t('showcase.eyebrow'))

  if (current.status === 'error') {
    return (
      <div className="mk-container py-16">
        <EmptyState icon={PackageSearch} tone="error" title={t('productPage.notFoundTitle')} text={t('productPage.notFoundText')}
          action={<Link to="/catalogue" className="inline-flex h-10 items-center rounded-lg border border-zinc-700 px-4 text-sm font-semibold text-zinc-200 hover:text-white">{t('productPage.backToCatalog')}</Link>} />
      </div>
    )
  }
  if (!scene) {
    return <p role="status" className="grid min-h-[60dvh] place-items-center text-sm text-zinc-400">{t('showcase.loading')}</p>
  }
  return <SceneShowcase key={scene.id} scene={scene} />
}
