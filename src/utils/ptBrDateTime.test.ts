import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPtBrTimeOptions,
  formatPtBrDateMask,
  isoToPtBrDate,
  parsePtBrDateToIso,
  PT_BR_TIME_SLOTS,
} from './ptBrDateTime';

test('isoToPtBrDate formats YYYY-MM-DD as dd/mm/aaaa', () => {
  assert.equal(isoToPtBrDate('2026-12-24'), '24/12/2026');
  assert.equal(isoToPtBrDate('2026-01-05'), '05/01/2026');
  assert.equal(isoToPtBrDate('invalid'), '');
});

test('formatPtBrDateMask progressively inserts Brazilian date slashes', () => {
  assert.equal(formatPtBrDateMask('24'), '24');
  assert.equal(formatPtBrDateMask('2412'), '24/12');
  assert.equal(formatPtBrDateMask('24122026'), '24/12/2026');
  assert.equal(formatPtBrDateMask('24/12/202699'), '24/12/2026');
});

test('parsePtBrDateToIso validates real calendar dates and rejects invalid ones', () => {
  assert.equal(parsePtBrDateToIso('24/12/2026'), '2026-12-24');
  assert.equal(parsePtBrDateToIso('29/02/2028'), '2028-02-29');
  assert.equal(parsePtBrDateToIso('31/02/2026'), null);
  assert.equal(parsePtBrDateToIso('12/24/2026'), null);
  assert.equal(parsePtBrDateToIso('24/12'), null);
});

test('buildPtBrTimeOptions exposes 24h Brazilian slots and preserves custom valid times', () => {
  assert.equal(PT_BR_TIME_SLOTS[0], '08:00');
  assert.equal(PT_BR_TIME_SLOTS[PT_BR_TIME_SLOTS.length - 1], '21:30');
  assert.ok(PT_BR_TIME_SLOTS.includes('15:00'));

  const withCustom = buildPtBrTimeOptions('14:15');
  assert.ok(withCustom.includes('14:15'));
  assert.equal(withCustom.indexOf('14:15'), withCustom.indexOf('14:00') + 1);
});
