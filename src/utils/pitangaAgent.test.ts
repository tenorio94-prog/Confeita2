import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOvenStatusSnapshot,
  buildPitangaWhatsAppMessage,
  buildQuickStoreProduct,
  parsePitangaPanelIntent,
  parsePriceToCents,
  PITANGA_ONBOARDING_PALETTES,
} from './pitangaAgent';
import type { AppOrder } from './appEngine';

function makeOrder(partial: Partial<AppOrder>): AppOrder {
  return {
    id: partial.id ?? 'ord-1',
    code: partial.code ?? '#CF-1001',
    source: partial.source ?? 'link',
    customerName: partial.customerName ?? 'Camila Ferreira',
    phone: partial.phone ?? '(11) 98412-3019',
    productName: partial.productName ?? 'Bolo Ninho com Morango',
    sizeLabel: partial.sizeLabel ?? '1,5 kg',
    deliveryDate: partial.deliveryDate ?? '2026-12-21',
    time: partial.time ?? '15:00',
    fulfillment: partial.fulfillment ?? 'Retirada',
    totalCents: partial.totalCents ?? 18000,
    depositPercent: partial.depositPercent ?? 50,
    status: partial.status ?? 'Confirmado',
    notes: partial.notes ?? '',
    payments: partial.payments ?? [],
    createdAt: partial.createdAt ?? '2026-12-20T12:00:00.000Z',
  };
}

test('PITANGA_ONBOARDING_PALETTES exposes all 6 curated palettes with valid hex collar colors', () => {
  assert.equal(PITANGA_ONBOARDING_PALETTES.length, 6);
  const labels = PITANGA_ONBOARDING_PALETTES.map((p) => p.label);
  assert.deepEqual(labels, [
    'Azul Louça',
    'Framboesa',
    'Cacau',
    'Terracota',
    'Pistache',
    'Ameixa',
  ]);
  for (const palette of PITANGA_ONBOARDING_PALETTES) {
    assert.match(palette.collarHex, /^#[0-9A-Fa-f]{6}$/);
  }
});

test('parsePriceToCents handles Brazilian currency formats and rejects invalid values', () => {
  assert.equal(parsePriceToCents('165,00'), 16500);
  assert.equal(parsePriceToCents('R$ 82,50'), 8250);
  assert.equal(parsePriceToCents('1.250,00'), 125000);
  assert.equal(parsePriceToCents('95'), 9500);
  assert.equal(parsePriceToCents('abc'), 0);
  assert.equal(parsePriceToCents('-10'), 0);
});

test('buildQuickStoreProduct creates a valid active StoreProduct with inferred category', () => {
  const prod = buildQuickStoreProduct({
    name: 'Torta Pavlova de Frutas Vermelhas',
    priceText: '148,00',
  });
  assert.ok(prod);
  assert.equal(prod.basePriceCents, 14800);
  assert.equal(prod.category, 'Tortas & sobremesas');
  assert.equal(prod.active, true);
  assert.ok(prod.image.length > 0);

  assert.equal(buildQuickStoreProduct({ name: 'A', priceText: '100' }), null);
  assert.equal(buildQuickStoreProduct({ name: 'Bolo', priceText: '' }), null);
});

test('buildOvenStatusSnapshot detects >80% hot oven, pending confirmations, Pix checks, and overdue orders', () => {
  const refDate = new Date(2026, 11, 21, 10, 0, 0); // 2026-12-21
  const orders: AppOrder[] = [
    makeOrder({ id: 'o1', deliveryDate: '2026-12-21', status: 'Confirmado' }),
    makeOrder({ id: 'o2', deliveryDate: '2026-12-21', status: 'Em produção' }),
    makeOrder({ id: 'o3', deliveryDate: '2026-12-21', status: 'Confirmado' }),
    makeOrder({
      id: 'o4',
      deliveryDate: '2026-12-21',
      status: 'Confirmado',
      payments: [
        {
          id: 'p1',
          amountCents: 9000,
          status: 'Informado',
          method: 'Pix',
          createdAt: '2026-12-21T09:00:00.000Z',
        },
      ],
    }),
    makeOrder({ id: 'o5', deliveryDate: '2026-12-22', status: 'Solicitado' }),
    makeOrder({ id: 'o6', deliveryDate: '2026-12-20', status: 'Em produção' }),
  ];

  const snap = buildOvenStatusSnapshot(
    orders,
    { dailyLimit: 4, closedWeekdays: [0], blockedDates: [] },
    refDate
  );

  assert.equal(snap.booked, 4);
  assert.equal(snap.limit, 4);
  assert.equal(snap.percent, 100);
  assert.equal(snap.isHot, true);
  assert.equal(snap.isFull, true);
  assert.equal(snap.pendingConfirmations, 1);
  assert.equal(snap.pendingPixChecks, 1);
  assert.equal(snap.overdueCount, 1);
});

test('buildPitangaWhatsAppMessage adapts copy to carinhoso and direto atelier tones', () => {
  const baseProfile = {
    atelierName: 'Doceria da Marina',
    depositPercent: 50 as const,
    pixKey: 'marina@doceria.com.br',
    slug: 'doceria-da-marina',
  };

  const warmMsg = buildPitangaWhatsAppMessage(
    'cobranca-sinal',
    { ...baseProfile, whatsappTone: 'carinhoso' },
    'confeita.ai.studio/p/doceria-da-marina',
    makeOrder({ customerName: 'Julia Silva', totalCents: 20000 })
  );
  assert.match(warmMsg, /carinho/i);
  assert.match(warmMsg, /marina@doceria\.com\.br/);

  const directMsg = buildPitangaWhatsAppMessage(
    'cobranca-sinal',
    { ...baseProfile, whatsappTone: 'direto' },
    'confeita.ai.studio/p/doceria-da-marina',
    makeOrder({ customerName: 'Julia Silva', totalCents: 20000 })
  );
  assert.doesNotMatch(directMsg, /carinho/i);
  assert.match(directMsg, /lembrete do sinal/i);
});

test('parsePitangaPanelIntent recognizes operational intents cleanly', () => {
  assert.equal(parsePitangaPanelIntent('Pausar um sabor agora'), 'pause-flavor');
  assert.equal(parsePitangaPanelIntent('Como está meu forno hoje?'), 'oven-status');
  assert.equal(parsePitangaPanelIntent('Cadastrar novo doce'), 'new-product');
  assert.equal(parsePitangaPanelIntent('Gerar mensagem pro WhatsApp'), 'whatsapp-msg');
  assert.equal(parsePitangaPanelIntent('Quero configurar loja passo a passo'), 'start-onboarding');
  assert.equal(parsePitangaPanelIntent('Oi Pitanga!'), 'chat');
});
