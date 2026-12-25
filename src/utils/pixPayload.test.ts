import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPixCopyPasteCode,
  computeCrc16Ccitt,
  isValidPixKey,
  normalizeEmvText,
  normalizePixTxid,
  sanitizePixKey,
} from './pixPayload';

test('isValidPixKey accepts email, CPF, CNPJ, phone, and EVP UUID keys and rejects invalid ones', () => {
  assert.equal(isValidPixKey('pix@doceriadamarina.com.br'), true);
  assert.equal(isValidPixKey('123.456.789-01'), true);
  assert.equal(isValidPixKey('12.345.678/0001-99'), true);
  assert.equal(isValidPixKey('(11) 98765-4321'), true);
  assert.equal(isValidPixKey('+5511987654321'), true);
  assert.equal(isValidPixKey('123e4567-e89b-12d3-a456-426614174000'), true);

  assert.equal(isValidPixKey(''), false);
  assert.equal(isValidPixKey('chave-invalida'), false);
  assert.equal(isValidPixKey('12345'), false);

  assert.equal(sanitizePixKey('(11) 98765-4321'), '+5511987654321');
  assert.equal(sanitizePixKey('123.456.789-01'), '12345678901');
});

test('normalizeEmvText strips Portuguese accents and respects EMVCo max lengths', () => {
  const name = normalizeEmvText('Confeitaria Açúcar & Maçã São João da Boa Vista', 25, 'CONFEITARIA');
  assert.ok(name.length <= 25);
  assert.equal(/[^\x20-\x7E]/.test(name), false);
  assert.equal(name, 'CONFEITARIA ACUCAR & MACA');

  const city = normalizeEmvText('São Paulo — SP (Centro)', 15, 'BRASIL');
  assert.ok(city.length <= 15);
  assert.equal(city, 'SAO PAULO SP CE');
});

test('buildPixCopyPasteCode generates valid EMVCo payload with exact amount 54, txid 62, and CRC16-CCITT', () => {
  const code = buildPixCopyPasteCode({
    pixKey: 'pix@doceriadamarina.com.br',
    merchantName: 'Doceria da Marina — Açúcar',
    merchantCity: 'São Paulo',
    amountCents: 9500,
    txid: '#CF-1042',
  });

  assert.ok(code.startsWith('000201'));
  assert.ok(code.includes('0014br.gov.bcb.pix'));
  assert.ok(code.includes('0126pix@doceriadamarina.com.br'));
  assert.ok(code.includes('520400005303986'));
  assert.ok(code.includes('540595.00'));
  assert.ok(code.includes('5802BR'));
  assert.ok(code.includes('6009SAO PAULO'));
  assert.ok(code.includes('62100506CF1042'));

  // Verify CRC16-CCITT matches the trailing 4 uppercase hex characters
  const prefix = code.slice(0, -4);
  const trailingCrc = code.slice(-4);
  assert.ok(prefix.endsWith('6304'));
  assert.equal(trailingCrc, computeCrc16Ccitt(prefix));
  assert.match(trailingCrc, /^[0-9A-F]{4}$/);
});

test('buildPixCopyPasteCode omits field 54 when amount is zero and returns empty string for invalid key', () => {
  const noAmount = buildPixCopyPasteCode({
    pixKey: 'pix@doceriadamarina.com.br',
    merchantName: 'Doceria da Marina',
    txid: '',
  });
  assert.equal(noAmount.includes('5405'), false);
  assert.ok(noAmount.includes('62070503***'));
  assert.equal(normalizePixTxid('#CF-1042'), 'CF1042');

  const invalid = buildPixCopyPasteCode({
    pixKey: 'invalida',
    merchantName: 'Doceria da Marina',
    amountCents: 5000,
  });
  assert.equal(invalid, '');
});
