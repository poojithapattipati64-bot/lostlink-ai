import { newId, nowIso } from '../util.js';

/** In-memory repository with the same interface as the Firestore one (used for dev, demo and tests). */
export class MemoryRepo {
  constructor() { this.cols = new Map(); }
  _col(name) {
    if (!this.cols.has(name)) this.cols.set(name, new Map());
    return this.cols.get(name);
  }
  async create(col, data, id = newId()) {
    const doc = { ...data, id, createdAt: data.createdAt || nowIso(), updatedAt: nowIso() };
    this._col(col).set(id, doc);
    return structuredClone(doc);
  }
  async get(col, id) {
    const d = this._col(col).get(id);
    return d ? structuredClone(d) : null;
  }
  async update(col, id, patch) {
    const cur = this._col(col).get(id);
    if (!cur) return null;
    const doc = { ...cur, ...patch, id, updatedAt: nowIso() };
    this._col(col).set(id, doc);
    return structuredClone(doc);
  }
  async list(col, where = {}) {
    const rows = [...this._col(col).values()].filter((d) => Object.entries(where).every(([k, v]) => d[k] === v));
    return structuredClone(rows).sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
  }
}
