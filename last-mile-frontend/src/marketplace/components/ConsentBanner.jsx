import { ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useConsent } from '../consent/consentContext.js'
import { useMarketplaceText } from '../i18n.js'

/**
 * Bandeau de premiere visite : accepter, refuser ou personnaliser le stockage local.
 * Refuser est aussi simple qu'accepter ; « Personnaliser » ouvre le tiroir Preferences (section Confidentialite).
 */
export default function ConsentBanner({ onCustomize }) {
  const { t } = useMarketplaceText()
  const consent = useConsent()

  if (!consent || consent.hasDecided) return null

  return (
    <section
      role="region"
      aria-labelledby="mk-consent-title"
      className="fixed inset-x-0 bottom-0 z-[65] border-t border-zinc-800 bg-[var(--mk-surface-raised)] shadow-2xl sm:inset-x-auto sm:bottom-4 sm:left-1/2 sm:w-[min(760px,calc(100vw-32px))] sm:-translate-x-1/2 sm:rounded-lg sm:border"
    >
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:p-5">
        <div className="flex min-w-0 flex-1 gap-3">
          <ShieldCheck aria-hidden="true" size={20} className="mt-0.5 hidden shrink-0 text-amber-500 sm:block" />
          <div>
            <h2 id="mk-consent-title" className="text-sm font-semibold text-white">{t('consent.title')}</h2>
            <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">
              {t('consent.text')}{' '}
              <Link to="/privacy-policy" className="font-medium text-amber-500 underline underline-offset-4">{t('consent.learnMore')}</Link>
            </p>
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <button type="button" onClick={onCustomize} className="col-span-2 h-9 rounded-lg px-3 text-sm text-zinc-300 underline underline-offset-4 hover:text-white sm:col-span-1">
            {t('consent.customize')}
          </button>
          <button type="button" onClick={consent.refuseAll} className="h-9 rounded-lg border border-zinc-700 px-4 text-sm font-semibold text-white hover:border-zinc-500">
            {t('consent.refuse')}
          </button>
          <button type="button" onClick={consent.acceptAll} className="h-9 rounded-lg bg-amber-500 px-4 text-sm font-semibold text-zinc-950 hover:bg-amber-400">
            {t('consent.accept')}
          </button>
        </div>
      </div>
    </section>
  )
}
