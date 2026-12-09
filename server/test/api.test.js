import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { PNG, startServer } from './helpers.js';

let s, asha, ravi, admin, matchId;
before(async () => {
  s = await startServer();
  asha = await s.register('asha@test.io', 'Asha');
  ravi = await s.register('ravi@test.io', 'Ravi');
  admin = await s.register('admin@test.io', 'Admin');
});
after(() => s.close());

test('registration assigns admin role only to configured emails', () => {
  assert.equal(admin.user.role, 'admin');
  assert.equal(asha.user.role, 'user');
});
test('duplicate registration, bad login and bad input are rejected', async () => {
  assert.equal((await s.call('POST', '/api/auth/register', { body: { email: 'asha@test.io', password: 'Passw0rd!x', displayName: 'A2' } })).status, 409);
  assert.equal((await s.call('POST', '/api/auth/login', { body: { email: 'asha@test.io', password: 'wrong' } })).status, 401);
  assert.equal((await s.call('POST', '/api/auth/register', { body: { email: 'bad', password: '1', displayName: '' } })).status, 400);
});
test('API requires authentication and sets security headers', async () => {
  const r = await s.call('GET', '/api/items');
  assert.equal(r.status, 401);
  assert.ok(r.headers.get('content-security-policy'));
});
test('report validation + image type enforcement', async () => {
  assert.equal((await s.report(asha.token, { name: 'x' })).status, 400);
  const bad = new FormData();
  bad.append('type', 'lost');
  assert.equal((await s.call('POST', '/api/items', { token: asha.token, form: bad })).status, 400);
  const fake = await s.report(asha.token, { name: 'Fake image', description: 'a perfectly valid description', image: Buffer.from('<html>not an image</html>') });
  assert.equal(fake.status, 400);
});
test('lost report with image succeeds, duplicate is blocked', async () => {
  const r = await s.report(asha.token, { image: PNG });
  assert.equal(r.status, 201);
  assert.ok(r.body.item.imageUrl.startsWith('/api/uploads/'));
  assert.equal((await s.report(asha.token)).status, 409);
  const anon = await fetch(s.base + r.body.item.imageUrl);
  assert.equal(anon.status, 401); // images require sign-in
  const img = await fetch(s.base + r.body.item.imageUrl, { headers: { authorization: `Bearer ${asha.token}` } });
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/png');
});
test('found report auto-creates a match and notifies both parties', async () => {
  const r = await s.report(ravi.token, { type: 'found', name: 'Leather wallet', description: 'black leather wallet with red stripe lining', locationName: 'Central Library desk', privateDetails: 'library card and 500 rupee note' });
  assert.equal(r.status, 201);
  assert.equal(r.body.matchCount, 1);
  matchId = r.body.matchIds[0];
  assert.equal((await s.call('GET', '/api/notifications', { token: asha.token })).body.notifications.length, 1);
  assert.equal((await s.call('GET', '/api/notifications', { token: ravi.token })).body.notifications.length, 1);
});
test('match view hides private details and contact from claimant; outsiders blocked', async () => {
  const m = (await s.call('GET', `/api/matches/${matchId}`, { token: asha.token })).body.match;
  assert.ok(m.score > 0.45); assert.ok(m.explanation.length);
  assert.equal(m.found.privateDetails, undefined);
  assert.equal(m.found.contactEmail, undefined);
  assert.match(m.disclaimer, /not confirmed ownership/);
  const eve = await s.register('eve@test.io', 'Eve');
  assert.equal((await s.call('GET', `/api/matches/${matchId}`, { token: eve.token })).status, 403);
});
test('only the lost-item owner can start verification; questions leak nothing', async () => {
  assert.equal((await s.call('POST', `/api/matches/${matchId}/verification`, { token: ravi.token })).status, 403);
  const v = await s.call('POST', `/api/matches/${matchId}/verification`, { token: asha.token });
  assert.equal(v.status, 201);
  assert.ok(v.body.verification.questions.length >= 3);
  assert.ok(!JSON.stringify(v.body).match(/rupee|library card/i));
});
test('wrong answers fail, then right answers pass and await admin', async () => {
  const v = (await s.call('POST', `/api/matches/${matchId}/verification`, { token: asha.token })).body.verification;
  const n = v.questions.length;
  const bad = await s.call('POST', `/api/verifications/${v.id}/answers`, { token: asha.token, body: { answers: Array(n).fill('no idea') } });
  assert.equal(bad.body.verification.status, 'pending');
  const wrongUser = await s.call('POST', `/api/verifications/${v.id}/answers`, { token: ravi.token, body: { answers: Array(n).fill('x') } });
  assert.equal(wrongUser.status, 403);
  const answers = v.questions.map((q) => (/brand/i.test(q.text) ? 'none' : /colou?r/i.test(q.text) ? 'black' : /unique|mark|feature/i.test(q.text) ? 'a red stripe inside' : 'library card and 500 rupee note'));
  const ok = await s.call('POST', `/api/verifications/${v.id}/answers`, { token: asha.token, body: { answers } });
  assert.equal(ok.body.verification.status, 'likely_owner');
  assert.match(ok.body.message, /not yet confirmed ownership/);
  assert.equal((await s.call('GET', `/api/matches/${matchId}`, { token: asha.token })).body.match.status, 'awaiting_admin_approval');
});
test('admin endpoints are forbidden to normal users', async () => {
  assert.equal((await s.call('GET', '/api/admin/stats', { token: asha.token })).status, 403);
  assert.equal((await s.call('POST', `/api/admin/matches/${matchId}/approve`, { token: asha.token })).status, 403);
});
test('admin approves; contacts revealed; recovery completes', async () => {
  const stats = (await s.call('GET', '/api/admin/stats', { token: admin.token })).body;
  assert.equal(stats.awaitingApproval, 1); assert.equal(stats.totalLost, 1); assert.equal(stats.totalFound, 1);
  const ap = await s.call('POST', `/api/admin/matches/${matchId}/approve`, { token: admin.token });
  assert.equal(ap.status, 201);
  const recId = ap.body.record.id;
  const m = (await s.call('GET', `/api/matches/${matchId}`, { token: asha.token })).body.match;
  assert.equal(m.found.contactEmail, 'x@y.co');
  assert.equal(m.found.privateDetails, undefined); // still hidden from claimant
  // owner cannot skip ahead of finder? owner may arrange pickup, but outsiders cannot
  const eve = await s.register('eve2@test.io', 'Eve');
  assert.equal((await s.call('POST', `/api/recovery/${recId}/advance`, { token: eve.token })).status, 404);
  assert.equal((await s.call('POST', `/api/recovery/${recId}/advance`, { token: ravi.token })).body.record.step, 'pickup_arranged');
  assert.equal((await s.call('POST', `/api/recovery/${recId}/advance`, { token: ravi.token })).status, 403); // finder cannot confirm receipt
  assert.equal((await s.call('POST', `/api/recovery/${recId}/advance`, { token: asha.token })).body.record.step, 'recovered');
  const after = (await s.call('GET', '/api/admin/stats', { token: admin.token })).body;
  assert.equal(after.recovered, 1);
  assert.ok(after.recentActivity.length > 3);
});
test('admin can flag fraudulent reports', async () => {
  const r = await s.report(ravi.token, { type: 'found', name: 'Mystery bag', category: 'bag', description: 'totally unique zebra striped bag', locationName: 'Somewhere far' });
  assert.equal((await s.call('POST', `/api/admin/items/found/${r.body.item.id}/flag`, { token: admin.token, body: { reason: 'fraud' } })).status, 200);
  const list = (await s.call('GET', '/api/items', { token: asha.token })).body.items;
  assert.ok(!list.some((i) => i.id === r.body.item.id));
});
