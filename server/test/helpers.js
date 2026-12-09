import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { MemoryRepo } from '../src/repo/memory.js';
import { LocalStorage } from '../src/storage.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40)]);

export async function startServer() {
  const config = loadConfig({ ADMIN_EMAILS: 'admin@test.io', JWT_SECRET: 'test-secret' });
  const repo = new MemoryRepo();
  const storage = new LocalStorage(fs.mkdtempSync(path.join(os.tmpdir(), 'll-test-')));
  const app = createApp({ config, repo, storage, logger: { warn() {}, error() {} } });
  const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (method, url, { token, body, form } = {}) => {
    const headers = {};
    if (token) headers.authorization = `Bearer ${token}`;
    let payload;
    if (form) payload = form;
    else if (body) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const res = await fetch(base + url, { method, headers, body: payload });
    return { status: res.status, body: await res.json().catch(() => null), headers: res.headers };
  };
  const register = async (email, name = 'Tester') => {
    const r = await call('POST', '/api/auth/register', { body: { email, password: 'Passw0rd!x', displayName: name } });
    return { token: r.body.token, user: r.body.user };
  };
  const report = (token, over = {}) => {
    const f = new FormData();
    const d = { type: 'lost', name: 'Black leather wallet', category: 'wallet', description: 'Black leather wallet with a red stripe inside', occurredAt: new Date(Date.now() - 36e5 * 5).toISOString(), locationName: 'Central Library', lat: '12.97', lng: '77.59', contactEmail: 'x@y.co', privateDetails: 'library card and 500 rupee note', ...over };
    for (const [k, v] of Object.entries(d)) f.append(k, v);
    if (over.image) f.set('image', new Blob([over.image]), 'a.png');
    return call('POST', '/api/items', { token, form: f });
  };
  return { base, call, register, report, close: () => server.close(), repo };
}
