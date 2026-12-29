// Moteur de la vitrine (Three.js), independant de React.
// Rendu PBR (ACES Filmic + IBL procedural), lumiere de contour, onde GLSL, scrub au defilement amorti,
// macro zoom, vue eclatee + reassemblage par ressort, reperes projetes, rotation au glisser.
// dispose() libere toutes les ressources GPU (geometries, materiaux, textures, environnement, contexte).
import {
  ACESFilmicToneMapping,
  Box3,
  Color,
  DirectionalLight,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { disposeObject3D } from './dispose.js'
import { loadShowcaseModel } from './loadModel.js'
import { createContactShadowTexture } from './proceduralTextures.js'
import { createSpring, damp } from './spring.js'
import { createWaveBackdrop } from './waveBackdrop.js'

const MAX_DPR = 2
const SCROLL_DAMPING = 5.5
const THEMES = {
  dark: { exposure: 1.05, environment: 0.85, rim: 3.4, waveBase: '#111827', waveOpacity: 0.6, shadow: 0.55 },
  light: { exposure: 1.1, environment: 1.0, rim: 2.4, waveBase: '#e2e8f0', waveOpacity: 0.55, shadow: 0.32 },
}

const smoothstep = (t) => t * t * (3 - 2 * t)
const clamp01 = (value) => Math.min(1, Math.max(0, value))

// Marge du cadrage par boite englobante (fraction du champ utilisee par le modele)
const FIT_MARGIN = 0.86

/** Cadrage automatique par chapitre : 1 = tout le modele dans le champ, 0 = plan libre (gros plan). */
const fitOf = (chapter) => chapter.fit ?? (chapter.id === 'macro' ? 0 : 1)

/** Etat de la sequence a une progression p (0 -> 1) : camera, cible, eclatement vise, rotation, cadrage. */

function sampleTimeline(chapters, p) {
  const index = Math.max(0, chapters.findIndex((chapter) => p >= chapter.start && p <= chapter.end))
  const chapter = chapters[index]
  const previous = chapters[Math.max(0, index - 1)]
  const local = clamp01((p - chapter.start) / Math.max(1e-6, chapter.end - chapter.start))
  // Le plan camera du chapitre est atteint au premier 45 % du chapitre, puis tenu (lecture confortable)
  const t = smoothstep(clamp01(local / 0.45))
  const camera = previous.camera.map((value, axis) => MathUtils.lerp(value, chapter.camera[axis], index === 0 ? 1 : t))
  const target = previous.target.map((value, axis) => MathUtils.lerp(value, chapter.target[axis], index === 0 ? 1 : t))

  // Eclatement : monte pendant la premiere moitie du chapitre « exploded », puis cible 0 d'un coup
  // pendant « assembly » (le ressort produit le reassemblage elastique).
  let explode = 0
  if (chapter.id === 'exploded') explode = smoothstep(clamp01(local / 0.5))

  // Rotation de presentation pilotee par le defilement (intro), puis fixe
  const yaw = chapter.id === 'intro' ? MathUtils.lerp(-0.55, 0.25, t) : 0.25
  const fov = chapter.id === 'macro' ? MathUtils.lerp(38, 30, t) : chapter.id === 'exploded' ? MathUtils.lerp(30, 38, t) : 38
  const fit = index === 0 ? fitOf(chapter) : MathUtils.lerp(fitOf(previous), fitOf(chapter), t)
  return { index, camera, target, explode, yaw, fov, fit }
}

export async function createShowcaseEngine({
  canvas,
  scene: sceneConfig,
  variant,
  theme = 'dark',
  reducedMotion = false,
  waveEnabled = true,
  onFrame,
  onContextLost,
}) {
  const { parts: partsConfig, hotspots: hotspotsConfig, chapters, model: modelConfig } = sceneConfig
  const abort = new AbortController()

  // ---------- Rendu ----------
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = ACESFilmicToneMapping
  renderer.setClearColor(0x000000, 0)

  const scene = new Scene()
  const camera = new PerspectiveCamera(38, 1, 0.1, 50)

  // Eclairage base sur l'image (IBL) : environnement de piece genere, aucun fichier HDR externe
  const pmrem = new PMREMGenerator(renderer)
  const roomEnvironment = new RoomEnvironment()
  const environmentTarget = pmrem.fromScene(roomEnvironment, 0.04)
  disposeObject3D(roomEnvironment)
  scene.environment = environmentTarget.texture

  // Lumieres : principale, appoint, et lumiere de contour (derriere le produit par rapport a la camera)
  const hemisphere = new HemisphereLight('#ffffff', '#1f2937', 0.35)
  const key = new DirectionalLight('#ffffff', 1.7)
  key.position.set(3, 4, 5)
  const fill = new DirectionalLight('#dbeafe', 0.45)
  fill.position.set(-4, 1, 3)
  const rim = new DirectionalLight(variant.accent, 3)
  const rimTarget = new Object3D()
  rim.target = rimTarget
  scene.add(hemisphere, key, fill, rim, rimTarget)

  // Onde GLSL (fond) et ombre de contact
  const isSmallScreen = window.matchMedia('(max-width: 767px)').matches
  const wave = createWaveBackdrop({ segments: isSmallScreen ? 48 : 96 })
  scene.add(wave.mesh)
  const shadow = new Mesh(new PlaneGeometry(3.4, 1.3), new MeshBasicMaterial({ map: createContactShadowTexture(), transparent: true, depthWrite: false }))
  shadow.name = 'contact_shadow'
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(0, -1.32, 0)
  scene.add(shadow)

  // ---------- Modele ----------
  let model
  try {
    model = await loadShowcaseModel({ model: modelConfig, partsConfig, variant, signal: abort.signal })
  } catch (error) {
    // Echec : le contexte deja cree est libere avant de remonter l'erreur (repli 2D cote React)
    disposeObject3D(scene)
    environmentTarget.dispose()
    pmrem.dispose()
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
  const pivot = new Object3D()
  pivot.name = 'model_pivot'
  pivot.add(model.root)
  scene.add(pivot)

  const partStates = partsConfig
    .filter((config) => model.parts[config.id])
    .map((config) => ({ group: model.parts[config.id], base: model.parts[config.id].position.clone(), explode: new Vector3(...config.explode) }))

  // Ancres des reperes, rattachees a une piece 3D (suivent la vue eclatee, le ressort et la rotation).
  // Le modele fournit ses ancres (piece + position/normale locales a la piece) ; sinon, valeurs de la scene.
  const anchors = hotspotsConfig
    .map((config) => ({ config, spec: model.anchors?.[config.id] }))
    .filter(({ config, spec }) => model.parts[spec?.part || config.part])
    .map(({ config, spec }) => {
      const group = model.parts[spec?.part || config.part]
      const anchor = new Object3D()
      anchor.name = `hotspot_${config.id}`
      if (model.source === 'procedural') anchor.position.set(...(spec?.position || config.position || [0, 0, 0]))
      // GLB : les meshes gardent leur transformation monde ; ancre a l'origine de la partie, en avant
      else anchor.position.set(0, 0, 0.1)
      group.add(anchor)
      return {
        id: config.id,
        anchor,
        normal: new Vector3(...(spec?.normal || config.normal || [0, 0, 1])).normalize(),
        // Repere interieur (ex. calage d'un coffret) : visible seulement une fois la piece degagee
        minExplode: spec?.minExplode ?? config.minExplode ?? 0,
      }
    })

  // ---------- Cadrage par boite englobante ----------
  // Boite de chaque piece (repere du modele, a l'assemblage) + son vecteur d'eclatement : a chaque image,
  // les coins (eclatement et rotation compris) sont ramenes dans le champ en reculant la camera si besoin.
  model.root.updateMatrixWorld(true)
  const explodeOf = new Map(partStates.map((item) => [item.group, item.explode]))
  const fitBoxes = Object.values(model.parts)
    .map((group) => ({ box: new Box3().setFromObject(group), explode: explodeOf.get(group) || null }))
    .filter(({ box }) => !box.isEmpty())
  const corner = new Vector3()
  const basisRight = new Vector3()
  const basisUp = new Vector3()
  const basisBack = new Vector3()

  /** Distance camera-cible minimale pour que tout le modele tienne dans le champ (marge FIT_MARGIN). */
  const requiredDistance = (target, explodeAmount) => {
    const tanV = Math.tan(MathUtils.degToRad(camera.fov / 2)) * FIT_MARGIN
    const tanH = tanV * camera.aspect
    let needed = 0
    for (const { box, explode } of fitBoxes) {
      for (let i = 0; i < 8; i += 1) {
        corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
        if (explode) corner.addScaledVector(explode, explodeAmount)
        corner.applyMatrix4(pivot.matrixWorld).sub(target)
        const depth = corner.dot(basisBack)
        needed = Math.max(needed, depth + Math.abs(corner.dot(basisRight)) / tanH, depth + Math.abs(corner.dot(basisUp)) / tanV)
      }
    }
    return needed
  }

  // ---------- Etat ----------
  const state = {
    theme,
    reducedMotion,
    waveEnabled,
    targetProgress: 0,
    progress: 0,
    dragYaw: 0,
    dragPitch: 0,
    dragYawTarget: 0,
    dragPitchTarget: 0,
    time: 0,
    running: true,
    visible: true,
    disposed: false,
    width: 1,
    height: 1,
  }
  const explodeSpring = createSpring({ stiffness: 95, damping: 9.5 })
  const cameraTarget = new Vector3()
  const tmp = new Vector3()
  const tmpNormal = new Vector3()
  const tmpQuaternion = new Quaternion()
  const cameraPosition = new Vector3()
  const toCamera = new Vector3()
  const ndc = new Vector3()
  const RIM_LIFT = new Vector3(0, 2.5, 0)

  const applyTheme = () => {
    const settings = THEMES[state.theme] || THEMES.dark
    renderer.toneMappingExposure = settings.exposure
    scene.environmentIntensity = settings.environment
    rim.intensity = settings.rim
    shadow.material.opacity = settings.shadow
    wave.setColors({ accent: currentVariant.accent, base: settings.waveBase, opacity: settings.waveOpacity })
  }

  let currentVariant = variant
  const applyVariant = (next) => {
    currentVariant = next
    model.materials.shell?.color.set(next.shell)
    model.materials.cushion?.color.set(next.cushion)
    model.materials.metal?.color.set(next.metal)
    if (model.materials.accent) {
      model.materials.accent.color.set(next.accent)
      model.materials.accent.emissive?.set(next.accent)
    }
    // Lumiere de contour legerement teintee par l'accent de la variante
    rim.color.set(new Color(next.accent).lerp(new Color('#ffffff'), 0.55))
    applyTheme()
  }
  applyVariant(variant)
  wave.setEnabled(waveEnabled)

  // ---------- Taille ----------
  const resize = () => {
    const parent = canvas.parentElement
    const width = Math.max(1, parent?.clientWidth || canvas.clientWidth)
    const height = Math.max(1, parent?.clientHeight || canvas.clientHeight)
    state.width = width
    state.height = height
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_DPR))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(canvas.parentElement || canvas)
  resize()

  // Pause hors ecran et onglet masque
  const intersection = new IntersectionObserver(([entry]) => { state.visible = entry.isIntersecting })
  intersection.observe(canvas)
  const onVisibility = () => { state.running = document.visibilityState === 'visible' }
  document.addEventListener('visibilitychange', onVisibility)

  // ---------- Rotation au glisser (horizontal ; le defilement vertical reste libre sur mobile) ----------
  let dragging = null
  const onPointerDown = (event) => {
    dragging = { x: event.clientX, y: event.clientY, yaw: state.dragYawTarget, pitch: state.dragPitchTarget, id: event.pointerId }
    canvas.setPointerCapture?.(event.pointerId)
  }
  const onPointerMove = (event) => {
    if (!dragging || dragging.id !== event.pointerId) return
    state.dragYawTarget = dragging.yaw + (event.clientX - dragging.x) * 0.008
    state.dragPitchTarget = MathUtils.clamp(dragging.pitch + (event.clientY - dragging.y) * 0.004, -0.35, 0.35)
  }
  const onPointerUp = (event) => {
    if (dragging?.id === event.pointerId) dragging = null
  }
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)

  // Contexte WebGL perdu (pilote GPU, onglet en arriere-plan sur mobile) : la page bascule en 2D
  const onLost = (event) => {
    event.preventDefault()
    state.running = false
    if (!state.disposed) onContextLost?.()
  }
  canvas.addEventListener('webglcontextlost', onLost)

  // ---------- Boucle ----------
  const projected = anchors.map((item) => ({ id: item.id, x: 0, y: 0, visible: false }))
  let frame = 0
  let last = performance.now()

  const tick = (now) => {
    frame = requestAnimationFrame(tick)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!state.running || !state.visible) return
    state.time += dt

    // Scrub amorti (mouvement reduit : la sequence suit le defilement sans inertie)
    state.progress = state.reducedMotion ? state.targetProgress : damp(state.progress, state.targetProgress, SCROLL_DAMPING, dt)
    const timeline = sampleTimeline(chapters, state.progress)

    // Vue eclatee pilotee par un ressort (reassemblage elastique)
    if (state.reducedMotion) explodeSpring.snap(timeline.explode)
    else {
      explodeSpring.setTarget(timeline.explode)
      explodeSpring.step(dt)
    }
    const explodeAmount = explodeSpring.value
    for (const item of partStates) {
      item.group.position.copy(item.base).addScaledVector(item.explode, explodeAmount)
    }

    // Rotation : presentation + glisser (retour amorti), legere flottaison
    state.dragYaw = state.reducedMotion ? state.dragYawTarget : damp(state.dragYaw, state.dragYawTarget, 8, dt)
    state.dragPitch = state.reducedMotion ? state.dragPitchTarget : damp(state.dragPitch, state.dragPitchTarget, 8, dt)
    const idle = state.reducedMotion ? 0 : Math.sin(state.time * 0.6) * 0.035
    pivot.rotation.set(state.dragPitch, timeline.yaw + state.dragYaw, 0)
    pivot.position.y = idle

    // Camera (macro zoom = rapprochement + resserrement du champ)
    cameraPosition.set(...timeline.camera)
    cameraTarget.set(...timeline.target)
    if (Math.abs(camera.fov - timeline.fov) > 0.01) {
      camera.fov = timeline.fov
      camera.updateProjectionMatrix()
    }
    camera.position.copy(cameraPosition)
    camera.lookAt(cameraTarget)
    // Cadrage par boite englobante (toutes tailles d'ecran, mobile 390 px compris) : hors gros plan,
    // la camera recule le long de son axe tant qu'une piece sortirait du champ
    if (timeline.fit > 0 && fitBoxes.length) {
      pivot.updateMatrixWorld(true)
      basisRight.set(1, 0, 0).applyQuaternion(camera.quaternion)
      basisUp.set(0, 1, 0).applyQuaternion(camera.quaternion)
      basisBack.set(0, 0, 1).applyQuaternion(camera.quaternion)
      const distance = cameraPosition.distanceTo(cameraTarget)
      const needed = requiredDistance(cameraTarget, explodeAmount)
      if (needed > distance) {
        cameraPosition.copy(cameraTarget).addScaledVector(basisBack, distance + (needed - distance) * timeline.fit)
        camera.position.copy(cameraPosition)
      }
    }

    // Lumiere de contour : toujours a l'oppose de la camera, au-dessus
    tmp.copy(cameraTarget).sub(cameraPosition).normalize()
    rim.position.copy(cameraTarget).addScaledVector(tmp, 6).add(RIM_LIFT)
    rimTarget.position.copy(cameraTarget)

    wave.update(dt, state.waveEnabled && !state.reducedMotion)
    renderer.render(scene, camera)

    // Reperes : projection ecran + masquage quand la face est tournee vers l'arriere
    if (onFrame) {
      for (let i = 0; i < anchors.length; i += 1) {
        const { anchor, normal, minExplode } = anchors[i]
        anchor.getWorldPosition(tmp)
        // Normale locale a la piece -> monde (rotation de la piece et du pivot)
        anchor.parent.getWorldQuaternion(tmpQuaternion)
        tmpNormal.copy(normal).applyQuaternion(tmpQuaternion)
        const facing = tmpNormal.dot(toCamera.copy(cameraPosition).sub(tmp)) > 0 && explodeAmount >= minExplode
        ndc.copy(tmp).project(camera)
        const onScreen = ndc.z < 1 && Math.abs(ndc.x) < 1.05 && Math.abs(ndc.y) < 1.05
        projected[i].x = (ndc.x * 0.5 + 0.5) * state.width
        projected[i].y = (-ndc.y * 0.5 + 0.5) * state.height
        projected[i].visible = facing && onScreen
      }
      onFrame({ hotspots: projected, chapterIndex: timeline.index, explode: explodeAmount })
    }
  }
  frame = requestAnimationFrame(tick)

  // ---------- API ----------
  const engine = {
    source: model.source,
    parts: Object.keys(model.parts),
    setProgress(value, { immediate = false } = {}) {
      state.targetProgress = clamp01(value)
      if (immediate) state.progress = state.targetProgress
    },
    setVariant(next) { applyVariant(next) },
    setTheme(next) { state.theme = next; applyTheme() },
    setReducedMotion(next) { state.reducedMotion = next },
    setWaveEnabled(next) { state.waveEnabled = next; wave.setEnabled(next) },
    resetView() { state.dragYawTarget = 0; state.dragPitchTarget = 0 },
    dispose() {
      if (state.disposed) return null
      state.disposed = true
      abort.abort()
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      intersection.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('pointercancel', onPointerUp)
      canvas.removeEventListener('webglcontextlost', onLost)
      const counts = disposeObject3D(scene)
      environmentTarget.dispose()
      pmrem.dispose()
      scene.environment = null
      renderer.renderLists.dispose()
      renderer.dispose()
      // Libere le contexte WebGL tout de suite (extension absente de certains moteurs logiciels)
      if (renderer.getContext().getExtension('WEBGL_lose_context')) renderer.forceContextLoss()
      const memory = { ...renderer.info.memory }
      const report = { ...counts, remainingGeometries: memory.geometries, remainingTextures: memory.textures, source: model.source }
      if (import.meta.env.DEV) window.__lmShowcaseDisposed = report
      return report
    },
  }
  if (import.meta.env.DEV) {
    window.__lmShowcase = {
      source: model.source,
      parts: engine.parts,
      dpr: renderer.getPixelRatio(),
      // Controle du cadrage : etendue ecran (NDC, -1..1) de toutes les pieces dans la pose courante
      bounds() {
        const extent = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity, explode: explodeSpring.value }
        for (const { box, explode } of fitBoxes) {
          for (let i = 0; i < 8; i += 1) {
            corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
            if (explode) corner.addScaledVector(explode, explodeSpring.value)
            corner.applyMatrix4(pivot.matrixWorld).project(camera)
            extent.minX = Math.min(extent.minX, corner.x)
            extent.maxX = Math.max(extent.maxX, corner.x)
            extent.minY = Math.min(extent.minY, corner.y)
            extent.maxY = Math.max(extent.maxY, corner.y)
          }
        }
        return extent
      },
    }
  }
  return engine
}
