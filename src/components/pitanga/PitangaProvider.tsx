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
import { getStorefrontDisplayUrl } from '../../utils/brand';
import {
  buildOvenStatusSnapshot,
  parsePitangaPanelIntent,
} from '../../utils/pitangaAgent';
import {
  buildPitangaReply,
  PITANGA_DEFAULT_COLLAR,
  resolvePitangaRouteConfig,
  type PitangaLiveContext,
  type PitangaMicroCard,
  type PitangaQuickChip,
  type PitangaRouteRole,
} from '../../utils/pitangaContext';
import {
  resolvePresencePhase,
  type PitangaPresencePhase,
} from '../../utils/pitangaUi';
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
  cards?: PitangaMicroCard[];
  stream?: boolean;
  createdAt: number;
}

export type PitangaViewMode = 'chat' | 'onboarding';

interface PitangaContextValue {
  state: PitangaState;
  presencePhase: PitangaPresencePhase;
  collarColor: string;
  isVisible: boolean;
  hasBottomNav: boolean;
  routeRole: PitangaRouteRole;
  isOpen: boolean;
  mode: PitangaViewMode;
  isSleeping: boolean;
  isThinking: boolean;
  isStreaming: boolean;
  streamingMessageId: string | null;
  todayBooked: number;
  dailyLimit: number;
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
  finishStreamingMessage: (id: string) => void;
  executeMicroCard: (card: PitangaMicroCard) => void;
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
  const [streamingMessageId, setStreamingMessageId] = useState<string | null>(null);
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [customBubbleText, setCustomBubbleText] = useState<string | null>(null);
  const [messagesByRole, setMessagesByRole] = useState<Record<string, PitangaMessage[]>>({});

