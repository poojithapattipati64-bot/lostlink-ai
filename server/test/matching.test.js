import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryScore, explain, findMatches, locationScore, scorePair, timeScore } from '../src/agents/matching.js';
import { heuristicAnalyze, heuristicEvaluate, heuristicQuestions } from '../src/ai/fallback.js';
import { signJwt, verifyJwt, hashPassword, checkPassword } from '../src/auth.js';
import { sniffImage } from '../src/validation.js';

const T = Date.parse('2026-12-01T10:00:00Z');
const item = (type, o = {}) => {
  const base = { type, ownerId: type, name: 'Black leather wallet', category: 'wallet', description: 'black leather wallet red stripe', occurredAt: new Date(T + (type === 'found' ? 36e5 : 0)).toISOString(), locationName: 'Central Library', lat: 12.97, lng: 77.59, ...o };
  return { ...base, aiAnalysis: heuristicAnalyze(base) };
};

test('identical lost/found pair scores high with explanation', () => {
  const l = item('lost'), f = item('found');
  const { score, breakdown } = scorePair(l, f);
  assert.ok(score > 0.8, `score ${score}`);
  assert.ok(explain(l, f, breakdown).length >= 3);
});
test('unrelated items score low', () => {
  const f = item('found', { name: 'Umbrella', category: 'other', description: 'folding umbrella', lat: 13.5, lng: 78, locationName: 'Airport' });
  assert.ok(scorePair(item('lost'), f).score < 0.45);
});
test('found before lost is penalised to zero', () => {
  assert.equal(timeScore(item('lost'), item('found', { occurredAt: new Date(T - 3 * 86400e3).toISOString() })), 0);
});
test('location falls back to place names without coordinates', () => {
  assert.equal(locationScore(item('lost', { lat: undefined }), item('found', { lat: undefined })), 1);
});
test('category scoring', () => {
  assert.equal(categoryScore({ category: 'phone' }, { category: 'other' }), 0.3);
  assert.equal(categoryScore({ category: 'phone' }, { category: 'keys' }), 0);
});
test('findMatches skips same type and same owner, sorts best first', () => {
  const lost = item('lost');
  const res = findMatches(lost, [item('lost'), item('found', { ownerId: 'lost' }), item('found', { ownerId: 'a' }), item('found', { ownerId: 'b', description: 'wallet' })], 0.3);
  assert.equal(res.length, 2);
  assert.ok(res[0].score >= res[1].score);
});
test('heuristic analysis extracts colour/brand', () => {
  const a = heuristicAnalyze({ name: 'Black Samsung phone', description: 'cracked screen', category: 'phone' });
  assert.equal(a.color, 'black'); assert.equal(a.brand, 'samsung');
});
test('heuristic evaluation rewards truth, rejects wrong answers, never leaks', () => {
  const found = { ...item('found', { name: 'Black Samsung phone', category: 'phone', description: 'black samsung phone panda sticker' }), privateDetails: 'beach lock screen' };
  const qs = heuristicQuestions(found);
  assert.ok(qs.every((q) => !/samsung|black|panda|beach/i.test(q.text)));
  assert.ok(heuristicEvaluate(found, qs, ['Samsung', 'black', 'panda sticker', 'beach lock screen']).score >= 0.6);
  assert.ok(heuristicEvaluate(found, qs, ['Apple', 'red', 'nothing', 'unknown']).score < 0.6);
});
test('JWT and password helpers', () => {
  const t = signJwt({ sub: 'u1' }, 's');
  assert.equal(verifyJwt(t, 's').sub, 'u1');
  assert.throws(() => verifyJwt(t, 'other'));
  assert.throws(() => verifyJwt(signJwt({ sub: 'u' }, 's', -10), 's'));
  const h = hashPassword('secret123');
  assert.ok(checkPassword('secret123', h)); assert.ok(!checkPassword('nope', h));
});
test('image sniffing by magic bytes', () => {
  assert.equal(sniffImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0])).mime, 'image/jpeg');
  assert.equal(sniffImage(Buffer.from('<script>alert(1)</script>')), null);
});
