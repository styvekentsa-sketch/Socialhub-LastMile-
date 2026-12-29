import { Headphones } from 'lucide-react'
import { useState } from 'react'
import { useMarketplaceText } from '../i18n.js'
import ShowcaseBuyPanel, { VariantPicker } from './ShowcaseBuyPanel.jsx'

/**
 * Repli 2D : WebGL indisponible, erreur du moteur ou choix explicite (?mode=2d).
 * Meme contenu que la 3D (points forts numerotes, coloris, CTA) a cote de la photo reelle du produit,
 * sans aucune dependance three.js (les reperes ne sont pas poses sur la photo : son cadrage varie).
 */
export default function Showcase2D({ scene, product, status, variant, onVariantChange, reason }) {
  const { t } = useMarketplaceText()
  const [imageFailed, setImageFailed] = useState(false)
  const [active, setActive] = useState(scene.hotspots[0]?.id)
  const hasImage = Boolean(product?.image_url) && !imageFailed

  return (
    <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:py-14">
      <div>
        {reason && (
          <p role="status" className="mb-4 rounded-lg border border-zinc-800 bg-[var(--mk-surface)] px-4 py-3 text-sm text-zinc-300">
            <span className="font-semibold text-white">{t('showcase.fallbackTitle')}.</span> {t('showcase.fallbackText')}
          </p>
        )}
        <div className="relative aspect-square overflow-hidden rounded-xl border border-zinc-800 bg-[var(--mk-surface)]">
          {hasImage ? (
            <img src={product.image_url} alt={product.name} onError={() => setImageFailed(true)} className="absolute inset-0 size-full object-cover" />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-[var(--showcase-accent)]">
              <Headphones aria-hidden="true" size={160} strokeWidth={1} />
            </div>
          )}
        </div>
      </div>

      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--showcase-accent)]">{t('showcase.eyebrow')}</p>
          <h1 className="mt-2 text-3xl font-semibold text-white">{t(`${scene.i18n}.intro_title`, scene.textVars)}</h1>
          <p className="mt-2 text-sm leading-relaxed text-zinc-400">{t(`${scene.i18n}.intro_text`, scene.textVars)}</p>
        </div>

        <ol className="space-y-2">
          {scene.hotspots.map((hotspot, index) => (
            <li key={hotspot.id}>
              <button
                type="button"
                onClick={() => setActive(hotspot.id)}
                aria-pressed={active === hotspot.id}
                className={`flex w-full gap-3 rounded-lg border p-3 text-left transition-colors ${active === hotspot.id ? 'border-[var(--showcase-accent)] bg-[var(--mk-surface)]' : 'border-zinc-800 hover:border-zinc-700'}`}
              >
                <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--showcase-accent)] text-[11px] font-bold text-[var(--showcase-on-accent)]">{index + 1}</span>
                <span>
                  <span className="block text-sm font-semibold text-white">{t(`${scene.i18n}.hotspot_${hotspot.id}_title`, scene.textVars)}</span>
                  <span className="mt-0.5 block text-[13px] leading-relaxed text-zinc-400">{t(`${scene.i18n}.hotspot_${hotspot.id}_text`, scene.textVars)}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>

        <div className="rounded-xl border border-zinc-800 bg-[var(--mk-surface)] p-5">
          <p className="mb-3 text-sm font-semibold text-white">{t('showcase.variantsLabel')}</p>
          <VariantPicker scene={scene} variant={variant} onChange={onVariantChange} />
          <div className="mt-5"><ShowcaseBuyPanel product={product} status={status} variantLabel={t(`${scene.i18n}.variant_${variant}`, scene.textVars)} note={t(`${scene.i18n}.modelNote`, scene.textVars)} /></div>
        </div>
      </div>
    </section>
  )
}
