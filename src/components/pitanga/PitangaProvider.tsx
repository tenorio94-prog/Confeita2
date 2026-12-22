import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast as sonnerToast } from 'sonner';
import { useConfeitaStore } from '../../store/confeitaStore';
import { computeDayCapacity, computeMoneyTag, formatIsoDateLocal } from '../../utils/appEngine';
import {
  buildOvenStatusSnapshot,
  parsePitangaPanelIntent,
} from '../../utils/pitangaAgent';
import {
  buildPitangaReply,
  PITANGA_DEFAULT_COLLAR,
  resolvePitangaRouteConfig,
  type PitangaLiveContext,
  type PitangaQuickChip,
  type PitangaRouteRole,
} from '../../utils/pitangaContext';
import { useRouter } from '../../utils/router';
import type { PitangaState } from './Pitanga3D';
import type { PitangaToolKind } from './PitangaPanelTools';

const COLLAR_STORAGE_KEY = 'confeita_pitanga_collar_v1';
const ONBOARDING_DONE_KEY = 'confeita_pitanga_onboarding_done_v1';

export interface PitangaMessage {
  id: string;
  sender: 'pitanga' | 'user';
  text: string;
  tool?: PitangaToolKind;
  createdAt: number;
}

export type PitangaViewMode = 'chat' | 'onboarding';

interface PitangaContextValue {
  state: PitangaState;
  collarColor: string;
  isVisible: boolean;
  hasBottomNav: boolean;
  routeRole: PitangaRouteRole;
  isOpen: boolean;
  mode: PitangaViewMode;
  isSleeping: boolean;
  isThinking: boolean;
  pendingCount: number;
  bubbleVisible: boolean;
  bubbleText: string;
  messages: PitangaMessage[];
  quickChips: PitangaQuickChip[];
  openChat: () => void;
  closeChat: () => void;
  startOnboarding: () => void;
  completeOnboarding: () => void;
  exitOnboardingToChat: () => void;
  minimizeToSleep: () => void;
  wakeUp: () => void;
  dismissBubble: () => void;
  showBubble: (text: string) => void;
  setEmotion: (next: PitangaState) => void;
  pulseEmotion: (next?: PitangaState) => void;
  setCollarColor: (hex: string) => void;
  appendPitangaNote: (text: string) => void;
  sendMessage: (text: string, action?: PitangaQuickChip['action']) => void;
  triggerChip: (chip: PitangaQuickChip) => void;
}

const PitangaContext = createContext<PitangaContextValue | null>(null);

