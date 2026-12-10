import { useCallback, useEffect, useMemo, useState } from 'react'
import { CONSENT_EVENT, readConsent, saveConsent } from '../consent.js'
import { ConsentContext } from './consentContext.js'

/** Choix de consentement du visiteur, partage par le bandeau, le tiroir « Preferences » et les fournisseurs. */
export default function ConsentProvider({ children }) {
  const [consent, setConsent] = useState(readConsent)

  // Synchronisation : autre onglet (storage) ou autre composant (evenement)
  useEffect(() => {
    const sync = () => setConsent(readConsent())
    window.addEventListener('storage', sync)
    window.addEventListener(CONSENT_EVENT, sync)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(CONSENT_EVENT, sync)
    }
  }, [])

  const decide = useCallback((choice) => setConsent(saveConsent(choice)), [])

  const value = useMemo(() => ({
    consent,
    hasDecided: consent !== null,
    // Change a chaque nouveau choix : les fournisseurs l'ajoutent a leurs effets d'ecriture
    stamp: consent?.decided_at || 'none',
    decide,
    acceptAll: () => decide({ preferences: true, shopping: true }),
    refuseAll: () => decide({ preferences: false, shopping: false }),
  }), [consent, decide])

  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>
}
