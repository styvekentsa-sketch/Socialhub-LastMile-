import { createContext, useContext } from 'react'

export const ConsentContext = createContext(null)

/** { consent, hasDecided, stamp, decide, acceptAll, refuseAll } ; null hors du portail. */
export const useConsent = () => useContext(ConsentContext)
