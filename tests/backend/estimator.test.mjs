import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, fields, bounds, estimate, duration, valid } from '../../src/lib/estimator.ts';

test('illustrations match the stated monthly time calculation', () => {
  assert.deepEqual(estimate(defaults.atendimento), { before: 7200, after: 4320, saved: 2880 });
  assert.deepEqual(estimate(defaults.operacao), { before: 7200, after: 3600, saved: 3600 });
  assert.deepEqual(estimate(defaults.conhecimento), { before: 3600, after: 2520, saved: 1080 });
});

test('rejects non-finite, fractional or out-of-range inputs without clamping', () => {
  for (const field of fields) {
    const [low, high] = bounds[field];
    for (const value of [NaN, -Infinity, Infinity, low - 1, low + .3, high + 1, '1', null]) {
      assert.equal(valid(field, value), false);
      assert.equal(estimate({ ...defaults.atendimento, [field]: value }), null);
    }
  }
});

test('saved and remaining whole minutes always add up, including at the boundaries', () => {
  for (const volume of [1, 73, 5211, 10_000]) {
    for (const minutes of [1, 7, 60, 120]) {
      for (let percent = 0; percent <= 100; percent++) {
        const t = estimate({ volume, minutes, percent });
        assert.equal(t.before, volume * minutes);
        assert.equal(t.before, t.after + t.saved);
        assert.ok(Math.abs(t.saved - volume * minutes * percent / 100) <= .5);
        assert.ok(t.after >= 0 && t.saved >= 0 && t.before >= t.saved);
      }
    }
  }
});

test('formats residual minutes and local thousands separators', () => {
  assert.equal(duration(0, 'pt-BR'), '0 h');
  assert.equal(duration(57, 'en'), '57 min');
  assert.equal(duration(120064, 'en'), '2,001 h 4 min');
  assert.equal(duration(120064, 'pt-BR'), '2.001 h 4 min');
});
