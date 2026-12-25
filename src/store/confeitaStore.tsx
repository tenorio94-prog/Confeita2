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
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile as updateFirebaseProfile,
  type User,
} from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { toast as sonnerToast } from 'sonner';
import { CATALOG_ITEMS } from '../data/confeitaData';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  createOrderInFirestore,
  createPublicOrderInFirestore,
  deleteProductFromFirestore,
  ensureBakerAccountAndStorefront,
  mapFirestoreOrderToAppOrder,
  mapFirestoreProductToStoreProduct,
  reportOrderPixToFirestore,
  sanitizeSafeId,
  saveStorefrontPatchToFirestore,
  saveUserPrefsToFirestore,
  seedStarterDocsToFirestore,
  syncRestoredBackupToFirestore,
  updateOrderInFirestore,
  upsertProductToFirestore,
  type FirestoreOrderDoc,
  type FirestoreProductDoc,
} from '../services/firestoreSync';
import { mapFirebaseAuthError } from '../utils/authValidation';
import type { ParsedConfeitaBackup } from '../utils/backupCodec';
import { slugifyAtelier } from '../utils/confeita';
import {
  addDaysIso,
  formatIsoDateLocal,
  getOrderBalance,
  type AppOrder,
  type AtelierProfile,
  type OrderPayment,
  type OrderStatus,
  type StoreProduct,
} from '../utils/appEngine';
import type { ClientExtraMetadata, ClientNotesMap } from '../utils/clientMetadata';
import { buildPixCopyPasteCode } from '../utils/pixPayload';

const STORAGE_KEY = 'confeita_v2_state_v1';
const PUBLIC_ORDER_TARGETS_KEY = 'confeita_public_order_targets_v1';
const CLIENT_NOTES_STORAGE_KEY = 'confeita_client_notes_v1';

