import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  CalendarBlank,
  InstagramLogo,
  Storefront,
} from '@phosphor-icons/react';
import heroStudioCardWebp from '../assets/images/hero_studio_card.webp';
import { ResilientImage } from '../components/ResilientImage';
import { StorefrontOrderDrawer } from '../components/storefront/StorefrontOrderDrawer';
import { STORE_PALETTES } from '../data/confeitaData';
import {
  fetchPublicStorefrontFromFirestore,
  type FirestoreStorefrontDoc,
} from '../services/firestoreSync';
import { useConfeitaStore } from '../store/confeitaStore';
import {
  addDaysIso,
  computeDayCapacity,
  formatFriendlyDate,
  type StoreProduct,
} from '../utils/appEngine';
import { formatBRL } from '../utils/confeita';
import { AppLink } from '../utils/router';

export function PublicStorefrontPage({ slug }: { slug?: string }) {
  const {
    todayIso,
    cloudSynced,
    profile: localProfile,
    products: localProducts,
    orders,
  } = useConfeitaStore();

  const [remoteStore, setRemoteStore] = useState<{
    storefront: FirestoreStorefrontDoc;
    products: StoreProduct[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!slug || (cloudSynced && slug === localProfile.slug)) {
      setRemoteStore(null);
      return;
    }
    void fetchPublicStorefrontFromFirestore(slug)
      .then((res) => {
        if (!cancelled) setRemoteStore(res);
      })
      .catch(() => {
        if (!cancelled) setRemoteStore(null);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, cloudSynced, localProfile.slug]);

  const profile = remoteStore
    ? {
        ...localProfile,
        atelierName: remoteStore.storefront.atelierName,
        slug: remoteStore.storefront.slug,
        bio: remoteStore.storefront.bio,
        instagram: remoteStore.storefront.instagram,
        whatsapp: remoteStore.storefront.whatsapp,
        // Never expose baker Pix credentials on the public storefront
        pixKey: '',
        pixRecipient: '',
        paletteId: remoteStore.storefront.paletteId,
        depositPercent: remoteStore.storefront.depositPercent,
        minLeadHours: remoteStore.storefront.minLeadHours,
        dailyLimit: remoteStore.storefront.dailyLimit,
        closedWeekdays: remoteStore.storefront.closedWeekdays,
        blockedDates: remoteStore.storefront.blockedDates,
        deliveryFeeMode: remoteStore.storefront.deliveryFeeMode ?? 'consult',
        deliveryFeeCents: remoteStore.storefront.deliveryFeeCents ?? 0,
      }
    : {
        ...localProfile,
        // Keep public storefront payload free of Pix keys even in local demo preview
        pixKey: '',
        pixRecipient: '',
      };

  const products = remoteStore ? remoteStore.products : localProducts;

  const activePalette =
    STORE_PALETTES.find((p) => p.id === profile.paletteId) ?? STORE_PALETTES[0];

  const scopedThemeStyle = {
    '--store-accent': activePalette.accentHex,
    '--store-accent-hover': activePalette.accentHoverHex,
    '--store-soft': activePalette.softHex,
  } as CSSProperties;

  const activeProducts = useMemo(
    () => products.filter((p) => p.active),
    [products]
  );

  const categories = useMemo(() => {
    const unique = Array.from(new Set(activeProducts.map((p) => p.category)));
    return ['Todos', ...unique];
  }, [activeProducts]);

  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [selectedProduct, setSelectedProduct] = useState<StoreProduct | null>(null);

  const minLeadDays = Math.max(1, Math.ceil(profile.minLeadHours / 24));
  const nextAvailableDayLabel = useMemo(() => {
    for (let idx = 0; idx < 14; idx += 1) {
      const iso = addDaysIso(todayIso, idx + minLeadDays);
      const cap = computeDayCapacity(iso, orders, profile);
      if (!cap.closed && !cap.full) {
        return formatFriendlyDate(iso, todayIso);
      }
    }
    return 'Consulte a agenda';
  }, [todayIso, minLeadDays, orders, profile]);

  const visibleProducts = useMemo(() => {
    if (selectedCategory === 'Todos') return activeProducts;
    return activeProducts.filter((p) => p.category === selectedCategory);
  }, [activeProducts, selectedCategory]);

  return (
    <div
      style={scopedThemeStyle}
      className="min-h-screen bg-[#FEFCF9] text-[#1F1714]"
    >
      {/* Clean 1-Row Editorial Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#FEFCF9]/92 backdrop-blur-md border-b border-[#1F1714]/[0.08]">
        <div className="max-w-5xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-medium tracking-[-0.02em] text-[#1F1714] truncate">
            {profile.atelierName}
          </span>

          <AppLink
            to="/painel"
            className="min-h-[36px] px-3 rounded-[10px] border border-[#1F1714]/[0.12] hover:border-[#1F1714]/35 bg-[#FFFFFF] text-[#1F1714] text-xs font-semibold inline-flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
          >
            <Storefront className="w-3.5 h-3.5 text-[#5C504A]" />
            <span>Painel</span>
          </AppLink>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-6 sm:py-10 space-y-10">
        {/* Print 2 Reference: Protagonist Editorial Hero (Espresso × Warm Paper Contrast) */}
        <section className="rounded-[18px] bg-[#1F1714] text-[#FEFCF9] border border-[#1F1714]/[0.12] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Photography Protagonist */}
          <div className="lg:col-span-6 relative aspect-[16/10] lg:aspect-auto lg:min-h-[340px] bg-[#2D221E] overflow-hidden">
            <ResilientImage
              src={heroStudioCardWebp}
              alt={`${profile.atelierName} — confeitaria artesanal`}
              fallbackTitle={profile.atelierName}
              width={1050}
              height={654}
              loading="eager"
              className="w-full h-full object-cover"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#1F1714]/65 via-transparent to-transparent lg:bg-gradient-to-r lg:from-transparent lg:to-[#1F1714]/45"
            />
          </div>

          {/* Editorial Atelier Details */}
          <div className="lg:col-span-6 p-6 sm:p-9 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#FEFCF9]/70">
                <span className="font-semibold text-[#F6C8D2]">
                  Encomendas abertas
                </span>
                {profile.instagram && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <InstagramLogo className="w-3.5 h-3.5" />
                      <span>{profile.instagram}</span>
                    </span>
                  </>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-[2.6rem] font-medium tracking-[-0.025em] leading-[1.06] text-[#FEFCF9]">
                {profile.atelierName}
              </h1>

              <p className="text-sm leading-relaxed text-[#FEFCF9]/78 max-w-md">
                {profile.bio}
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-[#FEFCF9]/12">
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs tabular-nums">
                <div className="space-y-0.5">
                  <p className="text-[#FEFCF9]/60 inline-flex items-center gap-1.5">
                    <CalendarBlank className="w-3.5 h-3.5" />
                    <span>Próxima fornada livre</span>
                  </p>
                  <p className="font-display text-base font-medium text-[#FEFCF9]">
                    {nextAvailableDayLabel}
                  </p>
                </div>
                <div className="text-left sm:text-right text-[#FEFCF9]/72">
                  <p>Antecedência: {profile.minLeadHours}h</p>
                  <p>Sinal de {profile.depositPercent}% via Pix após confirmação</p>
                </div>
              </div>

              <a
                href="#cardapio"
                className="w-full sm:w-auto min-h-[46px] px-5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
              >
                <span>Ver cardápio da semana</span>
                <ArrowRight className="w-4 h-4" weight="bold" />
              </a>
            </div>
          </div>
        </section>

        {/* Scannable Category Controls + Editorial Patisserie Grid */}
        <section id="cardapio" aria-label="Cardápio disponível" className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1F1714]/[0.08] pb-4">
            <div className="space-y-1">
              <h2 className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#1F1714]">
                Escolhas da <em className="italic font-normal text-[#C92A4F]">cozinha</em>
              </h2>
              <p className="text-xs text-[#887B73] tabular-nums">
                {visibleProducts.length}{' '}
                {visibleProducts.length === 1 ? 'opção disponível' : 'opções disponíveis'}
              </p>
            </div>

            <div className="-mx-4 px-4 sm:mx-0 sm:px-0 flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] ${
                      active
                        ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                        : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {visibleProducts.map((prod) => (
              <article
                key={prod.id}
                className="group rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] hover:border-[#1F1714]/25 confeita-card-surface overflow-hidden transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-[#F5F0E8] overflow-hidden border-b border-[#1F1714]/[0.06]">
                    <ResilientImage
                      src={prod.image}
                      alt={prod.alt}
                      fallbackTitle={prod.name}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  </div>

                  <div className="p-5 space-y-2">
                    <p className="text-xs font-medium text-[#887B73]">
                      {prod.category}
                    </p>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-xl font-semibold tracking-[-0.015em] text-[#1F1714]">
                        {prod.name}
                      </h3>
                      <span className="text-sm font-bold text-[#1F1714] tabular-nums whitespace-nowrap shrink-0">
                        {formatBRL(prod.basePriceCents)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#5C504A]">
                      {prod.subtitle}
                    </p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(prod)}
                    className="w-full min-h-[46px] px-4 rounded-[10px] store-accent-btn text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                  >
                    <span>Personalizar e pedir</span>
                    <ArrowRight className="w-4 h-4" weight="bold" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Storefront Footer */}
      <footer className="py-10 pb-14 sm:py-9 border-t border-[#1F1714]/[0.08] mt-12">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#887B73]">
          <span>
            Vitrine de <strong className="text-[#1F1714]">{profile.atelierName}</strong>
            {slug ? ` · /p/${slug}` : ''}
          </span>
          <div className="flex items-center gap-4">
            <AppLink to="/termos" className="hover:text-[#1F1714]">
              Termos
            </AppLink>
            <AppLink to="/privacidade" className="hover:text-[#1F1714]">
              Privacidade
            </AppLink>
            <AppLink to="/" className="hover:text-[#1F1714]">
              Feito com <strong className="text-[#1F1714]">confeita</strong>
              <span className="text-[#C92A4F]">.</span>
            </AppLink>
          </div>
        </div>
      </footer>

      {/* Native Vaul Checkout & Review Drawer */}
      <StorefrontOrderDrawer
        product={selectedProduct}
        profile={profile}
        orders={orders}
        remoteStorefront={
          remoteStore
            ? {
                slug: remoteStore.storefront.slug,
                ownerId: remoteStore.storefront.ownerId,
              }
            : undefined
        }
        onClose={() => setSelectedProduct(null)}
      />
    </div>
  );
}
