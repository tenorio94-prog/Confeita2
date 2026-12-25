import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import {
  ArrowDown,
  CaretDown,
  CaretUp,
  MagicWand,
  PaperPlaneRight,
} from '@phosphor-icons/react';
import NumberFlow from '@number-flow/react';
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from 'motion/react';
import {
  PITANGA_CHIP_SPRING,
  PITANGA_MESSAGE_SPRING,
  PITANGA_SHELL_SPRING,
  shouldStickToBottom,
} from '../../utils/pitangaUi';
import { PitangaHybridAvatar } from './PitangaHybridAvatar';
import { PitangaMicroCard } from './PitangaMicroCard';
import { PitangaOnboardingFlow } from './PitangaOnboardingFlow';
import { PitangaPanelToolCard } from './PitangaPanelTools';
import { PitangaPresenceAvatar } from './PitangaPresenceAvatar';
import { usePitanga } from './PitangaProvider';
import { PitangaStreamingText } from './PitangaStreamingText';

function PitangaExpandedSurface() {
  const {
    state,
    presencePhase,
    collarColor,
    routeRole,
    mode,
    messages,
    quickChips,
    isThinking,
    isStreaming,
    streamingMessageId,
    sendMessage,
    triggerChip,
    executeMicroCard,
    finishStreamingMessage,
    startOnboarding,
    completeOnboarding,
    exitOnboardingToChat,
    closeChat,
    pulseEmotion,
    appendPitangaNote,
  } = usePitanga();

  const prefersReducedMotion = useReducedMotion();
  const [draft, setDraft] = useState('');
  const [headerHovered, setHeaderHovered] = useState(false);
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);

  const feedRef = useRef<HTMLDivElement>(null);
  const feedContentRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const pinnedToBottomRef = useRef(true);
  const lastScrollTopRef = useRef(0);
  const programmaticScrollRef = useRef(false);
  const scrollCleanupRef = useRef<(() => void) | null>(null);

  const isBusy = isThinking || isStreaming;
  const shellTransition = prefersReducedMotion
    ? { duration: 0 }
    : PITANGA_SHELL_SPRING;
  const messageTransition = prefersReducedMotion
    ? { duration: 0 }
    : PITANGA_MESSAGE_SPRING;
  const chipTransition = prefersReducedMotion
    ? { duration: 0 }
    : PITANGA_CHIP_SPRING;

  const scrollFeedToBottom = useCallback((behavior: ScrollBehavior = 'auto') => {
    const el = feedRef.current;
    if (!el) return;

    scrollCleanupRef.current?.();
    scrollCleanupRef.current = null;

    programmaticScrollRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior });
    lastScrollTopRef.current = Math.max(0, el.scrollHeight - el.clientHeight);

    if (behavior === 'smooth') {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        programmaticScrollRef.current = false;
        el.removeEventListener('scrollend', finish);
        window.clearTimeout(fallbackTimer);
        scrollCleanupRef.current = null;
      };
      el.addEventListener('scrollend', finish, { once: true });
      const fallbackTimer = window.setTimeout(finish, 160);
      scrollCleanupRef.current = finish;
    } else {
      const rafId = window.requestAnimationFrame(() => {
        programmaticScrollRef.current = false;
        scrollCleanupRef.current = null;
      });
      scrollCleanupRef.current = () => {
        window.cancelAnimationFrame(rafId);
        programmaticScrollRef.current = false;
      };
    }
  }, []);

  useEffect(() => {
    return () => {
      scrollCleanupRef.current?.();
    };
  }, []);

  const syncStickToBottom = useCallback(
    (behavior: ScrollBehavior = 'auto') => {
      if (!pinnedToBottomRef.current) return;
      scrollFeedToBottom(behavior);
    },
    [scrollFeedToBottom]
  );

  // Observe content height growth (streaming chunks, micro-cards, tool cards)
  // using instant auto scroll so it never collides with smooth animations
  useEffect(() => {
    const contentEl = feedContentRef.current;
    if (!contentEl || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      if (pinnedToBottomRef.current) {
        scrollFeedToBottom('auto');
      }
    });
    ro.observe(contentEl);
    return () => ro.disconnect();
  }, [mode, scrollFeedToBottom]);

  const handleFeedScroll = useCallback(() => {
    const el = feedRef.current;
    if (!el) return;
    const currentTop = el.scrollTop;
    const scrolledUp = currentTop < lastScrollTopRef.current - 4;
    lastScrollTopRef.current = currentTop;

    if (programmaticScrollRef.current) return;

    const atBottom = shouldStickToBottom({
      scrollTop: currentTop,
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      thresholdPx: 48,
    });

    if (atBottom) {
      pinnedToBottomRef.current = true;
      setShowJumpToBottom(false);
    } else if (scrolledUp) {
      pinnedToBottomRef.current = false;
      setShowJumpToBottom(true);
    }
  }, []);

  const handleJumpToBottom = useCallback(() => {
    pinnedToBottomRef.current = true;
    setShowJumpToBottom(false);
    scrollFeedToBottom('smooth');
  }, [scrollFeedToBottom]);

  // Smooth scroll on explicit user submission; instant auto scroll on assistant updates
  useEffect(() => {
    if (mode !== 'chat') return;
    const lastMessage = messages[messages.length - 1];
    const behavior: ScrollBehavior =
      lastMessage?.sender === 'user' ? 'smooth' : 'auto';
    const raf = window.requestAnimationFrame(() => {
      syncStickToBottom(behavior);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [messages.length, isThinking, mode, syncStickToBottom, messages]);

  // Focus composer gently when expanded on desktop
  useEffect(() => {
    if (mode !== 'chat') return;
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      const id = window.setTimeout(() => {
        inputRef.current?.focus({ preventScroll: true });
      }, 180);
      return () => window.clearTimeout(id);
    }
  }, [mode]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft.trim() || isBusy) return;
    pinnedToBottomRef.current = true;
    setShowJumpToBottom(false);
    sendMessage(draft);
    setDraft('');
  }

  const subtitle =
    mode === 'onboarding'
      ? 'Montando sua confeitaria'
      : presencePhase === 'thinking'
        ? 'Pensando...'
        : presencePhase === 'responding'
          ? 'Respondendo...'
          : routeRole === 'panel'
            ? 'Assistente do ateliê'
            : 'Assistente do Confeita';

  return (
    <motion.div
      key="pitanga-expanded"
      initial={
        prefersReducedMotion
          ? false
          : { opacity: 0, filter: 'blur(4px)', y: 4 }
      }
      animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
      exit={
        prefersReducedMotion
          ? undefined
          : { opacity: 0, transition: { duration: 0.14, ease: [0.16, 1, 0.3, 1] } }
      }
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className="flex flex-col h-full max-h-[min(74dvh,560px)] min-h-0"
    >
      {/* Translucent, featherlight header with shared layoutId morph & desktop hybrid 3D avatar */}
      <div
        onMouseEnter={() => setHeaderHovered(true)}
        onMouseLeave={() => setHeaderHovered(false)}
        className="px-4 py-2.5 border-b border-[#1F1714]/[0.07] flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <motion.div
            layoutId="pitanga-avatar"
            transition={shellTransition}
            className="shrink-0"
          >
            <PitangaHybridAvatar
              phase={presencePhase}
              expression={state}
              collarColor={collarColor}
              size={mode === 'onboarding' ? 54 : 48}
              hovered={headerHovered}
            />
          </motion.div>
          <div className="min-w-0">
            <motion.h2
              layout="position"
              layoutId="pitanga-title"
              transition={shellTransition}
              className="font-display text-[17px] font-medium tracking-[-0.02em] text-[#1F1714] leading-tight"
            >
              Pitanga
            </motion.h2>
            <p className="text-[11.5px] text-[#5C504A] truncate leading-snug">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {routeRole === 'panel' && mode === 'chat' && (
            <motion.button
              type="button"
              whileTap={
                prefersReducedMotion
                  ? undefined
                  : { scale: 0.96, transition: chipTransition }
              }
              onClick={startOnboarding}
              title="Configurar ateliê em 4 passos"
              aria-label="Configurar ateliê em 4 passos com o Pitanga"
              className="min-h-[34px] px-2.5 rounded-full bg-[#F5F0E8]/85 hover:bg-[#EAE1D5] text-[11px] font-semibold text-[#1F1714] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MagicWand size={13} weight="bold" className="text-[#C92A4F]" aria-hidden="true" />
              <span>Configurar</span>
            </motion.button>
          )}
          <motion.button
            type="button"
            whileTap={
              prefersReducedMotion
                ? undefined
                : { scale: 0.94, transition: chipTransition }
            }
            onClick={closeChat}
            aria-label="Recolher assistente Pitanga"
            className="min-w-[36px] min-h-[36px] rounded-full text-[#5C504A] hover:text-[#1F1714] hover:bg-[#1F1714]/[0.06] inline-flex items-center justify-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F]"
          >
            <CaretDown size={16} weight="bold" aria-hidden="true" />
          </motion.button>
        </div>
      </div>

      {/* Smooth mode transition between Guided 4-Step Onboarding and Chat */}
      <AnimatePresence mode="wait" initial={false}>
        {mode === 'onboarding' ? (
          <motion.div
            key="pitanga-mode-onboarding"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, y: -4, transition: { type: 'tween', duration: 0.14 } }
            }
            transition={messageTransition}
            className="flex flex-col flex-1 min-h-0"
          >
            <PitangaOnboardingFlow
              onFinish={completeOnboarding}
              onExitToChat={exitOnboardingToChat}
            />
          </motion.div>
        ) : (
          <motion.div
            key="pitanga-mode-chat"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, y: -4, transition: { type: 'tween', duration: 0.14 } }
            }
            transition={messageTransition}
            className="relative flex flex-col flex-1 min-h-0"
          >
            {/* Smart stick-to-bottom conversation feed with soft porcelain edge mask */}
            <div
              ref={feedRef}
              onScroll={handleFeedScroll}
              data-testid="pitanga-feed"
              className="pitanga-feed-mask flex-1 overflow-y-auto px-4 py-3.5 min-h-0"
            >
              <div ref={feedContentRef} className="space-y-3">
                {messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  const isCurrentlyStreaming =
                    !isUser && Boolean(msg.stream) && streamingMessageId === msg.id;

                  return (
                    <motion.div
                      key={msg.id}
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={messageTransition}
                      className="space-y-2"
                    >
                      <div
                        className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[88%] px-3.5 py-2.5 text-[13.5px] leading-[1.55] ${
                            isUser
                              ? 'rounded-[18px] rounded-br-[6px] bg-[#1F1714] text-[#FEFCF9] shadow-[0_6px_16px_-10px_rgba(31,23,20,0.35)]'
                              : 'rounded-[18px] rounded-bl-[6px] bg-[#FFFFFF]/78 text-[#1F1714] border border-[#1F1714]/[0.08]'
                          }`}
                        >
                          {isUser ? (
                            <span className="whitespace-pre-line">{msg.text}</span>
                          ) : (
                            <PitangaStreamingText
                              text={msg.text}
                              stream={Boolean(msg.stream)}
                              onChunk={() => syncStickToBottom('auto')}
                              onComplete={() => {
                                finishStreamingMessage(msg.id);
                                window.requestAnimationFrame(() =>
                                  syncStickToBottom('auto')
                                );
                              }}
                            />
                          )}
                        </div>
                      </div>

                      {/* Clickable micro-cards reveal gracefully with staggered cascade once streaming settles */}
                      {!isCurrentlyStreaming && msg.cards && msg.cards.length > 0 && (
                        <div className="space-y-1.5 pt-0.5">
                          {msg.cards.map((card, idx) => (
                            <PitangaMicroCard
                              key={card.id}
                              card={card}
                              index={idx}
                              onSelect={executeMicroCard}
                            />
                          ))}
                        </div>
                      )}

                      {/* Real operational tool cards inside the baker panel */}
                      {!isCurrentlyStreaming && msg.tool && (
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? false
                              : { opacity: 0, y: 8, scale: 0.985 }
                          }
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          transition={messageTransition}
                        >
                          <PitangaPanelToolCard
                            kind={msg.tool}
                            onCelebrate={(next) => pulseEmotion(next)}
                            onCompleteNote={(note) => appendPitangaNote(note)}
                          />
                        </motion.div>
                      )}
                    </motion.div>
                  );
                })}

                {/* Organic thinking state (zero bouncing dots; lightweight 2D avatar) */}
                <AnimatePresence>
                  {isThinking && (
                    <motion.div
                      key="pitanga-thinking-row"
                      initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={
                        prefersReducedMotion
                          ? undefined
                          : { opacity: 0, y: -4, transition: { type: 'tween', duration: 0.14 } }
                      }
                      transition={messageTransition}
                      role="status"
                      aria-live="polite"
                      className="flex items-center gap-2.5 pl-1 py-1"
                    >
                      <PitangaPresenceAvatar
                        phase="thinking"
                        expression="thinking"
                        collarColor={collarColor}
                        size={26}
                      />
                      <span className="pitanga-thinking-sheen text-xs font-medium tracking-[-0.005em]">
                        Pitanga organizando a resposta
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>

            {/* Floating stick-to-bottom recovery pill when user scrolls up manually */}
            <AnimatePresence>
              {showJumpToBottom && (
                <motion.div
                  key="pitanga-jump-bottom"
                  initial={
                    prefersReducedMotion
                      ? false
                      : { opacity: 0, y: 8, scale: 0.94 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    prefersReducedMotion
                      ? undefined
                      : {
                          opacity: 0,
                          y: 6,
                          scale: 0.94,
                          transition: { type: 'tween', duration: 0.14 },
                        }
                  }
                  transition={messageTransition}
                  className="pointer-events-none absolute inset-x-0 bottom-[114px] flex justify-center z-10"
                >
                  <button
                    type="button"
                    onClick={handleJumpToBottom}
                    aria-label="Voltar para as mensagens mais recentes"
                    className="pointer-events-auto min-h-[30px] px-3 rounded-full bg-[#FEFCF9]/92 backdrop-blur-md border border-[#1F1714]/[0.12] shadow-[0_8px_20px_-8px_rgba(31,23,20,0.22)] text-[11px] font-semibold text-[#1F1714] hover:border-[#1F1714]/30 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ArrowDown size={12} weight="bold" aria-hidden="true" />
                    <span>Voltar ao fim</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Quick-action chips directly above input + translucent composer */}
            <div className="px-3.5 pt-2.5 pb-3 border-t border-[#1F1714]/[0.07] space-y-2.5 shrink-0">
              {quickChips.length > 0 && (
                <div
                  className="flex flex-wrap items-center gap-1.5"
                  aria-label="Ações rápidas do Pitanga"
                >
                  {quickChips.map((chip) => (
                    <motion.button
                      key={chip.id}
                      type="button"
                      disabled={isBusy}
                      whileHover={
                        prefersReducedMotion || isBusy
                          ? undefined
                          : { y: -1, transition: chipTransition }
                      }
                      whileTap={
                        prefersReducedMotion
                          ? undefined
                          : { scale: 0.96, transition: chipTransition }
                      }
                      onClick={() => {
                        pinnedToBottomRef.current = true;
                        setShowJumpToBottom(false);
                        triggerChip(chip);
                      }}
                      className="min-h-[32px] px-3 py-1 rounded-full bg-[#FFFFFF]/78 hover:bg-[#F5F0E8]/95 disabled:opacity-50 border border-[#1F1714]/[0.1] hover:border-[#1F1714]/[0.22] text-[11.5px] font-medium text-[#1F1714] whitespace-nowrap shrink-0 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F]"
                    >
                      {chip.label}
                    </motion.button>
                  ))}
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="flex items-center gap-1.5 pl-3.5 pr-1.5 py-1.5 rounded-full bg-[#FFFFFF]/84 border border-[#1F1714]/[0.12] focus-within:border-[#1F1714]/45 focus-within:bg-[#FFFFFF] transition-colors shadow-[inset_0_1px_2px_rgba(31,23,20,0.03)]"
              >
                <label htmlFor="pitanga-chat-input" className="sr-only">
                  Escreva para o Pitanga
                </label>
                <input
                  ref={inputRef}
                  id="pitanga-chat-input"
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Pergunte ao Pitanga..."
                  disabled={isBusy}
                  className="flex-1 min-w-0 bg-transparent text-[13.5px] text-[#1F1714] placeholder:text-[#887B73] focus:outline-none disabled:opacity-60"
                />
                <motion.button
                  type="submit"
                  disabled={!draft.trim() || isBusy}
                  whileTap={
                    prefersReducedMotion
                      ? undefined
                      : { scale: 0.93, transition: chipTransition }
                  }
                  aria-label="Enviar mensagem ao Pitanga"
                  className="w-[36px] h-[36px] rounded-full bg-[#C92A4F] hover:bg-[#AD2041] disabled:bg-[#1F1714]/15 disabled:text-[#887B73] text-[#FEFCF9] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-offset-1"
                >
                  <PaperPlaneRight size={15} weight="fill" aria-hidden="true" />
                </motion.button>
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function PitangaDock() {
  const {
    state,
    presencePhase,
    collarColor,
    isVisible,
    hasBottomNav,
    routeRole,
    isOpen,
    isSleeping,
    todayBooked,
    dailyLimit,
    pendingCount,
    openChat,
    closeChat,
    wakeUp,
  } = usePitanga();

  const prefersReducedMotion = useReducedMotion();
  const shellTransition = prefersReducedMotion
    ? { duration: 0 }
    : PITANGA_SHELL_SPRING;

  // Escape collapses the floating Pitanga surface cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeChat();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, closeChat]);

  if (!isVisible) return null;

  const bottomOffsetClass = hasBottomNav
    ? 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-5'
    : 'bottom-[calc(1rem+env(safe-area-inset-bottom))] md:bottom-6';

  return (
    <LayoutGroup id="pitanga-dock">
      <div
        data-testid="pitanga-dock"
        className={`fixed right-3 sm:right-6 ${bottomOffsetClass} z-40 pointer-events-none flex flex-col items-end`}
      >
        {/* Single persistent morphing spring shell — Apple Dynamic Island continuity */}
        <motion.div
          layout
          role={isOpen ? 'dialog' : undefined}
          aria-label={isOpen ? 'Assistente Pitanga' : undefined}
          transition={shellTransition}
          style={{ borderRadius: isOpen ? 24 : 26 }}
          className={`pointer-events-auto border border-[#1F1714]/[0.11] overflow-hidden origin-bottom-right ${
            isOpen
              ? 'w-[min(calc(100vw-1.5rem),404px)] max-h-[min(74dvh,560px)] bg-[#FEFCF9]/90 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_28px_72px_-24px_rgba(31,23,20,0.24),0_6px_20px_-8px_rgba(31,23,20,0.08)] flex flex-col'
              : 'bg-[#FEFCF9]/86 backdrop-blur-md hover:border-[#1F1714]/[0.22] shadow-[inset_0_1px_0_rgba(255,255,255,0.88),0_14px_38px_-12px_rgba(31,23,20,0.22),0_2px_10px_-2px_rgba(31,23,20,0.08)] transition-colors'
          }`}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {!isOpen ? (
              <motion.button
                key="pitanga-pill"
                type="button"
                initial={prefersReducedMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={
                  prefersReducedMotion
                    ? undefined
                    : { opacity: 0, transition: { duration: 0.12 } }
                }
                transition={{ duration: 0.18 }}
                onClick={() => {
                  if (isSleeping) {
                    wakeUp();
                  } else {
                    openChat();
                  }
                }}
                aria-label={
                  isSleeping
                    ? 'Acordar assistente Pitanga'
                    : 'Abrir assistente Pitanga'
                }
                aria-expanded={false}
                className="group h-[52px] pl-1.5 pr-4 flex items-center gap-2.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C92A4F] focus-visible:ring-inset rounded-full active:scale-[0.98] transition-transform"
              >
                <motion.span
                  layoutId="pitanga-avatar"
                  transition={shellTransition}
                  className="inline-flex shrink-0"
                >
                  <PitangaPresenceAvatar
                    phase={presencePhase}
                    expression={state}
                    collarColor={collarColor}
                    size={38}
                  />
                </motion.span>

                <span className="flex flex-col items-start text-left pr-0.5">
                  <motion.span
                    layout="position"
                    layoutId="pitanga-title"
                    transition={shellTransition}
                    className="font-display text-[15px] font-medium tracking-[-0.02em] text-[#1F1714] leading-none"
                  >
                    Pitanga
                  </motion.span>
                  <span className="text-[11px] font-medium text-[#5C504A] leading-tight mt-0.5 tabular-nums whitespace-nowrap inline-flex items-center gap-0.5">
                    {isSleeping ? (
                      'Acordar'
                    ) : routeRole === 'panel' ? (
                      pendingCount > 0 ? (
                        <>
                          <NumberFlow value={pendingCount} />
                          <span>
                            {pendingCount === 1 ? ' pendência' : ' pendências'}
                          </span>
                        </>
                      ) : (
                        <>
                          <span>Forno&nbsp;</span>
                          <NumberFlow value={todayBooked} />
                          <span>/</span>
                          <NumberFlow value={dailyLimit} />
                        </>
                      )
                    ) : (
                      'Pergunte algo'
                    )}
                  </span>
                </span>

                {!isSleeping && routeRole === 'panel' && pendingCount > 0 && (
                  <span
                    data-testid="pitanga-pending-badge"
                    aria-hidden="true"
                    className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#C92A4F] text-[#FEFCF9] text-[10px] font-bold tabular-nums inline-flex items-center justify-center"
                  >
                    <NumberFlow value={pendingCount} />
                  </span>
                )}

                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-full text-[#887B73] group-hover:text-[#1F1714] group-hover:bg-[#1F1714]/[0.05] inline-flex items-center justify-center transition-colors"
                >
                  <CaretUp size={13} weight="bold" />
                </span>
              </motion.button>
            ) : (
              <PitangaExpandedSurface />
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </LayoutGroup>
  );
}
