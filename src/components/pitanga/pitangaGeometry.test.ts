import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePitangaSquashScale,
  evalPitangaSurface,
  PITANGA_FLUTE_COUNT,
  resolvePitangaEyeMode,
  sampleFrontFacePoint,
} from './pitangaGeometry';

test('sampleFrontFacePoint places left and right eyes cleanly on the front +Z surface', () => {
  const left = sampleFrontFacePoint(-0.255, 0.42);
  const right = sampleFrontFacePoint(0.255, 0.42);
  assert.ok(Math.abs(left.x - -0.255) < 0.04, 'left eye X matches target');
  assert.ok(Math.abs(right.x - 0.255) < 0.04, 'right eye X matches target');
  assert.ok(left.z > 0.82 && right.z > 0.82, 'both eyes sit on the front +Z cheek');
});

test('Pitanga surface has 6 scalloped flutes, plump cheeks, visible bottom cushion, and right-leaning swirl tip', () => {
  assert.equal(PITANGA_FLUTE_COUNT, 6);

  // Bottom cushion below collar (v = 0.08) has substantial rounded radius
  const bottomCushion = evalPitangaSurface(0.25, 0.08);
  assert.ok(bottomCushion.baseR > 0.65, 'bottom cushion should be plump below collar');

  // Plump cheeks around v = 0.44 exceed bottom cushion width
  const cheek = evalPitangaSurface(0, 0.44);
  assert.ok(cheek.baseR > 0.96, 'mid-body cheeks should be wide and chubby');

  // Peak curls clearly to the right (+X)
  const tip = evalPitangaSurface(0, 1);
  assert.ok(tip.x > 0.5, 'meringue peak should curl gracefully to the right (+X)');
  assert.ok(tip.y > 0.85, 'meringue peak should sit at the crown');
});

test('computePitangaSquashScale preserves plush volume across squash and stretch bounds', () => {
  const squashed = computePitangaSquashScale(0.84);
  assert.ok(Math.abs(squashed.sx * squashed.sy * squashed.sz - 1) < 1e-6);
  assert.ok(squashed.sx > 1, 'squashing vertically widens horizontally');

  const stretched = computePitangaSquashScale(1.18);
  assert.ok(Math.abs(stretched.sx * stretched.sy * stretched.sz - 1) < 1e-6);
  assert.ok(stretched.sx < 1, 'stretching vertically narrows horizontally');

  // Extreme inputs clamp safely
  const clamped = computePitangaSquashScale(2.5);
  assert.equal(clamped.sy, 1.26);
});

test('resolvePitangaEyeMode maps states and happy bounce flashes accurately', () => {
  assert.equal(resolvePitangaEyeMode('idle', false), 'normal');
  assert.equal(resolvePitangaEyeMode('curious', false), 'normal');
  assert.equal(resolvePitangaEyeMode('thinking', false), 'normal');
  assert.equal(resolvePitangaEyeMode('alert', false), 'normal');
  assert.equal(resolvePitangaEyeMode('celebrating', false), 'happy');
  assert.equal(resolvePitangaEyeMode('idle', true), 'happy');
  assert.equal(resolvePitangaEyeMode('sleeping', true), 'sleep');
});
