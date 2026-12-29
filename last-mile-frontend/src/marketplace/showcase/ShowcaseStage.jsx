import { LoaderCircle, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useMarketplaceText } from '../i18n.js'
import { createShowcaseEngine } from './engine/ShowcaseEngine.js'

// Le moteur recoit l'objet coloris complet (teintes PBR), la page ne manipule que son identifiant
const resolveVariant = (scene, id) => scene.variants.find((item) => item.id === id) || scene.variants[0]

/**
 * Scene 3D + couche de reperes. Le moteur vit hors de React (aucun re-rendu a 60 i/s) :
 * les positions des reperes sont appliquees directement aux elements DOM.
 * scene : configuration de la scene (registry.js) ; une nouvelle scene = un nouveau moteur (cle React).
 * engineRef : expose le moteur au parent (progression, variante, recentrage).
 */
export default function ShowcaseStage({ scene, engineRef, variant, theme, reducedMotion, waveEnabled, hotspotsEnabled, labelled = false, onError, onReady }) {
  const { t } = useMarketplaceText()
  const containerRef = useRef(null)
  const canvasRef = useRef(null)
  const hotspotRefs = useRef({})
  const cardRef = useRef(null)
  const [isReady, setIsReady] = useState(false)
  const [activeHotspot, setActiveHotspot] = useState(null)
  const activeRef = useRef(null)
  // Reglages au moment de la creation du moteur (les changements suivants passent par les setters)
  const [initialOptions] = useState(() => ({ scene, variant: resolveVariant(scene, variant), theme, reducedMotion, waveEnabled }))

  useEffect(() => { activeRef.current = activeHotspot }, [activeHotspot])

  // Creation unique du moteur ; dispose() complet au demontage (y compris si le chargement n'est pas fini)
  useEffect(() => {
    let engine = null
    let cancelled = false
    const { scene: initialScene, variant: initialVariant, theme: initialTheme, reducedMotion: initialReduced, waveEnabled: initialWave } = initialOptions

    // Canvas neuf a chaque creation : un canvas dont le contexte a ete libere (dispose) n'est jamais reutilise
    // (cas du double montage en StrictMode ou d'un retour sur la page)
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full cursor-grab touch-pan-y active:cursor-grabbing'
    canvas.setAttribute('role', 'img')
    containerRef.current.prepend(canvas)
    canvasRef.current = canvas

    createShowcaseEngine({
      canvas,
      onContextLost: () => onError(new Error('WebGL context lost')),
      scene: initialScene,
      variant: initialVariant,
      theme: initialTheme,
      reducedMotion: initialReduced,
      waveEnabled: initialWave,
      onFrame: ({ hotspots }) => {
        for (const point of hotspots) {
          const element = hotspotRefs.current[point.id]
          if (!element) continue
          element.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -50%)`
          element.dataset.visible = point.visible ? 'true' : 'false'
          // Repere cache derriere le casque : hors de la tabulation
          element.tabIndex = point.visible ? 0 : -1
          // Repere actif : la fiche suit l'ancre a l'ecran
          if (activeRef.current === point.id && cardRef.current) {
            cardRef.current.style.setProperty('--hotspot-x', `${point.x}px`)
            cardRef.current.style.setProperty('--hotspot-y', `${point.y}px`)
          }
        }
      },
    })
      .then((created) => {
        if (cancelled) {
          created.dispose()
          return
        }
        engine = created
        engineRef.current = created
        setIsReady(true)
        onReady?.(created)
      })
      .catch((error) => {
        if (!cancelled) onError(error)
      })

    return () => {
      cancelled = true
      engineRef.current = null
      engine?.dispose()
      canvas.remove()
      canvasRef.current = null
    }
  }, [engineRef, onError, onReady, initialOptions])

  // Libelle accessible du canvas (suit la langue)
  useEffect(() => { canvasRef.current?.setAttribute('aria-label', t(`${scene.i18n}.dragHint`, scene.textVars)) }, [t, scene, isReady])

  // Synchronisation des reglages avec le moteur
  useEffect(() => { engineRef.current?.setVariant(resolveVariant(scene, variant)) }, [engineRef, scene, variant, isReady])
  useEffect(() => { engineRef.current?.setTheme(theme) }, [engineRef, theme, isReady])
  useEffect(() => { engineRef.current?.setReducedMotion(reducedMotion) }, [engineRef, reducedMotion, isReady])
  useEffect(() => { engineRef.current?.setWaveEnabled(waveEnabled) }, [engineRef, waveEnabled, isReady])

  // Fermeture du repere actif : Echap ou clic en dehors
  useEffect(() => {
    if (!activeHotspot) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        hotspotRefs.current[activeHotspot]?.focus()
        setActiveHotspot(null)
      }
    }
    const onPointerDown = (event) => {
      if (cardRef.current?.contains(event.target) || event.target.closest?.('[data-hotspot]')) return
      setActiveHotspot(null)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [activeHotspot])

  const visibleActive = hotspotsEnabled ? activeHotspot : null

  return (
    <div ref={containerRef} className="absolute inset-0">

      {!isReady && (
        <p role="status" className="absolute inset-0 grid place-items-center text-sm text-zinc-400">
          <span className="inline-flex items-center gap-2"><LoaderCircle aria-hidden="true" size={18} className="animate-spin text-[var(--showcase-accent)]" />{t('showcase.loading')}</span>
        </p>
      )}

      {/* Reperes 3D : ancres projetees, masquees lorsqu'elles passent derriere le casque */}
      {isReady && hotspotsEnabled && (
        <ul className="pointer-events-none absolute inset-0" aria-label={t('showcase.hotspotsLabel')}>
          {scene.hotspots.map((hotspot, index) => (
            <li key={hotspot.id}>
              <button
                ref={(element) => { hotspotRefs.current[hotspot.id] = element }}
                type="button"
                data-hotspot={hotspot.id}
                data-visible="false"
                onClick={() => setActiveHotspot((current) => (current === hotspot.id ? null : hotspot.id))}
                aria-expanded={visibleActive === hotspot.id}
                aria-controls="showcase-hotspot-card"
                aria-label={t(`${scene.i18n}.hotspot_${hotspot.id}_title`, scene.textVars)}
                className="showcase-hotspot pointer-events-auto absolute left-0 top-0 grid size-9 place-items-center rounded-full border-2 border-white/90 bg-[var(--showcase-accent)] text-xs font-bold text-[var(--showcase-on-accent)] shadow-lg"
              >
                {index + 1}
                {/* Vue eclatee : etiquette texte a cote de la pastille (l'ancre reste centree sur le numero) */}
                {labelled && (
                  <span aria-hidden="true" className="pointer-events-none absolute left-full top-1/2 ml-2 -translate-y-1/2 whitespace-nowrap rounded-full border border-zinc-800 bg-[var(--mk-surface)]/90 px-2.5 py-1 text-[11px] font-semibold text-white shadow-lg backdrop-blur">
                    {t(`${scene.i18n}.hotspot_${hotspot.id}_title`, scene.textVars)}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {visibleActive && (
        <div
          ref={cardRef}
          id="showcase-hotspot-card"
          role="dialog"
          aria-label={t(`${scene.i18n}.hotspot_${visibleActive}_title`, scene.textVars)}
          className="showcase-hotspot-card absolute z-20 w-72 max-w-[calc(100%-2rem)] rounded-xl border border-zinc-800 bg-[var(--mk-surface)] p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-sm font-semibold text-white">{t(`${scene.i18n}.hotspot_${visibleActive}_title`, scene.textVars)}</h3>
            <button type="button" onClick={() => setActiveHotspot(null)} className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-md text-zinc-400 hover:text-white" aria-label={t('showcase.hotspotClose')}>
              <X aria-hidden="true" size={16} />
            </button>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-zinc-400">{t(`${scene.i18n}.hotspot_${visibleActive}_text`, scene.textVars)}</p>
        </div>
      )}
    </div>
  )
}
