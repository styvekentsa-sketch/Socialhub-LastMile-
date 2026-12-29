import { ShieldCheck } from 'lucide-react'
import { useMarketplaceText } from '../i18n.js'

/** Reassurance « Protection Acheteur Last-Mile » : paiement bloque en sequestre jusqu'a la remise (code secret). */
export default function BuyerProtectionBadge({ compact = false, className = '' }) {
  const { t } = useMarketplaceText()

  return (
    <div className={`flex gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 ${compact ? 'p-3' : 'p-4'} ${className}`}>
      <ShieldCheck aria-hidden="true" size={compact ? 17 : 20} className="mt-0.5 shrink-0 text-emerald-400" />
      <div>
        <p className="text-sm font-semibold text-white">{t('protection.title')}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{t('protection.text')}</p>
      </div>
    </div>
  )
}
