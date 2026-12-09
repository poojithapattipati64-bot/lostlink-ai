import { CATEGORIES } from '../constants.js';
import { containment, tokenize } from '../util.js';

export const COLORS = ['black', 'white', 'red', 'blue', 'green', 'yellow', 'brown', 'grey', 'gray', 'silver', 'gold', 'pink', 'orange', 'purple', 'navy', 'beige'];
const BRANDS = ['apple', 'samsung', 'google', 'sony', 'nike', 'adidas', 'puma', 'dell', 'hp', 'lenovo', 'asus', 'oneplus', 'xiaomi', 'boat', 'jbl', 'fossil', 'titan', 'casio', 'rayban', 'lenovo', 'wildcraft', 'skybags', 'fastrack'];

/** Deterministic text-only analysis used when Gemini is unavailable. */
export function heuristicAnalyze({ name = '', description = '', category = 'other' }) {
  const words = tokenize(`${name} ${description}`);
  const color = COLORS.find((c) => words.has(c)) || '';
  const brand = BRANDS.find((b) => words.has(b)) || '';
  return {
    category: CATEGORIES.includes(category) ? category : 'other',
    color: color === 'gray' ? 'grey' : color,
    brand,
    features: [...words].filter((w) => w !== color && w !== brand).slice(0, 12),
    summary: `${color ? `${color} ` : ''}${brand ? `${brand} ` : ''}${name}`.trim(),
    source: 'heuristic',
  };
}

export function heuristicQuestions(found) {
  const qs = [
    { id: 'q-brand', topic: 'brand', text: 'What is the brand or make of your item (if any)?' },
    { id: 'q-color', topic: 'color', text: 'What colour is the item?' },
    { id: 'q-mark', topic: 'features', text: 'Describe any unique mark, sticker, scratch or special feature on it.' },
  ];
  if (found.privateDetails) qs.push({ id: 'q-private', topic: 'private', text: 'Name something specific about the item that only its owner would know (contents, settings, engraving).' });
  return qs;
}

export function heuristicEvaluate(found, questions, answers) {
  const a = found.aiAnalysis || {};
  const per = questions.map((q, i) => {
    const ans = String(answers[i] || '').toLowerCase();
    const toks = tokenize(ans);
    let score = 0;
    if (q.topic === 'brand') score = a.brand ? (toks.has(a.brand) ? 1 : 0) : 0.5; // unknown brand: neutral
    else if (q.topic === 'color') score = a.color ? (toks.has(a.color) || (a.color === 'grey' && toks.has('gray')) ? 1 : 0) : 0.5;
    else if (q.topic === 'private') score = Math.min(1, containment(tokenize(found.privateDetails), toks) * 1.2);
    else score = Math.min(1, containment(new Set([...(a.features || []), ...tokenize(found.description)]), toks) * 2);
    return { id: q.id, score: Math.round(score * 100) / 100 };
  });
  const total = per.length ? per.reduce((s, p) => s + p.score, 0) / per.length : 0;
  return { score: Math.round(total * 100) / 100, perQuestion: per, source: 'heuristic' };
}
