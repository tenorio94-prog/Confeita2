import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PITANGA_SPRING,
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
