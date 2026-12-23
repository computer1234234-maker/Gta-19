import test from 'node:test';
import assert from 'node:assert/strict';
import { cosineSimilarity, rankBySimilarity, similarityToPercent } from './similarity';

test('cosineSimilarity handles identical, orthogonal, and opposite vectors', () => {
  assert.equal(Math.round(cosineSimilarity([1, 2, 3], [1, 2, 3]) * 1000) / 1000, 1);
  assert.equal(cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(Math.round(cosineSimilarity([1, 0], [-1, 0]) * 1000) / 1000, -1);
});

test('cosineSimilarity handles zero and mismatched vectors safely', () => {
  assert.equal(cosineSimilarity([], []), 0);
  assert.equal(cosineSimilarity([0, 0], [1, 2]), 0);
  assert.equal(cosineSimilarity([1, 2], [1, 2, 3]), 0);
});

test('rankBySimilarity sorts descending and obeys limit', () => {
  const entries = [
    { item: 'taxi', embedding: [0.1, 0.9] },
    { item: 'coupe', embedding: [0.95, 0.05] },
    { item: 'van', embedding: [0.5, 0.5] },
  ];
  const ranked = rankBySimilarity([1, 0], entries, 2);
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].item, 'coupe');
  assert.equal(ranked[1].item, 'van');
  assert.ok(ranked[0].score > ranked[1].score);
});

test('similarityToPercent clamps into 0..100 integer', () => {
  assert.equal(similarityToPercent(-0.4), 0);
  assert.equal(similarityToPercent(0.754), 75);
  assert.equal(similarityToPercent(1.2), 100);
});
