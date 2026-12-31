import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzePortionSize } from './portionGuide';

test('analyzePortionSize interprets kg labels and grows relative scale monotonically', () => {
  const oneKg = analyzePortionSize('1 kg');
  const oneHalfKg = analyzePortionSize('1,5 kg');
  const twoKg = analyzePortionSize('2 kg');
  const threeKg = analyzePortionSize('3 kg');

  assert.equal(oneKg.confident, true);
  assert.equal(oneKg.kind, 'cake');
  assert.ok(oneKg.yieldLabel.includes('8 a 12 fatias'));

  assert.ok(oneHalfKg.yieldLabel.includes('13 a 17 fatias'));
  assert.ok(twoKg.yieldLabel.includes('18 a 22 fatias'));
  assert.ok(threeKg.yieldLabel.includes('28 a 32 fatias'));

  assert.ok(oneKg.scale <= oneHalfKg.scale);
  assert.ok(oneHalfKg.scale <= twoKg.scale);
  assert.ok(twoKg.scale <= threeKg.scale);
  assert.equal(threeKg.scale, 4);
});

test('analyzePortionSize interprets explicit slices, aro/cm, and P/M/G labels', () => {
  const slices = analyzePortionSize('24 cm (14 fatias)');
  assert.equal(slices.confident, true);
  assert.ok(slices.yieldLabel.includes('12 a 16 fatias'));

  const aro = analyzePortionSize('Aro 15');
  assert.equal(aro.confident, true);
  assert.ok(aro.yieldLabel.includes('10 a 12 fatias'));

  const sizeP = analyzePortionSize('P');
  const sizeM = analyzePortionSize('Tamanho M');
  const sizeG = analyzePortionSize('G');
  assert.equal(sizeP.scale, 1);
  assert.equal(sizeM.scale, 2);
  assert.equal(sizeG.scale, 3);
});

test('analyzePortionSize handles sweets/docinhos boxes and Bento Cakes accurately', () => {
  const box16 = analyzePortionSize('Caixa 16');
  assert.equal(box16.kind, 'sweets');
  assert.equal(box16.confident, true);
  assert.equal(box16.scale, 1);
  assert.ok(box16.yieldLabel.includes('16 docinhos'));

  const cento = analyzePortionSize('100 unidades (cento)');
  assert.equal(cento.kind, 'sweets');
  assert.equal(cento.scale, 3);

  const bentoSmall = analyzePortionSize('450 g (3 a 4 pessoas)', {
    name: 'Bento Cake Personalizado',
  });
  assert.equal(bentoSmall.kind, 'bento');
  assert.equal(bentoSmall.scale, 1);
  assert.ok(bentoSmall.yieldLabel.includes('3 a 4 porções'));

  const bentoCombo = analyzePortionSize('650 g + 4 brigadeiros', {
    name: 'Bento Cake Personalizado',
  });
  assert.equal(bentoCombo.kind, 'bento');
  assert.equal(bentoCombo.scale, 2);
  assert.ok(bentoCombo.yieldLabel.includes('brigadeiros'));
});

test('analyzePortionSize falls back safely for unknown or unusual labels without inventing numbers', () => {
  const weird = analyzePortionSize('Combo degustação especial');
  assert.equal(weird.confident, false);
  assert.equal(weird.kind, 'fallback');
  assert.equal(weird.yieldLabel, 'Confirme o rendimento com a confeitaria');

  const empty = analyzePortionSize('');
  assert.equal(empty.confident, false);
  assert.equal(empty.yieldLabel, 'Confirme o rendimento com a confeitaria');
});
