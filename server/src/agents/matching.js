import { containment, haversineKm, jaccard, tokenize } from '../util.js';

export const WEIGHTS = { image: 0.25, description: 0.25, category: 0.15, location: 0.2, time: 0.15 };
const MAX_KM = 10;
const TIME_DECAY_DAYS = 14;

const itemTokens = (i) => new Set([...tokenize(`${i.name} ${i.description}`), ...(i.aiAnalysis?.features || [])]);

/** "Image similarity": compares Gemini-extracted visual attributes (colour, brand, features). */
export function imageSimilarity(a, b) {
  const x = a.aiAnalysis, y = b.aiAnalysis;
  if (!x || !y) return null;
  const parts = [];
  if (x.color && y.color) parts.push(x.color === y.color ? 1 : 0);
  if (x.brand && y.brand) parts.push(x.brand === y.brand ? 1 : 0);
  const fx = new Set(x.features), fy = new Set(y.features);
  if (fx.size && fy.size) parts.push(Math.min(1, jaccard(fx, fy) * 2.5));
  return parts.length ? parts.reduce((s, n) => s + n, 0) / parts.length : null;
}

export function descriptionSimilarity(a, b) {
  const x = itemTokens(a), y = itemTokens(b);
  return Math.min(1, 0.5 * jaccard(x, y) + 0.5 * containment(x, y));
}

export function categoryScore(a, b) {
  if (a.category === b.category) return 1;
  return a.category === 'other' || b.category === 'other' ? 0.3 : 0;
}

export function locationScore(a, b) {
  if ([a.lat, a.lng, b.lat, b.lng].every((v) => typeof v === 'number')) {
    return Math.max(0, 1 - haversineKm(a.lat, a.lng, b.lat, b.lng) / MAX_KM);
  }
  return jaccard(tokenize(a.locationName), tokenize(b.locationName));
}

/** An item can't be found before it was lost (small tolerance); score decays over days afterwards. */
export function timeScore(lost, found) {
  const days = (Date.parse(found.occurredAt) - Date.parse(lost.occurredAt)) / 86400e3;
  if (days < -0.25) return 0;
  return Math.exp(-Math.max(days, 0) / TIME_DECAY_DAYS);
}

export function scorePair(lost, found) {
  const image = imageSimilarity(lost, found);
  const breakdown = {
    image, description: descriptionSimilarity(lost, found), category: categoryScore(lost, found),
    location: locationScore(lost, found), time: timeScore(lost, found),
  };
  // Re-normalise weights when there is no visual signal for one of the items.
  const used = Object.keys(WEIGHTS).filter((k) => breakdown[k] !== null);
  const wsum = used.reduce((s, k) => s + WEIGHTS[k], 0);
  const score = used.reduce((s, k) => s + WEIGHTS[k] * breakdown[k], 0) / wsum;
  const r = (n) => (n === null ? null : Math.round(n * 1000) / 1000);
  return { score: r(score), breakdown: Object.fromEntries(Object.entries(breakdown).map(([k, v]) => [k, r(v)])) };
}

/** Human-readable reasons derived from the per-signal scores. */
export function explain(lost, found, breakdown) {
  const out = [];
  if (breakdown.category === 1) out.push(`Both are in the “${lost.category}” category.`);
  if (lost.aiAnalysis?.color && lost.aiAnalysis.color === found.aiAnalysis?.color) out.push(`Both look ${lost.aiAnalysis.color}.`);
  if (lost.aiAnalysis?.brand && lost.aiAnalysis.brand === found.aiAnalysis?.brand) out.push(`Same brand (${lost.aiAnalysis.brand}).`);
  if (breakdown.description >= 0.35) out.push('Descriptions share distinctive wording.');
  if (breakdown.location >= 0.6) out.push('Reported close to each other.');
  else if (breakdown.location < 0.2) out.push('Locations are far apart, which lowers confidence.');
  if (breakdown.time >= 0.7) out.push('Found soon after it was lost.');
  else if (breakdown.time === 0) out.push('Found before it was reported lost, which is unlikely.');
  return out.length ? out : ['Weak similarity across signals.'];
}

export function findMatches(subject, candidates, threshold) {
  const results = [];
  for (const other of candidates) {
    if (other.type === subject.type || other.ownerId === subject.ownerId) continue;
    const lost = subject.type === 'lost' ? subject : other;
    const found = subject.type === 'lost' ? other : subject;
    const { score, breakdown } = scorePair(lost, found);
    if (score >= threshold) results.push({ lost, found, score, breakdown, explanation: explain(lost, found, breakdown) });
  }
  return results.sort((a, b) => b.score - a.score);
}
