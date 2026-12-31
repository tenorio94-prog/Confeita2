import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAttachReadyPhoto,
  getTrackingStageIndex,
  getTrackingStageMeta,
  TRACKING_STAGES,
} from './trackingJourney';

test('TRACKING_STAGES progress increases monotonically from Solicitado to Entregue', () => {
  assert.equal(TRACKING_STAGES.length, 5);
  for (let i = 1; i < TRACKING_STAGES.length; i += 1) {
    assert.ok(
      TRACKING_STAGES[i].progressPercent > TRACKING_STAGES[i - 1].progressPercent,
      'Progress should strictly increase'
    );
  }
  assert.equal(getTrackingStageIndex('Cancelado'), -1);
  assert.equal(getTrackingStageMeta('Cancelado'), null);
  assert.equal(
    getTrackingStageMeta('Em produção')?.warmMessage,
    'Sua encomenda já está na bancada sendo preparada com carinho.'
  );
});

test('canAttachReadyPhoto allows photo attachment only on Em produção, Pronto, and Entregue', () => {
  assert.equal(canAttachReadyPhoto('Solicitado'), false);
  assert.equal(canAttachReadyPhoto('Confirmado'), false);
  assert.equal(canAttachReadyPhoto('Cancelado'), false);
  assert.equal(canAttachReadyPhoto('Em produção'), true);
  assert.equal(canAttachReadyPhoto('Pronto'), true);
  assert.equal(canAttachReadyPhoto('Entregue'), true);
});
