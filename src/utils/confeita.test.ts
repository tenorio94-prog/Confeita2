import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNewOrderWhatsAppMessage,
  buildReadyWhatsAppMessage,
  calculateDepositSplit,
  detectAllergyAlerts,
  slugifyAtelier,
  summarizeCashflow,
  validateAccountForm,
  type OrderRecord,
} from './confeita';

test('slugifyAtelier strips accents and punctuation into clean URL slugs', () => {
  assert.equal(slugifyAtelier('Ateliê Dona Clara'), 'atelie-dona-clara');
  assert.equal(slugifyAtelier('Doceria da Marina!'), 'doceria-da-marina');
  assert.equal(slugifyAtelier('   '), 'sua-confeitaria');
});

test('calculateDepositSplit computes 30%, 50%, and 100% Pix splits accurately', () => {
  assert.deepEqual(calculateDepositSplit(19500, 50), {
    depositCents: 9750,
    remainingCents: 9750,
  });
  assert.deepEqual(calculateDepositSplit(20000, 30), {
    depositCents: 6000,
    remainingCents: 14000,
  });
  assert.deepEqual(calculateDepositSplit(14000, 100), {
    depositCents: 14000,
    remainingCents: 0,
  });
});

test('detectAllergyAlerts identifies Brazilian dietary and allergy keywords', () => {
  assert.deepEqual(detectAllergyAlerts('Bolo sem lactose e sem amendoim por favor'), [
    'Sem lactose',
    'Alergia a amendoim',
  ]);
  assert.deepEqual(detectAllergyAlerts('Escrever Parabéns Ana em dourado'), []);
});

test('summarizeCashflow aggregates confirmed, paid Pix, and remaining balance', () => {
  const sample: OrderRecord[] = [
    {
      id: '1',
      code: '#CF-1042',
      customerName: 'Camila Ferreira',
      phone: '11999990001',
      itemSummary: 'Bolo Frutas Vermelhas',
      deliveryDayKey: 'hoje',
      deliveryLabel: 'Hoje',
      time: '15:00',
      fulfillment: 'Entrega',
      totalCents: 20000,
      depositCents: 10000,
      depositPaid: true,
      status: 'Em produção',
      notes: '',
    },
    {
      id: '2',
      code: '#CF-1043',
      customerName: 'Fernanda Lima',
      phone: '11999990002',
      itemSummary: 'Cento de Brigadeiros',
      deliveryDayKey: 'hoje',
      deliveryLabel: 'Hoje',
      time: '17:30',
      fulfillment: 'Retirada',
      totalCents: 16000,
      depositCents: 8000,
      depositPaid: false,
      status: 'Confirmado',
      notes: '',
    },
  ];

  const summary = summarizeCashflow(sample);
  assert.equal(summary.totalConfirmedCents, 36000);
  assert.equal(summary.receivedPixCents, 10000);
  assert.equal(summary.remainingCents, 26000);
  assert.equal(summary.paidPercent, 28);
  assert.equal(summary.openOrdersCount, 2);
});

test('buildReadyWhatsAppMessage adapts copy between carinhoso and direto tones', () => {
  const warm = buildReadyWhatsAppMessage({
    tone: 'carinhoso',
    customerFirstName: 'Camila',
    orderCode: '#CF-1048',
    remainingCents: 14500,
    pixKey: 'pix@doceriamarina.com.br',
    fulfillment: 'Retirada',
  });
  const direct = buildReadyWhatsAppMessage({
    tone: 'direto',
    customerFirstName: 'Camila',
    orderCode: '#CF-1048',
    remainingCents: 14500,
    pixKey: 'pix@doceriamarina.com.br',
    fulfillment: 'Retirada',
  });

  assert.match(warm, /Boas notícias/);
  assert.match(warm, /145,00/);
  assert.match(direct, /está pronta para retirada/);
  assert.notEqual(warm, direct);
});

test('buildNewOrderWhatsAppMessage includes customizations and notes', () => {
  const msg = buildNewOrderWhatsAppMessage({
    atelierName: 'Doceria da Marina',
    productName: 'Bolo Artesanal Frutas Vermelhas',
    sizeLabel: '2 kg (20 fatias)',
    batter: 'Baunilha amanteigada',
    filling: 'Ninho com geleia de framboesa',
    deliveryDateLabel: 'Sexta · 25/12',
    totalCents: 21500,
    depositPercent: 50,
    notes: 'Sem lactose',
  });

  assert.match(msg, /Doceria da Marina/);
  assert.match(msg, /Sinal \(50% Pix\)/);
  assert.match(msg, /Sem lactose/);
});

test('validateAccountForm rejects empty/invalid inputs and accepts valid data', () => {
  const invalid = validateAccountForm({
    atelierName: 'Oi',
    whatsapp: '1234',
    email: 'invalido',
  });
  assert.ok(invalid.atelierName);
  assert.ok(invalid.whatsapp);
  assert.ok(invalid.email);

  const valid = validateAccountForm({
    atelierName: 'Ateliê Bela Flor',
    whatsapp: '(11) 98765-4321',
    email: 'marina@belaflor.com.br',
  });
  assert.deepEqual(valid, {});
});
