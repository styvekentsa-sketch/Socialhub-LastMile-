import { ArrowRight, Box, Headphones } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMarketplaceText } from '../i18n.js'
import { DEFAULT_SCENE } from './registry.js'
import useSceneProduct from './useSceneProduct.js'

/**
 * Prechargement a l'intention (survol, focus, premier toucher) : la page vitrine et le moteur 3D sont
 * telecharges juste avant le clic, pour une transition fluide. Sans intention, l'accueil ne charge
 * jamais three.js.
 */
const prefetchShowcase = () => Promise.all([
  import('./ShowcasePage.jsx'),
  import('./ShowcaseStage.jsx'),
]).catch(() => undefined)

/**
 * Encart vitrine de l'accueil : grande scene statique (photo reelle du produit, texte surdimensionne,
 * halo d'accent), chapitres de la visite et acces a /vitrine avec un fondu enchaine (View Transitions).
 * N'importe aucun code 3D : le catalogue, le panier et le suivi restent accessibles et legers.
 */
export default function ShowcaseSpotlight() {
  const scene = DEFAULT_SCENE
  const { t, formatPrice } = useMarketplaceText()
  const { product } = useSceneProduct(scene)
  const [imageFailed, setImageFailed] = useState(false)
  const prefetched = useRef(false)
  const onIntent = () => {
    if (prefetched.current) return
    prefetched.current = true
    prefetchShowcase()
  }
  const accent = scene.variants.find((item) => item.id === scene.defaultVariant) || scene.variants[0]
  const showcasePath = `/vitrine/${scene.id}`

  return (
    <section
      aria-labelledby="mk-spotlight-title"
      className="relative overflow-hidden border-y border-zinc-800 bg-[var(--mk-surface)]"
      style={{ '--showcase-accent': accent.accent, '--showcase-on-accent': accent.onAccent }}
    >
      <div aria-hidden="true" className="mk-glow pointer-events-none absolute inset-0" />
      <p aria-hidden="true" className="mk-oversized pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none text-center">
        {t(`${scene.i18n}.oversized`)}
      </p>

      <div className="mk-container relative grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div>
          <p className="mk-eyebrow">{t('signature.spotlightEyebrow')}</p>
          <h2 id="mk-spotlight-title" className="mk-display mt-3">{t('signature.spotlightTitle')}</h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 md:text-base">{t('signature.spotlightText')}</p>

          {/* Chapitres de la visite : liens directs, la vitrine s'ouvre au debut */}
          <ol className="mt-6 flex flex-wrap gap-2">
            {scene.chapters.map((chapter, index) => (
              <li key={chapter.id} className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-[var(--mk-bg)]/60 px-3 py-1.5 text-xs font-medium text-zinc-300">
                <span className="tabular-nums text-amber-500">{String(index + 1).padStart(2, '0')}</span>
                {t(`${scene.i18n}.chapter_${chapter.id}`)}
              </li>
            ))}
          </ol>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={showcasePath}
              viewTransition
              onPointerEnter={onIntent}
              onFocus={onIntent}
              onTouchStart={onIntent}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-[var(--showcase-accent)] px-5 text-sm font-semibold text-[var(--showcase-on-accent)] transition-[filter] hover:brightness-110"
            >
              <Box aria-hidden="true" size={17} />{t('signature.spotlightCta')}<ArrowRight aria-hidden="true" size={16} />
            </Link>
            {product && (
              <Link to={`/produits/${product.id}`} className="inline-flex h-11 items-center gap-2 rounded-full border border-zinc-700 bg-[var(--mk-surface)] px-5 text-sm font-semibold text-zinc-200 transition-colors hover:border-zinc-500 hover:text-white">
                {t('signature.spotlightSecondary')}
                <span className="tabular-nums text-zinc-400">{formatPrice(product.price)}</span>
              </Link>
            )}
          </div>
          <p className="mt-4 text-xs text-zinc-500">{t('signature.spotlightNote')}</p>
        </div>

        <Link
          to={showcasePath}
          viewTransition
          onPointerEnter={onIntent}
          onFocus={onIntent}
          aria-label={t('signature.spotlightCta')}
          className="mk-card group relative mx-auto block aspect-[4/3] w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-800 bg-[var(--mk-bg)]"
        >
          {product?.image_url && !imageFailed ? (
            <img src={product.image_url} alt="" loading="lazy" onError={() => setImageFailed(true)} className="mk-card-media absolute inset-0 size-full object-cover" />
          ) : (
            <span className="absolute inset-0 grid place-items-center text-[var(--showcase-accent)]"><Headphones aria-hidden="true" size={120} strokeWidth={1} /></span>
          )}
          <span className="absolute inset-x-3 bottom-3 inline-flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-[var(--mk-surface)]/90 px-4 py-3 text-sm font-semibold text-white backdrop-blur">
            {t(`${scene.i18n}.intro_title`)}
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-500"><Box aria-hidden="true" size={14} />3D</span>
          </span>
        </Link>
      </div>
    </section>
  )
}
