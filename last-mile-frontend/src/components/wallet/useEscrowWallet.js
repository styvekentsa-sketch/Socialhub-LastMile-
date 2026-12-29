import { useCallback, useEffect, useState } from 'react'
import { useSocket } from '../../context/socketContext.js'
import walletService from '../../services/walletService.js'

/**
 * Portefeuille sequestre du marchand connecte (GET /api/merchant/wallet), mis a jour en direct
 * (paiement bloque, fonds liberes). enabled = false : aucun appel (administrateur, livreur).
 */
export default function useEscrowWallet(enabled = true) {
  const { socket } = useSocket()
  const [attempt, setAttempt] = useState(0)
  const [response, setResponse] = useState({ attempt: -1, wallet: null, error: false })
  const reload = useCallback(() => setAttempt((n) => n + 1), [])

  useEffect(() => {
    if (!enabled) return undefined
    let isActive = true
    walletService.getWallet()
      .then((wallet) => { if (isActive) setResponse({ attempt, wallet, error: false }) })
      .catch(() => { if (isActive) setResponse((current) => ({ ...current, attempt, error: true })) })
    return () => { isActive = false }
  }, [attempt, enabled])

  useEffect(() => {
    if (!enabled || !socket) return undefined
    const events = ['escrow_released', 'order_created', 'order_status_updated']
    events.forEach((event) => socket.on(event, reload))
    return () => events.forEach((event) => socket.off(event, reload))
  }, [enabled, socket, reload])

  return {
    wallet: response.wallet,
    isLoading: enabled && !response.wallet && response.attempt !== attempt,
    error: response.error && !response.wallet,
    reload,
  }
}
