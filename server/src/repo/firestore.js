import { getFirestore } from 'firebase-admin/firestore';
import { newId, nowIso } from '../util.js';

/** Firestore-backed repository (Google Cloud). Same interface as MemoryRepo. */
export class FirestoreRepo {
  constructor() { this.db = getFirestore(); }
  async create(col, data, id = newId()) {
    const doc = { ...data, id, createdAt: data.createdAt || nowIso(), updatedAt: nowIso() };
    await this.db.collection(col).doc(id).set(JSON.parse(JSON.stringify(doc)));
    return doc;
  }
  async get(col, id) {
    const s = await this.db.collection(col).doc(id).get();
    return s.exists ? s.data() : null;
  }
  async update(col, id, patch) {
    const ref = this.db.collection(col).doc(id);
    if (!(await ref.get()).exists) return null;
    await ref.update(JSON.parse(JSON.stringify({ ...patch, updatedAt: nowIso() })));
    return (await ref.get()).data();
  }
  async list(col, where = {}) {
    let q = this.db.collection(col);
    for (const [k, v] of Object.entries(where)) q = q.where(k, '==', v);
    const snap = await q.get(); // sorted in memory to avoid requiring composite indexes
    return snap.docs.map((d) => d.data()).sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  }
}
