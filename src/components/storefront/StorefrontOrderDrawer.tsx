import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarBlank,
  Check,
  CheckCircle,
  Clock,
  MapPin,
  Warning,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react';
import { Drawer } from 'vaul';
import { STORE_PALETTES } from '../../data/confeitaData';
import { CurrencyFlow } from '../CurrencyFlow';
import { ResilientImage } from '../ResilientImage';
import { BentoCakeCustomizer } from './BentoCakeCustomizer';
import { PortionGuideCard } from './PortionGuideCard';
import { useConfeitaStore } from '../../store/confeitaStore';
import {
  addDaysIso,
  buildWhatsAppHref,
  computeDayCapacity,
  formatFriendlyDate,
  formatShortDateParts,
  getOrderDeliveryFeeCents,
  type AppOrder,
  type AtelierProfile,
  type StoreProduct,
} from '../../utils/appEngine';
import {
  DEFAULT_BENTO_CONFIG,
  formatBentoOrderSummary,
  isBentoCustomizableProduct,
  mergeBentoIntoNotes,
  type BentoCakeConfig,
} from '../../utils/bentoCake';
import {
  calculateDepositSplit,
  detectAllergyAlerts,
  formatBRL,
} from '../../utils/confeita';
import { AppLink, useRouter } from '../../utils/router';

const EXTRA_OPTIONS = [
  { label: 'Topo de bolo dourado', addCents: 2500 },
  { label: 'Velinha artesanal', addCents: 1200 },
  { label: 'Cartão escrito à mão', addCents: 800 },
];

const TIME_SLOTS = ['10:00', '11:30', '14:00', '15:30', '17:00', '18:30'];

const STEPS = [
  { num: 1 as const, label: 'Sabor' },
  { num: 2 as const, label: 'Fornada' },
  { num: 3 as const, label: 'Revisão' },
];

interface StorefrontOrderDrawerProps {
  product: StoreProduct | null;
  profile: AtelierProfile;
  orders: AppOrder[];
  remoteStorefront?: {
    slug: string;
    ownerId: string;
  };
  onClose: () => void;
}

