import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Plus,
  Sparkle,
} from '@phosphor-icons/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { toast as sonnerToast } from 'sonner';
import { useConfeitaStore } from '../../store/confeitaStore';
import { getStorefrontDisplayUrl } from '../../utils/brand';
import { formatBRL, slugifyAtelier, type DepositPercent } from '../../utils/confeita';
import {
  buildQuickStoreProduct,
  ONBOARDING_DEPOSIT_OPTIONS,
  ONBOARDING_STARTER_PRODUCTS,
  PITANGA_ONBOARDING_PALETTES,
  type PitangaOnboardingPalette,
} from '../../utils/pitangaAgent';
import { PITANGA_MESSAGE_SPRING } from '../../utils/pitangaUi';
import { useRouter } from '../../utils/router';
import { usePitanga } from './PitangaProvider';

interface PitangaOnboardingFlowProps {
  onFinish: () => void;
  onExitToChat: () => void;
}

const DAILY_LIMIT_OPTIONS = [2, 4, 6, 8] as const;

export function PitangaOnboardingFlow({
  onFinish,
  onExitToChat,
}: PitangaOnboardingFlowProps) {
  const { profile, products, updateProfile, upsertProduct } = useConfeitaStore();
  const { collarColor, setCollarColor, setEmotion } = usePitanga();
  const { navigate } = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [direction, setDirection] = useState<1 | -1>(1);

  const goToStep = (next: 1 | 2 | 3 | 4) => {
    setDirection(next >= step ? 1 : -1);
    setStep(next);
  };

  // Step 1 — Atelier identity & live collar color
  const [atelierName, setAtelierName] = useState(profile.atelierName || '');
  const [selectedPalette, setSelectedPalette] = useState<PitangaOnboardingPalette>(
    () =>
      PITANGA_ONBOARDING_PALETTES.find((p) => p.collarHex === collarColor) ??
      PITANGA_ONBOARDING_PALETTES[3] // Terracota default
  );

  // Step 2 — Oven limit & Pix deposit
  const [dailyLimit, setDailyLimit] = useState<number>(profile.dailyLimit || 4);
  const [depositPercent, setDepositPercent] = useState<DepositPercent>(
    profile.depositPercent || 50
  );
  const [pixKey, setPixKey] = useState<string>(profile.pixKey || '');

  // Step 3 — First flagship product(s)
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodError, setProdError] = useState('');
  const [addedNames, setAddedNames] = useState<string[]>([]);

  // Step 4 — Copy feedback
  const [copiedLink, setCopiedLink] = useState(false);

  const previewSlug = useMemo(
    () => slugifyAtelier(atelierName.trim() || profile.atelierName || 'seu-atelie'),
    [atelierName, profile.atelierName]
  );

  const displayUrl = useMemo(
    () => getStorefrontDisplayUrl(previewSlug),
    [previewSlug]
  );

  // Sync Pitanga emotional state with each onboarding step
  useEffect(() => {
    if (step === 4) {
      setEmotion('celebrating');
    } else if (step === 1 || step === 3) {
      setEmotion('curious');
    } else {
      setEmotion('idle');
    }
  }, [step, setEmotion]);

  function handleSelectPalette(palette: PitangaOnboardingPalette) {
    setSelectedPalette(palette);
    setCollarColor(palette.collarHex);
    updateProfile({ paletteId: palette.storePaletteId });
  }

  function handleSaveStep1() {
    const cleanName = atelierName.trim() || 'Minha Confeitaria';
    const nextSlug = slugifyAtelier(cleanName);
    updateProfile({
      atelierName: cleanName,
      slug: nextSlug,
      paletteId: selectedPalette.storePaletteId,
    });
    setCollarColor(selectedPalette.collarHex);
    sonnerToast(`Identidade salva: ${cleanName}`);
    goToStep(2);
  }

  function handleSaveStep2() {
    updateProfile({
      dailyLimit,
      depositPercent,
      pixKey: pixKey.trim() || profile.pixKey,
    });
    sonnerToast(`Forno (${dailyLimit}/dia) e sinal de ${depositPercent}% salvos.`);
    goToStep(3);
  }

  function handleAddStarterProduct(starter: (typeof ONBOARDING_STARTER_PRODUCTS)[number]) {
    const created = buildQuickStoreProduct(starter);
    if (!created) return;
    upsertProduct(created);
    setAddedNames((prev) =>
      prev.includes(created.name) ? prev : [...prev, created.name]
    );
    setEmotion('celebrating');
  }

  function handleAddCustomProduct(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProdError('');
    const created = buildQuickStoreProduct({
      name: prodName,
      priceText: prodPrice,
      description: prodDesc,
    });
    if (!created) {
      setProdError('Coloca o nome do doce e um valor válido (ex.: 145,00).');
      return;
    }
    upsertProduct(created);
    setAddedNames((prev) => [...prev, created.name]);
    setProdName('');
    setProdPrice('');
    setProdDesc('');
    setEmotion('celebrating');
  }

  async function handleCopyStorefrontLink() {
    const fullUrl = `https://${displayUrl}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
    } catch {
      // Fallback gracefully when clipboard permissions are restricted
    }
    setCopiedLink(true);
    setEmotion('celebrating');
    sonnerToast('Link copiado. Agora é só colar na bio do Instagram.');
    window.setTimeout(() => setCopiedLink(false), 2600);
  }

  const progressPct = (step / 4) * 100;
  const stepTransition = prefersReducedMotion
    ? { duration: 0 }
    : PITANGA_MESSAGE_SPRING;

  const stepVariants = {
    enter: (dir: number) => ({
      opacity: 0,
      x: prefersReducedMotion ? 0 : dir * 18,
    }),
    center: {
      opacity: 1,
      x: 0,
    },
    exit: (dir: number) => ({
      opacity: 0,
      x: prefersReducedMotion ? 0 : dir * -18,
      transition: { type: 'tween' as const, duration: 0.14, ease: [0.16, 1, 0.3, 1] as const },
    }),
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#FEFCF9]" data-testid="pitanga-onboarding">
      {/* Compact progress bar — single hero Pitanga sits directly above in expanded header */}
      <div className="px-4 pt-3 pb-2.5 border-b border-[#1F1714]/[0.08] space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2 text-xs">
          <div className="min-w-0">
            <span className="font-semibold text-[#1F1714] tabular-nums">
              Configurando seu ateliê · Passo {step} de 4
            </span>
            <span className="text-xs font-medium text-[#5C504A] ml-1.5">
              · {selectedPalette.label}
            </span>
          </div>
          <button
            type="button"
            onClick={onExitToChat}
            className="text-xs font-semibold text-[#887B73] hover:text-[#1F1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 rounded-[10px] cursor-pointer shrink-0"
          >
            Ir pro chat
          </button>
        </div>
        <div className="h-1.5 w-full rounded-full bg-[#F5F0E8] overflow-hidden">
          <motion.div
            className="h-full bg-[#1F1714] rounded-full"
            initial={false}
            animate={{ width: `${progressPct}%` }}
            transition={stepTransition}
          />
        </div>
      </div>

      {/* Scrollable Step Content with directional horizontal spring slides */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-4">
        <AnimatePresence mode="wait" custom={direction} initial={false}>
          <motion.div
            key={step}
            custom={direction}
            variants={stepVariants}
            initial="enter"
            animate="center"
            exit="exit"
            transition={stepTransition}
            className="space-y-4"
          >
            {step === 1 && (
              <div className="space-y-4">
                <div className="rounded-[14px] rounded-bl-sm bg-[#FFFFFF] border border-[#1F1714]/[0.09] px-3.5 py-3 text-[13px] leading-relaxed text-[#1F1714]">
                  Boa! Qual é o{' '}
                  <strong className="font-semibold">nome da sua confeitaria</strong> e
                  qual cor combina mais com o seu ateliê?
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pitanga-onb-name"
                    className="block text-xs font-semibold text-[#1F1714]"
                  >
                    Nome da confeitaria
                  </label>
                  <input
                    id="pitanga-onb-name"
                    type="text"
                    value={atelierName}
                    onChange={(e) => setAtelierName(e.target.value)}
                    placeholder="Ex.: Ateliê Doce Brisa"
                    className="w-full min-h-[42px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                  />
                  <p className="text-xs font-medium text-[#5C504A] truncate">
                    Seu link: <strong className="text-[#1F1714]">{displayUrl}</strong>
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['Ateliê Doce Brisa', 'Boleria da Clara', 'Doces da Marina'].map((sug) => (
                      <button
                        key={sug}
                        type="button"
                        onClick={() => setAtelierName(sug)}
                        className="px-2.5 py-1 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EAE1D5] text-xs font-medium text-[#1F1714] cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#1F1714]">
                    Paleta do ateliê{' '}
                    <span className="font-medium text-[#887B73]">(muda minha faixa na hora)</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Paleta de cores do ateliê">
                    {PITANGA_ONBOARDING_PALETTES.map((palette) => {
                      const active = selectedPalette.id === palette.id;
                      return (
                        <button
                          key={palette.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => handleSelectPalette(palette)}
                          className={`min-h-[42px] px-3 rounded-[10px] border text-xs font-semibold flex items-center gap-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                            active
                              ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                              : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.11] hover:border-[#1F1714]/35'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="w-4 h-4 rounded-full shrink-0 border border-white/40"
                            style={{ backgroundColor: palette.collarHex }}
                          />
                          <span className="truncate">{palette.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="rounded-[14px] rounded-bl-sm bg-[#FFFFFF] border border-[#1F1714]/[0.09] px-3.5 py-3 text-[13px] leading-relaxed text-[#1F1714]">
                  Perfeito — agora me conta o limite do seu{' '}
                  <strong className="font-semibold">Termômetro de Forno</strong> e o sinal
                  no Pix para travar a agenda quando o dia lotar.
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#1F1714]">
                    Limite diário de encomendas
                  </p>
                  <div className="grid grid-cols-4 gap-2">
                    {DAILY_LIMIT_OPTIONS.map((limit) => {
                      const active = dailyLimit === limit;
                      return (
                        <button
                          key={limit}
                          type="button"
                          onClick={() => setDailyLimit(limit)}
                          className={`min-h-[44px] rounded-[10px] border text-xs font-semibold tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                            active
                              ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                              : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.11] hover:border-[#1F1714]/35'
                          }`}
                        >
                          {limit}/dia
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#1F1714]">
                    Sinal padrão no Pix
                  </p>
                  <div className="space-y-1.5">
                    {ONBOARDING_DEPOSIT_OPTIONS.map((opt) => {
                      const active = depositPercent === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setDepositPercent(opt.value)}
                          className={`w-full px-3.5 py-2.5 rounded-[10px] border text-left flex items-center justify-between gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer ${
                            active
                              ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714]'
                              : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.11] hover:border-[#1F1714]/35'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-semibold tabular-nums">{opt.label}</p>
                            <p
                              className={`text-xs font-medium ${
                                active ? 'text-[#FEFCF9]/75' : 'text-[#5C504A]'
                              }`}
                            >
                              {opt.hint}
                            </p>
                          </div>
                          {active && <Check size={15} weight="bold" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="pitanga-onb-pix"
                    className="block text-xs font-semibold text-[#1F1714]"
                  >
                    Sua chave Pix <span className="font-medium text-[#887B73]">(opcional agora)</span>
                  </label>
                  <input
                    id="pitanga-onb-pix"
                    type="text"
                    value={pixKey}
                    onChange={(e) => setPixKey(e.target.value)}
                    placeholder="CPF, celular ou e-mail do Pix"
                    className="w-full min-h-[42px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                  />
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                <div className="rounded-[14px] rounded-bl-sm bg-[#FFFFFF] border border-[#1F1714]/[0.09] px-3.5 py-3 text-[13px] leading-relaxed text-[#1F1714]">
                  Agora o cardápio: escolha um doce de exemplo ou cadastre o seu abaixo.
                </div>

                {/* Quick 1-tap starter products */}
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-[#5C504A]">
                    Sugestões rápidas
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ONBOARDING_STARTER_PRODUCTS.map((starter) => {
                      const alreadyAdded = addedNames.includes(starter.name);
                      return (
                        <button
                          key={starter.name}
                          type="button"
                          onClick={() => handleAddStarterProduct(starter)}
                          className={`min-h-[34px] px-3 py-1.5 rounded-[10px] border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] ${
                            alreadyAdded
                              ? 'bg-[#E7F3EE] border-[#1E6B52]/25 text-[#1E6B52]'
                              : 'bg-[#FFFFFF] border-[#1F1714]/[0.12] hover:bg-[#F5F0E8] text-[#1F1714]'
                          }`}
                        >
                          {alreadyAdded ? (
                            <Check size={13} weight="bold" aria-hidden="true" />
                          ) : (
                            <Plus size={13} weight="bold" aria-hidden="true" />
                          )}
                          <span>
                            {starter.name} · R$ {starter.priceText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom quick product form */}
                <form
                  onSubmit={handleAddCustomProduct}
                  className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.09] confeita-card-surface p-3.5 space-y-3"
                >
                  <p className="text-xs font-semibold text-[#1F1714]">
                    Ou cadastre um doce seu
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="sm:col-span-2">
                      <label htmlFor="pitanga-onb-prod-name" className="sr-only">
                        Nome do doce
                      </label>
                      <input
                        id="pitanga-onb-prod-name"
                        type="text"
                        value={prodName}
                        onChange={(e) => setProdName(e.target.value)}
                        placeholder="Ex.: Torta de Pistache"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-xs text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                      />
                    </div>
                    <div>
                      <label htmlFor="pitanga-onb-prod-price" className="sr-only">
                        Preço em reais
                      </label>
                      <input
                        id="pitanga-onb-prod-price"
                        type="text"
                        inputMode="decimal"
                        value={prodPrice}
                        onChange={(e) => setProdPrice(e.target.value)}
                        placeholder="R$ 150,00"
                        className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-xs tabular-nums text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                      />
                    </div>
                  </div>
                  <input
                    aria-label="Descrição rápida do doce"
                    type="text"
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Descrição curta (ex.: ganache artesanal com frutas frescas)"
                    className="w-full min-h-[40px] px-3 rounded-[10px] bg-[#FEFCF9] border border-[#1F1714]/[0.14] text-xs text-[#1F1714] placeholder:text-[#887B73] focus:outline-none focus:ring-2 focus:ring-[#C92A4F] focus:border-transparent"
                  />
                  {prodError && (
                    <p role="alert" className="text-xs font-semibold text-[#B91C1C]">
                      {prodError}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="w-full min-h-[38px] px-3 rounded-[10px] bg-[#F5F0E8] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                  >
                    <Plus size={14} weight="bold" aria-hidden="true" />
                    <span>Adicionar ao cardápio</span>
                  </button>
                </form>

                {/* Current active catalog count */}
                <div className="rounded-[14px] bg-[#F5F0E8]/70 border border-[#1F1714]/[0.08] px-3.5 py-2.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#5C504A]">No seu cardápio agora:</span>
                  <span className="font-semibold text-[#1F1714] tabular-nums">
                    {products.length} {products.length === 1 ? 'item' : 'itens'}
                    {products[0] ? ` · a partir de ${formatBRL(products[0].basePriceCents)}` : ''}
                  </span>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <div className="rounded-[14px] rounded-bl-sm bg-[#FFFFFF] border border-[#1F1714]/[0.09] px-3.5 py-3 text-[13px] leading-relaxed text-[#1F1714]">
                  <strong className="font-semibold">Sua vitrine está no ar.</strong>{' '}
                  Agora é só colar esse link na bio do Instagram e deixar as encomendas
                  chegarem organizadas no seu painel.
                </div>

                <div className="rounded-[14px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-4 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E6B52]">
                      <Sparkle size={14} weight="fill" aria-hidden="true" />
                      <span>Pronta para a bio</span>
                    </span>
                    <span className="text-xs font-medium text-[#887B73] tabular-nums">
                      {dailyLimit} vagas/dia · {depositPercent}% Pix
                    </span>
                  </div>

                  <div className="rounded-[10px] bg-[#F5F0E8] border border-[#1F1714]/[0.08] px-3.5 py-2.5">
                    <p
                      data-testid="onboarding-live-url"
                      className="text-xs font-semibold text-[#1F1714] truncate"
                    >
                      {displayUrl}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyStorefrontLink()}
                    className="w-full min-h-[46px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                  >
                    {copiedLink ? (
                      <>
                        <Check size={16} weight="bold" aria-hidden="true" />
                        <span>Link copiado para a bio</span>
                      </>
                    ) : (
                      <>
                        <Copy size={16} weight="bold" aria-hidden="true" />
                        <span>Copiar link para a bio</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onFinish();
                      navigate(`/p/${previewSlug}`);
                    }}
                    className="w-full min-h-[42px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer"
                  >
                    <span>Ver minha vitrine agora</span>
                    <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer Navigation */}
      <div className="px-4 py-3 border-t border-[#1F1714]/[0.09] bg-[#FEFCF9] flex items-center justify-between gap-2 shrink-0">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => goToStep((step - 1) as 1 | 2 | 3 | 4)}
            className="min-h-[42px] px-3.5 rounded-[10px] border border-[#1F1714]/[0.12] bg-[#FFFFFF] hover:bg-[#F5F0E8] text-xs font-semibold text-[#1F1714] inline-flex items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
          >
            <ArrowLeft size={14} weight="bold" aria-hidden="true" />
            <span>Voltar</span>
          </button>
        ) : (
          <span className="text-xs font-medium text-[#887B73]">Leva menos de 1 min</span>
        )}

        {step === 1 && (
          <button
            type="button"
            onClick={handleSaveStep1}
            className="min-h-[42px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
          >
            <span>Continuar</span>
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </button>
        )}

        {step === 2 && (
          <button
            type="button"
            onClick={handleSaveStep2}
            className="min-h-[42px] px-4 rounded-[10px] bg-[#1F1714] hover:bg-[#332722] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
          >
            <span>Próximo passo</span>
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </button>
        )}

        {step === 3 && (
          <button
            type="button"
            onClick={() => goToStep(4)}
            className="min-h-[42px] px-4 rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
          >
            <span>Colocar vitrine no ar</span>
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </button>
        )}

        {step === 4 && (
          <button
            type="button"
            onClick={onFinish}
            className="min-h-[42px] px-4 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EAE1D5] text-[#1F1714] text-xs font-semibold cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98]"
          >
            Ir para Hoje na cozinha
          </button>
        )}
      </div>
    </div>
  );
}
