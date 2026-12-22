import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const rulesSource = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const blueprint = JSON.parse(
  fs.readFileSync(new URL('./firebase-blueprint.json', import.meta.url), 'utf8')
) as {
  entities: Record<string, { properties: Record<string, { maxLength?: number; pattern?: string }> }>;
  firestore: Record<string, unknown>;
};

test('firestore.rules starts with rules_version 2 and default-deny safety net', () => {
  assert.match(rulesSource, /^rules_version = '2';/);
  assert.match(
    rulesSource,
    /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/
  );
});

test('every collection in firebase-blueprint.json has an explicit match block in firestore.rules', () => {
  assert.ok(blueprint.firestore['/users/{userId}']);
  assert.ok(blueprint.firestore['/storefronts/{slug}']);
  assert.ok(blueprint.firestore['/storefronts/{slug}/products/{productId}']);
  assert.ok(blueprint.firestore['/storefronts/{slug}/orders/{orderId}']);

  assert.match(rulesSource, /match \/users\/\{userId\}/);
  assert.match(rulesSource, /match \/storefronts\/\{slug\}/);
  assert.match(rulesSource, /match \/products\/\{productId\}/);
  assert.match(rulesSource, /match \/orders\/\{orderId\}/);
});

test('Dirty Dozen security invariants are explicitly enforced in firestore.rules', () => {
  // 1. Authenticated non-anonymous baker gate (works immediately for Email/Password + Google)
  assert.match(rulesSource, /function isAuthenticatedBaker\(\)/);
  assert.match(rulesSource, /request\.auth\.token\.firebase\.sign_in_provider != 'anonymous'/);
  assert.doesNotMatch(rulesSource, /email_verified == true/);
  // 2. Strict ID poisoning regex
  assert.match(rulesSource, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  // 3. Server timestamp enforcement
  assert.match(rulesSource, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesSource, /incoming\(\)\.updatedAt == request\.time/);
  // 4. Master Gate parent lookup for subcollections
  assert.match(rulesSource, /isStorefrontOwner\(slug\)/);
  // 5. Terminal state locking on orders
  assert.match(rulesSource, /existing\(\)\.status != 'Entregue'/);
  assert.match(rulesSource, /existing\(\)\.status != 'Cancelado'/);
  // 6. Tier 2 public customer link order creation & Pix reporting
  assert.match(rulesSource, /incoming\(\)\.source == 'link'/);
  assert.match(rulesSource, /incoming\(\)\.customerUid == request\.auth\.uid/);
  assert.match(rulesSource, /incoming\(\)\.status == 'Solicitado'/);
  assert.match(rulesSource, /incoming\(\)\.confirmedPaidCents == 0/);
  assert.match(rulesSource, /incoming\(\)\.reportedPaidCents == 0/);
  assert.match(
    rulesSource,
    /affectedKeys\(\)\.hasOnly\(\[\s*'reportedPaidCents',\s*'updatedAt'\s*\]\)/
  );
  // 7. No blanket isSignedIn() or isAuthenticatedBaker() list queries
  assert.doesNotMatch(rulesSource, /allow list:\s*if isSignedIn\(\);/);
  assert.doesNotMatch(rulesSource, /allow list:\s*if isAuthenticatedBaker\(\);/);
  // 8. Private user listing explicitly forbidden
  assert.match(rulesSource, /match \/users\/\{userId\}[\s\S]*?allow list: if false;/);
});

test('blueprint maxLength constraints stay synchronized with firestore.rules', () => {
  assert.equal(blueprint.entities.Storefront.properties.atelierName.maxLength, 80);
  assert.match(rulesSource, /data\.atelierName\.size\(\) <= 80/);
  assert.equal(blueprint.entities.Order.properties.notes.maxLength, 500);
  assert.match(rulesSource, /data\.notes\.size\(\) <= 500/);
  assert.equal(blueprint.entities.Product.properties.name.maxLength, 100);
  assert.match(rulesSource, /data\.name\.size\(\) <= 100/);
});
