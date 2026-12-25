import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientReengagementWhatsAppMessage,
  formatBirthdayMask,
  getDaysUntilBirthday,
  isUpcomingBirthday,
  isValidBirthdayDdMm,
} from './clientMetadata';

test('formatBirthdayMask and isValidBirthdayDdMm handle valid and invalid DD/MM inputs', () => {
  assert.equal(formatBirthdayMask('2812'), '28/12');
  assert.equal(formatBirthdayMask('05/03/1995'), '05/03');
  assert.equal(isValidBirthdayDdMm('28/12'), true);
  assert.equal(isValidBirthdayDdMm('29/02'), true);
  assert.equal(isValidBirthdayDdMm('31/04'), false);
  assert.equal(isValidBirthdayDdMm('13/13'), false);
  assert.equal(isValidBirthdayDdMm(''), false);
});

test('getDaysUntilBirthday handles same year and Dec-to-Jan year wrap accurately', () => {
  assert.equal(getDaysUntilBirthday('25/12', '2026-12-25'), 0);
  assert.equal(getDaysUntilBirthday('30/12', '2026-12-25'), 5);
  assert.equal(getDaysUntilBirthday('04/01', '2026-12-25'), 10);
  assert.equal(isUpcomingBirthday('04/01', '2026-12-25', 15), true);
  assert.equal(isUpcomingBirthday('20/01', '2026-12-25', 15), false);
});

test('buildClientReengagementWhatsAppMessage adapts copy for upcoming birthday vs repeat client', () => {
  const bdayMsg = buildClientReengagementWhatsAppMessage({
    clientName: 'Camila Ferreira',
    atelierName: 'Doceria da Marina',
    favoriteProduct: 'Bolo Ninho com Morango',
    upcomingBirthday: true,
    daysUntilBirthday: 3,
    storefrontUrl: 'https://confeita.ai.studio/p/doceria-da-marina',
  });
  assert.match(bdayMsg, /Oi, Camila!/);
  assert.match(bdayMsg, /aniversário tá chegando/);
  assert.match(bdayMsg, /confeita\.ai\.studio\/p\/doceria-da-marina/);

  const repeatMsg = buildClientReengagementWhatsAppMessage({
    clientName: 'Fernanda Oliveira',
    atelierName: 'Doceria da Marina',
    favoriteProduct: 'Caixa 16 Brigadeiros Gourmet',
    upcomingBirthday: false,
    daysUntilBirthday: null,
  });
  assert.match(repeatMsg, /Oi, Fernanda!/);
  assert.match(repeatMsg, /Caixa 16 Brigadeiros Gourmet/);
});
