import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Instagram,
  MapPin,
  MessageCircle,
  Sparkles,
  Store,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { ResilientImage } from '../components/ResilientImage';
import { STORE_PALETTES } from '../data/confeitaData';
import {
  fetchPublicStorefrontFromFirestore,
  type FirestoreStorefrontDoc,
} from '../services/firestoreSync';
import { useConfeitaStore } from '../store/confeitaStore';
import {
  addDaysIso,
  buildWhatsAppHref,
  computeDayCapacity,
  formatFriendlyDate,
  formatShortDateParts,
  type AppOrder,
  type StoreProduct,
} from '../utils/appEngine';
import {
  calculateDepositSplit,
  detectAllergyAlerts,
  formatBRL,
} from '../utils/confeita';
import { AppLink, useRouter } from '../utils/router';

const EXTRA_OPTIONS = [
  { label: 'Topo de bolo dourado', addCents: 2500 },
  { label: 'Velinha artesanal', addCents: 1200 },
  { label: 'Cartão escrito à mão', addCents: 800 },
];

const TIME_SLOTS = ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'];

export function PublicStorefrontPage({ slug }: { slug?: string }) {
  const { todayIso, profile: localProfile, products: localProducts, orders, createOrder } =
    useConfeitaStore();
  const { navigate } = useRouter();

  const [remoteStore, setRemoteStore] = useState<{
    storefront: FirestoreStorefrontDoc;
    products: StoreProduct[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!slug || slug === localProfile.slug) {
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
  }, [slug, localProfile.slug]);

  const profile = remoteStore
    ? {
        ...localProfile,
        atelierName: remoteStore.storefront.atelierName,
        slug: remoteStore.storefront.slug,
        bio: remoteStore.storefront.bio,
        instagram: remoteStore.storefront.instagram,
        whatsapp: remoteStore.storefront.whatsapp,
        pixKey: remoteStore.storefront.pixKey,
        pixRecipient: remoteStore.storefront.pixRecipient,
        paletteId: remoteStore.storefront.paletteId,
        depositPercent: remoteStore.storefront.depositPercent,
        minLeadHours: remoteStore.storefront.minLeadHours,
        dailyLimit: remoteStore.storefront.dailyLimit,
        closedWeekdays: remoteStore.storefront.closedWeekdays,
        blockedDates: remoteStore.storefront.blockedDates,
      }
    : localProfile;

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
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1 state
  const [sizeIndex, setSizeIndex] = useState(0);
  const [batter, setBatter] = useState('');
  const [filling, setFilling] = useState('');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);

  // Step 2 state
  const minLeadDays = Math.max(1, Math.ceil(profile.minLeadHours / 24));
  const calendarDays = useMemo(() => {
    return Array.from({ length: 14 }, (_, idx) => {
      const iso = addDaysIso(todayIso, idx + minLeadDays);
      const cap = computeDayCapacity(iso, orders, profile);
      const parts = formatShortDateParts(iso);
      return { iso, cap, parts };
    });
  }, [todayIso, minLeadDays, orders, profile]);

  const firstOpenDay = useMemo(
    () => calendarDays.find((d) => !d.cap.closed && !d.cap.full)?.iso ?? '',
    [calendarDays]
  );

  const [deliveryDate, setDeliveryDate] = useState('');
  const [time, setTime] = useState('15:30');
  const [fulfillment, setFulfillment] = useState<'Retirada' | 'Entrega'>('Retirada');
  const [address, setAddress] = useState('');

  // Step 3 state
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [lgpdConsent, setLgpdConsent] = useState(true);

  // Confirmed order
  const [confirmedOrder, setConfirmedOrder] = useState<AppOrder | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);

  const visibleProducts = useMemo(() => {
    if (selectedCategory === 'Todos') return activeProducts;
    return activeProducts.filter((p) => p.category === selectedCategory);
  }, [activeProducts, selectedCategory]);

  function openProductFlow(prod: StoreProduct) {
    setSelectedProduct(prod);
    setStep(1);
    setSizeIndex(0);
    setBatter(prod.batters[0] ?? '');
    setFilling(prod.fillings[0] ?? '');
    setSelectedExtras([]);
    setDeliveryDate(firstOpenDay);
    setTime('15:30');
    setFulfillment('Retirada');
    setAddress('');
    setCustomerName('');
    setPhone('');
    setNotes('');
    setLgpdConsent(true);
    setConfirmedOrder(null);
  }

  function toggleExtra(label: string) {
    setSelectedExtras((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  }

  const chosenSize = selectedProduct?.sizes[sizeIndex] ?? selectedProduct?.sizes[0];
  const extrasTotalCents = useMemo(() => {
    return selectedExtras.reduce((sum, label) => {
      const opt = EXTRA_OPTIONS.find((e) => e.label === label);
      return sum + (opt?.addCents ?? 0);
    }, 0);
  }, [selectedExtras]);

  const totalCents = selectedProduct
    ? selectedProduct.basePriceCents + (chosenSize?.addCents ?? 0) + extrasTotalCents
    : 0;

  const depositSplit = useMemo(
    () => calculateDepositSplit(totalCents, profile.depositPercent),
    [totalCents, profile.depositPercent]
  );

  const liveAllergies = useMemo(() => detectAllergyAlerts(notes), [notes]);

  function handleConfirmOrder(e: FormEvent) {
    e.preventDefault();
    if (!selectedProduct || !deliveryDate || !customerName.trim() || !phone.trim() || !lgpdConsent) {
      return;
    }

    const created = createOrder({
      source: 'link',
      customerName: customerName.trim(),
      phone: phone.trim(),
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      sizeLabel: chosenSize?.label ?? 'Tamanho padrão',
      batter: batter || undefined,
      filling: filling || undefined,
      extras: selectedExtras.length > 0 ? selectedExtras : undefined,
      deliveryDate,
      time,
      fulfillment,
      address: fulfillment === 'Entrega' ? address.trim() : undefined,
      totalCents,
      depositPercent: profile.depositPercent,
      status: 'Solicitado',
      notes: notes.trim(),
    });

    setConfirmedOrder(created);
  }

  function handleCopyPix() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(profile.pixKey).catch(() => {});
    }
    setCopiedPix(true);
    window.setTimeout(() => setCopiedPix(false), 1800);
  }

  const nextAvailableDayLabel = firstOpenDay
    ? formatFriendlyDate(firstOpenDay, todayIso)
    : 'Consulte a agenda';

  return (
    <div
      style={scopedThemeStyle}
      className="min-h-screen bg-[#FAF7F2] text-[#1F1714]"
    >
      {/* Subtle Top Strip */}
      <header className="sticky top-0 z-30 h-14 bg-[#FAF7F2]/90 backdrop-blur-md border-b border-[#1F1714]/[0.08]">
        <div className="max-w-5xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: 'var(--store-accent)' }}
            />
            <span className="font-display text-lg font-medium tracking-[-0.02em] text-[#1F1714] truncate">
              {profile.atelierName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <AppLink
              to="/app"
              className="min-h-[36px] px-3 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#61554E] hover:text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5" />
              <span>Painel da confeiteira</span>
            </AppLink>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-8 sm:py-12 space-y-10">
        {/* Storefront Editorial Header */}
        <section className="rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] p-6 sm:p-9 shadow-[0_20px_50px_-28px_rgba(31,23,20,0.14)] space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full store-surface-soft store-accent-text text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Encomendas abertas</span>
                </span>
                {profile.instagram && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F3EDE4] text-[#61554E] text-xs font-medium">
                    <Instagram className="w-3.5 h-3.5" />
                    <span>{profile.instagram}</span>
                  </span>
                )}
              </div>

              <h1 className="font-display text-3xl sm:text-[2.75rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]">
                {profile.atelierName}
              </h1>

              <p className="text-sm sm:text-base leading-relaxed text-[#61554E]">
                {profile.bio}
              </p>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-[#1F1714]/[0.09] p-4 space-y-1.5 shrink-0 min-w-[215px]">
              <p className="text-[11px] font-semibold text-[#8C7E75] flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" />
                <span>Próxima data livre</span>
              </p>
              <p className="font-display text-lg font-medium text-[#1F1714]">
                {nextAvailableDayLabel}
              </p>
              <p className="text-[11px] text-[#61554E] tabular-nums">
                Antecedência mínima: {profile.minLeadHours}h · Sinal de {profile.depositPercent}% no Pix
              </p>
            </div>
          </div>

          {/* Category Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-4 border-t border-[#1F1714]/[0.08]">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[40px] px-4 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1F1714] text-[#FFFDF9]'
                      : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Product Editorial Grid */}
        <section aria-label="Cardápio disponível" className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-medium text-[#1F1714]">
              Escolha o seu doce
            </h2>
            <span className="text-xs text-[#8C7E75] tabular-nums">
              {visibleProducts.length}{' '}
              {visibleProducts.length === 1 ? 'opção disponível' : 'opções disponíveis'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {visibleProducts.map((prod) => (
              <article
                key={prod.id}
                className="group rounded-3xl bg-[#FFFDF9] border border-[#1F1714]/[0.09] hover:border-[#1F1714]/25 overflow-hidden shadow-[0_14px_36px_-26px_rgba(31,23,20,0.2)] transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[16/11] bg-[#F3EDE4] overflow-hidden">
                    <ResilientImage
                      src={prod.image}
                      alt={prod.alt}
                      fallbackTitle={prod.name}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                    />
                    <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-[#FFFDF9]/92 backdrop-blur-sm border border-[#1F1714]/[0.08] text-[11px] font-medium text-[#61554E]">
                      {prod.category}
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 space-y-2">
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-xl font-medium tracking-[-0.015em] text-[#1F1714]">
                        {prod.name}
                      </h3>
                      <span className="text-sm font-bold text-[#1F1714] tabular-nums whitespace-nowrap shrink-0">
                        {formatBRL(prod.basePriceCents)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#61554E]">
                      {prod.subtitle}
                    </p>
                  </div>
                </div>

                <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-1">
                  <button
                    type="button"
                    onClick={() => openProductFlow(prod)}
                    className="w-full min-h-[46px] px-5 rounded-full store-accent-btn text-[#FFFDF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-95 cursor-pointer"
                  >
                    <span>Personalizar e pedir</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Quiet Storefront Footer */}
      <footer className="py-8 border-t border-[#1F1714]/[0.08] mt-10">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8C7E75]">
          <span>
            Vitrine de <strong className="text-[#1F1714]">{profile.atelierName}</strong>
            {slug ? ` · /p/${slug}` : ''}
          </span>
          <div className="flex items-center gap-4">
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

      {/* 3-Step Guided Order Modal / Confirmation */}
      <AnimatePresence>
        {selectedProduct && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="store-order-modal-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedProduct(null)}
              className="fixed inset-0 bg-[#1F1714]/50 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-xl max-h-[92vh] bg-[#FFFDF9] border border-[#1F1714]/[0.12] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            >
              {confirmedOrder ? (
                /* Confirmation Screen */
                <div className="overflow-y-auto p-6 sm:p-8 space-y-6">
                  <div className="flex items-start justify-between gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-[#E7F3EE] text-[#1E6B52] flex items-center justify-center">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Fechar"
                      className="w-9 h-9 rounded-full bg-[#F3EDE4] text-[#61554E] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold tabular-nums">
                      Pedido {confirmedOrder.code} enviado!
                    </span>
                    <h2
                      id="store-order-modal-title"
                      className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1F1714]"
                    >
                      Recebemos sua encomenda com carinho.
                    </h2>
                    <p className="text-sm text-[#61554E] leading-relaxed">
                      Para garantir sua vaga em{' '}
                      <strong className="text-[#1F1714]">
                        {formatFriendlyDate(confirmedOrder.deliveryDate, todayIso)} às{' '}
                        {confirmedOrder.time}
                      </strong>
                      , faça o Pix do sinal de {confirmedOrder.depositPercent}% e acompanhe tudo pelo seu link exclusivo.
                    </p>
                  </div>

                  {/* Pix Box */}
                  <div className="rounded-2xl bg-[#FAF7F2] border border-[#1F1714]/[0.09] p-4 space-y-3 tabular-nums">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-[#61554E]">Sinal de {confirmedOrder.depositPercent}%</span>
                      <span className="font-bold text-base text-[#1F1714]">
                        {formatBRL(depositSplit.depositCents)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#61554E]">
                      <span>Restante na {confirmedOrder.fulfillment.toLowerCase()}</span>
                      <span className="font-semibold text-[#1F1714]">
                        {formatBRL(depositSplit.remainingCents)}
                      </span>
                    </div>
                    <div className="pt-2.5 border-t border-[#1F1714]/[0.08] flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] text-[#8C7E75]">
                          Chave Pix · {profile.pixRecipient}
                        </p>
                        <p className="text-xs font-bold text-[#1F1714] truncate">
                          {profile.pixKey}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyPix}
                        className="min-h-[38px] px-3.5 rounded-full bg-[#1F1714] text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {copiedPix ? (
                          <Check className="w-3.5 h-3.5 text-[#E7F3EE]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedPix ? 'Copiada!' : 'Copiar Pix'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const codeClean = confirmedOrder.code.replace('#', '');
                        setSelectedProduct(null);
                        navigate(`/meu-pedido/${codeClean}`);
                      }}
                      className="w-full min-h-[48px] px-5 rounded-full store-accent-btn text-[#FFFDF9] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <span>Acompanhar pedido e avisar Pix</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <a
                      href={buildWhatsAppHref(
                        profile.whatsapp,
                        `Oi, ${profile.atelierName}! Acabei de fazer o pedido ${confirmedOrder.code} (${confirmedOrder.productName} · ${confirmedOrder.sizeLabel}) para ${formatFriendlyDate(confirmedOrder.deliveryDate, todayIso)} às ${confirmedOrder.time}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full min-h-[46px] px-5 rounded-full bg-[#F3EDE4] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FFFDF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>Enviar resumo no WhatsApp</span>
                    </a>
                  </div>
                </div>
              ) : (
                /* 3-Step Order Form */
                <>
                  {/* Modal Header */}
                  <div className="px-6 py-4 border-b border-[#1F1714]/[0.09] flex items-center justify-between gap-4 shrink-0">
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold store-accent-text tabular-nums">
                        Passo {step} de 3 ·{' '}
                        {step === 1
                          ? 'Personalize seu doce'
                          : step === 2
                            ? 'Data e entrega'
                            : 'Seus dados e sinal'}
                      </p>
                      <h2
                        id="store-order-modal-title"
                        className="font-display text-xl font-medium text-[#1F1714] truncate"
                      >
                        {selectedProduct.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Fechar"
                      className="w-9 h-9 rounded-full bg-[#F3EDE4] text-[#61554E] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Step Progress Bar */}
                  <div className="h-1 bg-[#F3EDE4] shrink-0">
                    <div
                      style={{
                        width: `${(step / 3) * 100}%`,
                        backgroundColor: 'var(--store-accent)',
                      }}
                      className="h-full transition-all duration-300"
                    />
                  </div>

                  {/* Step Body */}
                  <form
                    id="storefront-order-form"
                    onSubmit={handleConfirmOrder}
                    className="flex-1 overflow-y-auto px-6 py-5 space-y-5"
                  >
                    {step === 1 && (
                      <div className="space-y-5">
                        {/* Sizes */}
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-[#61554E]">
                            1. Escolha o tamanho
                          </span>
                          <div className="space-y-2">
                            {selectedProduct.sizes.map((sz, idx) => {
                              const active = sizeIndex === idx;
                              const price = selectedProduct.basePriceCents + sz.addCents;
                              return (
                                <button
                                  key={sz.label}
                                  type="button"
                                  onClick={() => setSizeIndex(idx)}
                                  className={`w-full min-h-[48px] px-4 py-3 rounded-2xl border flex items-center justify-between gap-3 text-sm transition-all cursor-pointer ${
                                    active
                                      ? 'bg-[#1F1714] text-[#FFFDF9] border-[#1F1714]'
                                      : 'bg-[#FAF7F2] text-[#1F1714] border-[#1F1714]/[0.1] hover:border-[#1F1714]/35'
                                  }`}
                                >
                                  <span className="font-medium">{sz.label}</span>
                                  <span className="font-bold tabular-nums">
                                    {formatBRL(price)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Batters */}
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-[#61554E]">
                            2. Massa / Base
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {selectedProduct.batters.map((b) => (
                              <button
                                key={b}
                                type="button"
                                onClick={() => setBatter(b)}
                                className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                                  batter === b
                                    ? 'bg-[#1F1714] text-[#FFFDF9]'
                                    : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
                                }`}
                              >
                                {b}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Fillings */}
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-[#61554E]">
                            3. Recheio / Acabamento
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {selectedProduct.fillings.map((f) => (
                              <button
                                key={f}
                                type="button"
                                onClick={() => setFilling(f)}
                                className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                                  filling === f
                                    ? 'bg-[#1F1714] text-[#FFFDF9]'
                                    : 'bg-[#F3EDE4] text-[#61554E] hover:text-[#1F1714]'
                                }`}
                              >
                                {f}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Extras */}
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-[#61554E]">
                            4. Adicionais opcionais
                          </span>
                          <div className="space-y-2">
                            {EXTRA_OPTIONS.map((ext) => {
                              const checked = selectedExtras.includes(ext.label);
                              return (
                                <button
                                  key={ext.label}
                                  type="button"
                                  onClick={() => toggleExtra(ext.label)}
                                  className={`w-full min-h-[44px] px-4 rounded-2xl border flex items-center justify-between text-xs font-semibold transition-colors cursor-pointer ${
                                    checked
                                      ? 'bg-[#F3EDE4] border-[#1F1714] text-[#1F1714]'
                                      : 'bg-[#FAF7F2] border-[#1F1714]/[0.09] text-[#61554E]'
                                  }`}
                                >
                                  <span className="inline-flex items-center gap-2">
                                    <span
                                      className={`w-4 h-4 rounded-full flex items-center justify-center ${
                                        checked
                                          ? 'bg-[#1F1714] text-[#FFFDF9]'
                                          : 'border border-[#1F1714]/25'
                                      }`}
                                    >
                                      {checked && <Check className="w-2.5 h-2.5" />}
                                    </span>
                                    <span>{ext.label}</span>
                                  </span>
                                  <span className="tabular-nums">
                                    +{formatBRL(ext.addCents)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {step === 2 && (
                      <div className="space-y-5">
                        {/* Calendar Grid */}
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-[#61554E]">
                              Escolha a data disponível
                            </span>
                            <span className="text-[11px] text-[#8C7E75]">
                              Dias lotados ficam travados automaticamente
                            </span>
                          </div>
                          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                            {calendarDays.map(({ iso, cap, parts }) => {
                              const unavailable = cap.closed || cap.full;
                              const active = deliveryDate === iso;
                              return (
                                <button
                                  key={iso}
                                  type="button"
                                  disabled={unavailable}
                                  onClick={() => setDeliveryDate(iso)}
                                  className={`min-h-[72px] p-2.5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                                    unavailable
                                      ? 'bg-[#F3EDE4]/70 border-[#1F1714]/[0.06] text-[#8C7E75] opacity-65 cursor-not-allowed'
                                      : active
                                        ? 'bg-[#1F1714] text-[#FFFDF9] border-[#1F1714] cursor-pointer shadow-sm'
                                        : 'bg-[#FAF7F2] text-[#1F1714] border-[#1F1714]/[0.1] hover:border-[#1F1714]/40 cursor-pointer'
                                  }`}
                                >
                                  <div className="flex items-center justify-between text-[11px] font-semibold">
                                    <span>{parts.weekday}</span>
                                    <span className="tabular-nums">{parts.shortSlash}</span>
                                  </div>
                                  <span
                                    className={`text-[10px] font-semibold ${
                                      unavailable
                                        ? 'line-through text-[#B91C1C]'
                                        : active
                                          ? 'text-[#FFFDF9]/80'
                                          : cap.nearlyFull
                                            ? 'text-[#B45309]'
                                            : 'text-[#1E6B52]'
                                    }`}
                                  >
                                    {cap.closed
                                      ? 'Fechado'
                                      : cap.full
                                        ? 'Lotado'
                                        : `${cap.remaining} ${cap.remaining === 1 ? 'vaga' : 'vagas'}`}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Time Slots */}
                        <div className="space-y-2">
                          <span className="text-xs font-semibold text-[#61554E] flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Horário preferido</span>
                          </span>
                          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                            {TIME_SLOTS.map((slot) => (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setTime(slot)}
                                className={`min-h-[42px] rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                                  time === slot
                                    ? 'bg-[#1F1714] text-[#FFFDF9]'
                                    : 'bg-[#F3EDE4] text-[#61554E]'
                                }`}
                              >
                                {slot}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Retirada vs Entrega */}
                        <div className="space-y-2.5">
                          <span className="text-xs font-semibold text-[#61554E] flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Como você prefere receber?</span>
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            {(['Retirada', 'Entrega'] as const).map((mode) => (
                              <button
                                key={mode}
                                type="button"
                                onClick={() => setFulfillment(mode)}
                                className={`min-h-[44px] rounded-2xl text-xs font-semibold transition-colors cursor-pointer ${
                                  fulfillment === mode
                                    ? 'bg-[#1F1714] text-[#FFFDF9]'
                                    : 'bg-[#F3EDE4] text-[#61554E]'
                                }`}
                              >
                                {mode === 'Retirada'
                                  ? 'Retirar no ateliê'
                                  : 'Entrega no endereço'}
                              </button>
                            ))}
                          </div>
                          {fulfillment === 'Entrega' && (
                            <input
                              required
                              type="text"
                              value={address}
                              onChange={(e) => setAddress(e.target.value)}
                              placeholder="Rua, número, apto e bairro para entrega"
                              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
                            />
                          )}
                        </div>
                      </div>
                    )}

                    {step === 3 && (
                      <div className="space-y-4">
                        {/* Order Summary Box */}
                        <div className="rounded-2xl bg-[#FAF7F2] border border-[#1F1714]/[0.09] p-4 space-y-2 text-xs">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="font-display text-base font-medium text-[#1F1714]">
                              {selectedProduct.name} · {chosenSize?.label}
                            </p>
                            <span className="font-bold text-sm text-[#1F1714] tabular-nums">
                              {formatBRL(totalCents)}
                            </span>
                          </div>
                          <p className="text-[#61554E]">
                            {[batter, filling, ...selectedExtras].filter(Boolean).join(' · ')}
                          </p>
                          <p className="text-[#61554E] tabular-nums">
                            {formatFriendlyDate(deliveryDate, todayIso)} às {time} · {fulfillment}
                          </p>
                          <div className="pt-2 border-t border-[#1F1714]/[0.08] flex items-center justify-between font-semibold tabular-nums">
                            <span className="store-accent-text">
                              Sinal de {profile.depositPercent}% via Pix
                            </span>
                            <span className="text-[#1F1714]">
                              {formatBRL(depositSplit.depositCents)}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-[#61554E]">
                              Seu nome *
                            </label>
                            <input
                              required
                              type="text"
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              placeholder="Como podemos te chamar?"
                              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
                            />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-[#61554E]">
                              Seu WhatsApp *
                            </label>
                            <input
                              required
                              type="tel"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value)}
                              placeholder="(11) 98765-4321"
                              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.14] text-sm tabular-nums text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold text-[#61554E]">
                            Frase do bolo, decoração ou alergias
                          </label>
                          <textarea
                            rows={2}
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder="Ex: Sem lactose, alergia a nozes, escrever Parabéns Ana..."
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] focus:outline-none focus:border-[#1F1714]"
                          />
                          {liveAllergies.length > 0 && (
                            <p className="text-xs font-semibold text-[#B91C1C] flex items-center gap-1.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                Aviso automático enviado em destaque vermelho para a cozinha ({liveAllergies.join(', ')}).
                              </span>
                            </p>
                          )}
                        </div>

                        <label className="flex items-start gap-2.5 text-xs text-[#61554E] cursor-pointer">
                          <input
                            required
                            type="checkbox"
                            checked={lgpdConsent}
                            onChange={(e) => setLgpdConsent(e.target.checked)}
                            className="mt-0.5 w-4 h-4 accent-[#1F1714]"
                          />
                          <span>
                            Concordo com o uso do meu nome e WhatsApp apenas para confirmar e entregar este pedido ({' '}
                            <AppLink to="/privacidade" className="underline text-[#1F1714]">
                              Política de Privacidade
                            </AppLink>
                            ).
                          </span>
                        </label>
                      </div>
                    )}
                  </form>

                  {/* Modal Footer Navigation */}
                  <div className="px-6 py-4 bg-[#FAF7F2] border-t border-[#1F1714]/[0.09] flex items-center justify-between gap-3 shrink-0">
                    <div>
                      <p className="text-[11px] text-[#8C7E75]">Total estimado</p>
                      <p className="font-display text-lg font-semibold text-[#1F1714] tabular-nums">
                        {formatBRL(totalCents)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {step > 1 && (
                        <button
                          type="button"
                          onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                          className="min-h-[44px] px-4 rounded-full bg-[#F3EDE4] text-[#1F1714] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Voltar</span>
                        </button>
                      )}

                      {step < 3 ? (
                        <button
                          type="button"
                          disabled={step === 2 && !deliveryDate}
                          onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                          className="min-h-[44px] px-6 rounded-full store-accent-btn disabled:opacity-50 text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>Continuar</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          form="storefront-order-form"
                          className="min-h-[44px] px-6 rounded-full store-accent-btn text-[#FFFDF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>Enviar pedido</span>
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