function loadClientNotes(): ClientNotesMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(CLIENT_NOTES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as ClientNotesMap;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistClientNotes(map: ClientNotesMap) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CLIENT_NOTES_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export interface PublicOrderTarget {
  slug: string;
  ownerId: string;
}

function loadPublicOrderTargets(): Record<string, PublicOrderTarget> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PUBLIC_ORDER_TARGETS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, PublicOrderTarget>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function persistPublicOrderTarget(orderId: string, target: PublicOrderTarget) {
  if (typeof window === 'undefined') return;
  try {
    const map = loadPublicOrderTargets();
    map[orderId] = target;
    window.localStorage.setItem(PUBLIC_ORDER_TARGETS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

interface PersistedState {
  profile: AtelierProfile;
  products: StoreProduct[];
  orders: AppOrder[];
  nextOrderNum: number;
}

export interface UndoToast {
  id: string;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

function getTodayIso(): string {
  return formatIsoDateLocal(new Date());
}

function withAuthorizedPixForOrder(order: AppOrder, profile: AtelierProfile): AppOrder {
  const isAccepted = order.status !== 'Solicitado' && order.status !== 'Cancelado';
  if (!isAccepted) {
    return {
      ...order,
      authorizedPixKey: undefined,
      authorizedPixRecipient: undefined,
      authorizedPixPayload: undefined,
    };
  }
  const pixKey = profile.pixKey?.trim() ?? '';
  if (!pixKey) return order;
  const recipient = profile.pixRecipient?.trim() || profile.atelierName;
  const balance = getOrderBalance(order);
  const neededDeposit = Math.max(0, balance.expectedDepositCents - balance.confirmedCents);
  const amountToPay =
    balance.dueCents > 0
      ? neededDeposit > 0
        ? Math.min(neededDeposit, balance.dueCents)
        : balance.dueCents
      : 0;
  const payload =
    amountToPay > 0
      ? buildPixCopyPasteCode({
          pixKey,
          merchantName: recipient,
          merchantCity: 'BRASIL',
          amountCents: amountToPay,
          txid: order.code,
        })
      : '';
  return {
    ...order,
    authorizedPixKey: pixKey,
    authorizedPixRecipient: recipient,
    authorizedPixPayload: payload || undefined,
  };
}

function buildInitialState(): PersistedState {
  const today = getTodayIso();
  const tomorrow = addDaysIso(today, 1);
  const plus2 = addDaysIso(today, 2);
  const plus3 = addDaysIso(today, 3);
  const plus5 = addDaysIso(today, 5);

  const products: StoreProduct[] = CATALOG_ITEMS.map((item) => ({
    ...item,
    active: true,
  }));

  const orders: AppOrder[] = [
    {
      id: 'ord-1042',
      code: '#CF-1042',
      source: 'link',
      customerName: 'Camila Ferreira',
      phone: '(11) 98412-3019',
      productId: 'bolo-ninho-morango',
      productName: 'Bolo Ninho com Morango',
      sizeLabel: '2 kg (20 fatias)',
      batter: 'Baunilha amanteigada',
      filling: 'Ninho com morangos frescos',
      extras: ['Topo de bolo dourado'],
      deliveryDate: today,
      time: '15:00',
      fulfillment: 'Entrega',
      address: 'Rua Harmonia, 412 · Vila Madalena',
      totalCents: 21000,
      depositPercent: 50,
      status: 'Em produção',
      notes: 'Sem lactose na cobertura · aniversário da Sofia',
      payments: [
        {
          id: 'pay-1042-1',
          amountCents: 10500,
          status: 'Informado',
          method: 'Pix',
          createdAt: new Date(Date.now() - 3600 * 1000 * 2).toISOString(),
          note: 'Cliente avisou pelo link de acompanhamento',
        },
      ],
      createdAt: new Date(Date.now() - 3600 * 1000 * 28).toISOString(),
    },
    {
      id: 'ord-1045',
      code: '#CF-1045',
      source: 'manual',
      customerName: 'Fernanda Oliveira',
      phone: '(11) 97220-8841',
      productId: 'caixa-brigadeiros',
      productName: 'Caixa 16 Brigadeiros Gourmet',
      sizeLabel: '100 unidades (cento)',
      batter: 'Mix 4 sabores da casa',
      filling: 'Caixa com fita dourada',
      deliveryDate: tomorrow,
      time: '11:30',
      fulfillment: 'Retirada',
      totalCents: 33000,
      depositPercent: 50,
      status: 'Confirmado',
      notes: 'Caixa com fita dourada e bilhete "Feliz aniversário, Ju!"',
      payments: [
        {
          id: 'pay-1045-1',
          amountCents: 16500,
          status: 'Conferido',
          method: 'Pix',
          createdAt: new Date(Date.now() - 3600 * 1000 * 18).toISOString(),
        },
      ],
      createdAt: new Date(Date.now() - 3600 * 1000 * 44).toISOString(),
    },
    {
      id: 'ord-1048',
      code: '#CF-1048',
      source: 'link',
      customerName: 'Juliana Mendes',
      phone: '(11) 99103-4420',
      productId: 'bento-cake',
      productName: 'Bento Cake Personalizado',
      sizeLabel: '650 g + 4 brigadeiros',
      batter: 'Baunilha fofinha',
      filling: 'Ninho trufado',
      deliveryDate: today,
      time: '17:30',
      fulfillment: 'Retirada',
      totalCents: 10000,
      depositPercent: 50,
      status: 'Pronto',
      notes: 'Escrever "Parabéns, Lari!" em rosa suave',
      payments: [
        {
          id: 'pay-1048-1',
          amountCents: 5000,
          status: 'Conferido',
          method: 'Pix',
          createdAt: new Date(Date.now() - 3600 * 1000 * 30).toISOString(),
        },
      ],
      createdAt: new Date(Date.now() - 3600 * 1000 * 52).toISOString(),
    },
    {
      id: 'ord-1051',
      code: '#CF-1051',
      source: 'link',
      customerName: 'Beatriz Alencar',
      phone: '(11) 96331-1904',
      productId: 'torta-pistache',
      productName: 'Torta de Pistache e Framboesa',
      sizeLabel: '24 cm (14 fatias)',
      batter: 'Massa sablée tradicional',
      filling: 'Pistache + framboesas frescas',
      deliveryDate: plus2,
      time: '16:00',
      fulfillment: 'Entrega',
      address: 'Av. Sumaré, 1180 · Perdizes',
      totalCents: 22000,
      depositPercent: 50,
      status: 'Confirmado',
      notes: 'Alergia a amendoim na família — atenção à contaminação cruzada',
      payments: [],
      createdAt: new Date(Date.now() - 3600 * 1000 * 10).toISOString(),
    },
    {
      id: 'ord-1054',
      code: '#CF-1054',
      source: 'link',
      customerName: 'Larissa Nogueira',
      phone: '(11) 98845-2210',
      productId: 'bolo-ninho-morango',
      productName: 'Bolo Ninho com Morango',
      sizeLabel: '1,5 kg (15 fatias)',
      batter: 'Chocolate 50%',
      filling: 'Brigadeiro de pistache',
      extras: ['Velinha artesanal'],
      deliveryDate: plus3,
      time: '14:00',
      fulfillment: 'Retirada',
      totalCents: 16500,
      depositPercent: 50,
      status: 'Solicitado',
      notes: 'Decoração lisa com framboesas frescas no topo',
      payments: [],
      createdAt: new Date(Date.now() - 1800 * 1000).toISOString(),
    },
    {
      id: 'ord-1039',
      code: '#CF-1039',
      source: 'manual',
      customerName: 'Camila Ferreira',
      phone: '(11) 98412-3019',
      productId: 'torta-pistache',
      productName: 'Torta de Pistache e Framboesa',
      sizeLabel: '18 cm (8 fatias)',
      batter: 'Massa sablée tradicional',
      filling: 'Pistache + framboesas frescas',
      deliveryDate: plus5,
      time: '18:00',
      fulfillment: 'Retirada',
      totalCents: 15800,
      depositPercent: 50,
      status: 'Confirmado',
      notes: 'Sem lactose se possível',
      payments: [
        {
          id: 'pay-1039-1',
          amountCents: 15800,
          status: 'Conferido',
          method: 'Pix',
          createdAt: new Date(Date.now() - 3600 * 1000 * 48).toISOString(),
        },
      ],
      createdAt: new Date(Date.now() - 3600 * 1000 * 72).toISOString(),
    },
  ];

  const todayWeekday = new Date().getDay();
  const defaultClosedWeekday = todayWeekday === 1 ? 0 : 1;

  const defaultProfile: AtelierProfile = {
    atelierName: 'Doceria da Marina',
    slug: 'doceria-da-marina',
    bio: 'Bolos de festa, tortas autorais e brigadeiros feitos no dia em São Paulo. Pedidos sob encomenda com 48h de antecedência.',
    instagram: '@doceriadamarina',
    whatsapp: '(11) 98765-4321',
    email: 'marina@doceriadamarina.com.br',
    pixKey: 'pix@doceriadamarina.com.br',
    pixRecipient: 'Marina Vasconcelos',
    paletteId: 'morango',
    depositPercent: 50,
    minLeadHours: 48,
    dailyLimit: 4,
    closedWeekdays: [defaultClosedWeekday],
    blockedDates: [],
    deliveryFeeMode: 'consult',
    deliveryFeeCents: 0,
    whatsappTone: 'carinhoso',
    plan: 'gratis',
    isAuthenticated: false,
  };

  return {
    profile: defaultProfile,
    products,
    orders: orders.map((ord) => withAuthorizedPixForOrder(ord, defaultProfile)),
    nextOrderNum: 1055,
  };
}

function loadState(): PersistedState {
  if (typeof window === 'undefined') return buildInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    if (!parsed.profile || !Array.isArray(parsed.products) || !Array.isArray(parsed.orders)) {
      return buildInitialState();
    }
    return {
      profile: { ...buildInitialState().profile, ...parsed.profile },
      products: parsed.products,
      orders: parsed.orders,
      nextOrderNum: typeof parsed.nextOrderNum === 'number' ? parsed.nextOrderNum : 1060,
    };
  } catch {
    return buildInitialState();
  }
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface ConfeitaStoreContextValue {
  todayIso: string;
  authReady: boolean;
  firebaseUser: User | null;
  cloudSynced: boolean;
  cloudSeeded: boolean;
  profile: AtelierProfile;
  products: StoreProduct[];
  orders: AppOrder[];
  clientNotesByKey: ClientNotesMap;
  toast: UndoToast | null;
  dismissToast: () => void;
  showToast: (message: string, undo?: { label: string; onUndo: () => void }) => void;
  signInWithGoogle: (options?: {
    plan?: 'gratis' | 'mensal' | 'anual';
  }) => Promise<AuthActionResult>;
  signUpWithEmail: (params: {
    atelierName: string;
    email: string;
    password: string;
    plan?: 'gratis' | 'mensal' | 'anual';
  }) => Promise<AuthActionResult>;
  signInWithEmail: (params: {
    email: string;
    password: string;
  }) => Promise<AuthActionResult>;
  sendPasswordReset: (email: string) => Promise<AuthActionResult>;
  seedExampleDataToCloud: () => Promise<void>;
  updateProfile: (patch: Partial<AtelierProfile>) => void;
  completeAuth: (params: {
    atelierName?: string;
    email: string;
    whatsapp?: string;
    plan?: 'gratis' | 'mensal' | 'anual';
  }) => void;
  logout: () => Promise<void>;
  createOrder: (
    draft: Omit<AppOrder, 'id' | 'code' | 'payments' | 'createdAt'> & {
      initialPaidCents?: number;
    },
    targetStorefront?: PublicOrderTarget
  ) => AppOrder;
  updateOrder: (orderId: string, patch: Partial<AppOrder>) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  recordPayment: (
    orderId: string,
    payment: Omit<OrderPayment, 'id' | 'createdAt'>
  ) => void;
  confirmReportedPayments: (orderId: string) => void;
  cancelOrderWithUndo: (orderId: string) => void;
  upsertProduct: (product: StoreProduct) => void;
  toggleProductActive: (productId: string) => void;
  deleteProduct: (productId: string) => void;
  updateClientNotes: (clientKey: string, patch: ClientExtraMetadata) => void;
  restoreBackup: (parsed: ParsedConfeitaBackup) => void;
  resetDemoData: () => void;
}

const ConfeitaStoreContext = createContext<ConfeitaStoreContextValue | null>(null);

export function ConfeitaStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [clientNotesByKey, setClientNotesByKey] = useState<ClientNotesMap>(() =>
    loadClientNotes()
  );
  const [toast, setToast] = useState<UndoToast | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [cloudSlug, setCloudSlug] = useState<string | null>(null);
  const [cloudSeeded, setCloudSeeded] = useState(false);

  const todayIso = useMemo(() => getTodayIso(), []);
  const profileDebounceRef = useRef<number | null>(null);
  const pendingSignupMetaRef = useRef<{
    atelierName?: string;
    plan?: 'gratis' | 'mensal' | 'anual';
  } | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const isCloudActive = Boolean(firebaseUser && cloudSlug);

  // Persist local demo state when not signed into Firebase cloud
  useEffect(() => {
    if (isCloudActive) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted sandboxes
    }
  }, [state, isCloudActive]);

  const showToast = useCallback(
    (message: string, undo?: { label: string; onUndo: () => void }) => {
      const id = `toast-${Date.now()}`;
      setToast({
        id,
        message,
        undoLabel: undo?.label,
        onUndo: undo?.onUndo,
      });
      sonnerToast(message, {
        id,
        duration: 4600,
        action: undo
          ? {
              label: undo.label,
              onClick: () => {
                undo.onUndo();
              },
            }
          : undefined,
      });
    },
    []
  );

  const dismissToast = useCallback(() => {
    setToast(null);
    sonnerToast.dismiss();
  }, []);

  // Firebase Auth listener (anonymous storefront sessions never bootstrap baker state)
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user || user.isAnonymous) {
        setFirebaseUser(null);
        setCloudSlug(null);
        setCloudSeeded(false);
        setAuthReady(true);
        return;
      }

      setFirebaseUser(user);

      try {
        const defaults = buildInitialState().profile;
        const pendingMeta = pendingSignupMetaRef.current;
        pendingSignupMetaRef.current = null;
        const { account, storefront } = await ensureBakerAccountAndStorefront({
          uid: user.uid,
          email: user.email || 'confeiteira@confeita.app',
          displayName: user.displayName,
          preferredAtelierName: pendingMeta?.atelierName,
          preferredPlan: pendingMeta?.plan,
          defaultProfile: defaults,
        });

        setCloudSlug(account.slug);
        setCloudSeeded(Boolean(account.seeded));
        setState((prev) => ({
          ...prev,
          nextOrderNum: account.nextOrderNum,
          profile: {
            atelierName: storefront.atelierName,
            slug: storefront.slug,
            bio: storefront.bio,
            instagram: storefront.instagram,
            whatsapp: storefront.whatsapp,
            email: account.email,
            pixKey: account.pixKey ?? storefront.pixKey ?? '',
            pixRecipient: account.pixRecipient ?? storefront.pixRecipient ?? storefront.atelierName,
            paletteId: storefront.paletteId,
            depositPercent: storefront.depositPercent,
            minLeadHours: storefront.minLeadHours,
            dailyLimit: storefront.dailyLimit,
            closedWeekdays: storefront.closedWeekdays,
            blockedDates: storefront.blockedDates,
            deliveryFeeMode: storefront.deliveryFeeMode ?? 'consult',
            deliveryFeeCents: storefront.deliveryFeeCents ?? 0,
            whatsappTone: account.whatsappTone,
            plan: account.plan,
            isAuthenticated: true,
          },
        }));
      } catch (err) {
        console.error('Failed to initialize Firebase baker session:', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  // Live Firestore subscriptions (gated strictly on authReady + firebaseUser + cloudSlug)
  const activeUid = firebaseUser?.uid ?? null;
  useEffect(() => {
    if (!authReady || !activeUid || !cloudSlug) return;

    const prodPath = `storefronts/${cloudSlug}/products`;
    const prodQuery = query(
      collection(db, 'storefronts', cloudSlug, 'products'),
      where('ownerId', '==', activeUid),
      limit(50)
    );
    const unsubProducts = onSnapshot(
      prodQuery,
      (snap) => {
        const nextProducts = snap.docs.map((d) =>
          mapFirestoreProductToStoreProduct(d.id, d.data() as FirestoreProductDoc)
        );
        setState((prev) => ({ ...prev, products: nextProducts }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, prodPath);
      }
    );

    const ordPath = `storefronts/${cloudSlug}/orders`;
    const ordQuery = query(
      collection(db, 'storefronts', cloudSlug, 'orders'),
      where('ownerId', '==', activeUid),
      limit(100)
    );
    const unsubOrders = onSnapshot(
      ordQuery,
      (snap) => {
        const nextOrders = snap.docs.map((d) =>
          mapFirestoreOrderToAppOrder(d.id, d.data() as FirestoreOrderDoc)
        );
        setState((prev) => ({ ...prev, orders: nextOrders }));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, ordPath);
      }
    );

    return () => {
      unsubProducts();
      unsubOrders();
    };
  }, [authReady, activeUid, cloudSlug]);

  const signInWithGoogle = useCallback(
    async (options?: { plan?: 'gratis' | 'mensal' | 'anual' }): Promise<AuthActionResult> => {
      if (options?.plan) {
        pendingSignupMetaRef.current = { plan: options.plan };
      }
      try {
        await signInWithPopup(auth, googleProvider);
        showToast('Conta Google conectada.');
        return { ok: true };
      } catch (err) {
        pendingSignupMetaRef.current = null;
        console.error('Google Sign-In failed:', err);
        return { ok: false, error: mapFirebaseAuthError(err) };
      }
    },
    [showToast]
  );

  const signUpWithEmail = useCallback(
    async (params: {
      atelierName: string;
      email: string;
      password: string;
      plan?: 'gratis' | 'mensal' | 'anual';
    }): Promise<AuthActionResult> => {
      const cleanName = params.atelierName.trim();
      const cleanEmail = params.email.trim();
      pendingSignupMetaRef.current = {
        atelierName: cleanName,
        plan: params.plan ?? 'gratis',
      };
      try {
        const credential = await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          params.password
        );
        if (cleanName) {
          await updateFirebaseProfile(credential.user, {
            displayName: cleanName,
          }).catch(() => {
            // Non-blocking profile display name update
          });
        }
        void sendEmailVerification(credential.user).catch(() => {
          // Non-blocking verification email dispatch
        });
        showToast('Conta criada. Bem-vinda ao Confeita.');
        return { ok: true };
      } catch (err) {
        pendingSignupMetaRef.current = null;
        console.error('Email Sign-Up failed:', err);
        return { ok: false, error: mapFirebaseAuthError(err) };
      }
    },
    [showToast]
  );

  const signInWithEmail = useCallback(
    async (params: { email: string; password: string }): Promise<AuthActionResult> => {
      try {
        await signInWithEmailAndPassword(auth, params.email.trim(), params.password);
        showToast('Bem-vinda de volta ao painel.');
        return { ok: true };
      } catch (err) {
        console.error('Email Sign-In failed:', err);
        return { ok: false, error: mapFirebaseAuthError(err) };
      }
    },
    [showToast]
  );

  const sendPasswordReset = useCallback(
    async (email: string): Promise<AuthActionResult> => {
      try {
        await sendPasswordResetEmail(auth, email.trim());
        return { ok: true };
      } catch (err) {
        console.error('Password Reset failed:', err);
        return { ok: false, error: mapFirebaseAuthError(err) };
      }
    },
    []
  );

  const seedExampleDataToCloud = useCallback(async () => {
    if (!firebaseUser || !cloudSlug || cloudSeeded) return;
    const starter = buildInitialState();
    await seedStarterDocsToFirestore({
      uid: firebaseUser.uid,
      slug: cloudSlug,
      products: starter.products,
      orders: starter.orders,
    });
    setCloudSeeded(true);
    showToast('Cardápio e encomendas de exemplo carregados na nuvem.');
  }, [firebaseUser, cloudSlug, cloudSeeded, showToast]);

  const updateProfile = useCallback(
    (patch: Partial<AtelierProfile>) => {
      setState((prev) => {
        const nextName = patch.atelierName ?? prev.profile.atelierName;
        // Keep slug stable when synced to Firestore document key
        const nextSlug = isCloudActive
          ? prev.profile.slug
          : patch.slug !== undefined
            ? slugifyAtelier(patch.slug)
            : patch.atelierName !== undefined
              ? slugifyAtelier(nextName)
              : prev.profile.slug;

        const nextProfile: AtelierProfile = {
          ...prev.profile,
          ...patch,
          slug: nextSlug,
        };

        if (isCloudActive && firebaseUser && cloudSlug) {
          if (profileDebounceRef.current) {
            window.clearTimeout(profileDebounceRef.current);
          }
          profileDebounceRef.current = window.setTimeout(() => {
            void saveStorefrontPatchToFirestore(cloudSlug, nextProfile);
            if (
              patch.whatsappTone !== undefined ||
              patch.plan !== undefined ||
              patch.pixKey !== undefined ||
              patch.pixRecipient !== undefined
            ) {
              void saveUserPrefsToFirestore(firebaseUser.uid, {
                pixKey: nextProfile.pixKey,
                pixRecipient: nextProfile.pixRecipient,
                whatsappTone: nextProfile.whatsappTone,
                plan: nextProfile.plan,
              });
            }
          }, 1100);
        }

        return {
          ...prev,
          profile: nextProfile,
        };
      });
    },
    [isCloudActive, firebaseUser, cloudSlug]
  );

  const completeAuth = useCallback(
    (params: {
      atelierName?: string;
      email: string;
      whatsapp?: string;
      plan?: 'gratis' | 'mensal' | 'anual';
    }) => {
      setState((prev) => {
        const name = params.atelierName?.trim() || prev.profile.atelierName;
        return {
          ...prev,
          profile: {
            ...prev.profile,
            atelierName: name,
            slug: slugifyAtelier(name),
            email: params.email.trim(),
            whatsapp: params.whatsapp?.trim() || prev.profile.whatsapp,
            plan: params.plan ?? prev.profile.plan,
            isAuthenticated: true,
          },
        };
      });
    },
    []
  );

  const logout = useCallback(async () => {
    if (firebaseUser) {
      await signOut(auth);
      setState(buildInitialState());
      return;
    }
    setState((prev) => ({
      ...prev,
      profile: { ...prev.profile, isAuthenticated: false },
    }));
  }, [firebaseUser]);

  const createOrder = useCallback(
    (
      draft: Omit<AppOrder, 'id' | 'code' | 'payments' | 'createdAt'> & {
        initialPaidCents?: number;
      },
      targetStorefront?: PublicOrderTarget
    ): AppOrder => {
      const num = stateRef.current.nextOrderNum;
      const code = `#CF-${num}`;
      const payments: OrderPayment[] =
        draft.initialPaidCents && draft.initialPaidCents > 0
          ? [
              {
                id: `pay-${num}-1`,
                amountCents: draft.initialPaidCents,
                status: 'Conferido',
                method: 'Pix',
                createdAt: new Date().toISOString(),
              },
            ]
          : [];
      const { initialPaidCents: _omit, ...rest } = draft;
      const baseCreated: AppOrder = {
        ...rest,
        id: sanitizeSafeId(`ord-${num}-${Date.now()}`),
        code,
        payments,
        createdAt: new Date().toISOString(),
      };
      const created = withAuthorizedPixForOrder(baseCreated, stateRef.current.profile);

      setState((prev) => ({
        ...prev,
        orders: [created, ...prev.orders],
        nextOrderNum: num + 1,
      }));

      const isBakerOwnStorefront =
        isCloudActive &&
        firebaseUser &&
        cloudSlug &&
        (!targetStorefront || targetStorefront.slug === cloudSlug);

      if (isBakerOwnStorefront && firebaseUser && cloudSlug) {
        void createOrderInFirestore(
          firebaseUser.uid,
          firebaseUser.uid,
          cloudSlug,
          created
        );
        void saveUserPrefsToFirestore(firebaseUser.uid, {
          nextOrderNum: num + 1,
        });
      } else if (draft.source === 'link' && targetStorefront?.slug && targetStorefront?.ownerId) {
        void (async () => {
          try {
            const activeCustomer =
              auth.currentUser ?? (await signInAnonymously(auth)).user;
            if (!activeCustomer?.uid) return;
            const saved = await createPublicOrderInFirestore(
              targetStorefront.ownerId,
              activeCustomer.uid,
              targetStorefront.slug,
              created
            );
            if (saved) {
              persistPublicOrderTarget(created.id, targetStorefront);
            }
          } catch {
            // Silent fallback to local/WhatsApp flow if Anonymous Auth is disabled
          }
        })();
      }

      return created;
    },
    [isCloudActive, firebaseUser, cloudSlug]
  );

  const updateOrder = useCallback(
    (orderId: string, patch: Partial<AppOrder>) => {
      let updated: AppOrder | null = null;
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id === orderId) {
            updated = withAuthorizedPixForOrder({ ...o, ...patch }, prev.profile);
            return updated;
          }
          return o;
        }),
      }));

      if (isCloudActive && firebaseUser && cloudSlug && updated) {
        void updateOrderInFirestore(
          firebaseUser.uid,
          firebaseUser.uid,
          cloudSlug,
          updated
        );
      }
    },
    [isCloudActive, firebaseUser, cloudSlug]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      let prevStatus: OrderStatus | null = null;
      let orderCode = '';
      let updatedOrder: AppOrder | null = null;
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id === orderId) {
            prevStatus = o.status;
            orderCode = o.code;
            updatedOrder = withAuthorizedPixForOrder({ ...o, status }, prev.profile);
            return updatedOrder;
          }
          return o;
        }),
      }));

      if (isCloudActive && firebaseUser && cloudSlug && updatedOrder) {
        void updateOrderInFirestore(
          firebaseUser.uid,
          firebaseUser.uid,
          cloudSlug,
          updatedOrder
        );
      }

      if (prevStatus && prevStatus !== status) {
        const restore = prevStatus;
        const isTerminal = status === 'Cancelado' || status === 'Entregue';
        if (isCloudActive && isTerminal) {
          showToast(`${orderCode} finalizado como ${status}.`);
        } else {
          showToast(`${orderCode} atualizado para ${status}.`, {
            label: 'Desfazer',
            onUndo: () => {
              updateOrder(orderId, { status: restore });
              setToast(null);
            },
          });
        }
      }
    },
    [isCloudActive, firebaseUser, cloudSlug, showToast, updateOrder]
  );

  const recordPayment = useCallback(
    (orderId: string, payment: Omit<OrderPayment, 'id' | 'createdAt'>) => {
      const payId = `pay-${Date.now()}`;
      const newPayment: OrderPayment = {
        ...payment,
        id: payId,
        createdAt: new Date().toISOString(),
      };
      const existing = stateRef.current.orders.find((o) => o.id === orderId) ?? null;
      const updatedOrder: AppOrder | null = existing
        ? {
            ...existing,
            payments: [...existing.payments, newPayment],
          }
        : null;

      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                payments: [...o.payments, newPayment],
              }
            : o
        ),
      }));

      if (isCloudActive && firebaseUser && cloudSlug && updatedOrder) {
        void updateOrderInFirestore(
          firebaseUser.uid,
          firebaseUser.uid,
          cloudSlug,
          updatedOrder
        );
      } else if (payment.status === 'Informado' && updatedOrder) {
        const target = loadPublicOrderTargets()[orderId];
        if (target?.slug) {
          const totalReportedCents = Math.min(
            updatedOrder.totalCents,
            updatedOrder.payments
              .filter((p) => p.status === 'Informado')
              .reduce((sum, p) => sum + Math.round(p.amountCents), 0)
          );
          void reportOrderPixToFirestore(target.slug, orderId, totalReportedCents);
        }
      }

      if (payment.status === 'Conferido') {
        showToast('Pagamento conferido e somado ao caixa.', {
          label: 'Desfazer',
          onUndo: () => {
            const current = stateRef.current.orders.find((o) => o.id === orderId);
            if (current) {
              updateOrder(orderId, {
                payments: current.payments.filter((p) => p.id !== payId),
              });
            }
            setToast(null);
          },
        });
      }
    },
    [isCloudActive, firebaseUser, cloudSlug, showToast, updateOrder]
  );

  const confirmReportedPayments = useCallback(
    (orderId: string) => {
      let affectedIds: string[] = [];
      let updatedOrder: AppOrder | null = null;
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => {
          if (o.id !== orderId) return o;
          affectedIds = o.payments
            .filter((p) => p.status === 'Informado')
            .map((p) => p.id);
          updatedOrder = {
            ...o,
            payments: o.payments.map((p) =>
              p.status === 'Informado' ? { ...p, status: 'Conferido' } : p
            ),
          };
          return updatedOrder;
        }),
      }));

      if (isCloudActive && firebaseUser && cloudSlug && updatedOrder) {
        void updateOrderInFirestore(
          firebaseUser.uid,
          firebaseUser.uid,
          cloudSlug,
          updatedOrder
        );
      }

      if (affectedIds.length > 0) {
        const revertIds = [...affectedIds];
        showToast('Pix conferido e somado ao caixa.', {
          label: 'Desfazer',
          onUndo: () => {
            const current = stateRef.current.orders.find((o) => o.id === orderId);
            if (current) {
              updateOrder(orderId, {
                payments: current.payments.map((p) =>
                  revertIds.includes(p.id) ? { ...p, status: 'Informado' } : p
                ),
              });
            }
            setToast(null);
          },
        });
      }
    },
    [isCloudActive, firebaseUser, cloudSlug, showToast, updateOrder]
  );

  const cancelOrderWithUndo = useCallback(
    (orderId: string) => {
      updateOrderStatus(orderId, 'Cancelado');
    },
    [updateOrderStatus]
  );

  const upsertProduct = useCallback(
    (product: StoreProduct) => {
      const safeProd: StoreProduct = {
        ...product,
        id: sanitizeSafeId(product.id),
      };
      const exists = stateRef.current.products.some((p) => p.id === safeProd.id);

      setState((prev) => ({
        ...prev,
        products: exists
          ? prev.products.map((p) => (p.id === safeProd.id ? safeProd : p))
          : [safeProd, ...prev.products],
      }));

      if (isCloudActive && firebaseUser && cloudSlug) {
        void upsertProductToFirestore(firebaseUser.uid, cloudSlug, safeProd, exists);
      }

      showToast(`${safeProd.name} salvo no seu cardápio.`);
    },
    [isCloudActive, firebaseUser, cloudSlug, showToast]
  );

  const toggleProductActive = useCallback(
    (productId: string) => {
      let updatedProd: StoreProduct | null = null;
      setState((prev) => ({
        ...prev,
        products: prev.products.map((p) => {
          if (p.id === productId) {
            updatedProd = { ...p, active: !p.active };
            return updatedProd;
          }
          return p;
        }),
      }));

      if (isCloudActive && firebaseUser && cloudSlug && updatedProd) {
        void upsertProductToFirestore(firebaseUser.uid, cloudSlug, updatedProd, true);
      }
    },
    [isCloudActive, firebaseUser, cloudSlug]
  );

  const deleteProduct = useCallback(
    (productId: string) => {
      const removed = stateRef.current.products.find((p) => p.id === productId);
      setState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== productId),
      }));

      if (isCloudActive && cloudSlug) {
        void deleteProductFromFirestore(cloudSlug, productId);
      }

      if (removed) {
        const restore = removed;
        showToast(`${restore.name} removido da vitrine.`, {
          label: 'Desfazer',
          onUndo: () => {
            upsertProduct(restore);
            setToast(null);
          },
        });
      }
    },
    [isCloudActive, cloudSlug, showToast, upsertProduct]
  );

  const updateClientNotes = useCallback(
    (clientKey: string, patch: ClientExtraMetadata) => {
      setClientNotesByKey((prev) => {
        const current = prev[clientKey] ?? {};
        const nextEntry: ClientExtraMetadata = {
          birthdayMmDd:
            patch.birthdayMmDd !== undefined
              ? patch.birthdayMmDd.trim() || undefined
              : current.birthdayMmDd,
          notes:
            patch.notes !== undefined
              ? patch.notes.trim() || undefined
              : current.notes,
        };
        const nextMap: ClientNotesMap = { ...prev };
        if (!nextEntry.birthdayMmDd && !nextEntry.notes) {
          delete nextMap[clientKey];
        } else {
          nextMap[clientKey] = nextEntry;
        }
        persistClientNotes(nextMap);
        return nextMap;
      });
      showToast('Anotação da cliente salva.');
    },
    [showToast]
  );

  const restoreBackup = useCallback(
    (parsed: ParsedConfeitaBackup) => {
      const nextSlug = isCloudActive && cloudSlug ? cloudSlug : parsed.profile.slug;
      const hydratedProfile: AtelierProfile = {
        ...parsed.profile,
        slug: nextSlug,
        isAuthenticated: isCloudActive ? true : stateRef.current.profile.isAuthenticated,
      };
      const hydratedOrders = parsed.orders.map((ord) =>
        withAuthorizedPixForOrder(ord, hydratedProfile)
      );

      setState({
        profile: hydratedProfile,
        products: parsed.products,
        orders: hydratedOrders,
        nextOrderNum: parsed.nextOrderNum,
      });

      setClientNotesByKey(parsed.clientNotesByKey);
      persistClientNotes(parsed.clientNotesByKey);

      if (isCloudActive && firebaseUser && cloudSlug) {
        void syncRestoredBackupToFirestore({
          uid: firebaseUser.uid,
          slug: cloudSlug,
          profile: hydratedProfile,
          products: parsed.products,
          orders: hydratedOrders,
          nextOrderNum: parsed.nextOrderNum,
        });
      }

      showToast(
        `Backup restaurado: ${parsed.summary.productsCount} doces e ${parsed.summary.ordersCount} encomendas.`
      );
    },
    [isCloudActive, firebaseUser, cloudSlug, showToast]
  );

  const resetDemoData = useCallback(() => {
    if (isCloudActive) {
      showToast('Sua conta está salva na nuvem. Clique em Sair da conta para voltar à demonstração.');
      return;
    }
    const fresh = buildInitialState();
    setState(fresh);
    showToast('Dados de demonstração restaurados.');
  }, [isCloudActive, showToast]);

  const value = useMemo<ConfeitaStoreContextValue>(
    () => ({
      todayIso,
      authReady,
      firebaseUser,
      cloudSynced: isCloudActive,
      cloudSeeded,
      profile: state.profile,
      products: state.products,
      orders: state.orders,
      clientNotesByKey,
      toast,
      dismissToast,
      showToast,
      signInWithGoogle,
      signUpWithEmail,
      signInWithEmail,
      sendPasswordReset,
      seedExampleDataToCloud,
      updateProfile,
      completeAuth,
      logout,
      createOrder,
      updateOrder,
      updateOrderStatus,
      recordPayment,
      confirmReportedPayments,
      cancelOrderWithUndo,
      upsertProduct,
      toggleProductActive,
      deleteProduct,
      updateClientNotes,
      restoreBackup,
      resetDemoData,
    }),
    [
      todayIso,
      authReady,
      firebaseUser,
      isCloudActive,
      cloudSeeded,
      state.profile,
      state.products,
      state.orders,
      clientNotesByKey,
      toast,
      dismissToast,
      showToast,
      signInWithGoogle,
      signUpWithEmail,
      signInWithEmail,
      sendPasswordReset,
      seedExampleDataToCloud,
      updateProfile,
      completeAuth,
      logout,
      createOrder,
      updateOrder,
      updateOrderStatus,
      recordPayment,
      confirmReportedPayments,
      cancelOrderWithUndo,
      upsertProduct,
      toggleProductActive,
      deleteProduct,
      updateClientNotes,
      restoreBackup,
      resetDemoData,
    ]
  );

  return (
    <ConfeitaStoreContext.Provider value={value}>
      {children}
    </ConfeitaStoreContext.Provider>
  );
}

export function useConfeitaStore(): ConfeitaStoreContextValue {
  const ctx = useContext(ConfeitaStoreContext);
  if (!ctx) {
    throw new Error('useConfeitaStore must be used inside ConfeitaStoreProvider');
  }
  return ctx;
}
