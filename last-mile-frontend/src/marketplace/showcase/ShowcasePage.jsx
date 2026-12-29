import { ArrowLeft, Box, ChevronsDown, Eye, EyeOff, RotateCcw, Square, Waves } from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { useMarketplaceText } from '../i18n.js'
import usePageTitle from '../usePageTitle.js'
import { isWebGLAvailable } from './engine/webgl.js'
import { useHeaderHeight, useMarketplaceTheme, usePrefersReducedMotion } from './hooks.js'
import Showcase2D from './Showcase2D.jsx'
import ShowcaseBuyPanel, { QuickBuy, VariantPicker } from './ShowcaseBuyPanel.jsx'
import { DEFAULT_SCENE, getScene } from './registry.js'
import useSceneProduct from './useSceneProduct.js'

// La scene (et three.js) n'est telechargee que si la 3D est reellement affichee
const ShowcaseStage = lazy(() => import('./ShowcaseStage.jsx'))

const clamp01 = (value) => Math.min(1, Math.max(0, value))

/** Progression cible d'un chapitre (debut pour le premier, fin pour le dernier, milieu sinon). */
const chapterAnchor = (chapters, index) => {
  const chapter = chapters[index]
  if (index === 0) return 0
  if (index === chapters.length - 1) return 1
  return (chapter.start + chapter.end) / 2
}

function ControlButton({ label, onClick, pressed, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className="grid size-9 place-items-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
    >
      {children}
    </button>
  )
}

/**
 * Vitrine d'une scene 3D (/vitrine, /vitrine/:sceneId) : scene plein ecran collee sous l'en-tete,
 * pilotee par le defilement d'une piste haute de scene.trackScreens ecrans (chapitres de la scene).
 * Une scene inconnue renvoie vers la scene par defaut.
 */
export default function ShowcasePage() {
  const { sceneId } = useParams()
  const scene = sceneId ? getScene(sceneId) : DEFAULT_SCENE
  if (!scene) return <Navigate to="/vitrine" replace />
  // Cle = scene : changer de scene recree le moteur (et dispose le precedent)
  return <SceneShowcase key={scene.id} scene={scene} />
}

