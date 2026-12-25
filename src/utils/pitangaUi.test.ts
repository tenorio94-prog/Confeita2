import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PITANGA_SPRING,
  PITANGA_SHELL_SPRING,
  PITANGA_MESSAGE_SPRING,
  PITANGA_CHIP_SPRING,
  computeStreamUnitDelayMs,
  resolvePresencePhase,
  shouldStickToBottom,
  tokenizeStreamUnits,
} from './pitangaUi';
import {
  buildPitangaReply,
  resolvePitangaRouteConfig,
} from './pitangaContext';

test('PITANGA_SPRING matches exact spring physics spec (stiffness 300, damping 28)', () => {
  assert.equal(PITANGA_SPRING.type, 'spring');
  assert.equal(PITANGA_SPRING.stiffness, 300);
  assert.equal(PITANGA_SPRING.damping, 28);
});

test('Specialized Pitanga springs have distinct mass/stiffness hierarchy', () => {
  assert.deepEqual(PITANGA_SHELL_SPRING, {
    type: 'spring',
    stiffness: 260,
    damping: 30,
    mass: 0.95,
  });
  assert.deepEqual(PITANGA_MESSAGE_SPRING, {
    type: 'spring',
    stiffness: 380,
    damping: 30,
    mass: 0.72,
  });
  assert.deepEqual(PITANGA_CHIP_SPRING, {
    type: 'spring',
    stiffness: 500,
    damping: 32,
    mass: 0.65,
  });
  // Shell feels heaviest, chips feel snappiest
  assert.ok(PITANGA_SHELL_SPRING.stiffness < PITANGA_MESSAGE_SPRING.stiffness);
  assert.ok(PITANGA_MESSAGE_SPRING.stiffness < PITANGA_CHIP_SPRING.stiffness);
});

test('computeStreamUnitDelayMs applies organic cadence and punctuation micro-pauses', () => {
  const plainDelay = computeStreamUnitDelayMs('Oi amiga ', 1);
  assert.ok(plainDelay >= 26 && plainDelay <= 32);

  const commaDelay = computeStreamUnitDelayMs('calma, ', 2);
  assert.ok(commaDelay >= 81 && commaDelay <= 87);

  const periodDelay = computeStreamUnitDelayMs('fechado. ', 3);
  assert.ok(periodDelay >= 136 && periodDelay <= 142);

  const newlineDelay = computeStreamUnitDelayMs('\n\n', 4);
  assert.ok(newlineDelay >= 136 && newlineDelay <= 142);
});

test('resolvePresencePhase maps thinking, streaming, and rest states cleanly', () => {
  assert.equal(
    resolvePresencePhase({ isThinking: false, isStreaming: false }),
    'idle'
  );
  assert.equal(
    resolvePresencePhase({ isThinking: true, isStreaming: false }),
    'thinking'
  );
  assert.equal(
    resolvePresencePhase({ isThinking: false, isStreaming: true }),
    'responding'
  );
  // Thinking takes precedence if both flags overlap briefly
  assert.equal(
    resolvePresencePhase({ isThinking: true, isStreaming: true }),
    'thinking'
  );
});

test('shouldStickToBottom pauses auto-scroll when user scrolls up and resumes near bottom', () => {
  // Non-overflowing container always sticks
  assert.equal(
    shouldStickToBottom({ scrollTop: 0, scrollHeight: 300, clientHeight: 360 }),
    true
  );

  // At exact bottom
  assert.equal(
    shouldStickToBottom({ scrollTop: 400, scrollHeight: 800, clientHeight: 400 }),
    true
  );

  // Within default 48px threshold
  assert.equal(
    shouldStickToBottom({ scrollTop: 360, scrollHeight: 800, clientHeight: 400 }),
    true
  );

  // Scrolled up manually past threshold -> pause auto-scroll
  assert.equal(
    shouldStickToBottom({ scrollTop: 220, scrollHeight: 800, clientHeight: 400 }),
    false
  );
});

test('tokenizeStreamUnits preserves exact original text including line breaks', () => {
  const sample =
    'Oi! Eu sou o Pitanga.\n\nPosso abrir uma simulação do painel ou tirar dúvidas sobre o plano grátis.';
  const units = tokenizeStreamUnits(sample);
  assert.ok(units.length > 4);
  assert.equal(units.join(''), sample);
  assert.deepEqual(tokenizeStreamUnits(''), []);
});

test('Pitanga route config and replies include actionable clickable micro-cards', () => {
  const ctx = {
    atelierName: 'Ateliê Dona Clara',
    todayBooked: 2,
    dailyLimit: 4,
    pendingCount: 1,
    activeProductsCount: 4,
    tone: 'carinhoso' as const,
  };

  const landingCfg = resolvePitangaRouteConfig('/', ctx);
  assert.ok(landingCfg.greetingCards && landingCfg.greetingCards.length >= 2);

  const freeReply = buildPitangaReply('Como funciona o plano grátis?', 'landing', ctx);
  assert.ok(freeReply.cards && freeReply.cards.length >= 1);
  assert.equal(freeReply.cards[0].action.type, 'navigate');

  const cnpjReply = buildPitangaReply('Preciso de CNPJ?', 'landing', ctx);
  assert.ok(cnpjReply.cards && cnpjReply.cards.length >= 1);
});
