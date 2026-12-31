import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  type AppOrder,
  type AtelierProfile,
  type DeliveryFeeMode,
  type OrderPayment,
  type StoreProduct,
} from '../utils/appEngine';
import { slugifyAtelier } from '../utils/confeita';

function clip(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > max ? s.slice(0, max) : s;
}

export function sanitizeSafeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

export function sanitizeSlug(raw: string, uidSuffix?: string): string {
  const base = slugifyAtelier(raw)
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 48);
  const safeBase = base.length >= 2 ? base : 'confeitaria';
  if (!uidSuffix) return safeBase.slice(0, 64);
  const shortUid = uidSuffix.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6);
  return `${safeBase}-${shortUid}`.slice(0, 64);
}

export interface FirestoreUserAccountDoc {
  ownerId: string;
  email: string;
  slug: string;
  pixKey?: string;
  pixRecipient?: string;
  whatsappTone: 'carinhoso' | 'direto';
  plan: 'gratis' | 'mensal' | 'anual';
  nextOrderNum: number;
  seeded: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

/**
 * Public storefront document. Strictly excludes Pix keys and recipients so
 * public `/p/[slug]` queries never expose private payment credentials.
 */
export interface FirestoreStorefrontDoc {
  ownerId: string;
  slug: string;
  atelierName: string;
  bio: string;
  instagram: string;
  whatsapp: string;
  paletteId: AtelierProfile['paletteId'];
  depositPercent: AtelierProfile['depositPercent'];
  minLeadHours: AtelierProfile['minLeadHours'];
  dailyLimit: number;
  closedWeekdays: number[];
  blockedDates: string[];
  deliveryFeeMode?: DeliveryFeeMode;
  deliveryFeeCents?: number;
  /** Legacy fields read-only during migration; never written on new/updated storefronts. */
  pixKey?: string;
  pixRecipient?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FirestoreProductDoc {
  ownerId: string;
  name: string;
  category: string;
  subtitle: string;
  basePriceCents: number;
  image: string;
  alt: string;
  active: boolean;
  allowCustomPhrase?: boolean;
  sizes: Array<{ label: string; addCents: number }>;
  batters: string[];
  fillings: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FirestoreOrderDoc {
  ownerId: string;
  customerUid: string;
  code: string;
  source: 'link' | 'manual';
  customerName: string;
  phone: string;
  productId: string;
  productName: string;
  sizeLabel: string;
  batter: string;
  filling: string;
  extras: string[];
  deliveryDate: string;
  time: string;
  fulfillment: 'Entrega' | 'Retirada';
  address: string;
  totalCents: number;
  depositPercent: AtelierProfile['depositPercent'];
  status: AppOrder['status'];
  notes: string;
  confirmedPaidCents: number;
  reportedPaidCents: number;
  authorizedPixKey?: string;
  authorizedPixRecipient?: string;
  authorizedPixPayload?: string;
  readyPhotoDataUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export function mapFirestoreOrderToAppOrder(
  id: string,
  data: FirestoreOrderDoc
): AppOrder {
  const createdIso = data.createdAt?.toDate?.().toISOString() ?? new Date().toISOString();
  const payments: OrderPayment[] = [];
  if (data.confirmedPaidCents > 0) {
    payments.push({
      id: `${id}-confirmed`,
      amountCents: data.confirmedPaidCents,
      status: 'Conferido',
      method: 'Pix',
      createdAt: createdIso,
    });
  }
  if (data.reportedPaidCents > 0) {
    payments.push({
      id: `${id}-reported`,
      amountCents: data.reportedPaidCents,
      status: 'Informado',
      method: 'Pix',
      createdAt: createdIso,
      note: 'Avisado pela cliente',
    });
  }
  const isAccepted = data.status !== 'Solicitado' && data.status !== 'Cancelado';
  return {
    id,
    code: data.code,
    source: data.source,
    customerName: data.customerName,
    phone: data.phone,
    productId: data.productId || undefined,
    productName: data.productName,
    sizeLabel: data.sizeLabel,
    batter: data.batter || undefined,
    filling: data.filling || undefined,
    extras: data.extras.length > 0 ? data.extras : undefined,
    deliveryDate: data.deliveryDate,
    time: data.time,
    fulfillment: data.fulfillment,
    address: data.address || undefined,
    totalCents: data.totalCents,
    depositPercent: data.depositPercent,
    status: data.status,
    notes: data.notes,
    payments,
    createdAt: createdIso,
    authorizedPixKey: isAccepted ? data.authorizedPixKey || undefined : undefined,
    authorizedPixRecipient: isAccepted ? data.authorizedPixRecipient || undefined : undefined,
    authorizedPixPayload: isAccepted ? data.authorizedPixPayload || undefined : undefined,
    readyPhotoDataUrl: data.readyPhotoDataUrl || undefined,
  };
}

export function mapFirestoreProductToStoreProduct(
  id: string,
  data: FirestoreProductDoc
): StoreProduct {
  return {
    id,
    name: data.name,
    category: data.category,
    subtitle: data.subtitle,
    basePriceCents: data.basePriceCents,
    image: data.image,
    alt: data.alt,
    active: data.active,
    allowCustomPhrase: data.allowCustomPhrase,
    sizes: data.sizes,
    batters: data.batters,
    fillings: data.fillings,
  };
}

export function buildSanitizedProductPayload(
  uid: string,
  product: StoreProduct,
  isCreate: boolean
): Record<string, unknown> {
  const safeSizes = (product.sizes.length > 0
    ? product.sizes
    : [{ label: 'Tamanho padrão', addCents: 0 }]
  )
    .slice(0, 10)
    .map((s) => ({
      label: clip(s.label, 80, 'Tamanho padrão'),
      addCents: Math.max(0, Math.min(5000000, Math.round(s.addCents || 0))),
    }));

  const payload: Record<string, unknown> = {
    ownerId: uid,
    name: clip(product.name, 100, 'Doce artesanal'),
    category: clip(product.category, 60, 'Bolos de festa'),
    subtitle: clip(product.subtitle, 260, ''),
    basePriceCents: Math.max(100, Math.min(5000000, Math.round(product.basePriceCents || 10000))),
    image: clip(product.image, 200000, '/src/assets/images/fresh_cake_morango_ninho_1797800793635.jpg'),
    alt: clip(product.alt, 220, product.name),
    active: Boolean(product.active),
    sizes: safeSizes,
    batters: product.batters.slice(0, 12).map((b) => clip(b, 80)).filter(Boolean),
    fillings: product.fillings.slice(0, 12).map((f) => clip(f, 100)).filter(Boolean),
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

export function buildSanitizedOrderPayload(
  ownerId: string,
  customerUid: string,
  order: AppOrder,
  isCreate: boolean
): Record<string, unknown> {
  const totalCents = Math.max(100, Math.min(5000000, Math.round(order.totalCents || 10000)));
  const confirmedPaidCents = Math.min(
    totalCents,
    Math.max(
      0,
      order.payments
        .filter((p) => p.status === 'Conferido')
        .reduce((s, p) => s + Math.round(p.amountCents), 0)
    )
  );
  const reportedPaidCents = Math.min(
    totalCents,
    Math.max(
      0,
      order.payments
        .filter((p) => p.status === 'Informado')
        .reduce((s, p) => s + Math.round(p.amountCents), 0)
    )
  );

  const validCode = /^#CF-[0-9]{1,8}$/.test(order.code)
    ? order.code
    : `#CF-${Math.floor(1000 + Math.random() * 8999)}`;
  const validDate = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(order.deliveryDate)
    ? order.deliveryDate
    : new Date().toISOString().slice(0, 10);
  const validTime = /^[0-9]{2}:[0-9]{2}$/.test(order.time) ? order.time : '15:00';

  const isAccepted = order.status !== 'Solicitado' && order.status !== 'Cancelado';

  const payload: Record<string, unknown> = {
    ownerId,
    customerUid,
    code: validCode,
    source: order.source === 'link' ? 'link' : 'manual',
    customerName: clip(order.customerName, 100, 'Cliente'),
    phone: clip(order.phone, 30, '(11) 99999-0000').padEnd(4, '0'),
    productId: clip(order.productId, 128, ''),
    productName: clip(order.productName, 120, 'Encomenda artesanal'),
    sizeLabel: clip(order.sizeLabel, 80, 'Padrão'),
    batter: clip(order.batter, 80, ''),
    filling: clip(order.filling, 100, ''),
    extras: (order.extras ?? []).slice(0, 10).map((e) => clip(e, 80)).filter(Boolean),
    deliveryDate: validDate,
    time: validTime,
    fulfillment: order.fulfillment === 'Entrega' ? 'Entrega' : 'Retirada',
    address: clip(order.address, 220, ''),
    totalCents,
    depositPercent:
      order.depositPercent === 30 || order.depositPercent === 100
        ? order.depositPercent
        : 50,
    status: order.status,
    notes: clip(order.notes, 500, ''),
    confirmedPaidCents,
    reportedPaidCents,
    authorizedPixKey: isAccepted ? clip(order.authorizedPixKey, 120, '') : '',
    authorizedPixRecipient: isAccepted ? clip(order.authorizedPixRecipient, 80, '') : '',
    authorizedPixPayload: isAccepted ? clip(order.authorizedPixPayload, 600, '') : '',
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

export async function ensureBakerAccountAndStorefront(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  preferredAtelierName?: string;
  preferredPlan?: 'gratis' | 'mensal' | 'anual';
  defaultProfile: AtelierProfile;
}): Promise<{
  account: FirestoreUserAccountDoc;
  storefront: FirestoreStorefrontDoc;
}> {
  const { uid, email, displayName, preferredAtelierName, preferredPlan, defaultProfile } = params;
  const userPath = `users/${uid}`;

  try {
    const userRef = doc(db, 'users', uid);
    const userSnap = await getDoc(userRef);

    if (userSnap.exists()) {
      const account = userSnap.data() as FirestoreUserAccountDoc;
      const sfPath = `storefronts/${account.slug}`;
      try {
        const sfSnap = await getDoc(doc(db, 'storefronts', account.slug));
        if (sfSnap.exists()) {
          return { account, storefront: sfSnap.data() as FirestoreStorefrontDoc };
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, sfPath);
      }

      // Recreate storefront doc if missing (never writes Pix keys to public storefront)
      const rebuiltName = preferredAtelierName?.trim()
        ? clip(preferredAtelierName, 80, 'Minha Confeitaria')
        : clip(
            displayName ? `Doceria ${displayName.split(' ')[0]}` : defaultProfile.atelierName,
            80,
            'Minha Confeitaria'
          );
      const rebuiltStorefront: Record<string, unknown> = {
        ownerId: uid,
        slug: account.slug,
        atelierName: rebuiltName,
        bio: clip(defaultProfile.bio, 400),
        instagram: clip(defaultProfile.instagram, 60),
        whatsapp: clip(defaultProfile.whatsapp, 30),
        paletteId: defaultProfile.paletteId,
        depositPercent: defaultProfile.depositPercent,
        minLeadHours: defaultProfile.minLeadHours,
        dailyLimit: defaultProfile.dailyLimit,
        closedWeekdays: defaultProfile.closedWeekdays.slice(0, 7),
        blockedDates: [],
        deliveryFeeMode: defaultProfile.deliveryFeeMode ?? 'consult',
        deliveryFeeCents: defaultProfile.deliveryFeeCents ?? 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'storefronts', account.slug), rebuiltStorefront);
      return {
        account,
        storefront: rebuiltStorefront as unknown as FirestoreStorefrontDoc,
      };
    }

    // First-time sign-in: bootstrap private account (with Pix) + public storefront (without Pix)
    const firstName = displayName?.trim().split(/\s+/)[0] || 'Minha';
    const initialName = preferredAtelierName?.trim()
      ? clip(preferredAtelierName, 80, 'Minha Confeitaria')
      : clip(`Doceria ${firstName}`, 80, 'Minha Confeitaria');
    const slug = sanitizeSlug(initialName, uid);
    const chosenPlan =
      preferredPlan === 'mensal' || preferredPlan === 'anual' || preferredPlan === 'gratis'
        ? preferredPlan
        : defaultProfile.plan;

    const newAccount: Record<string, unknown> = {
      ownerId: uid,
      email: clip(email, 120, 'confeiteira@confeita.app'),
      slug,
      pixKey: clip(email, 120),
      pixRecipient: clip(displayName || initialName, 80),
      whatsappTone: defaultProfile.whatsappTone,
      plan: chosenPlan,
      nextOrderNum: 1055,
      seeded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const newStorefront: Record<string, unknown> = {
      ownerId: uid,
      slug,
      atelierName: initialName,
      bio: clip(defaultProfile.bio, 400),
      instagram: clip(`@${slug.replace(/-/g, '')}`, 60),
      whatsapp: clip(defaultProfile.whatsapp, 30),
      paletteId: defaultProfile.paletteId,
      depositPercent: defaultProfile.depositPercent,
      minLeadHours: defaultProfile.minLeadHours,
      dailyLimit: defaultProfile.dailyLimit,
      closedWeekdays: defaultProfile.closedWeekdays.slice(0, 7),
      blockedDates: [],
      deliveryFeeMode: defaultProfile.deliveryFeeMode ?? 'consult',
      deliveryFeeCents: defaultProfile.deliveryFeeCents ?? 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    const batch = writeBatch(db);
    batch.set(userRef, newAccount);
    batch.set(doc(db, 'storefronts', slug), newStorefront);
    await batch.commit();

    return {
      account: newAccount as unknown as FirestoreUserAccountDoc,
      storefront: newStorefront as unknown as FirestoreStorefrontDoc,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function saveStorefrontPatchToFirestore(
  slug: string,
  profile: AtelierProfile
): Promise<void> {
  const path = `storefronts/${slug}`;
  const mode: DeliveryFeeMode =
    profile.deliveryFeeMode === 'none' || profile.deliveryFeeMode === 'fixed'
      ? profile.deliveryFeeMode
      : 'consult';
  const feeCents = Math.max(0, Math.min(500000, Math.round(profile.deliveryFeeCents ?? 0)));
  try {
    await updateDoc(doc(db, 'storefronts', slug), {
      atelierName: clip(profile.atelierName, 80, 'Minha Confeitaria'),
      bio: clip(profile.bio, 400, ''),
      instagram: clip(profile.instagram, 60, ''),
      whatsapp: clip(profile.whatsapp, 30, ''),
      paletteId: profile.paletteId,
      depositPercent: profile.depositPercent,
      minLeadHours: profile.minLeadHours,
      dailyLimit: Math.max(1, Math.min(30, Math.round(profile.dailyLimit))),
      closedWeekdays: profile.closedWeekdays.slice(0, 7),
      blockedDates: profile.blockedDates.slice(0, 60),
      deliveryFeeMode: mode,
      deliveryFeeCents: feeCents,
      pixKey: deleteField(),
      pixRecipient: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveUserPrefsToFirestore(
  uid: string,
  patch: Partial<
    Pick<
      FirestoreUserAccountDoc,
      'pixKey' | 'pixRecipient' | 'whatsappTone' | 'plan' | 'nextOrderNum' | 'seeded'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const sanitizedPatch: Record<string, unknown> = { ...patch };
  if (patch.pixKey !== undefined) {
    sanitizedPatch.pixKey = clip(patch.pixKey, 120, '');
  }
  if (patch.pixRecipient !== undefined) {
    sanitizedPatch.pixRecipient = clip(patch.pixRecipient, 80, '');
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...sanitizedPatch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function upsertProductToFirestore(
  uid: string,
  slug: string,
  product: StoreProduct,
  isExisting: boolean
): Promise<void> {
  const safeId = sanitizeSafeId(product.id);
  const path = `storefronts/${slug}/products/${safeId}`;
  try {
    if (isExisting) {
      const payload = buildSanitizedProductPayload(uid, product, false);
      delete payload.ownerId;
      await updateDoc(doc(db, 'storefronts', slug, 'products', safeId), payload);
    } else {
      const payload = buildSanitizedProductPayload(uid, product, true);
      await setDoc(doc(db, 'storefronts', slug, 'products', safeId), payload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isExisting ? OperationType.UPDATE : OperationType.CREATE,
      path
    );
  }
}

export async function deleteProductFromFirestore(
  slug: string,
  productId: string
): Promise<void> {
  const safeId = sanitizeSafeId(productId);
  const path = `storefronts/${slug}/products/${safeId}`;
  try {
    await deleteDoc(doc(db, 'storefronts', slug, 'products', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrderInFirestore(
  ownerId: string,
  customerUid: string,
  slug: string,
  order: AppOrder
): Promise<void> {
  const safeId = sanitizeSafeId(order.id);
  const path = `storefronts/${slug}/orders/${safeId}`;
  try {
    const payload = buildSanitizedOrderPayload(ownerId, customerUid, order, true);
    await setDoc(doc(db, 'storefronts', slug, 'orders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderInFirestore(
  ownerId: string,
  customerUid: string,
  slug: string,
  order: AppOrder
): Promise<void> {
  const safeId = sanitizeSafeId(order.id);
  const path = `storefronts/${slug}/orders/${safeId}`;
  try {
    const payload = buildSanitizedOrderPayload(ownerId, customerUid, order, false);
    delete payload.ownerId;
    delete payload.customerUid;
    delete payload.code;
    delete payload.source;
    await updateDoc(doc(db, 'storefronts', slug, 'orders', safeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createPublicOrderInFirestore(
  ownerId: string,
  customerUid: string,
  slug: string,
  order: AppOrder
): Promise<boolean> {
  const safeId = sanitizeSafeId(order.id);
  try {
    const payload = buildSanitizedOrderPayload(
      ownerId,
      customerUid,
      {
        ...order,
        source: 'link',
        status: 'Solicitado',
        payments: [],
        authorizedPixKey: undefined,
        authorizedPixRecipient: undefined,
        authorizedPixPayload: undefined,
      },
      true
    );
    await setDoc(doc(db, 'storefronts', slug, 'orders', safeId), payload);
    return true;
  } catch {
    return false;
  }
}

export async function reportOrderPixToFirestore(
  slug: string,
  orderId: string,
  reportedPaidCents: number
): Promise<boolean> {
  const safeId = sanitizeSafeId(orderId);
  const safeAmount = Math.max(0, Math.min(5000000, Math.round(reportedPaidCents)));
  if (safeAmount <= 0) return false;
  try {
    await updateDoc(doc(db, 'storefronts', slug, 'orders', safeId), {
      reportedPaidCents: safeAmount,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export async function seedStarterDocsToFirestore(params: {
  uid: string;
  slug: string;
  products: StoreProduct[];
  orders: AppOrder[];
}): Promise<void> {
  const { uid, slug, products, orders } = params;
  const path = `storefronts/${slug}`;
  try {
    const batch = writeBatch(db);
    // Keep initial seed compact (<= 8 docs total for quota efficiency)
    for (const prod of products.slice(0, 4)) {
      const safeId = sanitizeSafeId(prod.id);
      batch.set(
        doc(db, 'storefronts', slug, 'products', safeId),
        buildSanitizedProductPayload(uid, prod, true)
      );
    }
    for (const ord of orders.slice(0, 3)) {
      const safeId = sanitizeSafeId(ord.id);
      batch.set(
        doc(db, 'storefronts', slug, 'orders', safeId),
        buildSanitizedOrderPayload(uid, uid, ord, true)
      );
    }
    batch.update(doc(db, 'users', uid), {
      seeded: true,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncRestoredBackupToFirestore(params: {
  uid: string;
  slug: string;
  profile: AtelierProfile;
  products: StoreProduct[];
  orders: AppOrder[];
  nextOrderNum: number;
}): Promise<void> {
  const { uid, slug, profile, products, orders, nextOrderNum } = params;
  const path = `storefronts/${slug}`;
  try {
    await saveStorefrontPatchToFirestore(slug, profile);
    await saveUserPrefsToFirestore(uid, {
      pixKey: profile.pixKey,
      pixRecipient: profile.pixRecipient,
      whatsappTone: profile.whatsappTone,
      plan: profile.plan,
      nextOrderNum,
      seeded: true,
    });

    const batch = writeBatch(db);
    for (const prod of products.slice(0, 40)) {
      const safeId = sanitizeSafeId(prod.id);
      batch.set(
        doc(db, 'storefronts', slug, 'products', safeId),
        buildSanitizedProductPayload(uid, prod, true)
      );
    }
    for (const ord of orders.slice(0, 80)) {
      const safeId = sanitizeSafeId(ord.id);
      batch.set(
        doc(db, 'storefronts', slug, 'orders', safeId),
        buildSanitizedOrderPayload(uid, uid, ord, true)
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublicStorefrontFromFirestore(slug: string): Promise<{
  storefront: FirestoreStorefrontDoc;
  products: StoreProduct[];
} | null> {
  if (!/^[a-z0-9-]{2,64}$/.test(slug)) return null;
  const sfPath = `storefronts/${slug}`;
  try {
    const sfSnap = await getDoc(doc(db, 'storefronts', slug));
    if (!sfSnap.exists()) return null;
    const raw = sfSnap.data() as FirestoreStorefrontDoc;
    // Strip any legacy Pix fields defensively at the service boundary too
    const storefront: FirestoreStorefrontDoc = {
      ownerId: raw.ownerId,
      slug: raw.slug,
      atelierName: raw.atelierName,
      bio: raw.bio,
      instagram: raw.instagram,
      whatsapp: raw.whatsapp,
      paletteId: raw.paletteId,
      depositPercent: raw.depositPercent,
      minLeadHours: raw.minLeadHours,
      dailyLimit: raw.dailyLimit,
      closedWeekdays: raw.closedWeekdays,
      blockedDates: raw.blockedDates,
      deliveryFeeMode: raw.deliveryFeeMode ?? 'consult',
      deliveryFeeCents: raw.deliveryFeeCents ?? 0,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    };

    const prodPath = `storefronts/${slug}/products`;
    try {
      const q = query(
        collection(db, 'storefronts', slug, 'products'),
        where('active', '==', true),
        limit(50)
      );
      const snap = await getDocs(q);
      const products = snap.docs.map((d) =>
        mapFirestoreProductToStoreProduct(d.id, d.data() as FirestoreProductDoc)
      );
      return { storefront, products };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, prodPath);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, sfPath);
  }
}
