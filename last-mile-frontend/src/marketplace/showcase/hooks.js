import { useSyncExternalStore } from 'react'

// ---------- prefers-reduced-motion ----------
const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'
const subscribeReduced = (callback) => {
  const media = window.matchMedia(REDUCED_QUERY)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}
const getReduced = () => window.matchMedia(REDUCED_QUERY).matches

/** true si le visiteur prefere limiter les animations (preference systeme). */
export const usePrefersReducedMotion = () => useSyncExternalStore(subscribeReduced, getReduced, () => false)

// ---------- Theme du portail (.mk-root data-mk-theme) ----------
const getMarketplaceRoot = () => document.querySelector('.mk-root')
const subscribeTheme = (callback) => {
  const root = getMarketplaceRoot()
  if (!root) return () => undefined
  const observer = new MutationObserver(callback)
  observer.observe(root, { attributes: true, attributeFilter: ['data-mk-theme'] })
  return () => observer.disconnect()
}
const getTheme = () => (getMarketplaceRoot()?.dataset.mkTheme === 'dark' ? 'dark' : 'light')

/** Theme clair / sombre choisi dans le portail (bascule de l'en-tete ou tiroir Preferences). */
export const useMarketplaceTheme = () => useSyncExternalStore(subscribeTheme, getTheme, () => 'light')

// ---------- Hauteur de l'en-tete du portail (la scene plein ecran se place juste dessous) ----------
const getHeader = () => document.querySelector('.mk-root > header')
const subscribeHeader = (callback) => {
  const header = getHeader()
  if (!header) return () => undefined
  const observer = new ResizeObserver(callback)
  observer.observe(header)
  return () => observer.disconnect()
}
const getHeaderHeight = () => getHeader()?.offsetHeight || 0

export const useHeaderHeight = () => useSyncExternalStore(subscribeHeader, getHeaderHeight, () => 0)
