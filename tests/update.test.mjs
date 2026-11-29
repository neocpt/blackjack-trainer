import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isNewer, readVersion } from '../js/update.js';
import { VERSION } from '../js/version.js';

test('mise à jour : lecture et comparaison des versions', () => {
  assert.equal(readVersion(readFileSync('js/version.js', 'utf8')), VERSION);
  assert.ok(isNewer('1.4.10', '1.4.9'));
  assert.ok(isNewer('2.0.0', '1.9.9'));
  assert.ok(!isNewer('1.4.2', '1.4.2'));
  assert.ok(!isNewer('1.4.1', '1.4.2'));
});
