import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BRAND_DEFAULT_DOMAIN,
  getStorefrontDisplayUrl,
  resolveBrandDomain,
} from './brand';
import {
  mapFirebaseAuthError,
  resolveAccountPlan,
  validateLoginForm,
  validateResetEmail,
  validateSignupForm,
} from './authValidation';

test('resolveBrandDomain uses env URL, real custom domain, or Confeita default (never lucast.app)', () => {
  assert.equal(
    resolveBrandDomain({ envUrl: 'https://confeita.com.br/', runtimeOrigin: 'http://localhost:3000' }),
    'confeita.com.br'
  );
  assert.equal(
    resolveBrandDomain({ envUrl: '', runtimeOrigin: 'http://localhost:3000' }),
    BRAND_DEFAULT_DOMAIN
  );
  assert.equal(
    resolveBrandDomain({
      envUrl: '',
      runtimeOrigin: 'https://ais-dev-cufed6y4szz44ux2mpgezg-716444291790.us-east1.run.app',
    }),
    BRAND_DEFAULT_DOMAIN
  );
  assert.equal(
    resolveBrandDomain({ envUrl: '', runtimeOrigin: 'https://app.confeita.com.br' }),
    'app.confeita.com.br'
  );
  assert.equal(
    getStorefrontDisplayUrl('doceria-da-marina', { envUrl: '', runtimeOrigin: 'http://localhost:3000' }),
    'confeita.ai.studio/p/doceria-da-marina'
  );
});

test('resolveAccountPlan maps gratis, mensal, anual and safely falls back on invalid/empty values', () => {
  assert.deepEqual(resolveAccountPlan('?plano=gratis'), {
    id: 'gratis',
    badgeText: 'Plano Grátis · sem cartão de crédito',
  });
  assert.deepEqual(resolveAccountPlan('?plano=mensal'), {
    id: 'mensal',
    badgeText: 'Plano Profissional Mensal · 7 dias grátis',
  });
  assert.deepEqual(resolveAccountPlan('?plano=ANUAL'), {
    id: 'anual',
    badgeText: 'Plano Profissional Anual · 7 dias grátis',
  });
  assert.deepEqual(resolveAccountPlan('?plano=desconhecido'), {
    id: 'gratis',
    badgeText: 'Plano Grátis · sem cartão de crédito',
  });
  assert.deepEqual(resolveAccountPlan(''), {
    id: 'gratis',
    badgeText: 'Plano Grátis · sem cartão de crédito',
  });
});

test('validateSignupForm catches missing fields, invalid email, and short password', () => {
  const empty = validateSignupForm({ atelierName: ' ', email: '', password: '' });
  assert.ok(empty.atelierName);
  assert.ok(empty.email);
  assert.ok(empty.password);

  const invalid = validateSignupForm({
    atelierName: 'Doceria da Marina',
    email: 'marina@invalido',
    password: '123',
  });
  assert.equal(invalid.atelierName, undefined);
  assert.ok(invalid.email);
  assert.ok(invalid.password);

  const valid = validateSignupForm({
    atelierName: 'Doceria da Marina',
    email: 'marina@doceria.com.br',
    password: 'segredo123',
  });
  assert.deepEqual(valid, {});
});

test('validateLoginForm and validateResetEmail validate cleanly', () => {
  const invalidLogin = validateLoginForm({ email: 'errado', password: '' });
  assert.ok(invalidLogin.email);
  assert.ok(invalidLogin.password);

  assert.deepEqual(
    validateLoginForm({ email: 'marina@doceria.com.br', password: 'segredo123' }),
    {}
  );

  assert.ok(validateResetEmail(''));
  assert.ok(validateResetEmail('nao-e-email'));
  assert.equal(validateResetEmail('marina@doceria.com.br'), null);
});

test('mapFirebaseAuthError translates Firebase codes to friendly Portuguese messages', () => {
  assert.match(
    mapFirebaseAuthError({ code: 'auth/email-already-in-use' }),
    /já está cadastrado/i
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/invalid-credential' }),
    /E-mail ou senha incorretos/i
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/popup-blocked' }),
    /e-mail e senha/i
  );
  assert.match(
    mapFirebaseAuthError({ code: 'auth/unknown-code' }),
    /Não foi possível concluir/i
  );
});
