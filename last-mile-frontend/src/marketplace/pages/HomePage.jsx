import { ArrowRight, Bike, CircleAlert, KeyRound, LockKeyhole, MapPinned, PackageSearch, ShieldCheck, ShoppingBag, Store, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import EmptyState from '../components/EmptyState.jsx'
import ProductCard from '../components/ProductCard.jsx'
import ProductCarousel from '../components/ProductCarousel.jsx'
import ShopCard from '../components/ShopCard.jsx'
import { useMarketplaceText } from '../i18n.js'
import { fetchMarketplaceHome, fetchMarketplaceProducts, getErrorKey, isRequestCancelled } from '../services/marketplaceApi.js'
import ShowcaseSpotlight from '../showcase/ShowcaseSpotlight.jsx'
import usePageTitle from '../usePageTitle.js'

const FEATURED_COUNT = 8
const CAROUSEL_SIZE = 10
const SHOPS_COUNT = 6

// Etapes d'une commande : reflet du fonctionnement reel (sequestre, suivi, code de remise)
const STEPS = [
  { icon: ShoppingBag, title: 'homePro.step1Title', text: 'homePro.step1Text' },
  { icon: LockKeyhole, title: 'homePro.step2Title', text: 'homePro.step2Text' },
  { icon: MapPinned, title: 'homePro.step3Title', text: 'homePro.step3Text' },
  { icon: KeyRound, title: 'homePro.step4Title', text: 'homePro.step4Text' },
]

function SectionHeader({ id, title, subtitle, linkTo, linkLabel }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="min-w-0">
        <h2 id={id} className="mk-heading">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>}
      </div>
      {linkTo && (
        <Link to={linkTo} className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-zinc-300 transition-colors hover:text-white">
          {linkLabel}
          <ArrowRight aria-hidden="true" size={14} />
        </Link>
      )}
    </div>
  )
}

function HowItWorksCard({ stats, isLoading }) {
  const { t, formatNumber } = useMarketplaceText()
  const statRows = [
    ['home.statShops', stats?.shop_count],
    ['home.statProducts', stats?.products_in_stock],
    ['home.statDeliveries', stats?.deliveries_completed],
  ]

  return (
    <aside aria-labelledby="mk-how-title" className="flex h-full flex-col rounded-xl border border-zinc-800 bg-[var(--mk-surface)]">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-800 px-6 py-4">
        <h2 id="mk-how-title" className="text-sm font-semibold text-white">{t('homePro.howTitle')}</h2>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
          <ShieldCheck aria-hidden="true" size={13} />{t('homePro.howBadge')}
        </span>
      </div>
      <ol className="flex flex-1 flex-col justify-between gap-5 px-6 py-6">
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <li key={title} className="relative flex gap-4">
            {index < STEPS.length - 1 && <span aria-hidden="true" className="absolute left-[19px] top-11 h-[calc(100%-1.75rem)] w-px bg-zinc-800" />}
            <span className="relative grid size-10 shrink-0 place-items-center rounded-lg border border-zinc-800 bg-[var(--mk-bg)] text-amber-500">
              <Icon aria-hidden="true" size={18} />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-semibold text-white"><span className="mr-1.5 font-mono text-xs text-zinc-500">0{index + 1}</span>{t(title)}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-zinc-400">{t(text)}</p>
            </div>
          </li>
        ))}
      </ol>
      <dl className="grid grid-cols-3 border-t border-zinc-800">
        {statRows.map(([key, value], index) => (
          <div key={key} className={`flex flex-col-reverse px-4 py-4 text-center ${index > 0 ? 'border-l border-zinc-800' : ''}`}>
            <dt className="mt-1 text-[11px] leading-tight text-zinc-500">{t(key)}</dt>
            <dd className="text-xl font-semibold tabular-nums text-white">
              {isLoading || value === undefined ? <span className="mx-auto block h-6 w-10 rounded bg-zinc-900" /> : formatNumber(value)}
            </dd>
          </div>
        ))}
      </dl>
    </aside>
  )
}

