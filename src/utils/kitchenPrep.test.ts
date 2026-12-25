import test from 'node:test';
import assert from 'node:assert/strict';
import type { AppOrder } from './appEngine';
import {
  buildKitchenPrepSummary,
  buildKitchenPrepWhatsAppText,
} from './kitchenPrep';

const BASE_ORDERS: AppOrder[] = [
  {
    id: 'o1',
    code: '#CF-1001',
    source: 'link',
    customerName: 'Camila Ferreira',
    phone: '(11) 98412-3019',
    productName: 'Bolo Ninho com Morango',
    sizeLabel: '2 kg (20 fatias)',
    batter: 'Baunilha',
    filling: 'Ninho com morangos',
    deliveryDate: '2026-12-25',
    time: '15:00',
    fulfillment: 'Entrega',
    totalCents: 21000,
    depositPercent: 50,
    status: 'Em produção',
    notes: 'Sem lactose na cobertura',
    payments: [],
    createdAt: '2026-12-24T10:00:00Z',
  },
  {
    id: 'o2',
    code: '#CF-1002',
    source: 'manual',
    customerName: 'Ana Paula',
    phone: '(11) 99999-1111',
    productName: 'Bolo Ninho com Morango',
    sizeLabel: '2 kg (20 fatias)',
    batter: 'Chocolate 50%',
    filling: 'Ninho com morangos',
    deliveryDate: '2026-12-26',
    time: '11:00',
    fulfillment: 'Retirada',
    totalCents: 21000,
    depositPercent: 50,
    status: 'Confirmado',
    notes: '',
    payments: [
      {
        id: 'p1',
        amountCents: 10500,
        status: 'Conferido',
        method: 'Pix',
        createdAt: '2026-12-24T11:00:00Z',
      },
    ],
    createdAt: '2026-12-24T10:00:00Z',
  },
  {
    id: 'o3',
    code: '#CF-1003',
    source: 'link',
    customerName: 'Larissa Nogueira',
    phone: '(11) 98845-2210',
    productName: 'Bento Cake Personalizado',
    sizeLabel: '450 g',
    deliveryDate: '2026-12-27',
    time: '14:00',
    fulfillment: 'Retirada',
    totalCents: 7200,
    depositPercent: 50,
    status: 'Solicitado',
    notes: 'Alergia a nozes',
    payments: [],
    createdAt: '2026-12-24T12:00:00Z',
  },
  {
    id: 'o4',
    code: '#CF-1004',
    source: 'manual',
    customerName: 'Beatriz Cancelada',
    phone: '(11) 97777-2222',
    productName: 'Torta de Pistache',
    sizeLabel: '24 cm',
    deliveryDate: '2026-12-26',
    time: '16:00',
    fulfillment: 'Entrega',
    totalCents: 22000,
    depositPercent: 50,
    status: 'Cancelado',
    notes: 'Sem glúten',
    payments: [],
    createdAt: '2026-12-24T12:00:00Z',
  },
  {
    id: 'o5',
    code: '#CF-1005',
    source: 'manual',
    customerName: 'Juliana Entregue',
    phone: '(11) 96666-3333',
    productName: 'Torta de Pistache',
    sizeLabel: '18 cm',
    deliveryDate: '2026-12-25',
    time: '10:00',
    fulfillment: 'Retirada',
    totalCents: 15800,
    depositPercent: 50,
    status: 'Entregue',
    notes: '',
    payments: [],
    createdAt: '2026-12-23T12:00:00Z',
  },
  {
    id: 'o6',
    code: '#CF-1006',
    source: 'link',
    customerName: 'Fernanda Semana',
    phone: '(11) 95555-4444',
    productName: 'Caixa 16 Brigadeiros Gourmet',
    sizeLabel: '100 unidades (cento)',
    deliveryDate: '2026-12-30',
    time: '18:00',
    fulfillment: 'Retirada',
    totalCents: 33000,
    depositPercent: 50,
    status: 'Confirmado',
    notes: 'Alergia a amendoim',
    payments: [],
    createdAt: '2026-12-24T12:00:00Z',
  },
];

test('buildKitchenPrepSummary groups active product+size, excludes canceled/delivered, and isolates Solicitado', () => {
  const summary3 = buildKitchenPrepSummary(BASE_ORDERS, '2026-12-25', 3);

  assert.equal(summary3.activeOrdersCount, 2);
  assert.equal(summary3.pendingOrdersCount, 1);
  assert.equal(summary3.groups.length, 1);
  assert.equal(summary3.groups[0].productName, 'Bolo Ninho com Morango');
  assert.equal(summary3.groups[0].quantity, 2);
  assert.equal(summary3.groups[0].hasAllergy, true);
  assert.equal(summary3.allergyNotices.length, 1);
  assert.equal(summary3.allergyNotices[0].customerName, 'Camila Ferreira');
  assert.equal(summary3.receivableCents, 21000 + 10500);
});

test('buildKitchenPrepSummary expands cleanly for 7-day horizon and formats WhatsApp checklist', () => {
  const summary7 = buildKitchenPrepSummary(BASE_ORDERS, '2026-12-25', 7);

  assert.equal(summary7.activeOrdersCount, 3);
  assert.equal(summary7.groups.length, 2);
  assert.equal(summary7.allergyNotices.length, 2);

  const text = buildKitchenPrepWhatsAppText(
    summary7,
    'Doceria da Marina',
    '2026-12-25',
    new Set([summary7.groups[0].key])
  );
  assert.match(text, /Pré-preparo \(7 dias\) — Doceria da Marina/);
  assert.match(text, /\[x\] 2× Bolo Ninho com Morango/);
  assert.match(text, /\[ \] 1× Caixa 16 Brigadeiros Gourmet/);
  assert.match(text, /Sem lactose/);
  assert.match(text, /Alergia a amendoim/);
  assert.match(text, /aguardando sinal/);
});
