import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  MagicWand,
  Moon,
  PaperPlaneRight,
  X,
} from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { Drawer } from 'vaul';
import {
  PitangaErrorBoundary,
  PitangaSvgFallback,
} from './PitangaErrorBoundary';
import { PitangaOnboardingFlow } from './PitangaOnboardingFlow';
import { PitangaPanelToolCard } from './PitangaPanelTools';
import { usePitanga } from './PitangaProvider';

// Lazy-loaded 3D mascot so First Contentful Paint is never blocked
const LazyPitanga3D = lazy(() =>
  import('./Pitanga3D').then((m) => ({ default: m.Pitanga3D }))
);

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 768px)').matches
      : true
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsDesktop(e.matches);
    setIsDesktop(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
}

function PitangaFallbackCircle({
  size,
  collarColor = '#E24A24',
  state = 'idle',
}: {
  size: number;
  collarColor?: string;
  state?: 'idle' | 'curious' | 'thinking' | 'celebrating' | 'alert' | 'sleeping';
}) {
  return (
    <div
      style={{ width: size, height: size }}
      aria-hidden="true"
      className="flex items-center justify-center"
    >
      <PitangaSvgFallback
        size={Math.round(size * 0.92)}
        collarColor={collarColor}
        state={state}
      />
    </div>
  );
}

interface PitangaPanelContentProps {
  showCompactAvatar?: boolean;
}

