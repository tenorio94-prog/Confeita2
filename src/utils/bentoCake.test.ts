import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAllergyAlerts } from './confeita';
import {
  BENTO_FROSTING_OPTIONS,
  BENTO_FONT_STYLES,
  BENTO_INK_OPTIONS,
  BENTO_MAX_CHARS,
  DEFAULT_BENTO_CONFIG,
  formatBentoOrderSummary,
  getContrastRatio,
  isBentoCustomizableProduct,
  mergeBentoIntoNotes,
  resolveEffectiveBentoInk,
  sanitizeBentoPhrase,
  splitBentoPhraseLines,
} from './bentoCake';

test('isBentoCustomizableProduct detects Bento by name/category and respects explicit allowCustomPhrase flag', () => {
  assert.equal(
    isBentoCustomizableProduct({ name: 'Bento Cake Personalizado', category: 'Presentes' }),
    true
  );
  assert.equal(
    isBentoCustomizableProduct({ name: 'Mini bolo marmita', category: 'Bentô Cakes' }),
    true
  );
  assert.equal(
    isBentoCustomizableProduct({ name: 'Bolo Ninho com Morango', category: 'Bolos de festa' }),
    false
  );
  assert.equal(
    isBentoCustomizableProduct({
      name: 'Bolo Vintage Coração',
      category: 'Bolos de festa',
      allowCustomPhrase: true,
    }),
    true
  );
  assert.equal(
    isBentoCustomizableProduct({
      name: 'Bento Cake Clássico',
      category: 'Presentes',
      allowCustomPhrase: false,
    }),
    false
  );
});

test('sanitizeBentoPhrase enforces 28 chars and max 3 lines', () => {
  const longText = 'Parabéns querida amiga do meu coração hoje';
  assert.equal(sanitizeBentoPhrase(longText).length, BENTO_MAX_CHARS);

  const manyLines = 'L1\nL2\nL3\nL4\nL5';
  assert.equal(sanitizeBentoPhrase(manyLines), 'L1\nL2\nL3');
});

test('splitBentoPhraseLines wraps short and multi-word phrases cleanly within 3 lines', () => {
  assert.deepEqual(splitBentoPhraseLines(''), []);
  assert.deepEqual(splitBentoPhraseLines('Parabéns!'), ['Parabéns!']);
  const wrapped = splitBentoPhraseLines('Feliz aniversário, Ana!');
  assert.ok(wrapped.length >= 2 && wrapped.length <= 3);
  assert.equal(wrapped.join(' '), 'Feliz aniversário, Ana!');

  const manual = splitBentoPhraseLines('Te amo\nmuito\nmãe');
  assert.deepEqual(manual, ['Te amo', 'muito', 'mãe']);
});

test('resolveEffectiveBentoInk always yields high contrast (>= 4.5) for every frosting in auto mode', () => {
  for (const frosting of BENTO_FROSTING_OPTIONS) {
    const ink = resolveEffectiveBentoInk({
      frostingId: frosting.id,
      useAutoInk: true,
      inkId: 'framboesa',
    });
    const ratio = getContrastRatio(frosting.hex, ink.hex);
    assert.ok(
      ratio >= 4.5,
      `Expected contrast >= 4.5 for ${frosting.id} (${frosting.hex}) with ${ink.id} (${ink.hex}), got ${ratio}`
    );
  }

  const manual = resolveEffectiveBentoInk({
    frostingId: 'creme',
    useAutoInk: false,
    inkId: 'framboesa',
  });
  assert.equal(manual.id, 'framboesa');
});

test('formatBentoOrderSummary and mergeBentoIntoNotes never trigger false allergy alerts', () => {
  for (const frosting of BENTO_FROSTING_OPTIONS) {
    for (const ink of BENTO_INK_OPTIONS) {
      for (const style of BENTO_FONT_STYLES) {
        const summary = formatBentoOrderSummary({
          phrase: 'Parabéns, Lari!',
          frostingId: frosting.id,
          useAutoInk: false,
          inkId: ink.id,
          fontStyleId: style.id,
        });
        assert.deepEqual(
          detectAllergyAlerts(summary),
          [],
          `Unexpected allergy alert in Bento summary: ${summary}`
        );
      }
    }
  }

  const mergedWithAllergy = mergeBentoIntoNotes(
    { ...DEFAULT_BENTO_CONFIG, phrase: 'Feliz dia!', frostingId: 'rosa' },
    'Sem lactose na cobertura'
  );
  assert.ok(mergedWithAllergy.includes('Bento: "Feliz dia!"'));
  assert.ok(mergedWithAllergy.includes('Cobertura Rosa morango'));
  assert.deepEqual(detectAllergyAlerts(mergedWithAllergy), ['Sem lactose']);

  // Unmodified default config leaves user notes clean
  assert.equal(mergeBentoIntoNotes(DEFAULT_BENTO_CONFIG, 'Entrega no portão'), 'Entrega no portão');
});