function Hero({ stats, isLoading }) {
  const { t } = useMarketplaceText()
  const promises = [
    { icon: Truck, title: 'homePro.promiseSpeed' },
    { icon: ShieldCheck, title: 'homePro.promisePayment' },
    { icon: PackageSearch, title: 'homePro.promiseTracking' },
  ]

  return (
    <section className="border-b border-zinc-800">
      <div className="mk-container grid items-stretch gap-10 py-10 lg:grid-cols-2 lg:gap-12 lg:py-14">
        <div className="flex flex-col justify-center">
          <p className="inline-flex items-center gap-2 self-start rounded-full border border-zinc-800 bg-[var(--mk-surface)] px-3 py-1 text-xs font-semibold text-amber-500">
            <MapPinned aria-hidden="true" size={13} />{t('homePro.eyebrow')}
          </p>
          <h1 className="mk-display mt-5 text-[clamp(2.25rem,1.6rem+2.6vw,3.5rem)]">{t('homePro.title')}</h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-400 md:text-lg">{t('homePro.text')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/catalogue" className="inline-flex h-12 items-center gap-2 rounded-lg bg-amber-500 px-6 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400">
              {t('home.seeCatalog')}
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
            <Link to="/suivi" className="inline-flex h-12 items-center gap-2 rounded-lg border border-zinc-700 bg-[var(--mk-surface)] px-6 text-sm font-semibold text-white transition-colors hover:border-zinc-500">
              <PackageSearch aria-hidden="true" size={16} />
              {t('home.trackCta')}
            </Link>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-3">
            {promises.map(({ icon: Icon, title }) => (
              <li key={title} className="flex items-center gap-2 text-sm font-medium text-zinc-300">
                <Icon aria-hidden="true" size={16} className="shrink-0 text-emerald-400" />
                {t(title)}
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm text-zinc-500">{t('home.payments')}</p>
        </div>
        <HowItWorksCard stats={stats} isLoading={isLoading} />
      </div>
    </section>
  )
}

function PartnerBand() {
  const { t } = useMarketplaceText()
  const offers = [
    { icon: Store, title: 'home.sellerTitle', text: 'home.sellerText', cta: 'home.sellerCta', to: '/devenir-vendeur' },
    { icon: Bike, title: 'home.driverTitle', text: 'home.driverText', cta: 'home.driverCta', to: '/devenir-livreur' },
  ]

  return (
    <section className="border-t border-zinc-800" aria-labelledby="mk-partner-title">
      <div className="mk-container py-14">
        <h2 id="mk-partner-title" className="mk-heading mb-6">{t('home.partnerTitle')}</h2>
        <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
          {offers.map(({ icon: Icon, title, text, cta, to }) => (
            <div key={title} className="flex flex-col rounded-xl border border-zinc-800 bg-[var(--mk-surface)] p-6">
              <span className="grid size-10 place-items-center rounded-lg border border-zinc-800 text-amber-500"><Icon aria-hidden="true" size={20} /></span>
              <h3 className="mt-4 text-lg font-semibold text-white">{t(title)}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-400">{t(text)}</p>
              <Link to={to} className="mt-6 inline-flex h-10 items-center gap-2 self-start rounded-lg bg-amber-500 px-4 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-400">
                {t(cta)}
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

const GridSkeleton = ({ count, columns }) => (
  <div className={`grid gap-4 lg:gap-6 ${columns}`} aria-hidden="true">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="overflow-hidden rounded-lg border border-zinc-800 bg-[var(--mk-surface)]">
        <div className="aspect-[4/3] bg-zinc-900" />
        <div className="space-y-2 p-4"><div className="h-4 w-3/4 rounded bg-zinc-900" /><div className="h-3 w-1/2 rounded bg-zinc-900" /></div>
      </div>
    ))}
  </div>
)

const PRODUCT_GRID = 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4'

export default function HomePage() {
  const { t } = useMarketplaceText()
  const [attempt, setAttempt] = useState(0)
  // Etat derive : tant que la reponse ne correspond pas a la tentative en cours, la page est en chargement
  const [response, setResponse] = useState({ attempt: null, status: 'loading', data: null, errorKey: null })
  usePageTitle(t('homePro.pageTitle'))

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    Promise.all([
      fetchMarketplaceHome({ signal }),
      fetchMarketplaceProducts({ sort: 'top_rated', in_stock: 'true', limit: FEATURED_COUNT }, { signal }),
      fetchMarketplaceProducts({ sort: 'newest', in_stock: 'true', limit: CAROUSEL_SIZE }, { signal }),
    ])
      .then(([home, topRated, newest]) => {
        // En vedette : les produits notes d'abord, completes par les nouveautes (sans doublon)
        const rated = topRated.items.filter((product) => product.review_count > 0)
        const featured = [...rated, ...newest.items.filter((product) => !rated.some((item) => item.id === product.id))].slice(0, FEATURED_COUNT)
        setResponse({
          attempt,
          status: 'ready',
          data: {
            stats: home.stats,
            featured,
            newest: newest.items,
            // Boutiques a decouvrir : boutiques verifiees en premier
            shops: [...home.featured_shops].sort((a, b) => Number(b.verified) - Number(a.verified)).slice(0, SHOPS_COUNT),
          },
          errorKey: null,
        })
      })
      .catch((error) => {
        if (!isRequestCancelled(error)) setResponse({ attempt, status: 'error', data: null, errorKey: getErrorKey(error) })
      })
    return () => controller.abort()
  }, [attempt])

  const { data, errorKey } = response
  const status = response.attempt === attempt ? response.status : 'loading'
  const isLoading = status === 'loading'

  return (
    <>
      <Hero stats={data?.stats} isLoading={isLoading} />
      {/* Vitrine mise en avant des l'accueil (statique : three.js n'est charge qu'a l'ouverture) */}
      <ShowcaseSpotlight />

      {status === 'error' && (
        <div className="mk-container py-12">
          <EmptyState
            tone="error"
            icon={CircleAlert}
            title={t('errors.title')}
            text={t(errorKey)}
            action={<button type="button" onClick={() => setAttempt((n) => n + 1)} className="h-10 rounded-lg border border-zinc-700 px-4 text-sm font-semibold text-white hover:border-zinc-500">{t('errors.retry')}</button>}
          />
        </div>
      )}

      {status !== 'error' && (
        <section className="mk-container py-12" aria-labelledby="mk-featured-title">
          <SectionHeader id="mk-featured-title" title={t('homePro.featuredTitle')} subtitle={t('homePro.featuredText')} linkTo="/catalogue?sort=top_rated" linkLabel={t('homePro.seeAll')} />
          {isLoading && <GridSkeleton count={FEATURED_COUNT} columns={PRODUCT_GRID} />}
          {status === 'ready' && (data.featured.length
            ? <div className={`grid gap-4 lg:gap-6 ${PRODUCT_GRID}`}>{data.featured.map((product) => <ProductCard key={product.id} product={product} />)}</div>
            : <EmptyState title={t('empty.noProductsTitle')} text={t('empty.noProductsText')} />)}
        </section>
      )}

      {status !== 'error' && (
        <section className="border-t border-zinc-800 bg-[var(--mk-surface)]/40" aria-labelledby="mk-shops-title">
          <div className="mk-container py-12">
            <SectionHeader id="mk-shops-title" title={t('homePro.discoverShops')} subtitle={t('homePro.discoverShopsText')} linkTo="/boutiques" linkLabel={t('homePro.seeAll')} />
            {isLoading && <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-hidden="true">{Array.from({ length: 3 }, (_, index) => <div key={index} className="h-20 rounded-lg border border-zinc-800 bg-[var(--mk-surface)]" />)}</div>}
            {status === 'ready' && (data.shops.length
              ? <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{data.shops.map((shop) => <ShopCard key={shop.slug} shop={shop} />)}</div>
              : <p className="text-sm text-zinc-500">{t('empty.noShops')}</p>)}
          </div>
        </section>
      )}

      {status === 'ready' && (
        <div className="border-t border-zinc-800">
          <ProductCarousel id="mk-newest-title" title={t('homePro.newArrivals')} products={data.newest} seeAllTo="/catalogue?sort=newest" />
        </div>
      )}

      <PartnerBand />
    </>
  )
}
