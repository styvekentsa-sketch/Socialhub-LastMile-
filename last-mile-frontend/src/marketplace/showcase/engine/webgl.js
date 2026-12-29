/** WebGL disponible (contexte reellement creable, pas seulement l'API presente) ? */
export function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2') || canvas.getContext('webgl')
    const available = Boolean(context)
    // Libere aussitot le contexte de test
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    return available
  } catch {
    return false
  }
}
