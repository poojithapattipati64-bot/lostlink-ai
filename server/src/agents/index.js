import { COLLECTIONS, ITEM_STATUS, MATCH_STATUS, MAX_VERIFY_ATTEMPTS, PASS_SCORE, RECOVERY_STEPS } from '../constants.js';
import { HttpError, jaccard, nowIso, tokenize } from '../util.js';
import { findMatches } from './matching.js';

/**
 * Six specialised agents exchange plain structured objects through the Orchestrator.
 * Workflow: Report -> ImageAnalysis -> Matching -> Notification -> Verification -> (admin) -> Recovery.
 */
export class Agents {
  constructor({ repo, storage, ai, config }) { Object.assign(this, { repo, storage, ai, config }); }

  col(type) { return type === 'lost' ? COLLECTIONS.lost : COLLECTIONS.found; }

  log(actorId, action, refId) {
    return this.repo.create(COLLECTIONS.activities, { actorId, action, refId });
  }

  // ---- 1. Report Agent: validate, de-duplicate, persist ----
  async report(user, input, image) {
    const mine = await this.repo.list(this.col(input.type), { ownerId: user.id });
    const dup = mine.find((i) => i.status !== ITEM_STATUS.FLAGGED &&
      jaccard(tokenize(`${i.name} ${i.description} ${i.locationName}`), tokenize(`${input.name} ${input.description} ${input.locationName}`)) > 0.85);
    if (dup) throw new HttpError(409, 'You already submitted a very similar report.', { existingId: dup.id });
    const item = await this.repo.create(this.col(input.type), {
      ...input, ownerId: user.id, ownerName: user.displayName, status: ITEM_STATUS.OPEN, imageUrl: '', aiAnalysis: null,
    });
    await this.log(user.id, `reported ${input.type} item "${input.name}"`, item.id);
    return item;
  }

  // ---- 2. Image Analysis Agent ----
  async analyze(item, image) {
    let imageUrl = '';
    if (image) {
      const saved = await this.storage.save(`${item.id}.${image.ext}`, image.buffer, image.mime);
      imageUrl = saved.url;
    }
    const aiAnalysis = await this.ai.analyzeItem(item, image);
    return this.repo.update(this.col(item.type), item.id, { aiAnalysis, imageUrl, imageFile: image ? `${item.id}.${image.ext}` : '' });
  }

  // ---- 3. Matching Agent ----
  async match(item) {
    const otherType = item.type === 'lost' ? 'found' : 'lost';
    const pool = (await this.repo.list(this.col(otherType))).filter((i) => i.status === ITEM_STATUS.OPEN);
    const existing = await this.repo.list(COLLECTIONS.matches);
    const created = [];
    for (const r of findMatches(item, pool, this.config.matchThreshold)) {
      if (existing.some((m) => m.lostId === r.lost.id && m.foundId === r.found.id)) continue;
      const m = await this.repo.create(COLLECTIONS.matches, {
        lostId: r.lost.id, foundId: r.found.id, lostOwnerId: r.lost.ownerId, foundOwnerId: r.found.ownerId,
        score: r.score, breakdown: r.breakdown, explanation: r.explanation, status: MATCH_STATUS.SUGGESTED,
      });
      created.push(m);
      await this.notifyMatch(m, r.lost, r.found);
    }
    return created;
  }

  // ---- 4. Notification Agent ----
  async notify(userId, type, title, message, link = '') {
    return this.repo.create(COLLECTIONS.notifications, { userId, type, title, message, link, read: false });
  }
  async notifyMatch(m, lost, found) {
    const pct = Math.round(m.score * 100);
    await this.notify(lost.ownerId, 'match', 'Possible match found', `Your lost “${lost.name}” may match a found item (${pct}% confidence). Verify ownership to proceed.`, `/matches/${m.id}`);
    await this.notify(found.ownerId, 'match', 'Possible owner found', `Your found “${found.name}” may belong to someone (${pct}% confidence). We'll verify ownership first.`, `/matches/${m.id}`);
  }

  // ---- 5. Verification Agent ----
  async startVerification(user, match) {
    if (match.lostOwnerId !== user.id) throw new HttpError(403, 'Only the owner of the lost report can claim this match');
    if (![MATCH_STATUS.SUGGESTED, MATCH_STATUS.VERIFYING].includes(match.status)) throw new HttpError(409, `Match is ${match.status}`);
    const existing = (await this.repo.list(COLLECTIONS.verifications, { matchId: match.id }))[0];
    if (existing) return existing;
    const found = await this.repo.get(COLLECTIONS.found, match.foundId);
    const questions = await this.ai.makeQuestions(found);
    const v = await this.repo.create(COLLECTIONS.verifications, {
      matchId: match.id, claimantId: user.id, questions, attempts: 0, status: 'pending', result: null,
    });
    await this.repo.update(COLLECTIONS.matches, match.id, { status: MATCH_STATUS.VERIFYING });
    await this.log(user.id, 'started ownership verification', match.id);
    return v;
  }

