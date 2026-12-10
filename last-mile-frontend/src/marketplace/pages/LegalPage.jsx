import { FileText, Mail, Settings2, ShieldCheck } from 'lucide-react'
import { Fragment } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useMarketplaceText } from '../i18n.js'
import { LEGAL_CONTACT_EMAIL, LEGAL_DOCUMENTS, LEGAL_UPDATED_AT } from '../legal/legalContent.js'
import usePageTitle from '../usePageTitle.js'

// Liens internes ecrits [libelle](/chemin) dans le contenu juridique
function RichText({ text }) {
  const parts = text.split(/(\[[^\]]+\]\(\/[^)]*\))/g)
  return parts.map((part, index) => {
    const match = part.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/)
    return match
      ? <Link key={index} to={match[2]} className="font-medium text-amber-500 underline underline-offset-4 hover:text-amber-400">{match[1]}</Link>
      : <Fragment key={index}>{part}</Fragment>
  })
}

function ContactBlock() {
  const { t } = useMarketplaceText()
  return (
    <div className="flex items-start gap-3 rounded-lg border border-zinc-800 bg-[var(--mk-surface)] p-4">
      <Mail aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-amber-500" />
      <p className="text-sm text-zinc-300">
        {LEGAL_CONTACT_EMAIL
          ? <>{t('legal.contactIntro')} <a href={`mailto:${LEGAL_CONTACT_EMAIL}`} className="font-medium text-amber-500 underline underline-offset-4">{LEGAL_CONTACT_EMAIL}</a></>
          : t('legal.contactFallback')}
      </p>
    </div>
  )
}

function Block({ block }) {
  if (block.p) return <p className="text-[15px] leading-relaxed text-zinc-300"><RichText text={block.p} /></p>
  if (block.ul) {
    return (
      <ul className="list-disc space-y-2 pl-5 text-[15px] leading-relaxed text-zinc-300 marker:text-zinc-600">
        {block.ul.map((item) => <li key={item}><RichText text={item} /></li>)}
      </ul>
    )
  }
  if (block.table) {
    return (
      <div className="overflow-x-auto rounded-lg border border-zinc-800">
        <table className="w-full min-w-[520px] border-collapse text-left text-sm">
          <thead className="bg-[var(--mk-surface)]">
            <tr>{block.table.head.map((cell) => <th key={cell} scope="col" className="border-b border-zinc-800 px-4 py-3 font-semibold text-white">{cell}</th>)}</tr>
          </thead>
          <tbody>
            {block.table.rows.map((row) => (
              <tr key={row[0]} className="border-b border-zinc-800 last:border-b-0 align-top">
                {row.map((cell, index) => (index === 0
                  ? <th key={index} scope="row" className="px-4 py-3 font-medium text-white">{cell}</th>
                  : <td key={index} className="px-4 py-3 leading-relaxed text-zinc-400">{cell}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  if (block.contact) return <ContactBlock />
  return null
}

/** Page juridique du portail : politique de confidentialite (doc="privacy") ou CGU / CGV (doc="terms"). */
export default function LegalPage({ doc }) {
  const { t, language } = useMarketplaceText()
  const { openPreferences } = useOutletContext() || {}
  const content = LEGAL_DOCUMENTS[doc][language] || LEGAL_DOCUMENTS[doc].fr
  const updatedAt = new Date(`${LEGAL_UPDATED_AT}T12:00:00`).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })
  const Icon = doc === 'privacy' ? ShieldCheck : FileText
  usePageTitle(`${content.title} · Last-Mile`)

  return (
    <div className="mk-container py-10 lg:py-14">
      <header className="max-w-3xl border-b border-zinc-800 pb-8">
        <span className="grid size-10 place-items-center rounded-lg border border-zinc-800 text-amber-500"><Icon aria-hidden="true" size={20} /></span>
        <h1 className="mt-4 text-3xl font-semibold text-white md:text-4xl">{content.title}</h1>
        <p className="mt-2 text-sm text-zinc-500">{t('legal.updatedAt', { date: updatedAt })}</p>
        <p className="mt-5 text-[15px] leading-relaxed text-zinc-400">{content.intro}</p>
        {doc === 'privacy' && openPreferences && (
          <button type="button" onClick={openPreferences} className="mt-6 inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-700 px-4 text-sm font-semibold text-white transition-colors hover:border-zinc-500">
            <Settings2 aria-hidden="true" size={16} />{t('legal.manageChoices')}
          </button>
        )}
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-12">
        <nav aria-label={t('legal.toc')} className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-36">
            <p className="text-xs font-semibold uppercase text-zinc-500">{t('legal.toc')}</p>
            <ol className="mt-3 space-y-1 border-l border-zinc-800">
              {content.sections.map((section, index) => (
                <li key={section.id}>
                  <a href={`#${section.id}`} className="-ml-px block border-l border-transparent py-1.5 pl-4 text-sm text-zinc-400 hover:border-amber-500 hover:text-white">
                    {index + 1}. {section.title}
                  </a>
                </li>
              ))}
            </ol>
            <p className="mt-6 text-xs text-zinc-500">
              <Link to={doc === 'privacy' ? '/terms' : '/privacy-policy'} className="underline underline-offset-4 hover:text-white">
                {t(doc === 'privacy' ? 'legal.terms' : 'legal.privacy')}
              </Link>
            </p>
          </div>
        </nav>

        <article className="min-w-0 max-w-3xl space-y-12 lg:col-span-9">
          {content.sections.map((section, index) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`} className="scroll-mt-40 space-y-4">
              <h2 id={`${section.id}-title`} className="text-xl font-semibold text-white">{index + 1}. {section.title}</h2>
              {section.blocks.map((block, blockIndex) => <Block key={blockIndex} block={block} />)}
            </section>
          ))}
        </article>
      </div>
    </div>
  )
}
