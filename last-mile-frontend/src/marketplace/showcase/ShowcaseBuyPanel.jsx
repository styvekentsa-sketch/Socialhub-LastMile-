import { ArrowRight, ShoppingCart } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useCart } from '../cart/cartContext.js'
import { useMarketplaceText } from '../i18n.js'

/** Selecteur de coloris : pastilles accessibles (groupe radio). Le coloris pilote aussi la couleur du CTA. */
export function VariantPicker({ scene, variant, onChange, size = 'md' }) {
  const { t } = useMarketplaceText()
  const dot = size === 'sm' ? 'size-6' : 'size-8'

  return (
    <div role="radiogroup" aria-label={t('showcase.variantsLabel')} className="flex items-center gap-2">
      {scene.variants.map((item) => {
        const isActive = item.id === variant
        return (
          <button
            key={item.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={t(`${scene.i18n}.variant_${item.id}`, scene.textVars)}
            title={t(`${scene.i18n}.variant_${item.id}`, scene.textVars)}
            onClick={() => onChange(item.id)}
            className={`${dot} grid place-items-center rounded-full border-2 transition-transform ${isActive ? 'scale-110 border-[var(--showcase-accent)]' : 'border-zinc-700 hover:border-zinc-500'}`}
          >
            <span aria-hidden="true" className="size-[70%] rounded-full" style={{ background: `linear-gradient(135deg, ${item.shell} 50%, ${item.accent} 50%)` }} />
          </button>
        )
      })}
    </div>
  )
}

/**
 * Encart d'achat : prix reel du produit (catalogue), ajout au panier existant et lien vers la fiche.
 * note : mention propre a la scene (ex. modele illustratif) ; variantLabel : coloris affiche (apercu seulement, absent pour l'apercu leger).
 * Le coloris n'est qu'un apercu : le produit ajoute est celui de la boutique.
 */
export default function ShowcaseBuyPanel({ product, status, variantLabel, note }) {
  const { t, formatPrice } = useMarketplaceText()
  const cart = useCart()
  const isAvailable = Boolean(product && product.stock > 0 && !product.shop?.paused)

  return (
    <div className="space-y-3">
      {variantLabel && (
        <p className="text-xs text-zinc-400">
          <span className="font-semibold text-zinc-300">{t('showcase.previewNotice')}</span>{' · '}{variantLabel}
        </p>
      )}

      {status === 'loading' && <div aria-hidden="true" className="h-11 animate-pulse rounded-lg bg-zinc-800" />}

      {status !== 'loading' && product && (
        <>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-2xl font-semibold tabular-nums text-white">{formatPrice(product.price)}</p>
            {product.shop?.name && <p className="text-xs text-zinc-400">{t('showcase.soldBy', { shop: product.shop.name })}</p>}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => cart.addItem(product, 1)}
              disabled={!isAvailable}
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--showcase-accent)] px-4 text-sm font-semibold text-[var(--showcase-on-accent)] transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ShoppingCart aria-hidden="true" size={17} />
              {isAvailable ? t('showcase.addToCart') : t('showcase.unavailable')}
            </button>
            <Link to={`/produits/${product.id}`} className="inline-flex h-11 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 px-4 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white">
              {t('showcase.viewProduct')}<ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
        </>
      )}

      {status !== 'loading' && !product && (
        <div className="space-y-2">
          <p className="text-sm text-zinc-400">{t('showcase.unavailable')}</p>
          <Link to="/catalogue" className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-zinc-700 px-4 text-sm font-semibold text-zinc-200 hover:text-white">
            {t('showcase.browseCatalog')}<ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
      )}

      {note && <p className="text-[11px] leading-relaxed text-zinc-500">{note}</p>}
    </div>
  )
}

/** Achat rapide visible a chaque chapitre : prix reel + ajout au panier (le detail reste dans « Coloris »). */
export function QuickBuy({ product, status }) {
  const { t, formatPrice } = useMarketplaceText()
  const cart = useCart()
  if (status === 'loading' || !product) return null
  const isAvailable = product.stock > 0 && !product.shop?.paused

  return (
    <div className="mt-4 flex items-center justify-between gap-3 border-t border-zinc-800 pt-3">
      <p className="text-base font-semibold tabular-nums text-white">{formatPrice(product.price)}</p>
      <button
        type="button"
        onClick={() => cart.addItem(product, 1)}
        disabled={!isAvailable}
        className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--showcase-accent)] px-4 text-sm font-semibold text-[var(--showcase-on-accent)] transition-[filter] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <ShoppingCart aria-hidden="true" size={15} />
        {isAvailable ? t('showcase.addToCart') : t('showcase.unavailable')}
      </button>
    </div>
  )
}
