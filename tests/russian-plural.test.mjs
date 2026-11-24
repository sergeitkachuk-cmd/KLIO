import { test } from 'node:test';
import assert from 'node:assert/strict';
import { russianPlural } from '../app/russian-plural.mjs';

test('Russian material counts agree for units, teens, and compound numbers', () => {
  const forms = ['материал', 'материала', 'материалов'];
  for (const [count, expected] of [[0,2],[1,0],[2,1],[4,1],[5,2],[11,2],[12,2],[14,2],[21,0],[22,1],[25,2],[101,0],[102,1],[111,2],[112,2],[114,2],[121,0],[1001,0]]) {
    assert.equal(russianPlural(count, forms), forms[expected], String(count));
  }
});
