import { useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Flame,
  LockSimple as Lock,
  Warning as AlertTriangle,
  X,
} from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import {
  CATALOG_ITEMS,
  DELIVERY_SLOTS,
  INITIAL_ORDERS,
  STORE_PALETTES,
  type CatalogItem,
} from '../data/confeitaData';
import { resolveBrandDomain } from '../utils/brand';
import {
  buildNewOrderWhatsAppMessage,
  buildReadyWhatsAppMessage,
  calculateDepositSplit,
  detectAllergyAlerts,
  formatBRL,
  slugifyAtelier,
  summarizeCashflow,
  type DepositPercent,
  type MessageTone,
  type OrderRecord,
  type PaletteId,
} from '../utils/confeita';
import { ResilientImage } from './ResilientImage';

type StudioMode = 'vitrine' | 'painel';

interface InteractiveStudioProps {
  atelierName: string;
  onAtelierNameChange: (name: string) => void;
  onOpenAccount: (plan?: 'gratis' | 'mensal' | 'anual') => void;
}

const PRESET_NAMES = ['Doceria da Marina', 'Ateliê Doce Brisa', 'Bolo da Lu'];
const DEPOSIT_OPTIONS: DepositPercent[] = [30, 50, 100];

export function InteractiveStudio({
  atelierName,
  onAtelierNameChange,
  onOpenAccount,
}: InteractiveStudioProps) {
  const prefersReducedMotion = useReducedMotion();
  const [studioMode, setStudioMode] = useState<StudioMode>('vitrine');
  const [paletteId, setPaletteId] = useState<PaletteId>('morango');
  const [depositPercent, setDepositPercent] = useState<DepositPercent>(50);

  // Storefront order customizer state
  const [activeProduct, setActiveProduct] = useState<CatalogItem | null>(null);
  const [selectedSizeIndex, setSelectedSizeIndex] = useState(0);
  const [selectedBatter, setSelectedBatter] = useState('');
  const [selectedFilling, setSelectedFilling] = useState('');
  const [selectedSlotKey, setSelectedSlotKey] = useState('sex');
  const [orderNotes, setOrderNotes] = useState('');
  const [generatedOrderText, setGeneratedOrderText] = useState<string | null>(null);
  const [copiedOrder, setCopiedOrder] = useState(false);

  // Baker dashboard state
  const [orders, setOrders] = useState<OrderRecord[]>(INITIAL_ORDERS);
  const [tone, setTone] = useState<MessageTone>('carinhoso');
  const [copiedReady, setCopiedReady] = useState(false);
  const [selectedDayKey, setSelectedDayKey] = useState('sab');

  const palette =
    STORE_PALETTES.find((p) => p.id === paletteId) ?? STORE_PALETTES[0];
  const displayAtelier = atelierName.trim() || 'Doceria da Marina';
  const slug = slugifyAtelier(displayAtelier);
  const cashflow = summarizeCashflow(orders);

  const storeThemeVars = {
    '--store-accent': palette.accentHex,
    '--store-accent-hover': palette.accentHoverHex,
    '--store-soft': palette.softHex,
  } as CSSProperties;

  const pixHandle = `pix@${displayAtelier
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 18) || 'doceria'}.com.br`;

  const readyMessage = buildReadyWhatsAppMessage({
    tone,
    customerFirstName: 'Camila',
    orderCode: '#CF-1048',
    remainingCents: 14500,
    pixKey: pixHandle,
    fulfillment: 'Retirada',
  });

  function openCustomizer(item: CatalogItem) {
    setActiveProduct(item);
    setSelectedSizeIndex(0);
    setSelectedBatter(item.batters[0]);
    setSelectedFilling(item.fillings[0]);
    setSelectedSlotKey('sex');
    setOrderNotes('');
    setGeneratedOrderText(null);
    setCopiedOrder(false);
  }

  function closeCustomizer() {
    setActiveProduct(null);
    setGeneratedOrderText(null);
    setCopiedOrder(false);
  }

  const activeSize = activeProduct
    ? activeProduct.sizes[selectedSizeIndex] ?? activeProduct.sizes[0]
    : null;
  const activeTotalCents =
    activeProduct && activeSize
      ? activeProduct.basePriceCents + activeSize.addCents
      : 0;
  const { depositCents, remainingCents } = calculateDepositSplit(
    activeTotalCents,
    depositPercent
  );
  const activeSlot =
    DELIVERY_SLOTS.find((s) => s.key === selectedSlotKey) ?? DELIVERY_SLOTS[1];
  const liveAllergies = detectAllergyAlerts(orderNotes);

  function handleBuildOrder() {
    if (!activeProduct || !activeSize) return;
    setGeneratedOrderText(
      buildNewOrderWhatsAppMessage({
        atelierName: displayAtelier,
        productName: activeProduct.name,
        sizeLabel: activeSize.label,
        batter: selectedBatter,
        filling: selectedFilling,
        deliveryDateLabel: activeSlot.label,
        totalCents: activeTotalCents,
        depositPercent,
        notes: orderNotes,
      })
    );
    setCopiedOrder(false);
  }

  function handleCopyOrder() {
    if (!generatedOrderText) return;
    setCopiedOrder(true);
    navigator.clipboard?.writeText(generatedOrderText).catch(() => {});
    window.setTimeout(() => setCopiedOrder(false), 2600);
  }

  function toggleDepositPaid(orderId: string) {
    setOrders((prev) =>
      prev.map((order) =>
        order.id === orderId
          ? { ...order, depositPaid: !order.depositPaid }
          : order
      )
    );
  }

  function handleCopyReady() {
    setCopiedReady(true);
    navigator.clipboard?.writeText(readyMessage).catch(() => {});
    window.setTimeout(() => setCopiedReady(false), 2600);
  }

  const inspectedSlot =
    DELIVERY_SLOTS.find((s) => s.key === selectedDayKey) ?? DELIVERY_SLOTS[2];
  const dayOrders = orders.filter((o) => o.deliveryDayKey === selectedDayKey);

  return (
    <section
      id="simulador"
      aria-labelledby="studio-heading"
      className="py-20 pb-24 lg:py-28 bg-[#F5F0E8] confeita-paper-grain border-y border-[#1F1714]/[0.09]"
    >
      <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 lg:pr-28 xl:pr-24 space-y-12">
        {/* Editorial Section Header */}
        <div className="max-w-2xl space-y-3.5">
          <p className="text-xs font-semibold text-[#887B73]">
            Teste interativo · Sem criar conta
          </p>
          <h2
            id="studio-heading"
            className="font-display text-3xl sm:text-[2.65rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]"
          >
            Brinca com o seu nome ali.{' '}
            <em className="italic font-normal text-[#C92A4F]">É sério</em>.
          </h2>
          <p className="text-base leading-relaxed text-[#5C504A]">
            Digite o nome da sua confeitaria, escolha uma cor e veja o link
            funcionando nos dois lados: o cardápio que a cliente vê e o painel
            que chega pra você. Sem cadastro, sem tutorial.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left: Tactile Configuration Card (#FFFFFF) */}
          <div className="lg:col-span-5 bg-[#FFFFFF] rounded-[18px] border border-[#1F1714]/[0.09] confeita-card-surface p-6 sm:p-8 space-y-6">
            {/* Animated 2-Mode Switch (Neutral Deep Cocoa #1F1714) */}
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-[#1F1714]">
                O que você quer testar ao lado?
              </span>
              <div
                role="tablist"
                aria-label="Alternar entre cardápio da cliente e painel da confeiteira"
                className="relative grid grid-cols-2 p-1 rounded-[14px] bg-[#F5F0E8] border border-[#1F1714]/[0.07]"
              >
                {(
                  [
                    { id: 'vitrine', label: 'Cardápio da cliente' },
                    { id: 'painel', label: 'Painel da confeiteira' },
                  ] as const
                ).map((tab) => {
                  const active = studioMode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStudioMode(tab.id)}
                      className={`relative z-10 min-h-[44px] px-3 py-2 rounded-[10px] text-xs sm:text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 cursor-pointer whitespace-nowrap ${
                        active ? 'text-[#FEFCF9]' : 'text-[#5C504A] hover:text-[#1F1714]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="studio-mode-pill"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 460, damping: 36 }
                          }
                          className="absolute inset-0 -z-10 rounded-[10px] bg-[#1F1714] shadow-[0_4px_12px_rgba(31,23,20,0.18)]"
                        />
                      )}
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Atelier Name */}
            <div className="space-y-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="atelier-name-input"
                  className="text-xs font-semibold text-[#1F1714]"
                >
                  Nome da sua confeitaria
                </label>
                <span
                  data-testid="studio-config-url"
                  className="text-xs text-[#887B73] tabular-nums break-all sm:break-normal"
                >
                  {resolveBrandDomain()}/p/{slug}
                </span>
              </div>
              <input
                id="atelier-name-input"
                type="text"
                value={atelierName}
                onChange={(e) => onAtelierNameChange(e.target.value)}
                placeholder="Ex: Doceria da Marina"
                maxLength={42}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-sm sm:text-[15px] text-[#1F1714] placeholder:text-[#887B73] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent transition-colors"
              />
              <div
                data-testid="studio-presets-row"
                className="flex flex-wrap xl:flex-nowrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#887B73]"
              >
                <span className="shrink-0">Testar com:</span>
                {PRESET_NAMES.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onAtelierNameChange(preset)}
                    className="underline decoration-[#1F1714]/20 underline-offset-4 hover:text-[#1F1714] hover:decoration-[#1F1714] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Tactile Flavor Swatches (Larger dots + flavor-colored ring) */}
            <div className="space-y-2.5">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-semibold text-[#1F1714]">
                  Cor da vitrine
                </span>
                <span className="text-xs font-medium text-[#887B73]">
                  Só muda no cardápio
                </span>
              </div>
              <div
                role="group"
                aria-label="Cor do seu cardápio"
                className="grid grid-cols-4 gap-2.5"
              >
                {STORE_PALETTES.map((p) => {
                  const active = p.id === paletteId;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPaletteId(p.id)}
                      className={`min-h-[68px] px-2 py-2.5 rounded-[14px] flex flex-col items-center justify-center gap-2 border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                        active
                          ? 'bg-[#FEFCF9] border-[#1F1714]/25 text-[#1F1714]'
                          : 'bg-[#FFFFFF] border-[#1F1714]/[0.08] text-[#5C504A] hover:border-[#1F1714]/20 hover:text-[#1F1714]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: p.accentHex,
                          boxShadow: active
                            ? `0 0 0 2.5px #FFFFFF, 0 0 0 4.5px ${p.accentHex}`
                            : 'none',
                        }}
                        className="w-6 h-6 rounded-full transition-shadow duration-200 flex items-center justify-center"
                      >
                        {active && (
                          <Check className="w-3 h-3 text-[#FEFCF9]" weight="bold" />
                        )}
                      </span>
                      <span className="text-xs font-semibold whitespace-nowrap">
                        {p.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Deposit Rule Segmented Control (Clean #F5F0E8 track + #1F1714 pill) */}
            <div className="space-y-2.5">
              <span className="block text-xs font-semibold text-[#1F1714]">
                Sinal no Pix para segurar a data
              </span>
              <div
                role="group"
                aria-label="Regra de sinal no Pix"
                className="relative grid grid-cols-3 p-1 bg-[#F5F0E8] border border-[#1F1714]/[0.07] rounded-[14px]"
              >
                {DEPOSIT_OPTIONS.map((pct) => {
                  const active = depositPercent === pct;
                  return (
                    <button
                      key={pct}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setDepositPercent(pct)}
                      className={`relative z-10 min-h-[44px] px-3 py-2 rounded-[10px] text-xs font-semibold tabular-nums transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 cursor-pointer whitespace-nowrap ${
                        active ? 'text-[#FEFCF9]' : 'text-[#5C504A] hover:text-[#1F1714]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="deposit-pill"
                          transition={
                            prefersReducedMotion
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 460, damping: 36 }
                          }
                          className="absolute inset-0 -z-10 rounded-[10px] bg-[#1F1714] shadow-xs"
                        />
                      )}
                      {pct}% no Pix
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-[#1F1714]/[0.08]">
              <button
                type="button"
                onClick={() => onOpenAccount('gratis')}
                className="w-full min-h-[48px] px-6 py-3 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-sm font-semibold shadow-[0_6px_18px_rgba(201,42,79,0.22)] inline-flex items-center justify-center gap-2 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <span>Criar meu teste grátis</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Right: Device / Safari Mini-Browser Preview Frame */}
          <div className="lg:col-span-7 space-y-2.5">
            <p className="text-xs font-medium text-[#5C504A] px-1">
              Como sua cliente vai ver.
            </p>
            <div className="rounded-[24px] border-[6px] border-[#1F1714]/90 shadow-[0_24px_60px_rgba(31,23,20,0.16)] bg-[#FFFFFF] overflow-hidden">
              {/* Safari-mobile Style Top Chrome */}
              <div className="px-4 sm:px-5 py-3 bg-[#FEFCF9] border-b border-[#1F1714]/[0.09] flex items-center justify-between gap-3">
                <div className="hidden sm:flex items-center gap-1.5 shrink-0" aria-hidden="true">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1F1714]/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1F1714]/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#1F1714]/15" />
                </div>

                <div className="flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#1F1714]/[0.09] text-xs font-medium text-[#5C504A]">
                  <Lock className="w-3 h-3 text-[#887B73] shrink-0" aria-hidden="true" />
                  <span
                    data-testid="preview-url"
                    className="truncate sm:overflow-visible sm:whitespace-nowrap tabular-nums text-[#1F1714] font-semibold"
                  >
                    {studioMode === 'vitrine'
                      ? `${resolveBrandDomain()}/p/${slug}`
                      : `${resolveBrandDomain()}/app · ${displayAtelier}`}
                  </span>
                </div>

                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold whitespace-nowrap shrink-0">
                  Prévia
                </span>
              </div>

              {studioMode === 'vitrine' ? (
                /* Scoped Dynamic Storefront Container — CSS variables ONLY live here */
                <div style={storeThemeVars} className="bg-[#FFFFFF]">
                  {/* Editorial Storefront Header */}
                  <div className="store-surface-soft px-5 py-6 sm:px-7 border-b border-[#1F1714]/[0.09]">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
                      <div className="space-y-1.5 min-w-0">
                        <p className="store-accent-text text-xs font-semibold">
                          Encomendas abertas · 48h de antecedência
                        </p>
                        <h3
                          data-testid="preview-atelier-name"
                          className="font-display text-2xl sm:text-[1.9rem] font-semibold tracking-[-0.025em] leading-[1.08] text-[#1F1714] truncate"
                        >
                          {displayAtelier}
                        </h3>
                        <p
                          data-testid="preview-deposit-subtitle"
                          className="text-[13px] leading-snug text-[#5C504A] text-balance"
                        >
                          Escolha sabor, tamanho e data · Sinal de{' '}
                          <span className="font-semibold text-[#1F1714] tabular-nums whitespace-nowrap">
                            {depositPercent}% no&nbsp;Pix
                          </span>
                        </p>
                      </div>

                      {/* Micro-Indicador Visual de Forno */}
                      <div className="bg-[#FFFFFF]/90 rounded-[14px] border border-[#1F1714]/[0.09] px-3.5 py-2.5 space-y-1.5 sm:min-w-[206px] shrink-0">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#1F1714]">
                            <Flame className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                            <span>Forno de sábado</span>
                          </span>
                          <span className="font-bold text-[#B91C1C] tabular-nums">
                            4/4 lotado
                          </span>
                        </div>
                        <div
                          aria-label="Agenda de sábado 4 de 4 vagas ocupadas"
                          className="grid grid-cols-4 gap-1"
                        >
                          {[0, 1, 2, 3].map((slotIdx) => (
                            <span
                              key={slotIdx}
                              className="h-1.5 rounded-full bg-[#B91C1C]"
                            />
                          ))}
                        </div>
                        <div className="flex items-center justify-between pt-0.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold tabular-nums">
                            Próxima vaga: Qui 24/12
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {!activeProduct ? (
                    <div className="divide-y divide-[#1F1714]/[0.08] bg-[#FFFFFF]">
                      {CATALOG_ITEMS.map((item) => (
                        <article
                          key={item.id}
                          className="p-5 sm:px-7 sm:py-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 hover:bg-[#FEFCF9] transition-colors duration-200"
                        >
                          <div className="w-full sm:w-28 aspect-[4/3] rounded-[14px] overflow-hidden shrink-0 border border-[#1F1714]/[0.08] bg-[#F5F0E8]">
                            <ResilientImage
                              src={item.image}
                              alt={item.alt}
                              fallbackTitle={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1">
                            <p className="text-xs font-semibold text-[#887B73]">
                              {item.category}
                            </p>
                            <h4 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#1F1714] leading-snug">
                              {item.name}
                            </h4>
                            <p className="text-xs sm:text-[13px] text-[#5C504A] leading-relaxed">
                              {item.subtitle}
                            </p>
                          </div>
                          <div className="w-full sm:w-auto flex sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0 pt-1 sm:pt-0">
                            <span className="text-base font-bold text-[#1F1714] tabular-nums whitespace-nowrap">
                              {formatBRL(item.basePriceCents)}
                            </span>
                            <button
                              type="button"
                              onClick={() => openCustomizer(item)}
                              aria-label={`Montar pedido de ${item.name}`}
                              className="store-accent-btn min-h-[44px] px-4 py-2 rounded-full text-xs font-semibold text-[#FEFCF9] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                            >
                              Montar pedido
                            </button>
                          </div>
                        </article>
                      ))}
                    </div>
                  ) : (
                    /* Storefront Order Customizer (Editorial Warm + Scoped Theme) */
                    <div className="p-5 sm:p-7 space-y-5 bg-[#FFFFFF]">
                      <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#1F1714]/[0.09]">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <ResilientImage
                            src={activeProduct.image}
                            alt={activeProduct.alt}
                            fallbackTitle={activeProduct.name}
                            className="w-16 h-16 rounded-[14px] object-cover shrink-0 border border-[#1F1714]/[0.09]"
                          />
                          <div className="min-w-0">
                            <p className="text-xs font-medium text-[#887B73]">
                              Montando encomenda · {displayAtelier}
                            </p>
                            <h4 className="font-display text-xl font-semibold tracking-[-0.02em] text-[#1F1714]">
                              {activeProduct.name}
                            </h4>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={closeCustomizer}
                          aria-label="Voltar para o cardápio"
                          className="min-h-[44px] min-w-[44px] rounded-full border border-[#1F1714]/[0.14] bg-[#FEFCF9] flex items-center justify-center text-[#5C504A] hover:text-[#1F1714] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer shrink-0"
                        >
                          <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      {!generatedOrderText ? (
                        <div className="space-y-5">
                          <div className="space-y-2">
                            <span className="block text-xs font-semibold text-[#1F1714]">
                              1. Tamanho
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {activeProduct.sizes.map((size, idx) => {
                                const selected = idx === selectedSizeIndex;
                                const price = activeProduct.basePriceCents + size.addCents;
                                return (
                                  <button
                                    key={size.label}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => setSelectedSizeIndex(idx)}
                                    className={`min-h-[48px] px-3.5 py-2.5 rounded-[10px] border text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                                      selected
                                        ? 'store-accent-border store-surface-soft'
                                        : 'bg-[#FEFCF9] border-[#1F1714]/[0.09] hover:border-[#1F1714]/25'
                                    }`}
                                  >
                                    <span className="block text-xs font-semibold text-[#1F1714]">
                                      {size.label}
                                    </span>
                                    <span className="block text-xs text-[#5C504A] tabular-nums mt-0.5">
                                      {formatBRL(price)}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div className="space-y-1.5">
                              <label
                                htmlFor="sim-batter"
                                className="block text-xs font-semibold text-[#1F1714]"
                              >
                                2. Massa ou seleção
                              </label>
                              <select
                                id="sim-batter"
                                value={selectedBatter}
                                onChange={(e) => setSelectedBatter(e.target.value)}
                                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                              >
                                {activeProduct.batters.map((b) => (
                                  <option key={b} value={b}>
                                    {b}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="space-y-1.5">
                              <label
                                htmlFor="sim-filling"
                                className="block text-xs font-semibold text-[#1F1714]"
                              >
                                3. Recheio ou embalagem
                              </label>
                              <select
                                id="sim-filling"
                                value={selectedFilling}
                                onChange={(e) => setSelectedFilling(e.target.value)}
                                className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                              >
                                {activeProduct.fillings.map((f) => (
                                  <option key={f} value={f}>
                                    {f}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div className="space-y-2">
                            <span className="block text-xs font-semibold text-[#1F1714]">
                              4. Data de entrega ou retirada
                            </span>
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              {DELIVERY_SLOTS.map((slot) => {
                                const full = slot.booked >= slot.limit;
                                const selected = slot.key === selectedSlotKey;
                                return (
                                  <button
                                    key={slot.key}
                                    type="button"
                                    disabled={full}
                                    aria-pressed={selected}
                                    onClick={() => setSelectedSlotKey(slot.key)}
                                    className={`min-h-[50px] px-2 py-2 rounded-[10px] border text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                                      full
                                        ? 'bg-[#FEE2E2]/55 border-[#B91C1C]/20 text-[#B91C1C] opacity-75 cursor-not-allowed'
                                        : selected
                                          ? 'store-accent-border store-surface-soft active:scale-[0.98] cursor-pointer'
                                          : 'bg-[#FEFCF9] border-[#1F1714]/[0.09] hover:border-[#1F1714]/25 active:scale-[0.98] cursor-pointer'
                                    }`}
                                  >
                                    <span className="block text-xs font-semibold text-[#1F1714]">
                                      {slot.weekday} {slot.dateShort}
                                    </span>
                                    <span
                                      className={`block text-xs font-medium tabular-nums ${
                                        full ? 'text-[#B91C1C] font-semibold' : 'text-[#5C504A]'
                                      }`}
                                    >
                                      {full ? 'Lotado' : `${slot.limit - slot.booked} vagas`}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label
                              htmlFor="sim-notes"
                              className="block text-xs font-semibold text-[#1F1714]"
                            >
                              5. Frase no bolo ou restrição alimentar (opcional)
                            </label>
                            <input
                              id="sim-notes"
                              type="text"
                              value={orderNotes}
                              onChange={(e) => setOrderNotes(e.target.value)}
                              placeholder='Teste digitar "sem lactose" ou "alergia a amendoim"'
                              className="w-full min-h-[44px] px-3.5 py-2 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:bg-[#FFFFFF] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                            />
                            {liveAllergies.length > 0 && (
                              <div
                                role="status"
                                className="mt-2 px-3.5 py-2.5 rounded-[14px] bg-[#FEE2E2] border border-[#B91C1C]/20 text-xs font-semibold text-[#B91C1C] flex items-center gap-2"
                              >
                                <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                                <span>
                                  Alerta de alergia na comanda: {liveAllergies.join(' · ')}
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="pt-4 border-t border-[#1F1714]/[0.09] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-0.5 tabular-nums">
                              <p className="text-sm font-bold text-[#1F1714]">
                                Total {formatBRL(activeTotalCents)} · Sinal ({depositPercent}%):{' '}
                                <span className="store-accent-text">
                                  {formatBRL(depositCents)}
                                </span>
                              </p>
                              <p className="text-xs text-[#5C504A]">
                                {remainingCents > 0
                                  ? `Restante na entrega/retirada: ${formatBRL(remainingCents)}`
                                  : 'Pagamento integral no Pix ao confirmar'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={handleBuildOrder}
                              className="store-accent-btn min-h-[46px] px-5 py-2.5 rounded-full text-sm font-semibold text-[#FEFCF9] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                            >
                              Gerar comanda no WhatsApp
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold">
                            Comanda pronta para o seu WhatsApp
                          </span>
                          {liveAllergies.length > 0 && (
                            <div className="px-3.5 py-2.5 rounded-[14px] bg-[#FEE2E2] border border-[#B91C1C]/20 text-xs font-semibold text-[#B91C1C] flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>
                                Fita vermelha no seu painel: {liveAllergies.join(' · ')}
                              </span>
                            </div>
                          )}
                          <pre className="p-4 rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.09] text-xs sm:text-sm text-[#1F1714] whitespace-pre-wrap font-sans leading-relaxed tabular-nums">
                            {generatedOrderText}
                          </pre>
                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              onClick={handleCopyOrder}
                              className="min-h-[44px] px-5 py-2.5 rounded-full bg-[#1F1714] hover:bg-[#352924] text-[#FEFCF9] text-sm font-semibold inline-flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                            >
                              {copiedOrder ? (
                                <>
                                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>Comanda copiada</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>Copiar texto do WhatsApp</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={closeCustomizer}
                              className="min-h-[44px] px-4 py-2.5 rounded-full border border-[#1F1714]/[0.16] text-sm font-semibold text-[#1F1714] hover:bg-[#F5F0E8] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                            >
                              Voltar ao cardápio
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* Mode B: Live Baker Dashboard (Editorial Warm Tokens) */
                <div className="p-5 sm:p-7 space-y-6 bg-[#FFFFFF]">
                  {/* Live Cashflow Strip */}
                  <div className="grid grid-cols-3 gap-3 p-4 rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.08]">
                    <div>
                      <span className="block text-xs font-medium text-[#887B73]">
                        Confirmado (7 dias)
                      </span>
                      <span
                        data-testid="cashflow-total"
                        className="block font-display text-lg sm:text-xl font-semibold text-[#1F1714] tabular-nums mt-0.5"
                      >
                        {formatBRL(cashflow.totalConfirmedCents)}
                      </span>
                    </div>
                    <div className="border-l border-[#1F1714]/[0.08] pl-3">
                      <span className="block text-xs font-medium text-[#887B73]">
                        Recebido no Pix
                      </span>
                      <span
                        data-testid="cashflow-received"
                        className="block font-display text-lg sm:text-xl font-semibold text-[#1E6B52] tabular-nums mt-0.5"
                      >
                        {formatBRL(cashflow.receivedPixCents)}
                      </span>
                    </div>
                    <div className="border-l border-[#1F1714]/[0.08] pl-3">
                      <span className="block text-xs font-medium text-[#887B73]">
                        A receber na entrega
                      </span>
                      <span
                        data-testid="cashflow-remaining"
                        className="block font-display text-lg sm:text-xl font-semibold text-[#1F1714] tabular-nums mt-0.5"
                      >
                        {formatBRL(cashflow.remainingCents)}
                      </span>
                    </div>
                  </div>

                  {/* Interactive Orders List */}
                  <div className="divide-y divide-[#1F1714]/[0.08]">
                    {orders.slice(0, 3).map((order) => {
                      const allergies = detectAllergyAlerts(order.notes);
                      return (
                        <div key={order.id} className="py-4 first:pt-0 space-y-2.5">
                          {allergies.length > 0 && (
                            <div className="px-3 py-1.5 rounded-[10px] bg-[#FEE2E2] text-xs font-semibold text-[#B91C1C] flex items-center gap-2">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Alerta · {allergies.join(' · ')}</span>
                            </div>
                          )}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs text-[#887B73] tabular-nums">
                                <span className="font-semibold text-[#1F1714]">
                                  {order.deliveryLabel} às {order.time}
                                </span>{' '}
                                · {order.fulfillment}
                              </p>
                              <p className="text-sm font-bold text-[#1F1714]">
                                {order.customerName}
                              </p>
                              <p className="text-xs text-[#5C504A]">
                                {order.itemSummary}
                              </p>
                            </div>
                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                              <span className="text-xs font-medium text-[#5C504A] tabular-nums whitespace-nowrap">
                                Sinal {formatBRL(order.depositCents)}
                              </span>
                              <button
                                type="button"
                                onClick={() => toggleDepositPaid(order.id)}
                                aria-label={
                                  order.depositPaid
                                    ? `Desmarcar sinal pago de ${order.customerName}`
                                    : `Confirmar Pix de ${order.customerName}`
                                }
                                className={`min-h-[40px] px-4 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                                  order.depositPaid
                                    ? 'bg-[#E7F3EE] text-[#1E6B52] border border-[#1E6B52]/20 animate-confirm'
                                    : 'bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9]'
                                }`}
                              >
                                {order.depositPaid ? 'Pix confirmado' : 'Confirmar Pix'}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Interactive Oven Capacity Bar (Termômetro de Forno) */}
                  <div className="pt-4 border-t border-[#1F1714]/[0.09] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#1F1714] inline-flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-[#B45309]" aria-hidden="true" />
                        <span>Termômetro de forno (limite 4/dia)</span>
                      </span>
                      <span className="text-[#5C504A] tabular-nums">
                        {inspectedSlot.label}:{' '}
                        <strong
                          className={
                            inspectedSlot.booked >= inspectedSlot.limit
                              ? 'text-[#B91C1C]'
                              : inspectedSlot.booked >= inspectedSlot.limit - 1
                                ? 'text-[#B45309]'
                                : 'text-[#1E6B52]'
                          }
                        >
                          {inspectedSlot.booked >= inspectedSlot.limit
                            ? 'Lotado'
                            : `${inspectedSlot.limit - inspectedSlot.booked} livres`}
                        </strong>
                      </span>
                    </div>
                    <div
                      role="group"
                      aria-label="Selecionar dia da agenda"
                      className="grid grid-cols-5 gap-2"
                    >
                      {DELIVERY_SLOTS.map((slot) => {
                        const full = slot.booked >= slot.limit;
                        const nearlyFull = !full && slot.booked >= slot.limit - 1;
                        const selected = slot.key === selectedDayKey;
                        const pct = Math.min(100, Math.round((slot.booked / slot.limit) * 100));
                        return (
                          <button
                            key={slot.key}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => setSelectedDayKey(slot.key)}
                            className={`min-h-[58px] px-2 py-2 rounded-[14px] border text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer flex flex-col items-center justify-between gap-1.5 ${
                              selected
                                ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                                : full
                                  ? 'bg-[#FEE2E2]/70 text-[#B91C1C] border-[#B91C1C]/20'
                                  : nearlyFull
                                    ? 'bg-[#FEF3C7]/70 text-[#B45309] border-[#B45309]/20'
                                    : 'bg-[#FEFCF9] text-[#1F1714] border-[#1F1714]/[0.09] hover:border-[#1F1714]/25'
                            }`}
                          >
                            <span className="block text-xs font-semibold">
                              {slot.weekday}
                            </span>
                            <span className="block text-xs font-bold tabular-nums">
                              {slot.booked}/{slot.limit}
                            </span>
                            <span
                              aria-hidden="true"
                              className={`w-full h-1 rounded-full overflow-hidden ${
                                selected ? 'bg-[#FEFCF9]/25' : 'bg-[#1F1714]/10'
                              }`}
                            >
                              <span
                                style={{ width: `${pct}%` }}
                                className={`block h-full rounded-full ${
                                  selected
                                    ? 'bg-[#FEFCF9]'
                                    : full
                                      ? 'bg-[#B91C1C]'
                                      : nearlyFull
                                        ? 'bg-[#B45309]'
                                        : 'bg-[#1E6B52]'
                                }`}
                              />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-[#5C504A] tabular-nums">
                      {dayOrders.length > 0
                        ? dayOrders.map((o) => `${o.time} · ${o.customerName}`).join(' · ')
                        : 'Dia livre para novas encomendas.'}
                    </p>
                  </div>

                  {/* 1-Tap Ready WhatsApp Composer */}
                  <div className="pt-4 border-t border-[#1F1714]/[0.09] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[#1F1714] tabular-nums">
                        Aviso de bolo pronto · Juliana Mendes
                      </span>
                      <div
                        role="group"
                        aria-label="Tom da mensagem no WhatsApp"
                        className="inline-flex p-1 rounded-[14px] bg-[#F5F0E8] border border-[#1F1714]/[0.08]"
                      >
                        <button
                          type="button"
                          aria-pressed={tone === 'carinhoso'}
                          onClick={() => {
                            setTone('carinhoso');
                            setCopiedReady(false);
                          }}
                          className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 cursor-pointer whitespace-nowrap ${
                            tone === 'carinhoso'
                              ? 'bg-[#1F1714] text-[#FEFCF9]'
                              : 'text-[#5C504A] hover:text-[#1F1714]'
                          }`}
                        >
                          Carinhoso
                        </button>
                        <button
                          type="button"
                          aria-pressed={tone === 'direto'}
                          onClick={() => {
                            setTone('direto');
                            setCopiedReady(false);
                          }}
                          className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 cursor-pointer whitespace-nowrap ${
                            tone === 'direto'
                              ? 'bg-[#1F1714] text-[#FEFCF9]'
                              : 'text-[#5C504A] hover:text-[#1F1714]'
                          }`}
                        >
                          Direto
                        </button>
                      </div>
                    </div>

                    <p
                      data-testid="whatsapp-ready-preview"
                      className="p-4 rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.08] text-xs sm:text-sm text-[#1F1714] leading-relaxed"
                    >
                      “{readyMessage}”
                    </p>

                    <button
                      type="button"
                      onClick={handleCopyReady}
                      className="min-h-[44px] px-5 py-2 rounded-full bg-[#1F1714] hover:bg-[#352924] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                    >
                      {copiedReady ? (
                        <>
                          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Aviso copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Copiar aviso para WhatsApp</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
