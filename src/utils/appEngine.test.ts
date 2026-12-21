import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientsDirectory,
  buildOrderWhatsAppTemplate,
  buildProductionList,
  computeDayCapacity,
  computeMoneyTag,
  summarizeAppCashflow,
  type AppOrder,
  type AtelierProfile,
} from './appEngine';

const SAMPLE_PROFILE: AtelierProfile = {
  atelierName: 'Doceria da Marina',
  slug: 'doceria-da-marina',
  bio: 'Bolos artesanais sob encomenda',
  instagram: '@doceriadamarina',
  whatsapp: '(11) 98412-3019',
  email: 'marina@doceria.com.br',
  pixKey: 'pix@doceriadamarina.com.br',
  pixRecipient: 'Marina Vasconcelos',
  paletteId: 'morango',
  depositPercent: 50,
  minLeadHours: 48,
  dailyLimit: 2,
  closedWeekdays: [0], // Domingo fechado
  blockedDates: ['2026-12-25'],
  whatsappTone: 'carinhoso',
  plan: 'gratis',
  isAuthenticated: true,
};

const SAMPLE_ORDERS: AppOrder[] = [
  {
    id: '1',
    code: '#CF-1042',
    source: 'link',
    customerName: 'Camila Ferreira',
    phone: '(11) 98412-3019',
    productName: 'Bolo Ninho com Morango',
    sizeLabel: '2 kg',
    deliveryDate: '2026-12-24',
    time: '15:00',
    fulfillment: 'Entrega',
    totalCents: 21000,
    depositPercent: 50,
    status: 'Em produção',
    notes: 'Sem lactose na cobertura',
    payments: [
      {
        id: 'p1',
        amountCents: 10500,
        status: 'Informado',
        method: 'Pix',
        createdAt: '2026-12-21T10:00:00Z',
      },
    ],
    createdAt: '2026-12-21T09:00:00Z',
  },
  {
    id: '2',
    code: '#CF-1045',
    source: 'manual',
    customerName: 'Fernanda Oliveira',
    phone: '(11) 97220-8841',
    productName: 'Caixa 16 Brigadeiros Gourmet',
    sizeLabel: '100 unidades',
    deliveryDate: '2026-12-24',
    time: '11:30',
    fulfillment: 'Retirada',
    totalCents: 33000,
    depositPercent: 50,
    status: 'Confirmado',
    notes: '',
    payments: [
      {
        id: 'p2',
        amountCents: 16500,
        status: 'Conferido',
        method: 'Pix',
        createdAt: '2026-12-21T10:00:00Z',
      },
    ],
    createdAt: '2026-12-21T08:00:00Z',
  },
  {
    id: '3',
    code: '#CF-1048',
    source: 'link',
    customerName: 'Camila Ferreira',
    phone: '(11) 98412-3019',
    productName: 'Bento Cake Personalizado',
    sizeLabel: '450 g',
    deliveryDate: '2026-12-26',
    time: '14:00',
    fulfillment: 'Retirada',
    totalCents: 10000,
    depositPercent: 50,
    status: 'Solicitado',
    notes: 'Alergia a amendoim',
    payments: [],
    createdAt: '2026-12-21T11:00:00Z',
  },
];

test('computeMoneyTag distinguishes Informado (Pix a conferir), Conferido (Sinal pago), and full payment', () => {
  assert.equal(computeMoneyTag(SAMPLE_ORDERS[0]).kind, 'check');
  assert.equal(computeMoneyTag(SAMPLE_ORDERS[0]).label, 'Pix a conferir');

  assert.equal(computeMoneyTag(SAMPLE_ORDERS[1]).kind, 'partial');
  assert.equal(computeMoneyTag(SAMPLE_ORDERS[1]).label, 'Sinal pago');

  const paidOrder: AppOrder = {
    ...SAMPLE_ORDERS[1],
    payments: [
      {
        id: 'p-full',
        amountCents: 33000,
        status: 'Conferido',
        method: 'Pix',
        createdAt: '2026-12-21T12:00:00Z',
      },
    ],
  };
  assert.equal(computeMoneyTag(paidOrder).kind, 'paid');
});

test('computeDayCapacity detects full oven limit and blocked dates accurately', () => {
  const fullDay = computeDayCapacity('2026-12-24', SAMPLE_ORDERS, SAMPLE_PROFILE);
  assert.equal(fullDay.booked, 2);
  assert.equal(fullDay.full, true);
  assert.equal(fullDay.remaining, 0);

  const blocked = computeDayCapacity('2026-12-25', SAMPLE_ORDERS, SAMPLE_PROFILE);
  assert.equal(blocked.closed, true);
  assert.equal(blocked.remaining, 0);

  // Solicitado does not consume confirmed oven capacity until accepted
  const pendingDay = computeDayCapacity('2026-12-26', SAMPLE_ORDERS, SAMPLE_PROFILE);
  assert.equal(pendingDay.booked, 0);
  assert.equal(pendingDay.full, false);
});

test('summarizeAppCashflow separates Conferido from Informado and excludes Solicitado from confirmed total', () => {
  const summary = summarizeAppCashflow(SAMPLE_ORDERS);
  assert.equal(summary.totalConfirmedCents, 54000);
  assert.equal(summary.receivedCents, 16500);
  assert.equal(summary.reportedPendingCents, 10500);
  assert.equal(summary.dueCents, 37500);
  assert.equal(summary.pendingOrdersCount, 1);
});

test('buildClientsDirectory merges repeat orders by phone and aggregates allergies', () => {
  const clients = buildClientsDirectory(SAMPLE_ORDERS);
  assert.equal(clients.length, 2);
  const camila = clients.find((c) => c.name === 'Camila Ferreira');
  assert.ok(camila);
  assert.equal(camila.orderCount, 2);
  assert.equal(camila.totalSpentCents, 31000);
  assert.ok(camila.allergies.includes('Sem lactose'));
  assert.ok(camila.allergies.includes('Alergia a amendoim'));
});

test('buildProductionList groups upcoming active orders chronologically with allergy counts', () => {
  const prod = buildProductionList(SAMPLE_ORDERS, '2026-12-24');
  assert.equal(prod.length, 2);
  assert.equal(prod[0].date, '2026-12-24');
  assert.equal(prod[0].orders[0].time, '11:30');
  assert.equal(prod[0].allergyCount, 1);
});

test('buildOrderWhatsAppTemplate includes Pix key, order code, and tracking link', () => {
  const msg = buildOrderWhatsAppTemplate({
    kind: 'confirm',
    order: SAMPLE_ORDERS[0],
    profile: SAMPLE_PROFILE,
    trackUrl: 'https://lucast.app/meu-pedido/CF-1042',
  });
  assert.match(msg, /#CF-1042/);
  assert.match(msg, /pix@doceriadamarina\.com\.br/);
  assert.match(msg, /meu-pedido\/CF-1042/);
});
