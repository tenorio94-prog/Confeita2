import assert from 'node:assert/strict';
import test from 'node:test';
import type { AtelierProfile } from './appEngine';
import { parseConfeitaBackupJson } from './backupCodec';

const FALLBACK_PROFILE: AtelierProfile = {
  atelierName: 'Doceria Padrão',
  slug: 'doceria-padrao',
  bio: 'Bolos artesanais',
  instagram: '@doceria',
  whatsapp: '(11) 99999-0000',
  email: 'oi@doceria.com',
  pixKey: 'pix@doceria.com',
  pixRecipient: 'Marina',
  paletteId: 'morango',
  depositPercent: 50,
  minLeadHours: 48,
  dailyLimit: 4,
  closedWeekdays: [1],
  blockedDates: [],
  deliveryFeeMode: 'consult',
  deliveryFeeCents: 0,
  whatsappTone: 'carinhoso',
  plan: 'gratis',
  isAuthenticated: false,
};

test('parseConfeitaBackupJson parses a valid backup and produces an accurate summary', () => {
  const payload = JSON.stringify({
    exportedAt: '2026-06-15T12:00:00.000Z',
    profile: {
      atelierName: 'Ateliê da Clara',
      slug: 'atelie-da-clara',
      pixKey: 'clara@pix.com',
      pixRecipient: 'Clara Souza',
      deliveryFeeMode: 'fixed',
      deliveryFeeCents: 1500,
      depositPercent: 50,
      minLeadHours: 48,
      dailyLimit: 5,
    },
    products: [
      {
        id: 'bolo-1',
        name: 'Bolo de Pistache',
        category: 'Bolos de festa',
        subtitle: 'Cremoso',
        basePriceCents: 18500,
        image: '/assets/bolo.jpg',
        alt: 'Bolo de Pistache',
        active: true,
        sizes: [{ label: '1,5 kg', addCents: 0 }],
        batters: ['Baunilha'],
        fillings: ['Pistache'],
      },
    ],
    orders: [
      {
        id: 'ord-2001',
        code: '#CF-2001',
        source: 'manual',
        customerName: 'Ana Paula',
        phone: '(11) 98888-7777',
        productName: 'Bolo de Pistache',
        sizeLabel: '1,5 kg',
        deliveryDate: '2026-06-20',
        time: '15:00',
        fulfillment: 'Entrega',
        totalCents: 20000,
        depositPercent: 50,
        status: 'Confirmado',
        notes: 'Sem glúten',
        payments: [
          {
            id: 'pay-1',
            amountCents: 10000,
            status: 'Conferido',
            method: 'Pix',
            createdAt: '2026-06-15T10:00:00.000Z',
          },
        ],
        createdAt: '2026-06-15T09:00:00.000Z',
      },
    ],
    clientNotesByKey: {
      '11988887777': { birthdayMmDd: '22/08', notes: 'Prefere pouco açúcar' },
    },
  });

  const res = parseConfeitaBackupJson(payload, FALLBACK_PROFILE);
  assert.equal(res.ok, true);
  if (!res.ok) return;

  assert.equal(res.data.summary.atelierName, 'Ateliê da Clara');
  assert.equal(res.data.summary.productsCount, 1);
  assert.equal(res.data.summary.ordersCount, 1);
  assert.equal(res.data.summary.clientNotesCount, 1);
  assert.equal(res.data.profile.deliveryFeeMode, 'fixed');
  assert.equal(res.data.profile.deliveryFeeCents, 1500);
  assert.equal(res.data.nextOrderNum, 2002);
  assert.equal(res.data.clientNotesByKey['11988887777']?.birthdayMmDd, '22/08');
});

test('parseConfeitaBackupJson blocks prototype pollution attempts', () => {
  const malicious =
    '{"__proto__":{"isAdmin":true},"profile":{"atelierName":"Evil"},"products":[],"orders":[]}';
  const res = parseConfeitaBackupJson(malicious, FALLBACK_PROFILE);
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.match(res.error, /segurança|inválid/i);
  }
});

test('parseConfeitaBackupJson rejects invalid JSON and missing required sections', () => {
  const broken = parseConfeitaBackupJson('{not json', FALLBACK_PROFILE);
  assert.equal(broken.ok, false);

  const missingOrders = parseConfeitaBackupJson(
    JSON.stringify({ profile: { atelierName: 'Bolo' }, products: [] }),
    FALLBACK_PROFILE
  );
  assert.equal(missingOrders.ok, false);
});

test('parseConfeitaBackupJson strips unauthorized Pix fields from Solicitado orders', () => {
  const payload = JSON.stringify({
    profile: { atelierName: 'Doceria Teste' },
    products: [],
    orders: [
      {
        id: 'ord-99',
        code: '#CF-1099',
        source: 'link',
        customerName: 'Beatriz',
        phone: '(11) 91111-2222',
        productName: 'Bento Cake',
        sizeLabel: '650 g',
        deliveryDate: '2026-06-22',
        time: '14:00',
        fulfillment: 'Retirada',
        totalCents: 9000,
        depositPercent: 50,
        status: 'Solicitado',
        notes: '',
        payments: [],
        authorizedPixKey: 'vazou@pix.com',
        authorizedPixPayload: '000201...',
      },
    ],
  });

  const res = parseConfeitaBackupJson(payload, FALLBACK_PROFILE);
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.data.orders[0].authorizedPixKey, undefined);
  assert.equal(res.data.orders[0].authorizedPixPayload, undefined);
});