  const bubbleDismissedRef = useRef(false);
  const replyTimerRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);
  const pendingNavigateRef = useRef<{ msgId: string; to: string } | null>(null);
  const navTimerRef = useRef<number | null>(null);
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

  const routeConfigRef = useRef(routeConfig);
  routeConfigRef.current = routeConfig;
  const isSleepingRef = useRef(isSleeping);
  isSleepingRef.current = isSleeping;

  // Sync default state & greeting messages ONLY when navigating routes (never on profile/order edits)
  useEffect(() => {
    const cfg = routeConfigRef.current;
    setIsOpen(false);
    setMode('chat');
    setIsThinking(false);
    setStreamingMessageId(null);
    setBubbleVisible(false);
    setCustomBubbleText(null);
    bubbleDismissedRef.current = false;
    pendingNavigateRef.current = null;
    autoOnboardingTriggeredRef.current = false;

    if (!cfg.visible) {
      return;
    }

    if (!isSleepingRef.current) {
      setEmotion(cfg.defaultState);
    }

    setMessagesByRole((prev) => {
      if (prev[cfg.role]?.length) return prev;
      return {
        ...prev,
        [cfg.role]: [
          {
            id: `greet-${cfg.role}`,
            sender: 'pitanga',
            text: cfg.greeting,
            cards: cfg.greetingCards,
            stream: false,
            createdAt: Date.now(),
          },
        ],
      };
    });
  }, [pathname, routeConfig.role, routeConfig.visible]);

  // Auto-open 4-step guided onboarding on first-time empty panel OR ?onboarding=1
  useEffect(() => {
    if (routeConfig.role !== 'panel') return;
    if (autoOnboardingTriggeredRef.current) return;
    const params = new URLSearchParams(search);
    const explicitOnboarding = params.get('onboarding') === '1';
    const isFreshCloudStore =
      cloudSynced &&
      products.length === 0 &&
      !readOnboardingDone(onboardingKeySuffix);

    if (explicitOnboarding || isFreshCloudStore) {
      autoOnboardingTriggeredRef.current = true;
      setIsSleeping(false);
      setBubbleVisible(false);
      bubbleDismissedRef.current = true;
      setMode('onboarding');
      setIsOpen(true);
      setEmotion('curious');
    }
  }, [routeConfig.role, search, cloudSynced, products.length, onboardingKeySuffix]);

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
      if (navTimerRef.current !== null) window.clearTimeout(navTimerRef.current);
    };
  }, []);

  const dismissBubble = useCallback(() => {
    bubbleDismissedRef.current = true;
    setBubbleVisible(false);
  }, []);

  const showBubble = useCallback((text: string) => {
    bubbleDismissedRef.current = false;
    setCustomBubbleText(text);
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
    sonnerToast('Ateliê configurado. Seu link já pode receber encomendas.');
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
      const msgId = `pit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setMessagesByRole((prev) => ({
        ...prev,
        [roleKey]: [
          ...(prev[roleKey] ?? []),
          {
            id: msgId,
            sender: 'pitanga',
            text,
            stream: true,
            createdAt: Date.now(),
          },
        ],
      }));
      setStreamingMessageId(msgId);
    },
    [routeConfig.role]
  );

  const finishStreamingMessage = useCallback(
    (id: string) => {
      setStreamingMessageId((current) => (current === id ? null : current));
      setMessagesByRole((prev) => {
        const roleKey = routeConfig.role;
        const list = prev[roleKey];
        if (!list) return prev;
        let changed = false;
        const updated = list.map((m) => {
          if (m.id === id && m.stream) {
            changed = true;
            return { ...m, stream: false };
          }
          return m;
        });
        return changed ? { ...prev, [roleKey]: updated } : prev;
      });

      if (pendingNavigateRef.current?.msgId === id) {
        const destination = pendingNavigateRef.current.to;
        pendingNavigateRef.current = null;
        sonnerToast('Abrindo painel de demonstração...');
        navTimerRef.current = window.setTimeout(() => {
          setIsOpen(false);
          navigate(destination);
        }, 420);
      }
    },
    [navigate, routeConfig.role]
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

      setStreamingMessageId(null);
      setIsThinking(true);
      setEmotion('thinking');

      if (replyTimerRef.current !== null) {
        window.clearTimeout(replyTimerRef.current);
      }

      replyTimerRef.current = window.setTimeout(() => {
        const pushStreamedReply = (
          payload: Omit<PitangaMessage, 'id' | 'sender' | 'createdAt' | 'stream'>,
          nextEmotion: PitangaState,
          navigateTo?: string
        ) => {
          const msgId = `pit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          setMessagesByRole((prev) => ({
            ...prev,
            [roleKey]: [
              ...(prev[roleKey] ?? []),
              {
                id: msgId,
                sender: 'pitanga',
                ...payload,
                stream: true,
                createdAt: Date.now(),
              },
            ],
          }));
          setIsThinking(false);
          setStreamingMessageId(msgId);

          if (navigateTo) {
            pendingNavigateRef.current = { msgId, to: navigateTo };
            setEmotion('celebrating');
          } else {
            pulseEmotion(nextEmotion);
          }
        };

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
            pushStreamedReply(
              {
                text: 'Toque no sabor abaixo para pausar ou reativar na sua vitrine:',
                tool: 'pause-flavor',
              },
              'curious'
            );
            return;
          }

          if (intent === 'oven-status') {
            const snap = buildOvenStatusSnapshot(orders, profile);
            pushStreamedReply(
              {
                text: snap.summaryText,
                tool: 'oven-status',
              },
              snap.isHot ? 'alert' : 'idle'
            );
            return;
          }

          if (intent === 'new-product') {
            pushStreamedReply(
              {
                text: 'Preencha o nome e o valor aqui que eu já coloco direto no seu cardápio:',
                tool: 'new-product',
              },
              'curious'
            );
            return;
          }

          if (intent === 'whatsapp-msg') {
            pushStreamedReply(
              {
                text: `Preparei a mensagem no tom ${profile.whatsappTone === 'carinhoso' ? 'Carinhoso' : 'Direto'} do seu ateliê:`,
                tool: 'whatsapp-msg',
              },
              'celebrating'
            );
            return;
          }
        }

        // Standard conversational response (landing, auth, or general panel question)
        const reply = buildPitangaReply(trimmed, roleKey, liveContext, action);
        pushStreamedReply(
          {
            text: reply.text,
            cards: reply.cards,
          },
          reply.nextState,
          reply.navigateTo
        );
      }, 480);
    },
    [liveContext, orders, profile, pulseEmotion, routeConfig.role]
  );

  const triggerChip = useCallback(
    (chip: PitangaQuickChip) => {
      sendMessage(chip.prompt, chip.action);
    },
    [sendMessage]
  );

  const executeMicroCard = useCallback(
    (card: PitangaMicroCard) => {
      const act = card.action;
      if (act.type === 'navigate') {
        pendingNavigateRef.current = null;
        if (navTimerRef.current !== null) {
          window.clearTimeout(navTimerRef.current);
        }
        setIsOpen(false);
        navigate(act.to);
        return;
      }

      if (act.type === 'scroll') {
        setIsOpen(false);
        const target = document.querySelector(act.selector);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }

      if (act.type === 'chip') {
        sendMessage(act.prompt, act.chipAction);
        return;
      }

      if (act.type === 'onboarding') {
        startOnboarding();
        return;
      }

      if (act.type === 'copy-link') {
        const displayUrl = getStorefrontDisplayUrl(profile.slug || 'seu-atelie');
        const fullUrl = `https://${displayUrl}`;
        try {
          void navigator.clipboard.writeText(fullUrl);
        } catch {
          // Fallback gracefully when clipboard permissions are restricted
        }
        pulseEmotion('celebrating');
        sonnerToast('Link copiado. Agora é só colar na bio do Instagram.');
      }
    },
    [navigate, profile.slug, pulseEmotion, sendMessage, startOnboarding]
  );

  const effectiveState: PitangaState = isSleeping
    ? 'sleeping'
    : isThinking
      ? 'thinking'
      : emotion;

  const isStreaming = streamingMessageId !== null;
  const presencePhase = resolvePresencePhase({ isThinking, isStreaming });

  const value = useMemo<PitangaContextValue>(
    () => ({
      state: effectiveState,
      presencePhase,
      collarColor,
      isVisible: routeConfig.visible,
      hasBottomNav: routeConfig.hasBottomNav,
      routeRole: routeConfig.role,
      isOpen,
      mode,
      isSleeping,
      isThinking,
      isStreaming,
      streamingMessageId,
      todayBooked: liveContext.todayBooked,
      dailyLimit: liveContext.dailyLimit,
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
      finishStreamingMessage,
      executeMicroCard,
      sendMessage,
      triggerChip,
    }),
    [
      effectiveState,
      presencePhase,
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
      isStreaming,
      streamingMessageId,
      liveContext.todayBooked,
      liveContext.dailyLimit,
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
      finishStreamingMessage,
      executeMicroCard,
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
