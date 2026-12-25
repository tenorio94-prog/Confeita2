import { useState } from 'react';
import {
  ArrowRight,
  CalendarX as CalendarOff,
  CaretDown as ChevronDown,
  ChatTeardropDots as MessageSquareDashed,
  Check,
  Clock,
  Microphone as Mic,
  Wallet,
  Warning as AlertTriangle,
} from '@phosphor-icons/react';
import { motion, useReducedMotion } from 'motion/react';
import { InteractiveStudio } from '../components/InteractiveStudio';
import { ResilientImage } from '../components/ResilientImage';
import {
  BAKER_STORIES,
  BEFORE_AFTER_ROWS,
  CATALOG_ITEMS,
  FAQ_ENTRIES,
  IMAGES,
  PRICING_TIERS,
} from '../data/confeitaData';
import { useConfeitaStore } from '../store/confeitaStore';
import { formatBRL } from '../utils/confeita';
import { AppLink, useRouter } from '../utils/router';

const PAIN_ICONS = [Clock, Mic, CalendarOff, Wallet];

export function LandingPage() {
  const { profile, updateProfile } = useConfeitaStore();
  const { navigate } = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  function goToSignup(plan: 'gratis' | 'mensal' | 'anual' = 'gratis') {
    navigate(`/cadastro?plano=${plan}`);
  }

  return (
    <div className="min-h-screen bg-[#FEFCF9] text-[#1F1714] selection:bg-[#FBECEF] selection:text-[#C92A4F]">
      {/* A. Navbar Fixa — Leve, Translúcida, 3 Zonas */}
      <header className="sticky top-0 z-40 h-16 bg-[#FEFCF9]/88 backdrop-blur-md border-b border-[#1F1714]/[0.07]">
        <div className="max-w-6xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-6">
          <a
            href="#inicio"
            className="font-display font-semibold text-[1.6rem] tracking-[-0.03em] text-[#1F1714] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-2 rounded-[10px]"
          >
            confeita<span className="text-[#C92A4F]">.</span>
          </a>

          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C504A]"
          >
            <a
              href="#vitrine"
              className="hover:text-[#1F1714] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Vitrine
            </a>
            <a
              href="#simulador"
              className="hover:text-[#1F1714] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Simulador
            </a>
            <a
              href="#planos"
              className="hover:text-[#1F1714] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Planos
            </a>
            <AppLink
              to="/demo"
              className="hover:text-[#1F1714] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Ver painel demo
            </AppLink>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <AppLink
              to="/entrar"
              className="inline-flex items-center min-h-[40px] px-2.5 sm:px-3 text-xs sm:text-sm font-semibold text-[#5C504A] hover:text-[#1F1714] rounded-full transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
            >
              Entrar
            </AppLink>
            <button
              type="button"
              onClick={() => goToSignup('gratis')}
              className="min-h-[40px] sm:min-h-[42px] px-3.5 sm:px-5 py-2 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-xs sm:text-sm font-semibold shadow-[0_4px_14px_rgba(201,42,79,0.22)] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="sm:hidden">Criar conta</span>
              <span className="hidden sm:inline">Criar meu link</span>
            </button>
          </div>
        </div>
      </header>

      <main id="inicio">
        {/* B. Hero — Dobra Inicial Editorial com Prova Viva */}
        <section className="pt-10 pb-16 lg:pt-16 lg:pb-24 bg-[#FEFCF9]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-16 lg:space-y-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center space-y-6 py-2">
                <div>
                  <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-[#F5F0E8] text-[#5C504A] border border-[#1F1714]/[0.08] text-xs font-medium whitespace-nowrap">
                    Cardápio online · Agenda · Pix no WhatsApp
                  </span>
                </div>

                <h1 className="font-display font-display-hero text-[2.65rem] sm:text-[3.5rem] lg:text-[4.15rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]">
                  Do pedido ao bolo, tem um{' '}
                  <em className="italic font-normal text-[#C92A4F]">link</em> no meio.
                </h1>

                <p className="text-base sm:text-[17px] leading-relaxed text-[#5C504A] max-w-[33rem]">
                  A cliente abre o link da sua bio, escolhe sabor, tamanho e data,
                  paga o sinal no Pix — e você recebe a comanda pronta. Só precisa
                  saber de uma coisa: a hora de assar.
                </p>

                <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-6 pt-1">
                  <button
                    type="button"
                    onClick={() => goToSignup('gratis')}
                    className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-sm font-semibold shadow-[0_8px_22px_rgba(201,42,79,0.24)] inline-flex items-center justify-center gap-2.5 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <span>Quero meu link grátis</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/demo')}
                    className="min-h-[44px] inline-flex items-center justify-center sm:justify-start gap-1.5 text-sm font-semibold text-[#1F1714] hover:text-[#C92A4F] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-2 rounded-[10px] cursor-pointer whitespace-nowrap shrink-0 group"
                  >
                    <span>Ver painel demo</span>
                    <ArrowRight
                      className="w-4 h-4 text-[#887B73] group-hover:text-[#C92A4F] group-hover:translate-x-0.5 transition-all"
                      aria-hidden="true"
                    />
                  </button>
                </div>

                <p className="text-xs font-medium leading-relaxed text-[#887B73] tabular-nums">
                  Grátis até 10 encomendas por mês · Sem cartão · O Pix cai inteiro na sua conta
                </p>
              </div>

              {/* Hero Photography + 2 Floating Light-Glass Proof Micro-Cards */}
              <div className="lg:col-span-6">
                <div className="relative h-full min-h-[360px] sm:min-h-[450px] lg:min-h-[520px] rounded-[18px] overflow-hidden border border-[#1F1714]/[0.08] shadow-[0_28px_70px_-24px_rgba(31,23,20,0.22)] bg-[#F5F0E8]">
                  <ResilientImage
                    src={IMAGES.heroStudio}
                    alt="Confeiteira brasileira sorrindo em cozinha iluminada colocando morangos frescos em um bolo alto de chantininho com macarons"
                    fallbackTitle="Confeita"
                    className="w-full h-full object-cover object-center"
                  />

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1F1714]/20 via-transparent to-[#1F1714]/10"
                  />

                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.35, ease: [0.16, 1, 0.3, 1] }
                    }
                    className="absolute top-3.5 left-3.5 sm:top-5 sm:left-5 max-w-[calc(100%-1.75rem)] rounded-[14px] bg-[#FFFFFF]/92 backdrop-blur-md shadow-xl border border-white/60 px-3.5 py-2.5 flex items-center gap-2.5"
                  >
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full bg-[#B45309] shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#1F1714] tabular-nums whitespace-nowrap">
                        Sábado · 4/4 vagas
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold whitespace-nowrap shrink-0">
                      Agenda travada
                    </span>
                  </motion.div>

                  <motion.div
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0 }
                        : { duration: 0.35, delay: 0.08, ease: [0.16, 1, 0.3, 1] }
                    }
                    className="absolute bottom-3.5 right-3.5 sm:bottom-5 sm:right-5 max-w-[calc(100%-1.75rem)] rounded-[14px] bg-[#FFFFFF]/92 backdrop-blur-md shadow-xl border border-white/60 px-3.5 py-3 space-y-1.5"
                  >
                    <p className="text-xs font-semibold text-[#1F1714] whitespace-nowrap">
                      Nova encomenda · Bolo Ninho
                    </p>
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold tabular-nums whitespace-nowrap">
                        <Check className="w-3 h-3" weight="bold" aria-hidden="true" />
                        Pix 50% confirmado
                      </span>
                      <span className="text-xs font-bold text-[#1F1714] tabular-nums whitespace-nowrap">
                        R$ 82,50
                      </span>
                    </div>
                  </motion.div>
                </div>
              </div>
            </div>

            {/* C. Vitrine / Galeria de Doces */}
            <div id="vitrine" className="pt-12 border-t border-[#1F1714]/[0.09] space-y-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <p className="text-xs font-semibold text-[#887B73]">
                    Seu cardápio na bio
                  </p>
                  <h2 className="font-display text-2xl sm:text-[2.15rem] font-medium tracking-[-0.025em] leading-[1.1] text-[#1F1714]">
                    Sua vitrine agora fica aberta{' '}
                    <em className="italic font-normal text-[#C92A4F]">vinte e quatro horas</em>.
                  </h2>
                  <p className="text-sm sm:text-[15px] leading-relaxed text-[#5C504A]">
                    Cardápio com suas fotos, seus sabores e o seu preço — organizado
                    pela categoria que você decide. Nada de print de planilha nem
                    tabela esquecida no story.
                  </p>
                </div>
                <AppLink
                  to={`/p/${profile.slug}`}
                  className="min-h-[40px] inline-flex items-center gap-1.5 text-sm font-semibold text-[#1F1714] hover:text-[#C92A4F] transition-colors whitespace-nowrap shrink-0 group"
                >
                  <span>Ver uma vitrine de exemplo</span>
                  <ArrowRight
                    className="w-4 h-4 text-[#887B73] group-hover:text-[#C92A4F] group-hover:translate-x-0.5 transition-all"
                    aria-hidden="true"
                  />
                </AppLink>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-7">
                {CATALOG_ITEMS.map((item) => (
                  <article key={item.id} className="group space-y-3.5">
                    <div className="relative aspect-[4/3] rounded-[18px] overflow-hidden border border-[#1F1714]/[0.09] bg-[#F5F0E8]">
                      <ResilientImage
                        src={item.image}
                        alt={item.alt}
                        fallbackTitle={item.name}
                        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
                      />
                      <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-[#FFFFFF]/92 backdrop-blur-sm border border-[#1F1714]/[0.08] text-xs font-medium text-[#5C504A]">
                        {item.category}
                      </span>
                    </div>
                    <div className="space-y-1 px-0.5">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-display text-[1.1rem] font-semibold tracking-[-0.015em] text-[#1F1714] leading-snug">
                          {item.name}
                        </h3>
                        <span className="text-sm font-bold text-[#1F1714] tabular-nums whitespace-nowrap shrink-0">
                          {formatBRL(item.basePriceCents)}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#5C504A] line-clamp-2">
                        {item.subtitle}
                      </p>
                      {item.highlight && (
                        <p className="text-xs font-medium text-[#887B73] pt-0.5">
                          {item.highlight}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* D. Simulador Interativo */}
        <InteractiveStudio
          atelierName={profile.atelierName}
          onAtelierNameChange={(next) => updateProfile({ atelierName: next })}
          onOpenAccount={goToSignup}
        />

        {/* E. Do jeito antigo vs Com o Confeita */}
        <section
          id="antes-depois"
          aria-labelledby="antes-depois-heading"
          className="py-20 lg:py-28 bg-[#FEFCF9]"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="max-w-2xl space-y-3.5">
              <p className="text-xs font-semibold text-[#887B73]">
                Rotina real de quem trabalha sob encomenda
              </p>
              <h2
                id="antes-depois-heading"
                className="font-display text-3xl sm:text-[2.65rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]"
              >
                Sábado, dez da noite.{' '}
                <em className="italic font-normal text-[#C92A4F]">Seu telefone toca</em>.
              </h2>
              <p className="text-base leading-relaxed text-[#5C504A]">
                Sem o Confeita, é alguém perguntando quanto custa um bolo de Ninho
                de 2 kg, se dá pra retirar no domingo e qual é o Pix. Com o Confeita,
                é a notificação de uma encomenda nova com tudo escolhido — e a chave Pix
                que você cadastrou.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-7 lg:gap-8 items-stretch">
              <div className="rounded-[18px] bg-[#F5F0E8] border border-[#1F1714]/[0.09] p-6 sm:p-8 flex flex-col justify-between gap-7">
                <div className="space-y-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#887B73]">
                        No improviso do WhatsApp
                      </p>
                      <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#1F1714] mt-0.5">
                        Do jeito antigo
                      </h3>
                    </div>
                    <MessageSquareDashed
                      className="w-5 h-5 text-[#887B73] shrink-0"
                      aria-hidden="true"
                    />
                  </div>

                  <div
                    aria-label="Exemplo de mensagens desorganizadas no WhatsApp"
                    className="rounded-[14px] bg-[#FEFCF9]/80 border border-[#1F1714]/[0.08] p-4 space-y-2.5"
                  >
                    <div className="max-w-[88%] rounded-[14px] rounded-tl-sm bg-[#FFFFFF] border border-[#1F1714]/[0.08] px-3.5 py-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs text-[#887B73] tabular-nums">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#5C504A]">
                          <Mic className="w-3 h-3 text-[#B45309]" aria-hidden="true" />
                          <span>Áudio · 1:42</span>
                        </span>
                        <span>23:14</span>
                      </div>
                      <div className="flex items-center gap-1 h-3" aria-hidden="true">
                        {[38, 72, 54, 95, 42, 84, 65, 92, 48, 76, 35, 68, 86, 52, 40, 62].map(
                          (h, i) => (
                            <span
                              key={i}
                              style={{ height: `${h}%` }}
                              className="flex-1 rounded-full bg-[#1F1714]/20"
                            />
                          )
                        )}
                      </div>
                    </div>

                    <div className="max-w-[92%] rounded-[14px] rounded-tl-sm bg-[#FFFFFF] border border-[#1F1714]/[0.08] px-3.5 py-2.5">
                      <p className="text-xs text-[#1F1714] leading-relaxed">
                        “Esqueci de avisar que tenho alergia a nozes, dá tempo de
                        trocar o recheio? Qual o Pix mesmo?”
                      </p>
                      <p className="text-xs font-medium text-[#887B73] text-right tabular-nums mt-1">
                        23:16
                      </p>
                    </div>
                  </div>

                  <ul className="space-y-4">
                    {BEFORE_AFTER_ROWS.map((row, idx) => {
                      const Icon = PAIN_ICONS[idx] ?? Clock;
                      return (
                        <li
                          key={row.before}
                          className="flex items-start gap-3 text-sm sm:text-[15px] leading-relaxed text-[#5C504A]"
                        >
                          <Icon
                            aria-hidden="true"
                            className="w-4 h-4 text-[#887B73] shrink-0 mt-1"
                          />
                          <span>{row.before}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.12] confeita-card-surface p-6 sm:p-8 flex flex-col justify-between gap-7">
                <div className="space-y-6">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#C92A4F]">
                        Link na bio
                      </p>
                      <h3 className="font-display text-2xl font-semibold tracking-[-0.02em] text-[#1F1714] mt-0.5">
                        Com o Confeita
                      </h3>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold whitespace-nowrap shrink-0">
                      Comanda fechada
                    </span>
                  </div>

                  <div
                    aria-label="Exemplo de comanda organizada no Confeita"
                    className="rounded-[14px] bg-[#F6F1E9] border border-[#1F1714]/[0.09] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs text-[#5C504A] tabular-nums">
                        <span className="font-bold text-[#1F1714]">Camila Ferreira</span> · Sáb
                        às 15:00 · Retirada
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold tabular-nums">
                        <Check className="w-3 h-3" weight="bold" aria-hidden="true" />
                        50% Pix pago
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between gap-3">
                      <p className="font-display text-base font-semibold text-[#1F1714]">
                        Bolo Ninho com Morango · 2 kg
                      </p>
                      <span className="text-xs font-bold text-[#1F1714] tabular-nums shrink-0">
                        R$ 210,00
                      </span>
                    </div>

                    <div className="px-3 py-1.5 rounded-[10px] bg-[#FEE2E2] text-[#B91C1C] text-xs font-semibold flex items-center gap-2">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Alerta de alergia · Nozes</span>
                    </div>
                  </div>

                  <ul className="space-y-4">
                    {BEFORE_AFTER_ROWS.map((row) => (
                      <li
                        key={row.after}
                        className="flex items-start gap-3 text-sm sm:text-[15px] leading-relaxed text-[#1F1714] font-medium"
                      >
                        <span className="w-5 h-5 rounded-full bg-[#E7F3EE] text-[#1E6B52] flex items-center justify-center shrink-0 mt-0.5">
                          <Check
                            aria-hidden="true"
                            className="w-3 h-3"
                            weight="bold"
                          />
                        </span>
                        <span>{row.after}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => goToSignup('gratis')}
                className="min-h-[48px] px-7 py-3 rounded-full bg-[#1F1714] hover:bg-[#352924] text-[#FEFCF9] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
              >
                <span>Quero meu link grátis</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Editorial Baker Stories Strip */}
        <section
          aria-labelledby="historias-heading"
          className="py-20 lg:py-24 bg-[#F5F0E8] confeita-paper-grain border-y border-[#1F1714]/[0.09]"
        >
          <div className="relative z-10 max-w-6xl mx-auto px-5 sm:px-8 space-y-12">
            <div className="max-w-2xl space-y-3">
              <p className="text-xs font-semibold text-[#887B73]">
                Quem usa na cozinha de verdade
              </p>
              <h2
                id="historias-heading"
                className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]"
              >
                Quem já tirou o{' '}
                <em className="italic font-normal text-[#C92A4F]">caderninho</em> da bancada.
              </h2>
              <p className="text-base text-[#5C504A]">
                As encomendas chegam fechadas enquanto você decora.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {BAKER_STORIES.map((story) => (
                <figure
                  key={story.name}
                  className="bg-[#FFFFFF] rounded-[18px] border border-[#1F1714]/[0.09] confeita-card-surface p-6 sm:p-7 flex flex-col justify-between gap-6"
                >
                  <div className="space-y-4">
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#E7F3EE] text-[#1E6B52] text-xs font-semibold tabular-nums">
                      {story.outcome}
                    </span>
                    <blockquote className="text-sm sm:text-[15px] leading-relaxed text-[#1F1714]">
                      “{story.quote}”
                    </blockquote>
                  </div>
                  <figcaption className="pt-4 border-t border-[#1F1714]/[0.08]">
                    <p className="font-display text-base font-semibold text-[#1F1714]">
                      {story.name}
                    </p>
                    <p className="text-xs font-medium text-[#887B73] mt-0.5">
                      {story.atelier}, {story.city}
                    </p>
                  </figcaption>
                </figure>
              ))}
            </div>

            <p className="text-xs font-medium text-[#887B73]">
              Relatos das primeiras confeiteiras no Confeita. Valores aproximados.*
            </p>
          </div>
        </section>

        {/* Editorial Pricing */}
        <section
          id="planos"
          aria-labelledby="planos-heading"
          className="py-20 lg:py-28 bg-[#FEFCF9]"
        >
          <div className="max-w-6xl mx-auto px-5 sm:px-8 space-y-14">
            <div className="max-w-2xl space-y-3.5">
              <p className="text-xs font-semibold text-[#887B73]">
                Zero taxa sobre suas vendas
              </p>
              <h2
                id="planos-heading"
                className="font-display text-3xl sm:text-[2.65rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]"
              >
                Começa de graça. Quando o calendário pesar,{' '}
                <em className="italic font-normal text-[#C92A4F]">você decide</em>.
              </h2>
              <p className="text-base text-[#5C504A]">
                Sem fidelidade, sem pegadinha na fatura. Se parar de usar, continua
                dona dos seus dados.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
              {PRICING_TIERS.map((tier) => {
                const isFeatured = Boolean(tier.featured);
                return (
                  <article
                    key={tier.id}
                    className={`rounded-[18px] p-7 sm:p-8 flex flex-col justify-between gap-8 border ${
                      isFeatured
                        ? 'bg-[#1F1714] text-[#FEFCF9] border-[#1F1714] shadow-[0_24px_60px_-24px_rgba(31,23,20,0.35)]'
                        : 'bg-[#FFFFFF] text-[#1F1714] border-[#1F1714]/[0.09] confeita-card-surface'
                    }`}
                  >
                    <div className="space-y-6">
                      <div className="space-y-1.5">
                        <p
                          className={`text-xs font-semibold ${
                            isFeatured ? 'text-[#F6C8D2]' : 'text-[#C92A4F]'
                          }`}
                        >
                          {tier.kicker}
                        </p>
                        <h3 className="font-display text-2xl font-semibold tracking-[-0.02em]">
                          {tier.name}
                        </h3>
                      </div>

                      <div className="space-y-1 tabular-nums">
                        <div className="flex items-baseline gap-2">
                          <span className="font-display text-4xl font-semibold tracking-[-0.03em]">
                            {tier.price}
                          </span>
                          <span
                            className={`text-sm ${
                              isFeatured ? 'text-[#FEFCF9]/75' : 'text-[#887B73]'
                            }`}
                          >
                            {tier.period}
                          </span>
                          {tier.originalPrice && (
                            <span className="text-sm line-through text-[#FEFCF9]/45 ml-1">
                              {tier.originalPrice}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-xs font-medium ${
                            isFeatured ? 'text-[#FEFCF9]/75' : 'text-[#887B73]'
                          }`}
                        >
                          {tier.billingNote}
                        </p>
                      </div>

                      <p
                        className={`text-sm leading-relaxed ${
                          isFeatured ? 'text-[#FEFCF9]/85' : 'text-[#5C504A]'
                        }`}
                      >
                        {tier.summary}
                      </p>

                      <ul
                        className={`space-y-3 pt-5 border-t text-sm ${
                          isFeatured
                            ? 'border-[#FEFCF9]/15 text-[#FEFCF9]/95'
                            : 'border-[#1F1714]/[0.08] text-[#1F1714]'
                        }`}
                      >
                        {tier.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2.5">
                            <Check
                              aria-hidden="true"
                              weight="bold"
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                isFeatured ? 'text-[#E7F3EE]' : 'text-[#1E6B52]'
                              }`}
                            />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => goToSignup(tier.id)}
                      className={`w-full min-h-[48px] px-5 py-3 rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                        isFeatured
                          ? 'bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] shadow-[0_6px_18px_rgba(201,42,79,0.3)]'
                          : 'bg-[#F5F0E8] hover:bg-[#1F1714] text-[#1F1714] hover:text-[#FEFCF9]'
                      }`}
                    >
                      {tier.ctaLabel}
                    </button>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          aria-labelledby="faq-heading"
          className="py-16 lg:py-24 bg-[#F5F0E8] confeita-paper-grain border-t border-[#1F1714]/[0.09]"
        >
          <div className="relative z-10 max-w-4xl mx-auto px-5 sm:px-8 space-y-10">
            <div className="space-y-2.5">
              <h2
                id="faq-heading"
                className="font-display text-3xl sm:text-[2.4rem] font-medium tracking-[-0.025em] leading-[1.1] text-[#1F1714]"
              >
                Dúvidas que as confeiteiras mandam no{' '}
                <em className="italic font-normal text-[#C92A4F]">direct</em>.
              </h2>
            </div>

            <div className="divide-y divide-[#1F1714]/[0.12] border-y border-[#1F1714]/[0.12]">
              {FAQ_ENTRIES.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                const paragraphs = faq.answer.split('\n\n');
                return (
                  <div key={faq.question}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full min-h-[58px] py-5 flex items-center justify-between gap-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 rounded-[10px] cursor-pointer group"
                    >
                      <span className="font-display text-lg sm:text-xl font-medium tracking-[-0.015em] text-[#1F1714] group-hover:text-[#C92A4F] transition-colors">
                        {faq.question}
                      </span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`w-5 h-5 text-[#5C504A] shrink-0 transition-transform duration-200 ${
                          isOpen ? 'rotate-180 text-[#C92A4F]' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="pb-6 pr-8 space-y-2 text-sm sm:text-base leading-relaxed text-[#5C504A]">
                        {paragraphs.map((paragraph, pIdx) => (
                          <p
                            key={pIdx}
                            className={pIdx === 0 ? 'font-semibold text-[#1F1714]' : undefined}
                          >
                            {paragraph}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA */}
        <section className="py-16 lg:py-24 bg-[#FEFCF9]">
          <div className="max-w-6xl mx-auto px-5 sm:px-8">
            <div className="rounded-[18px] bg-[#FFFFFF] border border-[#1F1714]/[0.1] confeita-card-surface p-8 sm:p-12 lg:p-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="space-y-4 max-w-2xl">
                <h2 className="font-display text-3xl sm:text-[2.5rem] font-medium tracking-[-0.025em] leading-[1.08] text-[#1F1714]">
                  Próxima encomenda pode cair antes de você terminar esse{' '}
                  <em className="italic font-normal text-[#C92A4F]">café</em>.
                </h2>
                <p className="text-base text-[#5C504A]">
                  Link na bio em dois minutos, até 10 encomendas por mês sem pagar
                  nada, com o Pix caindo direto na sua chave.
                </p>
                <p className="text-xs font-medium text-[#887B73]">
                  Sem cartão · Dados seus, exportáveis em JSON quando quiser.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => goToSignup('gratis')}
                  className="w-full sm:w-auto min-h-[50px] px-7 py-3 rounded-full bg-[#C92A4F] hover:bg-[#AD2041] text-[#FEFCF9] text-sm font-semibold shadow-[0_8px_22px_rgba(201,42,79,0.24)] inline-flex items-center justify-center gap-2 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1 active:scale-[0.98] cursor-pointer whitespace-nowrap"
                >
                  <span>Quero meu link grátis</span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Editorial Warm Footer */}
      <footer className="pt-10 pb-24 lg:pb-24 border-t border-[#1F1714]/[0.09] bg-[#FEFCF9]">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <a
              href="#inicio"
              className="font-display font-semibold text-xl tracking-[-0.03em] text-[#1F1714]"
            >
              confeita<span className="text-[#C92A4F]">.</span>
            </a>
            <p className="text-xs font-medium text-[#887B73]">
              © 2026 Confeita · Cardápio online e agenda para confeiteiras artesanais.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#5C504A]">
            <AppLink
              to="/demo"
              className="hover:text-[#1F1714] transition-colors whitespace-nowrap"
            >
              Painel demo
            </AppLink>
            <AppLink
              to={`/p/${profile.slug}`}
              className="hover:text-[#1F1714] transition-colors whitespace-nowrap"
            >
              Vitrine de exemplo
            </AppLink>
            <AppLink
              to="/meu-pedido/CF-1042"
              className="hover:text-[#1F1714] transition-colors whitespace-nowrap"
            >
              Acompanhar encomenda
            </AppLink>
            <AppLink
              to="/termos"
              className="hover:text-[#1F1714] transition-colors whitespace-nowrap"
            >
              Termos
            </AppLink>
            <AppLink
              to="/privacidade"
              className="hover:text-[#1F1714] transition-colors whitespace-nowrap"
            >
              Privacidade
            </AppLink>
          </div>
        </div>
      </footer>
    </div>
  );
}
