import { motion } from 'framer-motion'
import { CircleCheck, KeyRound, LoaderCircle, LockKeyhole, ShieldCheck, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getApiErrorMessage } from '../../services/api.js'
import driverService from '../../services/driverService.js'

/**
 * Validation securisee de la remise : le livreur saisit le code a 6 chiffres que le client lui donne.
 * Le serveur verifie le code, livre la commande et libere les fonds du sequestre (3 essais au plus).
 */
export default function PinConfirmModal({ order, onClose, onConfirmed, t }) {
  const [pin, setPin] = useState('')
  const [state, setState] = useState({
    status: order.pin_locked ? 'locked' : 'idle', // idle | submitting | error | locked | done
    message: '',
    attemptsRemaining: order.pin_attempts_remaining ?? 3,
    releasedAmount: 0,
  })
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    const onKeyDown = (event) => { if (event.key === 'Escape' && state.status !== 'submitting') onClose() }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose, state.status])

  const submit = async (event) => {
    event.preventDefault()
    if (!/^\d{6}$/.test(pin)) return
    setState((current) => ({ ...current, status: 'submitting', message: '' }))
    try {
      const data = await driverService.confirmDeliveryPin(order.id, pin)
      setState((current) => ({ ...current, status: 'done', releasedAmount: data.released_amount || 0 }))
      onConfirmed(order.id)
    } catch (error) {
      const body = error.response?.data || {}
      const locked = body.code === 'PIN_LOCKED' || error.response?.status === 423
      setPin('')
      setState((current) => ({
        ...current,
        status: locked ? 'locked' : 'error',
        message: getApiErrorMessage(error, t('pinConfirm.error')),
        attemptsRemaining: body.attempts_remaining ?? current.attemptsRemaining,
      }))
      inputRef.current?.focus()
    }
  }

  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-zinc-950/80 backdrop-blur-sm sm:place-items-center">
      <motion.section
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pin-confirm-title"
        className="w-full rounded-t-lg border border-b-0 border-zinc-200 bg-white px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-5 shadow-2xl dark:border-zinc-800 dark:bg-zinc-900 sm:max-w-md sm:rounded-lg sm:border sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400"><ShieldCheck aria-hidden="true" size={20} /></span>
            <div>
              <h2 id="pin-confirm-title" className="text-base font-semibold text-zinc-950 dark:text-zinc-100">{t('pinConfirm.title')}</h2>
              <p className="text-xs text-zinc-500">#{order.id} · {order.client_name}</p>
            </div>
          </div>
          {state.status !== 'submitting' && (
            <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-md text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white" aria-label={t('common.close')}>
              <X aria-hidden="true" size={18} />
            </button>
          )}
        </div>

        {state.status === 'done' ? (
          <div className="mt-6 text-center" role="status">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-emerald-500 text-zinc-950"><CircleCheck aria-hidden="true" size={26} /></span>
            <p className="mt-4 text-base font-semibold text-zinc-950 dark:text-zinc-100">{t('pinConfirm.success')}</p>
            <p className="mt-1 text-sm text-zinc-500">{t(state.releasedAmount > 0 ? 'pinConfirm.successEscrow' : 'pinConfirm.successNoEscrow')}</p>
            <button type="button" onClick={onClose} className="mt-6 h-11 w-full rounded-md bg-zinc-900 text-sm font-semibold text-white dark:bg-white dark:text-zinc-950">{t('common.close')}</button>
          </div>
        ) : state.status === 'locked' ? (
          <div className="mt-6 rounded-lg border border-rose-500/30 bg-rose-500/5 p-4" role="alert">
            <p className="flex items-center gap-2 text-sm font-semibold text-rose-600 dark:text-rose-400"><LockKeyhole aria-hidden="true" size={16} />{t('pinConfirm.lockedTitle')}</p>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">{t('pinConfirm.lockedText')}</p>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">{t('pinConfirm.instructions')}</p>
            <label className="block">
              <span className="sr-only">{t('pinConfirm.label')}</span>
              <input
                ref={inputRef}
                value={pin}
                onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))}
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\d{6}"
                maxLength={6}
                placeholder="••••••"
                aria-describedby="pin-confirm-attempts"
                aria-invalid={state.status === 'error'}
                className="h-16 w-full rounded-md border border-zinc-300 bg-white text-center font-mono text-3xl tracking-[0.5em] text-zinc-950 outline-none focus:border-amber-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
              />
            </label>
            {state.status === 'error' && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">{state.message}</p>}
            <p id="pin-confirm-attempts" className="text-xs text-zinc-500">{t('pinConfirm.attempts', { count: state.attemptsRemaining })}</p>
            <button
              type="submit"
              disabled={pin.length !== 6 || state.status === 'submitting'}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-md bg-emerald-500 px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
            >
              {state.status === 'submitting' ? <LoaderCircle aria-hidden="true" size={18} className="animate-spin" /> : <KeyRound aria-hidden="true" size={18} />}
              {t('pinConfirm.submit')}
            </button>
          </form>
        )}
      </motion.section>
    </div>
  )
}