/** Vitrine d'une scene (dediee ou generique) ; utilisee aussi par /vitrine/produit/:productId. */
export function SceneShowcase({ scene }) {
  const CHAPTERS = scene.chapters
  const { t } = useMarketplaceText()
  const { scrollRef } = useOutletContext() || {}
  const [searchParams, setSearchParams] = useSearchParams()
  const headerHeight = useHeaderHeight()
  const theme = useMarketplaceTheme()
  const reducedMotion = usePrefersReducedMotion()
  const { status, product } = useSceneProduct(scene)
  usePageTitle(t(`${scene.i18n}.pageTitle`, scene.textVars))

  const [webglAvailable] = useState(() => isWebGLAvailable())
  const [engineFailed, setEngineFailed] = useState(false)
  const [variant, setVariant] = useState(scene.defaultVariant)
  const [chapterIndex, setChapterIndex] = useState(0)
  const [hotspotsEnabled, setHotspotsEnabled] = useState(true)
  const [waveEnabled, setWaveEnabled] = useState(true)

  const engineRef = useRef(null)
  const trackRef = useRef(null)
  const progressRef = useRef(0)
  const progressFillRef = useRef(null)
  const progressLabelRef = useRef(null)

  const wants2D = searchParams.get('mode') === '2d'
  const show3D = webglAvailable && !engineFailed && !wants2D
  const fallbackReason = !wants2D && (!webglAvailable || engineFailed)
  const variantConfig = scene.variants.find((item) => item.id === variant) || scene.variants[0]
  const chapter = CHAPTERS[chapterIndex]

  const onEngineError = useCallback((error) => {
    console.warn('[vitrine] Scene 3D indisponible, repli 2D.', error)
    setEngineFailed(true)
  }, [])

  // Le moteur pret reprend la progression courante (rechargement en cours de piste)
  const onEngineReady = useCallback((engine) => {
    engine.setProgress(progressRef.current, { immediate: true })
  }, [])

  /** Geometrie de la piste : haut de la zone visible sous l'en-tete et longueur defilable. */
  const measureTrack = useCallback(() => {
    const scroller = scrollRef?.current
    const track = trackRef.current
    if (!scroller || !track) return null
    const rect = track.getBoundingClientRect()
    const viewTop = scroller.getBoundingClientRect().top + headerHeight
    const stageHeight = scroller.clientHeight - headerHeight
    return { scroller, rect, viewTop, scrollable: Math.max(1, rect.height - stageHeight) }
  }, [scrollRef, headerHeight])

  // Defilement -> progression du moteur (amortie dans le moteur) + chapitre courant (re-rendu seulement au changement)
  useEffect(() => {
    if (!show3D) return undefined
    const scroller = scrollRef?.current
    if (!scroller) return undefined

    const update = () => {
      const geometry = measureTrack()
      if (!geometry) return
      const progress = clamp01((geometry.viewTop - geometry.rect.top) / geometry.scrollable)
      progressRef.current = progress
      engineRef.current?.setProgress(progress)
      // Jauge de defilement : mise a jour directe du DOM (aucun re-rendu React)
      if (progressFillRef.current) progressFillRef.current.style.transform = `scaleX(${progress})`
      if (progressLabelRef.current) progressLabelRef.current.textContent = `${Math.round(progress * 100)} %`
      let index = CHAPTERS.findIndex((item) => progress < item.end)
      if (index === -1) index = CHAPTERS.length - 1
      setChapterIndex((current) => (current === index ? current : index))
    }

    const frame = window.requestAnimationFrame(update)
    scroller.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.cancelAnimationFrame(frame)
      scroller.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [show3D, scrollRef, measureTrack, CHAPTERS])

  const goToChapter = (index) => {
    const geometry = measureTrack()
    if (!geometry) return
    const offset = geometry.rect.top - geometry.viewTop + chapterAnchor(CHAPTERS, index) * geometry.scrollable
    geometry.scroller.scrollTo({ top: geometry.scroller.scrollTop + offset, behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  const toggle2D = () => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (wants2D) next.delete('mode')
      else next.set('mode', '2d')
      return next
    }, { replace: true })
  }

  const accentStyle = { '--showcase-accent': variantConfig.accent, '--showcase-on-accent': variantConfig.onAccent }

  if (!show3D) {
    return (
      <div style={accentStyle}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-6">
          <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white"><ArrowLeft aria-hidden="true" size={16} />{t('showcase.backToShop')}</Link>
          {webglAvailable && !engineFailed && (
            <button type="button" onClick={toggle2D} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-700 px-3 text-sm font-semibold text-zinc-200 hover:text-white">
              <Box aria-hidden="true" size={16} />{t('showcase.mode3d')}
            </button>
          )}
        </div>
        <Showcase2D scene={scene} product={product} status={status} variant={variant} onVariantChange={setVariant} reason={fallbackReason} />
      </div>
    )
  }

  const isConfigure = chapter.id === 'configure'

  return (
    <div style={accentStyle}>
      <h1 className="sr-only">{t(`${scene.i18n}.intro_title`, scene.textVars)}</h1>
      <section ref={trackRef} aria-label={t('showcase.eyebrow')} className="relative" style={{ height: `calc(${scene.trackScreens} * (100dvh - ${headerHeight}px))` }}>
        <div className="sticky overflow-hidden" style={{ top: headerHeight, height: `calc(100dvh - ${headerHeight}px)` }}>
          {/* Fond teinte par le coloris choisi */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 transition-opacity duration-500" style={{ background: 'radial-gradient(ellipse 60% 55% at 50% 50%, color-mix(in srgb, var(--showcase-accent) 22%, transparent), transparent 70%)' }} />

          {/* Typographie surdimensionnee, derriere le canvas transparent */}
          <p aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 select-none text-center text-[clamp(5.5rem,24vw,22rem)] font-black leading-none tracking-tighter text-zinc-800/70">
            {t(`${scene.i18n}.oversized`, scene.textVars)}
          </p>

          <Suspense fallback={null}>
            <ShowcaseStage
              scene={scene}
              engineRef={engineRef}
              variant={variant}
              theme={theme}
              reducedMotion={reducedMotion}
              waveEnabled={waveEnabled}
              hotspotsEnabled={hotspotsEnabled}
              labelled={chapter.id === 'exploded'}
              onError={onEngineError}
              onReady={onEngineReady}
            />
          </Suspense>

          {/* Barre de commandes discrete */}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-3 sm:inset-x-6 sm:top-5">
            {/* Progression : segments par chapitre + jauge de defilement */}
            <div className="hidden w-[min(320px,36vw)] pt-1 sm:block">
              <div aria-hidden="true" className="flex gap-1">
                {CHAPTERS.map((item, index) => (
                  <span key={item.id} className={`h-1 flex-1 rounded-full transition-colors ${index <= chapterIndex ? 'bg-[var(--showcase-accent)]' : 'bg-zinc-700'}`} />
                ))}
              </div>
              <p className="mt-2.5 flex items-baseline gap-2 text-sm font-semibold text-white">
                <span className="tabular-nums text-[var(--showcase-accent)]">{String(chapterIndex + 1).padStart(2, '0')}</span>
                <span>{t(`${scene.i18n}.chapter_${chapter.id}`, scene.textVars)}</span>
              </p>
              <div aria-hidden="true" className="mt-2 flex items-center gap-2 text-[11px] text-zinc-400">
                <span>{t('showcase.scrollProgress')}</span>
                <span className="relative h-0.5 w-24 overflow-hidden rounded-full bg-zinc-700"><span ref={progressFillRef} className="absolute inset-0 origin-left scale-x-0 bg-[var(--showcase-accent)]" /></span>
                <span ref={progressLabelRef} className="tabular-nums">0 %</span>
              </div>
            </div>
            <div role="toolbar" aria-label={t('showcase.controlsLabel')} className="pointer-events-auto ml-auto flex flex-wrap items-center justify-end gap-1 rounded-xl border border-zinc-800 bg-[var(--mk-surface)]/90 p-1 shadow-lg backdrop-blur">
              <div className="px-1.5"><VariantPicker scene={scene} variant={variant} onChange={setVariant} size="sm" /></div>
              <span aria-hidden="true" className="mx-0.5 h-6 w-px bg-zinc-800" />
              <ControlButton label={t('showcase.resetView')} onClick={() => engineRef.current?.resetView()}><RotateCcw aria-hidden="true" size={17} /></ControlButton>
              <ControlButton label={hotspotsEnabled ? t('showcase.hotspotsOn') : t('showcase.hotspotsOff')} pressed={hotspotsEnabled} onClick={() => setHotspotsEnabled((value) => !value)}>
                {hotspotsEnabled ? <Eye aria-hidden="true" size={17} /> : <EyeOff aria-hidden="true" size={17} />}
              </ControlButton>
              <ControlButton label={waveEnabled ? t('showcase.waveOn') : t('showcase.waveOff')} pressed={waveEnabled} onClick={() => setWaveEnabled((value) => !value)}>
                <Waves aria-hidden="true" size={17} className={waveEnabled ? '' : 'opacity-40'} />
              </ControlButton>
              <ControlButton label={t('showcase.mode2d')} onClick={toggle2D}><Square aria-hidden="true" size={16} /></ControlButton>
            </div>
          </div>

          {/* Navigation entre chapitres */}
          <nav aria-label={t('showcase.chaptersLabel')} className="absolute right-3 top-1/2 -translate-y-1/2 sm:right-6">
            <ol className="flex flex-col items-end gap-1">
              {CHAPTERS.map((item, index) => {
                const isActive = index === chapterIndex
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => goToChapter(index)}
                      aria-current={isActive ? 'step' : undefined}
                      className="group flex items-center gap-2 rounded-md py-1.5 pl-2 text-xs font-medium"
                    >
                      <span className={`hidden lg:inline ${isActive ? 'text-white' : 'text-zinc-500 group-hover:text-zinc-300'}`}>{t(`${scene.i18n}.chapter_${item.id}`, scene.textVars)}</span>
                      <span className="sr-only lg:hidden">{t(`${scene.i18n}.chapter_${item.id}`, scene.textVars)}</span>
                      <span aria-hidden="true" className={`block rounded-full transition-all ${isActive ? 'h-6 w-1.5 bg-[var(--showcase-accent)]' : 'size-1.5 bg-zinc-500 group-hover:bg-zinc-300'}`} />
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>

          {/* Texte du chapitre : panneau contraste pour rester lisible sur la scene */}
          <div className="pointer-events-none absolute inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-8 sm:left-6 sm:w-[min(400px,calc(100%-6rem))]">
            <div key={chapter.id} aria-live="polite" className="pointer-events-auto max-h-[52dvh] overflow-y-auto rounded-xl border border-zinc-800 bg-[var(--mk-surface)]/90 p-4 shadow-2xl backdrop-blur sm:p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--showcase-accent)]">
                {chapterIndex + 1} / {CHAPTERS.length} · {t(`${scene.i18n}.chapter_${chapter.id}`, scene.textVars)}
              </p>
              <h2 className="mt-1.5 text-lg font-semibold leading-snug text-white sm:text-xl">{t(`${scene.i18n}.${chapter.id}_title`, scene.textVars)}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{t(`${scene.i18n}.${chapter.id}_text`, scene.textVars)}</p>
              {chapter.id === 'intro' && <p className="mt-3 hidden text-xs text-zinc-500 sm:block">{t(`${scene.i18n}.dragHint`, scene.textVars)}</p>}
              {!isConfigure && <QuickBuy product={product} status={status} />}
              {isConfigure && (
                <div className="mt-4 space-y-4">
                  <VariantPicker scene={scene} variant={variant} onChange={setVariant} />
                  <ShowcaseBuyPanel product={product} status={status} variantLabel={t(`${scene.i18n}.variant_${variant}`, scene.textVars)} note={t(`${scene.i18n}.modelNote`, scene.textVars)} />
                </div>
              )}
            </div>
          </div>

          {chapterIndex === 0 && (
            <p aria-hidden="true" className="pointer-events-none absolute bottom-8 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 text-xs text-zinc-400 md:flex">
              <ChevronsDown size={16} className={reducedMotion ? '' : 'animate-bounce'} />{t('showcase.scrollHint')}
            </p>
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white"><ArrowLeft aria-hidden="true" size={16} />{t('showcase.backToShop')}</Link>
      </div>
    </div>
  )
}
