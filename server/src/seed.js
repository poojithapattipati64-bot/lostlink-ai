import { COLLECTIONS } from './constants.js';
import { hashPassword } from './auth.js';

const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString();

/** Demo data: an admin, two users, and a few lost/found reports (one clearly matching pair). */
export async function seedDemo(agents, repo, password) {
  const mk = (email, displayName, role) => repo.create(COLLECTIONS.users, { email, displayName, role, passwordHash: hashPassword(password) });
  const admin = await mk('admin@lostlink.demo', 'Demo Admin', 'admin');
  const asha = await mk('asha@lostlink.demo', 'Asha Rao', 'user');
  const ravi = await mk('ravi@lostlink.demo', 'Ravi Kumar', 'user');
  const base = { contactPhone: '', lat: 12.9716, lng: 77.5946 };
  const reports = [
    [asha, { ...base, type: 'lost', name: 'Black leather wallet', category: 'wallet', description: 'Black leather wallet with a red stripe inside and a library card', occurredAt: ago(30), locationName: 'Central Library, Bengaluru', contactEmail: asha.email, privateDetails: 'contains a library card and a 500 rupee note' }],
    [ravi, { ...base, type: 'found', name: 'Leather wallet', category: 'wallet', description: 'Black leather wallet found on a reading-room table, red stripe lining', occurredAt: ago(20), locationName: 'Central Library reading room', lat: 12.9718, lng: 77.5949, contactEmail: ravi.email, privateDetails: 'library card and a 500 rupee note inside' }],
    [asha, { ...base, type: 'lost', name: 'Blue Samsung phone', category: 'phone', description: 'Blue Samsung phone with a cracked corner and a panda sticker on the back', occurredAt: ago(50), locationName: 'MG Road metro station', lat: 12.9756, lng: 77.6068, contactEmail: asha.email, privateDetails: 'lock screen shows a beach photo' }],
    [ravi, { ...base, type: 'found', name: 'Silver house keys', category: 'keys', description: 'Three silver keys on a green keychain', occurredAt: ago(10), locationName: 'Cubbon Park gate', lat: 12.9763, lng: 77.5929, contactEmail: ravi.email, privateDetails: '' }],
  ];
  for (const [user, data] of reports) {
    let item = await agents.report(user, data);
    item = await agents.analyze(item, null);
    await agents.match(item);
  }
  return { admin, asha, ravi };
}
