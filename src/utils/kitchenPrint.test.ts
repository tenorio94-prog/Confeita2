import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLIENT_AVATAR_PALETTE,
  findOrderProductImage,
  getClientAvatarTone,
  getClientInitials,
  getKanbanAdvanceLabel,
  getNextKanbanStatus,
  getStatusColorTokens,
  hasOpenBalance,
  KANBAN_COLUMNS,
} from './agendaKanban';
import type { AppOrder } from './appEngine';
import { buildKitchenTicketHtml, escapeHtml } from './kitchenPrint';

function makeOrder(overrides: Partial<AppOrder> = {}): AppOrder {
  return {
    id: 'ord-test',
    code: '#CF-1042',
    source: 'link',
    customerName: 'Camila Ferreira',
    phone: '(11) 98412-3019',
    productId: 'bolo-ninho-morango',
    productName: 'Bolo Ninho com Morango',
    sizeLabel: '2 kg (20 fatias)',
    batter: 'Pão de ló baunilha',
    filling: 'Brigadeiro de Ninho + morangos',
    deliveryDate: '2026-12-25',
    time: '15:00',
    fulfillment: 'Entrega',
    address: 'Rua Harmonia, 420 · Vila Madalena',
    totalCents: 21000,
    depositPercent: 50,
    status: 'Em produção',
    notes: 'Sem nozes — alergia na família',
    payments: [
      {
        id: 'pay-1',
        amountCents: 10500,
        status: 'Conferido',
        method: 'Pix',
        createdAt: '2026-12-24T10:00:00.000Z',
      },
    ],
    createdAt: '2026-12-24T09:00:00.000Z',
    ...overrides,
  };
}

test('escapeHtml neutralizes HTML and attribute injection characters', () => {
  const malicious = `<script>alert("xss")</script> & 'single'`;
  assert.equal(
    escapeHtml(malicious),
    '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;single&#39;'
  );
});

test('buildKitchenTicketHtml renders escaped details, allergy alert, delivery address, and financials', () => {
  const order = makeOrder({
    customerName: 'Ana <img src=x onerror=alert(1)>',
    notes: 'Alergia a amendoim & <script>bad()</script>',
  });
  const html = buildKitchenTicketHtml({
    order,
    profile: { atelierName: 'Doceria "da" Marina' },
    todayIso: '2026-12-25',
    printedAt: new Date(2026, 11, 25, 14, 5),
  });

  assert.ok(!html.includes('<script>bad()</script>'));
  assert.ok(!html.includes('<img src=x'));
  assert.ok(html.includes('Doceria &quot;da&quot; Marina'));
  assert.ok(html.includes('RESTRIÇÃO ALIMENTAR'));
  assert.ok(html.includes('AMENDOIM'));
  assert.ok(html.includes('Rua Harmonia, 420'));
  assert.ok(html.includes('Hoje · 15:00'));
  assert.ok(html.includes('Ref. #CF-1042'));
  assert.ok(html.includes('25/12/2026 às 14:05'));
});

test('buildKitchenTicketHtml omits allergy box when no allergen is present', () => {
  const order = makeOrder({ notes: 'Escrever parabéns em dourado', fulfillment: 'Retirada' });
  const html = buildKitchenTicketHtml({
    order,
    profile: { atelierName: 'Doceria da Marina' },
    todayIso: '2026-12-25',
  });

  assert.ok(!html.includes('RESTRIÇÃO ALIMENTAR'));
  assert.ok(!html.includes('Rua Harmonia'));
  assert.ok(html.includes('Retirada'));
});

test('Kanban 1-click progression follows real OrderStatus flow', () => {
  assert.equal(KANBAN_COLUMNS.length, 4);
  assert.equal(getNextKanbanStatus('Solicitado'), 'Confirmado');
  assert.equal(getNextKanbanStatus('Confirmado'), 'Em produção');
  assert.equal(getNextKanbanStatus('Em produção'), 'Pronto');
  assert.equal(getNextKanbanStatus('Pronto'), 'Entregue');
  assert.equal(getNextKanbanStatus('Entregue'), null);
  assert.equal(getNextKanbanStatus('Cancelado'), null);
  assert.equal(getKanbanAdvanceLabel('Em produção'), 'Avançar →');
  assert.equal(getKanbanAdvanceLabel('Pronto'), 'Entregar ✓');
});

test('hasOpenBalance and findOrderProductImage handle active orders and product lookup', () => {
  const openOrder = makeOrder();
  const paidOrder = makeOrder({
    payments: [
      {
        id: 'p-full',
        amountCents: 21000,
        status: 'Conferido',
        method: 'Pix',
        createdAt: '2026-12-24T10:00:00.000Z',
      },
    ],
  });
  const canceledOrder = makeOrder({ status: 'Cancelado' });

  assert.equal(hasOpenBalance(openOrder), true);
  assert.equal(hasOpenBalance(paidOrder), false);
  assert.equal(hasOpenBalance(canceledOrder), false);

  const products = [
    { id: 'bolo-ninho-morango', name: 'Bolo Ninho com Morango', image: '/images/ninho.jpg' },
    { id: 'torta-pistache', name: 'Torta de Pistache e Framboesa', image: '/images/pistache.jpg' },
  ];
  assert.equal(findOrderProductImage(openOrder, products), '/images/ninho.jpg');
  assert.equal(
    findOrderProductImage({ productName: 'torta de pistache e framboesa' }, products),
    '/images/pistache.jpg'
  );
  assert.equal(findOrderProductImage({ productName: 'Bolo Especial' }, products), null);
});

test('getStatusColorTokens returns semantic surface tokens for every OrderStatus', () => {
  const solicit = getStatusColorTokens('Solicitado');
  assert.equal(solicit.columnBg, '#FDF6E7');
  assert.equal(solicit.accentColor, '#B45309');
  assert.equal(solicit.badgeBg, '#FEF0CE');
  assert.equal(solicit.badgeText, '#92400E');

  const conf = getStatusColorTokens('Confirmado');
  assert.equal(conf.columnBg, '#EEF4FA');
  assert.equal(conf.accentColor, '#2E5A88');

  const prod = getStatusColorTokens('Em produção');
  assert.equal(prod.columnBg, '#FDF1EC');
  assert.equal(prod.accentColor, '#E24A24');

  const ready = getStatusColorTokens('Pronto');
  assert.equal(ready.columnBg, '#ECF6F1');
  assert.equal(ready.accentColor, '#1E6B52');

  const delivered = getStatusColorTokens('Entregue');
  assert.equal(delivered.badgeBg, '#E7F3EE');
  assert.equal(delivered.badgeText, '#1E6B52');

  const canceled = getStatusColorTokens('Cancelado');
  assert.equal(canceled.badgeBg, '#F3EFEA');
  assert.equal(canceled.badgeText, '#887B73');
});

test('client avatar helpers produce deterministic editorial tones and clean initials', () => {
  assert.equal(CLIENT_AVATAR_PALETTE.length, 5);
  const t1 = getClientAvatarTone('Camila Ferreira');
  const t2 = getClientAvatarTone('  camila ferreira ');
  assert.deepEqual(t1, t2);
  assert.ok(CLIENT_AVATAR_PALETTE.includes(t1));

  assert.equal(getClientInitials('Camila Ferreira'), 'CF');
  assert.equal(getClientInitials('Ana Maria Braga'), 'AB');
  assert.equal(getClientInitials('Marina'), 'MA');
  assert.equal(getClientInitials(''), 'CL');
});

