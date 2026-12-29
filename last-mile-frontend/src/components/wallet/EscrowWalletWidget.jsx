import { ArrowUpRight, LoaderCircle, LockKeyhole, RotateCcw, ShieldCheck, Wallet } from 'lucide-react'
import { formatAmount } from './formatAmount.js'

const formatDate = (value, language) => new Date(value).toLocaleString(language === 'fr' ? 'fr-FR' : 'en-US', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
})

const MOVEMENTS = {
  hold: { icon: LockKeyhole, tone: 'text-amber-600 dark:text-amber-400', sign: '+' },
  release: { icon: ArrowUpRight, tone: 'text-emerald-600 dark:text-emerald-400', sign: '+' },
  refund: { icon: RotateCcw, tone: 'text-rose-600 dark:text-rose-400', sign: '−' },
}

/**
 * Historique des mouvements du sequestre (blocages, liberations, remboursements).
 * Les soldes sont affiches dans les cartes indicateurs du tableau de bord.
 * walletState : retour de useEscrowWallet().
 */
export default function EscrowWalletWidget({ walletState, language, t }) {
  const { wallet, isLoading, error, reload } = walletState
  const movements = wallet?.transactions || []

  return (
    <section aria-labelledby="escrow-wallet-title" className="rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 px-4 py-4 dark:border-zinc-800 sm:px-5">
        <div>
          <h2 id="escrow-wallet-title" className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            <Wallet aria-hidden="true" size={16} className="text-amber-500" />{t('wallet.history')}
          </h2>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><ShieldCheck aria-hidden="true" size={13} />{t('wallet.subtitle')}</p>
        </div>
      </div>

      {isLoading ? (
        <div className="grid h-24 place-items-center"><LoaderCircle aria-hidden="true" size={20} className="animate-spin text-amber-500" /></div>
      ) : error ? (
        <p className="px-5 py-4 text-sm text-rose-500">{t('wallet.loadError')} <button type="button" onClick={reload} className="underline">{t('wallet.retry')}</button></p>
      ) : movements.length === 0 ? (
        <p className="px-5 py-4 text-sm text-zinc-500">{t('wallet.empty')}</p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {movements.map((movement) => {
            const { icon: Icon, tone, sign } = MOVEMENTS[movement.type]
            return (
              <li key={movement.id} className="flex items-center gap-3 px-4 py-3 text-sm sm:px-5">
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-zinc-100 dark:bg-zinc-800"><Icon aria-hidden="true" size={15} className={tone} /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-zinc-800 dark:text-zinc-200">{t(`wallet.type_${movement.type}`)}</p>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-500"><span className="font-mono">{movement.tracking_code}</span> · {formatDate(movement.created_at, language)}</p>
                </div>
                <span className={`shrink-0 whitespace-nowrap font-semibold tabular-nums ${tone}`}>{sign} {formatAmount(movement.amount, language)}</span>
              </li>
            )
          })}
        </ul>
      )}
      <p className="border-t border-zinc-200 px-4 py-3 text-[11px] leading-relaxed text-zinc-500 dark:border-zinc-800 sm:px-5">{t('wallet.payoutNote')}</p>
    </section>
  )
}