  async submitAnswers(user, verification, answers) {
    if (verification.claimantId !== user.id) throw new HttpError(403, 'Not your verification');
    if (verification.status !== 'pending') throw new HttpError(409, `Verification already ${verification.status}`);
    if (answers.length !== verification.questions.length) throw new HttpError(400, 'Answer every question');
    const match = await this.repo.get(COLLECTIONS.matches, verification.matchId);
    const found = await this.repo.get(COLLECTIONS.found, match.foundId);
    const result = await this.ai.evaluate(found, verification.questions, answers);
    const attempts = verification.attempts + 1;
    const passed = result.score >= PASS_SCORE;
    const status = passed ? 'likely_owner' : attempts >= MAX_VERIFY_ATTEMPTS ? 'failed' : 'pending';
    const v = await this.repo.update(COLLECTIONS.verifications, verification.id, { attempts, status, result: { score: result.score, source: result.source } });
    if (passed) {
      await this.repo.update(COLLECTIONS.matches, match.id, { status: MATCH_STATUS.AWAITING_ADMIN });
      await this.notify(found.ownerId, 'verification', 'Claimant passed verification', `A claimant answered questions about “${found.name}”. An administrator will review before handover.`, `/matches/${match.id}`);
    } else if (status === 'failed') {
      await this.repo.update(COLLECTIONS.matches, match.id, { status: MATCH_STATUS.REJECTED });
      await this.notify(user.id, 'verification', 'Verification unsuccessful', 'Your answers did not match after the maximum attempts.', `/matches/${match.id}`);
    }
    await this.log(user.id, `submitted verification answers (attempt ${attempts})`, match.id);
    return v;
  }

  // ---- 6. Recovery Agent (admin approval gate, then guided hand-over) ----
  async approve(admin, match) {
    if (match.status !== MATCH_STATUS.AWAITING_ADMIN) throw new HttpError(409, 'Match is not awaiting approval');
    await this.repo.update(COLLECTIONS.matches, match.id, { status: MATCH_STATUS.APPROVED });
    const rec = await this.repo.create(COLLECTIONS.recovery, {
      matchId: match.id, lostId: match.lostId, foundId: match.foundId, ownerId: match.lostOwnerId, finderId: match.foundOwnerId,
      step: 'approved', approvedBy: admin.id, history: [{ step: 'approved', at: nowIso(), by: admin.id }],
    });
    for (const id of [match.lostOwnerId, match.foundOwnerId]) {
      await this.notify(id, 'recovery', 'Handover approved', 'An administrator approved the handover. Contact details are now visible; arrange a pickup in a public place.', `/recovery/${rec.id}`);
    }
    await this.log(admin.id, 'approved handover', match.id);
    return rec;
  }

  async advance(user, rec) {
    const idx = RECOVERY_STEPS.indexOf(rec.step);
    const next = RECOVERY_STEPS[idx + 1];
    if (!next) throw new HttpError(409, 'Recovery already complete');
    // finder arranges pickup; only the owner (or an admin) can confirm receipt
    const allowed = next === 'pickup_arranged' ? [rec.finderId, rec.ownerId] : [rec.ownerId];
    if (!allowed.includes(user.id) && user.role !== 'admin') throw new HttpError(403, 'You cannot perform this step');
    const out = await this.repo.update(COLLECTIONS.recovery, rec.id, { step: next, history: [...rec.history, { step: next, at: nowIso(), by: user.id }] });
    if (next === 'recovered') {
      await this.repo.update(COLLECTIONS.matches, rec.matchId, { status: MATCH_STATUS.RECOVERED });
      await this.repo.update(COLLECTIONS.lost, rec.lostId, { status: ITEM_STATUS.RECOVERED });
      await this.repo.update(COLLECTIONS.found, rec.foundId, { status: ITEM_STATUS.RECOVERED });
      await this.notify(rec.finderId, 'recovery', 'Item returned', 'The owner confirmed receipt. Thank you!', `/recovery/${rec.id}`);
    } else {
      await this.notify(rec.ownerId === user.id ? rec.finderId : rec.ownerId, 'recovery', 'Pickup arranged', 'The other party marked the pickup as arranged.', `/recovery/${rec.id}`);
    }
    await this.log(user.id, `recovery step: ${next}`, rec.matchId);
    return out;
  }

  /** Admin moderation: flag fraud/duplicates and withdraw their matches. */
  async flag(admin, type, item, reason, note) {
    await this.repo.update(this.col(type), item.id, { status: ITEM_STATUS.FLAGGED, flagReason: reason, flagNote: note || '' });
    const col = type === 'lost' ? 'lostId' : 'foundId';
    for (const m of await this.repo.list(COLLECTIONS.matches)) {
      if (m[col] === item.id && ![MATCH_STATUS.RECOVERED, MATCH_STATUS.REJECTED].includes(m.status)) {
        await this.repo.update(COLLECTIONS.matches, m.id, { status: MATCH_STATUS.REJECTED });
      }
    }
    await this.notify(item.ownerId, 'moderation', 'Report flagged', `An administrator flagged your report “${item.name}” as ${reason}.`);
    await this.log(admin.id, `flagged ${type} item as ${reason}`, item.id);
  }
}