export function StorefrontOrderDrawer({
  product,
  profile,
  orders,
  remoteStorefront,
  onClose,
}: StorefrontOrderDrawerProps) {
  const { todayIso, createOrder, showToast } = useConfeitaStore();
  const { navigate } = useRouter();

  const minLeadDays = Math.max(1, Math.ceil(profile.minLeadHours / 24));
  const calendarDays = useMemo(() => {
    return Array.from({ length: 12 }, (_, idx) => {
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

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sizeIndex, setSizeIndex] = useState(0);
  const [batter, setBatter] = useState('');
  const [filling, setFilling] = useState('');
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [deliveryDate, setDeliveryDate] = useState('');
  const [time, setTime] = useState('15:30');
  const [fulfillment, setFulfillment] = useState<'Retirada' | 'Entrega'>('Retirada');
  const [address, setAddress] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [bentoConfig, setBentoConfig] = useState<BentoCakeConfig>(DEFAULT_BENTO_CONFIG);
  const [lgpdConsent, setLgpdConsent] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<AppOrder | null>(null);

  const activePalette = useMemo(
    () => STORE_PALETTES.find((p) => p.id === profile.paletteId) ?? STORE_PALETTES[0],
    [profile.paletteId]
  );

  const scopedThemeStyle = useMemo(
    () =>
      ({
        '--store-accent': activePalette.accentHex,
        '--store-accent-hover': activePalette.accentHoverHex,
        '--store-soft': activePalette.softHex,
      }) as CSSProperties,
    [activePalette]
  );

  const isBentoProduct = useMemo(
    () => isBentoCustomizableProduct(product),
    [product]
  );

  useEffect(() => {
    if (!product) return;
    setStep(1);
    setSizeIndex(0);
    setBatter(product.batters[0] ?? '');
    setFilling(product.fillings[0] ?? '');
    setSelectedExtras([]);
    setDeliveryDate(firstOpenDay);
    setTime('15:30');
    setFulfillment('Retirada');
    setAddress('');
    setCustomerName('');
    setPhone('');
    setNotes('');
    setBentoConfig(DEFAULT_BENTO_CONFIG);
    setLgpdConsent(false);
    setFormError('');
    setConfirmedOrder(null);
  }, [product, firstOpenDay]);

  function toggleExtra(label: string) {
    setSelectedExtras((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label]
    );
  }

  const chosenSize = product?.sizes[sizeIndex] ?? product?.sizes[0];
  const baseWithSizeCents =
    (product?.basePriceCents ?? 0) + (chosenSize?.addCents ?? 0);

  const extrasList = useMemo(
    () => EXTRA_OPTIONS.filter((opt) => selectedExtras.includes(opt.label)),
    [selectedExtras]
  );

  const extrasTotalCents = useMemo(
    () => extrasList.reduce((sum, opt) => sum + opt.addCents, 0),
    [extrasList]
  );

  const deliveryFeeCents = useMemo(
    () => getOrderDeliveryFeeCents(profile, fulfillment),
    [profile, fulfillment]
  );

  const totalCents = product ? baseWithSizeCents + extrasTotalCents + deliveryFeeCents : 0;

  const depositSplit = useMemo(
    () => calculateDepositSplit(totalCents, profile.depositPercent),
    [totalCents, profile.depositPercent]
  );

  const selectedDayCap = useMemo(() => {
    if (!deliveryDate) return null;
    return calendarDays.find((d) => d.iso === deliveryDate)?.cap ?? null;
  }, [calendarDays, deliveryDate]);

  const liveAllergies = useMemo(() => detectAllergyAlerts(notes), [notes]);

  function handleConfirmOrder(e: FormEvent) {
    e.preventDefault();
    if (!product) return;
    if (!deliveryDate) {
      setFormError('Escolha uma data livre na etapa Fornada.');
      return;
    }
    if (!customerName.trim() || !phone.trim()) {
      setFormError('Coloca seu nome e WhatsApp pra continuar.');
      return;
    }
    if (fulfillment === 'Entrega' && !address.trim()) {
      setFormError('Coloca o endereço completo da entrega.');
      return;
    }
    if (!lgpdConsent) {
      setFormError('Marca a caixa pra liberar o pedido.');
      return;
    }

    setFormError('');
    const finalNotes = isBentoProduct
      ? mergeBentoIntoNotes(bentoConfig, notes, true)
      : notes.trim();
    const created = createOrder(
      {
        source: 'link',
        customerName: customerName.trim(),
        phone: phone.trim(),
        productId: product.id,
        productName: product.name,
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
        notes: finalNotes,
      },
      remoteStorefront
    );

    setConfirmedOrder(created);
    showToast(`Encomenda ${created.code} enviada para ${profile.atelierName}.`);
  }

  return (
    <Drawer.Root
      open={Boolean(product)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-[#1F1714]/45 backdrop-blur-[2px]" />
        <Drawer.Content
          style={scopedThemeStyle}
          className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl max-h-[92vh] flex flex-col rounded-t-[18px] bg-[#FEFCF9] border-t border-x border-[#1F1714]/[0.1] outline-none"
        >
          {/* Native Vaul Drag Handle */}
          <div className="pt-2.5 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-[#1F1714]/15" />
          </div>

          {product && confirmedOrder ? (
            /* Confirmation Screen */
            <div className="overflow-y-auto px-5 sm:px-7 pb-7 pt-2 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="w-11 h-11 rounded-[14px] bg-[#E7F3EE] text-[#1E6B52] flex items-center justify-center">
                  <CheckCircle className="w-6 h-6" weight="duotone" />
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar"
                  className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] text-[#5C504A] hover:text-[#FEFCF9] flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                >
                  <X className="w-4 h-4" weight="bold" />
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-[#1E6B52] tabular-nums">
                  Encomenda {confirmedOrder.code} recebida
                </p>
                <Drawer.Title className="font-display text-2xl sm:text-3xl font-medium tracking-[-0.02em] text-[#1F1714]">
                  Sua encomenda foi enviada.
                </Drawer.Title>
                <Drawer.Description className="text-sm text-[#5C504A] leading-relaxed">
                  Recebemos seu pedido para{' '}
                  <strong className="text-[#1F1714]">
                    {formatFriendlyDate(confirmedOrder.deliveryDate, todayIso)} às{' '}
                    {confirmedOrder.time}
                  </strong>
                  . Assim que a {profile.atelierName} confirmar a vaga na agenda, o Pix Copia e Cola do sinal ({confirmedOrder.depositPercent}%) fica disponível no acompanhamento e no WhatsApp.
                </Drawer.Description>
              </div>

              {/* Structured Receipt Card (Pix key stays private until baker accepts) */}
              <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface divide-y divide-[#1F1714]/[0.08] text-xs overflow-hidden">
                <div className="p-4 flex items-center justify-between gap-3">
                  <span className="text-[#5C504A]">
                    Sinal previsto ({confirmedOrder.depositPercent}% via Pix)
                  </span>
                  <CurrencyFlow
                    cents={depositSplit.depositCents}
                    className="font-bold text-base text-[#1F1714]"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <span className="text-[#5C504A]">
                    Saldo na {confirmedOrder.fulfillment.toLowerCase()}
                  </span>
                  <CurrencyFlow
                    cents={depositSplit.remainingCents}
                    className="font-semibold text-[#1F1714]"
                  />
                </div>
                <div className="p-4 bg-[#F5F0E8]/60 space-y-1">
                  <p className="text-xs font-semibold text-[#1F1714]">
                    Pix liberado após confirmação da confeitaria
                  </p>
                  <p className="text-xs text-[#5C504A] leading-relaxed">
                    Para sua segurança, o Pix Copia e Cola com o valor exato aparece assim que a {profile.atelierName} aceitar sua encomenda.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const codeClean = confirmedOrder.code.replace('#', '');
                    onClose();
                    navigate(`/meu-pedido/${codeClean}`);
                  }}
                  className="w-full min-h-[48px] px-5 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                >
                  <span>Acompanhar a encomenda</span>
                  <ArrowRight className="w-4 h-4" weight="bold" />
                </button>

                <a
                  href={buildWhatsAppHref(
                    profile.whatsapp,
                    `Oi, ${profile.atelierName}! Acabei de fazer a encomenda ${confirmedOrder.code} (${confirmedOrder.productName} · ${confirmedOrder.sizeLabel}) para ${formatFriendlyDate(confirmedOrder.deliveryDate, todayIso)} às ${confirmedOrder.time}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] px-5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] hover:border-[#1F1714]/35 text-[#1F1714] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
                >
                  <WhatsappLogo className="w-4 h-4 text-[#1E6B52]" weight="fill" />
                  <span>Enviar resumo no WhatsApp</span>
                </a>
              </div>
            </div>
          ) : product ? (
            /* 3-Step BakeryFlow-Inspired Checkout & Review Flow */
            <>
              {/* Clean Top Header + Print 1 Espresso Stepper */}
              <div className="px-5 sm:px-6 pt-1 pb-4 border-b border-[#1F1714]/[0.08] space-y-4 shrink-0">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      step > 1 ? setStep((s) => (s === 3 ? 2 : 1)) : onClose()
                    }
                    aria-label={step > 1 ? 'Etapa anterior' : 'Fechar'}
                    className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] text-[#1F1714] flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" weight="bold" />
                  </button>

                  <div className="text-center min-w-0">
                    <Drawer.Title className="font-display text-lg font-medium text-[#1F1714] truncate">
                      {step === 3 ? 'Revisar encomenda' : product.name}
                    </Drawer.Title>
                    <Drawer.Description className="text-xs font-medium text-[#887B73] truncate">
                      {step === 1
                        ? 'Escolha tamanho, massa e recheio'
                        : step === 2
                          ? 'Selecione uma data livre no forno'
                          : 'Confira os itens e coloca seus dados'}
                    </Drawer.Description>
                  </div>

                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fechar pedido"
                    className="w-9 h-9 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EBE3D7] text-[#5C504A] flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer shrink-0"
                  >
                    <X className="w-4 h-4" weight="bold" />
                  </button>
                </div>

                {/* Print 1 Reference Stepper: Espresso circles + hairline connectors */}
                <ol
                  aria-label="Etapas do pedido"
                  className="flex items-center justify-center max-w-xs mx-auto"
                >
                  {STEPS.map((st, idx) => {
                    const completed = step > st.num;
                    const active = step === st.num;
                    return (
                      <li
                        key={st.num}
                        className={`flex items-center ${idx < STEPS.length - 1 ? 'flex-1' : ''}`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (st.num < step) setStep(st.num);
                          }}
                          disabled={st.num > step}
                          className={`flex flex-col items-center gap-1 ${
                            st.num < step ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded-full text-xs font-bold tabular-nums flex items-center justify-center transition-colors ${
                              completed || active
                                ? 'bg-[#1F1714] text-[#FEFCF9]'
                                : 'bg-[#F5F0E8] text-[#887B73] border border-[#1F1714]/[0.1]'
                            }`}
                          >
                            {completed ? (
                              <Check className="w-3.5 h-3.5" weight="bold" />
                            ) : (
                              st.num
                            )}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              active || completed ? 'text-[#1F1714]' : 'text-[#887B73]'
                            }`}
                          >
                            {st.label}
                          </span>
                        </button>
                        {idx < STEPS.length - 1 && (
                          <span
                            aria-hidden="true"
                            className={`h-px flex-1 mx-2.5 -mt-4 transition-colors ${
                              step > st.num ? 'bg-[#1F1714]' : 'bg-[#1F1714]/[0.14]'
                            }`}
                          />
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>

              {/* Scrollable Step Body */}
              <form
                id="storefront-order-form"
                onSubmit={handleConfirmOrder}
                noValidate
                className="flex-1 overflow-y-auto px-5 sm:px-6 pt-5 pb-8 space-y-5"
              >
                {step === 1 && (
                  <div className="space-y-5">
                    {/* Selected Product Highlight */}
                    <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-3 flex items-center gap-3.5">
                      <div className="w-16 h-16 rounded-[10px] overflow-hidden bg-[#F5F0E8] border border-[#1F1714]/[0.08] shrink-0">
                        <ResilientImage
                          src={product.image}
                          alt={product.alt}
                          fallbackTitle={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <p className="text-xs font-medium text-[#887B73] truncate">
                          {product.category}
                        </p>
                        <p className="font-display text-base font-semibold text-[#1F1714] truncate">
                          {product.name}
                        </p>
                        <p className="text-xs font-bold text-[#C92A4F] tabular-nums">
                          {formatBRL(totalCents)}
                        </p>
                      </div>
                    </div>

                    {/* Sizes */}
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[#5C504A]">
                        Tamanho
                      </span>
                      <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] divide-y divide-[#1F1714]/[0.07] overflow-hidden">
                        {product.sizes.map((sz, idx) => {
                          const active = sizeIndex === idx;
                          const price = product.basePriceCents + sz.addCents;
                          return (
                            <button
                              key={sz.label}
                              type="button"
                              onClick={() => setSizeIndex(idx)}
                              className={`w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-sm transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#1F1714] text-[#FEFCF9]'
                                  : 'bg-[#FFFFFF] text-[#1F1714] hover:bg-[#F5F0E8]/60'
                              }`}
                            >
                              <span className="font-medium text-left">{sz.label}</span>
                              <span className="font-semibold tabular-nums shrink-0">
                                {formatBRL(price)}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      {chosenSize && (
                        <PortionGuideCard
                          sizeLabel={chosenSize.label}
                          productName={product.name}
                          productCategory={product.category}
                        />
                      )}
                    </div>

                    {/* Live Bento Cake Customizer (only for Bento / allowCustomPhrase products) */}
                    {isBentoProduct && (
                      <BentoCakeCustomizer
                        value={bentoConfig}
                        onChange={setBentoConfig}
                        onToast={showToast}
                      />
                    )}

                    {/* Batters */}
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[#5C504A]">
                        Massa / Base
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {product.batters.map((b) => (
                          <button
                            key={b}
                            type="button"
                            onClick={() => setBatter(b)}
                            className={`min-h-[40px] px-3.5 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer ${
                              batter === b
                                ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                                : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
                            }`}
                          >
                            {b}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Fillings */}
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[#5C504A]">
                        Recheio / Acabamento
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {product.fillings.map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setFilling(f)}
                            className={`min-h-[40px] px-3.5 rounded-[10px] text-xs font-semibold border transition-colors cursor-pointer ${
                              filling === f
                                ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                                : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30 hover:text-[#1F1714]'
                            }`}
                          >
                            {f}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Optional Extras */}
                    <div className="space-y-2">
                      <span className="text-xs font-semibold text-[#5C504A]">
                        Adicionais opcionais
                      </span>
                      <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] divide-y divide-[#1F1714]/[0.07] overflow-hidden">
                        {EXTRA_OPTIONS.map((ext) => {
                          const checked = selectedExtras.includes(ext.label);
                          return (
                            <button
                              key={ext.label}
                              type="button"
                              onClick={() => toggleExtra(ext.label)}
                              className={`w-full min-h-[46px] px-4 flex items-center justify-between gap-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C92A4F] cursor-pointer ${
                                checked
                                  ? 'bg-[#F5F0E8]/75 text-[#1F1714]'
                                  : 'bg-[#FFFFFF] text-[#5C504A] hover:bg-[#F5F0E8]/40'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2.5">
                                <span
                                  className={`w-4 h-4 rounded-full flex items-center justify-center border ${
                                    checked
                                      ? 'bg-[#1F1714] border-[#1F1714] text-[#FEFCF9]'
                                      : 'border-[#1F1714]/25 bg-[#FEFCF9]'
                                  }`}
                                >
                                  {checked && <Check className="w-2.5 h-2.5" weight="bold" />}
                                </span>
                                <span>{ext.label}</span>
                              </span>
                              <span className="tabular-nums text-[#1F1714]">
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
                    {/* Oven Capacity Calendar */}
                    <div className="space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-semibold text-[#5C504A]">
                          Data da fornada
                        </span>
                        <span className="text-xs font-medium text-[#887B73] tabular-nums">
                          Limite do ateliê: {profile.dailyLimit} vagas/dia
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
                              className={`min-h-[68px] p-2.5 rounded-[10px] border text-left transition-all flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 ${
                                unavailable
                                  ? 'bg-[#F5F0E8]/60 border-[#1F1714]/[0.06] text-[#887B73] opacity-60 cursor-not-allowed'
                                  : active
                                    ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714] active:scale-[0.98] cursor-pointer'
                                    : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.09] hover:border-[#1F1714]/35 active:scale-[0.98] cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span>{parts.weekday}</span>
                                <span className="tabular-nums">{parts.shortSlash}</span>
                              </div>
                              <span
                                className={`text-xs font-semibold tabular-nums ${
                                  unavailable
                                    ? 'line-through text-[#B91C1C]'
                                    : active
                                      ? 'text-[#FEFCF9]/80'
                                      : cap.nearlyFull
                                        ? 'text-[#B45309]'
                                        : 'text-[#1E6B52]'
                                }`}
                              >
                                {cap.closed
                                  ? 'Folga'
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
                      <span className="text-xs font-semibold text-[#5C504A] inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Horário</span>
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                        {TIME_SLOTS.map((slot) => (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => setTime(slot)}
                            className={`min-h-[42px] rounded-[10px] border text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                              time === slot
                                ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                                : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30'
                            }`}
                          >
                            {slot}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Retirada vs Entrega */}
                    <div className="space-y-2.5">
                      <span className="text-xs font-semibold text-[#5C504A] inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Recebimento</span>
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {(['Retirada', 'Entrega'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setFulfillment(m)}
                            className={`min-h-[44px] rounded-[10px] border text-xs font-semibold transition-colors cursor-pointer ${
                              fulfillment === m
                                ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                                : 'bg-[#FFFFFF] text-[#5C504A] border-[#1F1714]/[0.1] hover:border-[#1F1714]/30'
                            }`}
                          >
                            {m === 'Retirada' ? 'Retirar no ateliê' : 'Entrega no endereço'}
                          </button>
                        ))}
                      </div>
                      {fulfillment === 'Entrega' && (
                        <div className="space-y-2">
                          <input
                            required
                            type="text"
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Rua, número, apto e bairro"
                            className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714]"
                          />
                          <p
                            data-testid="drawer-delivery-fee-hint"
                            className="text-xs font-medium text-[#5C504A] tabular-nums"
                          >
                            {deliveryFeeCents > 0
                              ? `Taxa de entrega fixa: +${formatBRL(deliveryFeeCents)} (já somada ao total).`
                              : profile.deliveryFeeMode === 'none'
                                ? 'Entrega grátis incluída.'
                                : 'Valor da entrega combinado no WhatsApp conforme o bairro.'}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-5">
                    {/* Print 1 Reference Structured Review Card (hairlines + right-aligned tabular-nums) */}
                    <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface divide-y divide-[#1F1714]/[0.08] text-xs overflow-hidden">
                      {/* Header Block: Date & Oven Capacity */}
                      <div className="p-4 space-y-1.5">
                        <p className="font-display text-lg font-medium text-[#1F1714]">
                          {product.name}
                        </p>
                        <p className="text-[#5C504A] inline-flex items-center gap-1.5 tabular-nums">
                          <CalendarBlank className="w-3.5 h-3.5 text-[#887B73]" />
                          <span>
                            {deliveryDate
                              ? `${formatFriendlyDate(deliveryDate, todayIso)} às ${time}`
                              : 'Data a definir'}
                          </span>
                          {selectedDayCap && (
                            <span className="text-[#887B73]">
                              · Forno {selectedDayCap.booked + 1}/{selectedDayCap.limit}
                            </span>
                          )}
                        </p>
                      </div>

                      {/* Items & Pricing Section */}
                      <div className="p-4 space-y-2">
                        <p className="text-xs font-semibold tracking-wide text-[#887B73]">
                          Itens escolhidos
                        </p>
                        <div className="flex items-baseline justify-between gap-3">
                          <span className="font-medium text-[#1F1714]">
                            {chosenSize?.label}
                          </span>
                          <span className="font-semibold text-[#1F1714] tabular-nums shrink-0">
                            {formatBRL(baseWithSizeCents)}
                          </span>
                        </div>
                        {(batter || filling) && (
                          <p className="text-[#5C504A]">
                            {[batter, filling].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {isBentoProduct && (
                          <p
                            data-testid="drawer-review-bento-summary"
                            className="text-xs font-medium text-[#1F1714] bg-[#F6F1E9] border border-[#1F1714]/[0.07] rounded-[10px] px-3 py-2"
                          >
                            {formatBentoOrderSummary(bentoConfig)}
                          </p>
                        )}
                        {extrasList.map((ext) => (
                          <div
                            key={ext.label}
                            className="flex items-baseline justify-between gap-3 text-[#5C504A]"
                          >
                            <span>+ {ext.label}</span>
                            <span className="tabular-nums shrink-0">
                              {formatBRL(ext.addCents)}
                            </span>
                          </div>
                        ))}
                        {fulfillment === 'Entrega' && deliveryFeeCents > 0 && (
                          <div
                            data-testid="drawer-review-delivery-fee"
                            className="flex items-baseline justify-between gap-3 text-[#1E6B52] font-semibold pt-1"
                          >
                            <span>Taxa de entrega</span>
                            <span className="tabular-nums shrink-0">
                              +{formatBRL(deliveryFeeCents)}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Fulfillment & Pix Split */}
                      <div className="p-4 space-y-2">
                        <div className="flex items-baseline justify-between gap-3 text-[#5C504A]">
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-[#887B73]" />
                            <span>
                              {fulfillment === 'Entrega' && address.trim()
                                ? `Entrega · ${address.trim()}`
                                : 'Retirada no ateliê'}
                            </span>
                          </span>
                          <span className="font-semibold text-[#1F1714] tabular-nums shrink-0">
                            {formatBRL(totalCents)}
                          </span>
                        </div>
                        <div className="flex items-baseline justify-between gap-3 pt-1">
                          <span className="font-semibold text-[#C92A4F]">
                            Sinal de {profile.depositPercent}% via Pix
                          </span>
                          <CurrencyFlow
                            cents={depositSplit.depositCents}
                            className="font-bold text-[#1F1714] text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {formError && (
                      <p
                        role="alert"
                        className="px-3.5 py-2.5 rounded-[10px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold"
                      >
                        {formError}
                      </p>
                    )}

                    {/* Customer Contact Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="order-customer-name"
                          className="text-xs font-semibold text-[#1F1714]"
                        >
                          Seu nome *
                        </label>
                        <input
                          id="order-customer-name"
                          required
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Como podemos te chamar?"
                          className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714]"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="order-customer-phone"
                          className="text-xs font-semibold text-[#1F1714]"
                        >
                          Seu WhatsApp *
                        </label>
                        <input
                          id="order-customer-phone"
                          required
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="(11) 98765-4321"
                          className="w-full min-h-[44px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm tabular-nums text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714]"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="order-customer-notes"
                        className="text-xs font-semibold text-[#1F1714]"
                      >
                        Frase do bolo, decoração ou alergias
                      </label>
                      <textarea
                        id="order-customer-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ex: Sem lactose, alergia a nozes, escrever Parabéns Ana..."
                        className="w-full px-3.5 py-2.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:border-[#1F1714]"
                      />
                      {liveAllergies.length > 0 && (
                        <p className="text-xs font-semibold text-[#B91C1C] flex items-center gap-1.5">
                          <Warning className="w-4 h-4 shrink-0" weight="fill" />
                          <span>
                            Alerta enviado em destaque para a cozinha ({liveAllergies.join(', ')}).
                          </span>
                        </p>
                      )}
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-[#5C504A] cursor-pointer">
                      <input
                        required
                        type="checkbox"
                        checked={lgpdConsent}
                        onChange={(e) => setLgpdConsent(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#1F1714]"
                      />
                      <span>
                        Concordo com o uso do meu nome e WhatsApp apenas para confirmar e entregar esta encomenda (
                        <AppLink to="/privacidade" className="underline text-[#1F1714]">
                          Privacidade
                        </AppLink>
                        {' · '}
                        <AppLink to="/termos" className="underline text-[#1F1714]">
                          Termos
                        </AppLink>
                        ).
                      </span>
                    </label>
                  </div>
                )}
              </form>

              {/* Print 1 Reference Sticky Espresso Footer Bar */}
              <div className="px-5 sm:px-6 py-4 bg-[#FEFCF9] border-t border-[#1F1714]/[0.09] flex items-center justify-between gap-4 shrink-0">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#887B73]">Total</p>
                  <CurrencyFlow
                    cents={totalCents}
                    className="font-display text-lg font-semibold text-[#1F1714]"
                  />
                </div>

                {step < 3 ? (
                  <button
                    key="drawer-step-next"
                    type="button"
                    disabled={step === 2 && !deliveryDate}
                    onClick={() => {
                      setFormError('');
                      setStep((s) => (s === 1 ? 2 : 3));
                    }}
                    className="flex-1 max-w-[240px] min-h-[48px] px-5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] disabled:opacity-50 text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                  >
                    <span>{step === 1 ? 'Escolher data' : 'Revisar encomenda'}</span>
                    <ArrowRight className="w-4 h-4" weight="bold" />
                  </button>
                ) : (
                  <button
                    key="drawer-step-submit"
                    type="submit"
                    form="storefront-order-form"
                    className="flex-1 max-w-[260px] min-h-[48px] px-5 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                  >
                    <Check className="w-4 h-4" weight="bold" />
                    <span>Confirmar encomenda</span>
                  </button>
                )}
              </div>
            </>
          ) : null}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