function readStoredCollar(): string {
  try {
    const saved = window.localStorage.getItem(COLLAR_STORAGE_KEY);
    if (saved && /^#[0-9A-Fa-f]{6}$/.test(saved)) return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return PITANGA_DEFAULT_COLLAR;
}

function readOnboardingDone(keySuffix: string): boolean {
  try {
    return window.localStorage.getItem(`${ONBOARDING_DONE_KEY}_${keySuffix}`) === '1';
  } catch {
    return false;
  }
}

function writeOnboardingDone(keySuffix: string) {
  try {
    window.localStorage.setItem(`${ONBOARDING_DONE_KEY}_${keySuffix}`, '1');
  } catch {
    // Ignore storage access restrictions
  }
}

export function PitangaProvider({ children }: { children: ReactNode }) {
  const { pathname, search, navigate } = useRouter();
  const { profile, products, orders, cloudSynced, firebaseUser } = useConfeitaStore();

  const liveContext = useMemo<PitangaLiveContext>(() => {
    const todayIso = formatIsoDateLocal(new Date());
    const cap = computeDayCapacity(todayIso, orders, profile);
    const pendingCount = orders.filter((o) => {
      if (o.status === 'Cancelado') return false;
      const money = computeMoneyTag(o);
      return o.status === 'Solicitado' || money.kind === 'check';
    }).length;
    const activeProductsCount = products.filter((p) => p.active).length;

    return {
      atelierName: profile.atelierName || 'seu ateliê',
      todayBooked: cap.booked,
      dailyLimit: cap.limit,
      pendingCount,
      activeProductsCount,
      tone: profile.whatsappTone || 'carinhoso',
    };
  }, [orders, products, profile]);

  const routeConfig = useMemo(
    () => resolvePitangaRouteConfig(pathname, liveContext),
    [pathname, liveContext]
  );

  const [collarColor, setCollarColorState] = useState<string>(readStoredCollar);
  const [emotion, setEmotion] = useState<PitangaState>(routeConfig.defaultState);
  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<PitangaViewMode>('chat');
  const [isSleeping, setIsSleeping] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [customBubbleText, setCustomBubbleText] = useState<string | null>(null);
  const [messagesByRole, setMessagesByRole] = useState<Record<string, PitangaMessage[]>>({});

  const bubbleDismissedRef = useRef(false);
  const bubbleShownScrollYRef = useRef(0);
  const replyTimerRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);
  const autoOnboardingTriggeredRef = useRef(false);

  const onboardingKeySuffix = firebaseUser?.uid || profile.slug || 'local';

  const setCollarColor = useCallback((hex: string) => {
    setCollarColorState(hex);
    try {
      window.localStorage.setItem(COLLAR_STORAGE_KEY, hex);
    } catch {
      // Ignore storage access restrictions
    }
  }, []);

  const pulseEmotion = useCallback(
    (next: PitangaState = 'celebrating') => {
      setEmotion(next);
      if (celebrateTimerRef.current !== null) {
        window.clearTimeout(celebrateTimerRef.current);
      }
      if (next === 'celebrating') {
        celebrateTimerRef.current = window.setTimeout(() => {
          setEmotion(routeConfig.defaultState);
        }, 2600);
      }
    },
    [routeConfig.defaultState]
  );

  // Sync default state & bubble behavior when route changes
  useEffect(() => {
    setIsOpen(false);
    setMode('chat');
    setBubbleVisible(false);
    setCustomBubbleText(null);
    bubbleDismissedRef.current = false;

    if (!routeConfig.visible) {
      return;
    }

    if (!isSleeping) {
      setEmotion(routeConfig.defaultState);
    }

    setMessagesByRole((prev) => {
      if (prev[routeConfig.role]?.length) return prev;
      return {
        ...prev,
        [routeConfig.role]: [
          {
            id: `greet-${routeConfig.role}`,
            sender: 'pitanga',
            text: routeConfig.greeting,
            createdAt: Date.now(),
          },
        ],
      };
    });
  }, [
    pathname,
    routeConfig.role,
    routeConfig.visible,
    routeConfig.defaultState,
    routeConfig.greeting,
    isSleeping,
  ]);

  // Auto-open 4-step guided onboarding on first-time empty panel OR ?onboarding=1
  useEffect(() => {
    if (routeConfig.role !== 'panel') return;
    const params = new URLSearchParams(search);
    const explicitOnboarding = params.get('onboarding') === '1';
    const isFreshCloudStore =
      cloudSynced &&
      products.length === 0 &&
      !readOnboardingDone(onboardingKeySuffix);

    if (explicitOnboarding || (isFreshCloudStore && !autoOnboardingTriggeredRef.current)) {
      autoOnboardingTriggeredRef.current = true;
      setIsSleeping(false);
      setBubbleVisible(false);
      bubbleDismissedRef.current = true;
      setMode('onboarding');
      setIsOpen(true);
      setEmotion('curious');
    }
  }, [routeConfig.role, search, cloudSynced, products.length, onboardingKeySuffix]);

  // Contextual bubble timing: skip when showBubbleDelayMs is null; on landing wait for scroll + 2s
  useEffect(() => {
    if (
      !routeConfig.visible ||
      routeConfig.showBubbleDelayMs === null ||
      isSleeping ||
      isOpen ||
      bubbleDismissedRef.current
    ) {
      return;
    }

    let delayTimer: number | null = null;
    let scrollArmed = !routeConfig.requiresScrollForBubble;

    const triggerBubble = () => {
      if (bubbleDismissedRef.current || isSleeping || isOpen) return;
      bubbleShownScrollYRef.current = window.scrollY;
      setBubbleVisible(true);
    };

    const scheduleReveal = () => {
      if (delayTimer !== null) return;
      const wait = routeConfig.showBubbleDelayMs ?? 1500;
      delayTimer = window.setTimeout(triggerBubble, wait);
    };

    if (scrollArmed) {
      scheduleReveal();
    }

    const onScroll = () => {
      if (!scrollArmed && window.scrollY > 140) {
        scrollArmed = true;
        scheduleReveal();
        return;
      }
      if (
        bubbleVisible &&
        Math.abs(window.scrollY - bubbleShownScrollYRef.current) > 150
      ) {
        setBubbleVisible(false);
        bubbleDismissedRef.current = true;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (delayTimer !== null) window.clearTimeout(delayTimer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [
    routeConfig.visible,
    routeConfig.requiresScrollForBubble,
    routeConfig.showBubbleDelayMs,
    pathname,
    isSleeping,
    isOpen,
    bubbleVisible,
  ]);

  // On /cadastro and /entrar: react curiously when the baker focuses inputs
  useEffect(() => {
    if (routeConfig.role !== 'auth' || isSleeping || isOpen) return;

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        setEmotion('curious');
      }
    };

    window.addEventListener('focusin', handleFocusIn, { passive: true });
    return () => window.removeEventListener('focusin', handleFocusIn);
  }, [routeConfig.role, isSleeping, isOpen]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      if (replyTimerRef.current !== null) window.clearTimeout(replyTimerRef.current);
      if (celebrateTimerRef.current !== null) window.clearTimeout(celebrateTimerRef.current);
    };
  }, []);

  const dismissBubble = useCallback(() => {
    bubbleDismissedRef.current = true;
    setBubbleVisible(false);
  }, []);

  const showBubble = useCallback((text: string) => {
    bubbleDismissedRef.current = false;
    setCustomBubbleText(text);
    bubbleShownScrollYRef.current = window.scrollY;
    setBubbleVisible(true);
  }, []);

  const openChat = useCallback(() => {
    setIsSleeping(false);
    setBubbleVisible(false);
    bubbleDismissedRef.current = true;
    setMode('chat');
    setIsOpen(true);
    setEmotion(routeConfig.role === 'auth' ? 'curious' : routeConfig.defaultState);
  }, [routeConfig.defaultState, routeConfig.role]);

  const startOnboarding = useCallback(() => {
    setIsSleeping(false);
    setBubbleVisible(false);
    bubbleDismissedRef.current = true;
    setMode('onboarding');
    setIsOpen(true);
    setEmotion('curious');
  }, []);

  const completeOnboarding = useCallback(() => {
    writeOnboardingDone(onboardingKeySuffix);
    setMode('chat');
    setIsOpen(false);
    pulseEmotion('celebrating');
    sonnerToast('Ateliê configurado! Seu link já está pronto para receber encomendas.');
  }, [onboardingKeySuffix, pulseEmotion]);

  const exitOnboardingToChat = useCallback(() => {
    writeOnboardingDone(onboardingKeySuffix);
    setMode('chat');
    setEmotion(routeConfig.defaultState);
  }, [onboardingKeySuffix, routeConfig.defaultState]);

  const closeChat = useCallback(() => {
    setIsOpen(false);
    if (!isSleeping) {
      setEmotion(routeConfig.defaultState);
    }
  }, [isSleeping, routeConfig.defaultState]);

  const minimizeToSleep = useCallback(() => {
    setIsOpen(false);
    setBubbleVisible(false);
    bubbleDismissedRef.current = true;
    setIsSleeping(true);
    setEmotion('sleeping');
  }, []);

  const wakeUp = useCallback(() => {
    setIsSleeping(false);
    setEmotion(routeConfig.defaultState);
    setIsOpen(true);
  }, [routeConfig.defaultState]);

  const appendPitangaNote = useCallback(
    (text: string) => {
      const roleKey = routeConfig.role;
      setMessagesByRole((prev) => ({
        ...prev,
        [roleKey]: [
          ...(prev[roleKey] ?? []),
          {
            id: `pit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: 'pitanga',
            text,
            createdAt: Date.now(),
          },
        ],
      }));
    },
    [routeConfig.role]
  );

  const sendMessage = useCallback(
    (rawText: string, action?: PitangaQuickChip['action']) => {
      const trimmed = rawText.trim();
      if (!trimmed) return;

      const roleKey = routeConfig.role;
      const userMsg: PitangaMessage = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'user',
        text: trimmed,
        createdAt: Date.now(),
      };

      setMessagesByRole((prev) => ({
        ...prev,
        [roleKey]: [...(prev[roleKey] ?? []), userMsg],
      }));

      setIsThinking(true);
      setEmotion('thinking');

      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }

      replyTimerRef.current = window.setTimeout(() => {
        // Real operational tools when inside the baker panel (/painel, /app, /demo)
        if (roleKey === 'panel') {
          const intent =
            action === 'pause-flavor' ||
            action === 'oven-status' ||
            action === 'new-product' ||
            action === 'whatsapp-msg'
              ? action
              : parsePitangaPanelIntent(trimmed);

          if (intent === 'start-onboarding') {
            setIsThinking(false);
            setMode('onboarding');
            setEmotion('curious');
            return;
          }

          if (intent === 'pause-flavor') {
            setMessagesByRole((prev) => ({
              ...prev,
              [roleKey]: [
                ...(prev[roleKey] ?? []),
                {
                  id: `pit-${Date.now()}`,
                  sender: 'pitanga',
                  text: 'Toque no sabor abaixo para pausar ou reativar na sua vitrine em 1 segundo:',
                  tool: 'pause-flavor',
                  createdAt: Date.now(),
                },
              ],
            }));
            setIsThinking(false);
            setEmotion('curious');
            return;
          }

          if (intent === 'oven-status') {
            const snap = buildOvenStatusSnapshot(orders, profile);
            setMessagesByRole((prev) => ({
              ...prev,
              [roleKey]: [
                ...(prev[roleKey] ?? []),
                {
                  id: `pit-${Date.now()}`,
                  sender: 'pitanga',
                  text: snap.summaryText,
                  tool: 'oven-status',
                  createdAt: Date.now(),
                },
              ],
            }));
            setIsThinking(false);
            setEmotion(snap.isHot ? 'alert' : 'idle');
            return;
          }

          if (intent === 'new-product') {
            setMessagesByRole((prev) => ({
              ...prev,
              [roleKey]: [
                ...(prev[roleKey] ?? []),
                {
                  id: `pit-${Date.now()}`,
                  sender: 'pitanga',
                  text: 'Preencha o nome e o valor aqui que eu já coloco direto no seu cardápio:',
                  tool: 'new-product',
                  createdAt: Date.now(),
                },
              ],
            }));
            setIsThinking(false);
            setEmotion('curious');
            return;
          }

          if (intent === 'whatsapp-msg') {
            setMessagesByRole((prev) => ({
              ...prev,
              [roleKey]: [
                ...(prev[roleKey] ?? []),
                {
                  id: `pit-${Date.now()}`,
                  sender: 'pitanga',
                  text: `Preparei a mensagem no tom ${profile.whatsappTone === 'carinhoso' ? 'Carinhoso' : 'Direto'} do seu ateliê:`,
                  tool: 'whatsapp-msg',
                  createdAt: Date.now(),
                },
              ],
            }));
            setIsThinking(false);
            pulseEmotion('celebrating');
            return;
          }
        }

        // Standard conversational response (landing, auth, or general panel question)
        const reply = buildPitangaReply(trimmed, roleKey, liveContext, action);
        setMessagesByRole((prev) => ({
          ...prev,
          [roleKey]: [
            ...(prev[roleKey] ?? []),
            {
              id: `pit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              sender: 'pitanga',
              text: reply.text,
              createdAt: Date.now(),
            },
          ],
        }));

        setIsThinking(false);
        if (reply.navigateTo) {
          setEmotion('celebrating');
          sonnerToast('Abrindo painel de demonstração...');
          window.setTimeout(() => {
            setIsOpen(false);
            navigate(reply.navigateTo!);
          }, 550);
        } else {
          pulseEmotion(reply.nextState);
        }
      }, 420);
    },
    [liveContext, navigate, orders, profile, pulseEmotion, routeConfig.role]
  );

  const triggerChip = useCallback(
    (chip: PitangaQuickChip) => {
      sendMessage(chip.prompt, chip.action);
    },
    [sendMessage]
  );

  const effectiveState: PitangaState = isSleeping
    ? 'sleeping'
    : isThinking
      ? 'thinking'
      : emotion;

  const value = useMemo<PitangaContextValue>(
    () => ({
      state: effectiveState,
      collarColor,
      isVisible: routeConfig.visible,
      hasBottomNav: routeConfig.hasBottomNav,
      routeRole: routeConfig.role,
      isOpen,
      mode,
      isSleeping,
      isThinking,
      pendingCount: liveContext.pendingCount,
      bubbleVisible: bubbleVisible && !isOpen && !isSleeping,
      bubbleText: customBubbleText ?? routeConfig.bubbleText,
      messages: messagesByRole[routeConfig.role] ?? [],
      quickChips: routeConfig.quickChips,
      openChat,
      closeChat,
      startOnboarding,
      completeOnboarding,
      exitOnboardingToChat,
      minimizeToSleep,
      wakeUp,
      dismissBubble,
      showBubble,
      setEmotion,
      pulseEmotion,
      setCollarColor,
      appendPitangaNote,
      sendMessage,
      triggerChip,
    }),
    [
      effectiveState,
      collarColor,
      routeConfig.visible,
      routeConfig.hasBottomNav,
      routeConfig.role,
      routeConfig.bubbleText,
      routeConfig.quickChips,
      isOpen,
      mode,
      isSleeping,
      isThinking,
      liveContext.pendingCount,
      bubbleVisible,
      customBubbleText,
      messagesByRole,
      openChat,
      closeChat,
      startOnboarding,
      completeOnboarding,
      exitOnboardingToChat,
      minimizeToSleep,
      wakeUp,
      dismissBubble,
      showBubble,
      pulseEmotion,
      setCollarColor,
      appendPitangaNote,
      sendMessage,
      triggerChip,
    ]
  );

  return (
    <PitangaContext.Provider value={value}>{children}</PitangaContext.Provider>
  );
}

export function usePitanga() {
  const ctx = useContext(PitangaContext);
  if (!ctx) {
    throw new Error('usePitanga deve ser usado dentro de PitangaProvider.');
  }
  return ctx;
}
