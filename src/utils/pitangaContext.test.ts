import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPitangaReply,
  isPitangaVisibleOnRoute,
  PITANGA_DEFAULT_COLLAR,
  resolveCollarColor,
  resolvePitangaRouteConfig,
} from './pitangaContext';

const sampleContext = {
  atelierName: 'Doceria da Marina',
  todayBooked: 2,
  dailyLimit: 4,
  pendingCount: 2,
  activeProductsCount: 4,
  tone: 'carinhoso' as const,
};

test('isPitangaVisibleOnRoute hides Pitanga on public client storefronts and tracking links', () => {
  assert.equal(isPitangaVisibleOnRoute('/p/doceria-da-marina'), false);
  assert.equal(isPitangaVisibleOnRoute('/p'), false);
  assert.equal(isPitangaVisibleOnRoute('/meu-pedido/CF-1042'), false);
  assert.equal(isPitangaVisibleOnRoute('/privacidade'), false);
  assert.equal(isPitangaVisibleOnRoute('/termos'), false);

  assert.equal(isPitangaVisibleOnRoute('/'), true);
  assert.equal(isPitangaVisibleOnRoute('/cadastro'), true);
  assert.equal(isPitangaVisibleOnRoute('/entrar'), true);
  assert.equal(isPitangaVisibleOnRoute('/painel'), true);
  assert.equal(isPitangaVisibleOnRoute('/app'), true);
  assert.equal(isPitangaVisibleOnRoute('/demo'), true);
});

test('resolvePitangaRouteConfig adapts role, bubble copy, and emotional state per route', () => {
  const landing = resolvePitangaRouteConfig('/', sampleContext);
  assert.equal(landing.role, 'landing');
  assert.equal(landing.requiresScrollForBubble, true);
  assert.equal(landing.showBubbleDelayMs, 2000);
  assert.equal(landing.bubbleText, 'Quer testar o painel como se fosse seu ateliê?');

  const auth = resolvePitangaRouteConfig('/cadastro', sampleContext);
  assert.equal(auth.role, 'auth');
  assert.equal(auth.defaultState, 'curious');
  assert.equal(auth.showBubbleDelayMs, null);
  assert.equal(auth.bubbleText, '');

  const panelCalm = resolvePitangaRouteConfig('/painel', sampleContext);
  assert.equal(panelCalm.role, 'panel');
  assert.equal(panelCalm.hasBottomNav, true);
  assert.equal(panelCalm.defaultState, 'idle');
  assert.equal(panelCalm.showBubbleDelayMs, null);

  const panelHot = resolvePitangaRouteConfig('/painel', {
    ...sampleContext,
    todayBooked: 4,
    dailyLimit: 4,
  });
  assert.equal(panelHot.defaultState, 'alert');
  assert.match(panelHot.bubbleText, /4\/4/);
});

test('resolveCollarColor maps Confeita themes and falls back to coral-terracota', () => {
  assert.equal(resolveCollarColor(undefined), PITANGA_DEFAULT_COLLAR);
  assert.equal(resolveCollarColor('Framboesa'), '#C92A4F');
  assert.equal(resolveCollarColor('Pistache'), '#4C7A57');
  assert.equal(resolveCollarColor('Maracujá'), '#C98A1A');
  assert.equal(resolveCollarColor('unknown-theme'), PITANGA_DEFAULT_COLLAR);
});

test('buildPitangaReply triggers alert state when oven exceeds 80% and navigates on demo action', () => {
  const demoReply = buildPitangaReply('Testar painel', 'landing', sampleContext, 'open-demo');
  assert.equal(demoReply.navigateTo, '/demo?teste=1');
  assert.equal(demoReply.nextState, 'celebrating');

  const hotReply = buildPitangaReply(
    'Como está meu forno hoje?',
    'panel',
    { ...sampleContext, todayBooked: 4, dailyLimit: 4 },
    'oven-status'
  );
  assert.equal(hotReply.nextState, 'alert');
  assert.match(hotReply.text, /80%/);
});