function PitangaPanelContent({
  showCompactAvatar = false,
}: PitangaPanelContentProps) {
  const {
    state,
    collarColor,
    routeRole,
    mode,
    messages,
    quickChips,
    isThinking,
    sendMessage,
    triggerChip,
    startOnboarding,
    completeOnboarding,
    exitOnboardingToChat,
    minimizeToSleep,
    closeChat,
    pulseEmotion,
    appendPitangaNote,
  } = usePitanga();

  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (mode === 'chat') {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, isThinking, mode]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.trim() || isThinking) return;
    sendMessage(draft);
    setDraft('');
  }

  const statusLabel =
    mode === 'onboarding'
      ? 'Montando sua confeitaria'
      : isThinking
        ? 'Pitanga pensando...'
        : state === 'celebrating'
          ? 'Feito com sucesso!'
          : state === 'alert'
            ? 'Atenção no forno hoje'
            : state === 'curious'
              ? 'Acompanhando com você'
              : 'Assistente do ateliê';

  return (
    <div className="flex flex-col max-h-[75vh] min-h-0 justify-start">
      {/* Shared Calm Header */}
      <div className="px-4 py-3 border-b border-[#1F1714]/[0.09] flex items-center justify-between gap-2 shrink-0 bg-[#FEFCF9]">
        <div className="flex items-center gap-2.5 min-w-0">
          {showCompactAvatar && (
            <div className="w-[50px] h-[50px] shrink-0 -my-1 rounded-full bg-[radial-gradient(circle_at_50%_42%,#FAF6F0_0%,#EDE5DA_100%)] border border-[#1F1714]/[0.11] flex items-center justify-center overflow-hidden">
              <PitangaErrorBoundary size={48} collarColor={collarColor} state={state}>
                <Suspense
                  fallback={
                    <PitangaSvgFallback size={44} collarColor={collarColor} state={state} />
                  }
                >
                  <LazyPitanga3D
                    state={state}
                    collarColor={collarColor}
                    size={48}
                  />
                </Suspense>
              </PitangaErrorBoundary>
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-lg font-medium tracking-[-0.02em] text-[#1F1714] leading-tight">
              Pitanga
            </h2>
            <p className="text-xs text-[#61554E] truncate">{statusLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {routeRole === 'panel' && mode === 'chat' && (
            <button
              type="button"
              onClick={startOnboarding}
              title="Configurar ateliê em 4 passos"
              aria-label="Configurar ateliê em 4 passos com o Pitanga"
              className="min-h-[34px] px-2.5 rounded-[10px] bg-[#F5F0E8] hover:bg-[#EAE1D5] text-[11px] font-semibold text-[#1F1714] inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <MagicWand size={13} weight="bold" className="text-[#C92A4F]" aria-hidden="true" />
              <span>Configurar</span>
            </button>
          )}
          <button
            type="button"
            onClick={minimizeToSleep}
            title="Colocar Pitanga para descansar"
            aria-label="Minimizar Pitanga para modo descanso"
            className="min-w-[34px] min-h-[34px] rounded-[10px] text-[#61554E] hover:text-[#1F1714] hover:bg-[#F5F0E8] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <Moon size={16} weight="regular" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={closeChat}
            aria-label="Fechar conversa com o Pitanga"
            className="min-w-[34px] min-h-[34px] rounded-[10px] text-[#61554E] hover:text-[#1F1714] hover:bg-[#F5F0E8] inline-flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Either 4-Step Guided Onboarding OR Operational Agent Chat */}
      {mode === 'onboarding' ? (
        <PitangaOnboardingFlow
          onFinish={completeOnboarding}
          onExitToChat={exitOnboardingToChat}
        />
      ) : (
        <>
          <div className="overflow-y-auto px-4 py-3.5 space-y-2.5 bg-[#FEFCF9] min-h-0">
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div key={msg.id} className="space-y-2">
                  <div
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-line ${
                        isUser
                          ? 'bg-[#1F1714] text-[#FEFCF9] rounded-br-sm'
                          : 'bg-[#FFFFFF] text-[#1F1714] border border-[#1F1714]/[0.09] rounded-bl-sm'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>

                  {msg.tool && (
                    <PitangaPanelToolCard
                      kind={msg.tool}
                      onCelebrate={(next) => pulseEmotion(next)}
                      onCompleteNote={(note) => appendPitangaNote(note)}
                    />
                  )}
                </div>
              );
            })}

            {isThinking && (
              <div className="flex justify-start" role="status" aria-live="polite">
                <div className="rounded-2xl rounded-bl-sm bg-[#F5F0E8] border border-[#1F1714]/[0.08] px-3.5 py-2 text-xs font-medium text-[#61554E]">
                  Pitanga pensando...
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Contextual Quick-Action Chips + Composer */}
          <div className="px-4 pt-3 pb-3.5 border-t border-[#1F1714]/[0.09] bg-[#FEFCF9] space-y-2.5 shrink-0">
            {quickChips.length > 0 && (
              <div
                className="flex flex-wrap gap-1.5"
                aria-label="Ações rápidas do Pitanga"
              >
                {quickChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    disabled={isThinking}
                    onClick={() => triggerChip(chip)}
                    className="min-h-[34px] px-3 py-1.5 rounded-[10px] bg-[#FFFFFF] hover:bg-[#F5F0E8] disabled:opacity-55 border border-[#1F1714]/[0.12] text-xs font-medium text-[#1F1714] transition-colors cursor-pointer text-left"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <label htmlFor="pitanga-chat-input" className="sr-only">
                Escreva para o Pitanga
              </label>
              <input
                id="pitanga-chat-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Pergunte ou peça algo ao Pitanga..."
                disabled={isThinking}
                className="flex-1 min-h-[42px] px-3.5 rounded-[10px] bg-[#FFFFFF] border border-[#1F1714]/[0.14] text-sm text-[#1F1714] placeholder:text-[#8C7E75] focus:outline-none focus:border-[#1F1714] transition-colors"
              />
              <button
                type="submit"
                disabled={!draft.trim() || isThinking}
                aria-label="Enviar mensagem ao Pitanga"
                className="min-w-[42px] min-h-[42px] rounded-[10px] bg-[#C92A4F] hover:bg-[#AD2041] disabled:opacity-45 text-[#FEFCF9] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <PaperPlaneRight size={17} weight="fill" aria-hidden="true" />
              </button>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

export function PitangaDock() {
  const {
    state,
    collarColor,
    isVisible,
    hasBottomNav,
    routeRole,
    isOpen,
    isSleeping,
    pendingCount,
    bubbleVisible,
    bubbleText,
    openChat,
    closeChat,
    wakeUp,
    dismissBubble,
  } = usePitanga();

  const isDesktop = useIsDesktop();
  const [hydrated, setHydrated] = useState(false);
  const [dockHovered, setDockHovered] = useState(false);
  const [landingRevealed, setLandingRevealed] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > 140 : false
  );

  // Defer 3D chunk hydration slightly after initial paint for zero FCP impact
  useEffect(() => {
    const id = window.setTimeout(() => setHydrated(true), 120);
    return () => window.clearTimeout(id);
  }, []);

  // On landing (/), wait until scrollY > 140 so the first mobile fold stays 100% clear
  useEffect(() => {
    if (routeRole !== 'landing') {
      setLandingRevealed(true);
      return;
    }

    const syncScroll = () => {
      if (window.scrollY > 140) {
        setLandingRevealed(true);
      } else if (!isOpen) {
        setLandingRevealed(false);
      }
    };

    syncScroll();
    window.addEventListener('scroll', syncScroll, { passive: true });
    return () => window.removeEventListener('scroll', syncScroll);
  }, [routeRole, isOpen]);

  if (!isVisible) return null;

  const showDockOnRoute = routeRole !== 'landing' || landingRevealed || isOpen;
  if (!showDockOnRoute) return null;

  const dockSize = isDesktop ? 82 : 68;
  const mascotRenderSize = isDesktop ? 76 : 62;
  const bottomOffsetClass = hasBottomNav
    ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5'
    : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] md:bottom-5';

  // Keep max 1 active WebGL canvas on screen at a time
  const showDockCanvas = isDesktop || !isOpen;

  return (
    <>
      {/* Desktop Floating Side Panel — Adaptive compact height (no white void) */}
      <AnimatePresence>
        {isDesktop && isOpen && (
          <motion.aside
            key="pitanga-desktop-panel"
            role="dialog"
            aria-label="Assistente Pitanga"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="fixed right-5 bottom-[120px] z-40 w-[392px] h-auto max-h-[75vh] rounded-2xl bg-[#FEFCF9] border border-[#1F1714]/[0.11] shadow-[0_18px_48px_-20px_rgba(31,23,20,0.22)] overflow-hidden flex flex-col justify-start"
          >
            <PitangaPanelContent />
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile Native Vaul Bottom Sheet — Adaptive compact height */}
      {!isDesktop && (
        <Drawer.Root
          open={isOpen}
          onOpenChange={(open) => {
            if (!open) closeChat();
          }}
        >
          <Drawer.Portal>
            <Drawer.Overlay className="fixed inset-0 z-50 bg-[#1F1714]/45" />
            <Drawer.Content
              aria-describedby="pitanga-drawer-desc"
              className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-lg h-auto max-h-[75dvh] rounded-t-2xl bg-[#FEFCF9] border-t border-[#1F1714]/[0.1] flex flex-col justify-start outline-none overflow-hidden pb-[env(safe-area-inset-bottom)]"
            >
              <div className="pt-2.5 pb-1 flex justify-center shrink-0">
                <span
                  aria-hidden="true"
                  className="w-10 h-1 rounded-full bg-[#1F1714]/15"
                />
              </div>
              <Drawer.Title className="sr-only">Assistente Pitanga</Drawer.Title>
              <Drawer.Description id="pitanga-drawer-desc" className="sr-only">
                Configure seu ateliê ou execute ações rápidas com o assistente Pitanga.
              </Drawer.Description>
              <PitangaPanelContent showCompactAvatar />
            </Drawer.Content>
          </Drawer.Portal>
        </Drawer.Root>
      )}

      {/* Floating Dock + Contextual Bubble */}
      <div
        data-testid="pitanga-dock"
        className={`fixed right-3 sm:right-5 ${bottomOffsetClass} z-40 flex flex-col items-end gap-2 pointer-events-none`}
      >
        <AnimatePresence>
          {bubbleVisible && bubbleText && (
            <motion.div
              key="pitanga-bubble"
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="pointer-events-auto max-w-[252px] sm:max-w-[272px] rounded-2xl rounded-br-[6px] bg-[#FEFCF9] border border-[#1F1714]/[0.11] shadow-[0_10px_28px_-14px_rgba(31,23,20,0.2)] pl-3.5 pr-2 py-2.5 flex items-start gap-2"
            >
              <button
                type="button"
                onClick={openChat}
                className="text-left text-xs font-medium leading-snug text-[#1F1714] line-clamp-2 cursor-pointer hover:text-[#C92A4F] transition-colors"
              >
                {bubbleText}
              </button>
              <button
                type="button"
                onClick={dismissBubble}
                aria-label="Fechar dica do Pitanga"
                className="w-6 h-6 rounded-md text-[#8C7E75] hover:text-[#1F1714] hover:bg-[#F5F0E8] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X size={12} weight="bold" aria-hidden="true" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {showDockCanvas && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-auto relative flex flex-col items-center"
          >
            <button
              type="button"
              onMouseEnter={() => setDockHovered(true)}
              onMouseLeave={() => setDockHovered(false)}
              onClick={() => {
                if (isSleeping) {
                  wakeUp();
                } else if (isOpen) {
                  closeChat();
                } else {
                  openChat();
                }
              }}
              aria-label={
                isOpen
                  ? 'Fechar assistente Pitanga'
                  : isSleeping
                    ? 'Acordar assistente Pitanga'
                    : 'Abrir assistente Pitanga'
              }
              aria-expanded={isOpen}
              className="group relative flex flex-col items-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-2 rounded-full transition-transform active:scale-95"
            >
              {/* Standardized tactile warm-porcelain medallion with subtle studio radial backdrop so ivory wool pops */}
              <span
                style={{ width: dockSize, height: dockSize }}
                className="relative rounded-full bg-[radial-gradient(circle_at_50%_42%,#FAF6F0_0%,#EDE5DA_100%)] border border-[#1F1714]/[0.12] shadow-[0_12px_26px_-10px_rgba(31,23,20,0.24)] flex items-center justify-center transition-colors group-hover:border-[#1F1714]/25"
              >
                {hydrated ? (
                  <PitangaErrorBoundary
                    size={mascotRenderSize}
                    collarColor={collarColor}
                    state={state}
                  >
                    <Suspense
                      fallback={
                        <PitangaSvgFallback
                          size={mascotRenderSize}
                          collarColor={collarColor}
                          state={state}
                        />
                      }
                    >
                      <LazyPitanga3D
                        state={state}
                        collarColor={collarColor}
                        size={mascotRenderSize}
                        hovered={dockHovered}
                        className="pointer-events-none"
                      />
                    </Suspense>
                  </PitangaErrorBoundary>
                ) : (
                  <PitangaFallbackCircle
                    size={mascotRenderSize}
                    collarColor={collarColor}
                    state={state}
                  />
                )}

                {isSleeping && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 right-0 px-1.5 py-0.5 rounded-md bg-[#FEFCF9] border border-[#1F1714]/[0.12] text-[10px] font-semibold text-[#61554E] leading-none"
                  >
                    zzz
                  </span>
                )}

                {!isSleeping && !isOpen && routeRole === 'panel' && pendingCount > 0 && (
                  <span
                    data-testid="pitanga-pending-badge"
                    aria-label={`${pendingCount} pendências aguardando`}
                    className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1.5 rounded-full bg-[#C92A4F] text-[#FEFCF9] border-2 border-[#FEFCF9] text-[10px] font-bold tabular-nums inline-flex items-center justify-center shadow-sm"
                  >
                    {pendingCount}
                  </span>
                )}
              </span>

              {!isOpen && (
                <span
                  data-testid="pitanga-help-badge"
                  className="-mt-2 relative z-10 px-2.5 py-0.5 rounded-full bg-[#FEFCF9] border border-[#1F1714]/[0.12] shadow-[0_4px_12px_-4px_rgba(31,23,20,0.18)] text-[10px] font-semibold tracking-[0.01em] text-[#1F1714] group-hover:border-[#C92A4F]/45 group-hover:text-[#C92A4F] transition-colors leading-tight"
                >
                  {isSleeping ? 'Acordar' : 'Ajuda'}
                </span>
              )}
            </button>
          </motion.div>
        )}
      </div>
    </>
  );
}
