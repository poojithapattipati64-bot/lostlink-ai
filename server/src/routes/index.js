import express from 'express';
import multer from 'multer';
import { checkPassword, hashPassword, publicUser, requireAdmin, signJwt } from '../auth.js';
import { COLLECTIONS, ITEM_STATUS, MATCH_STATUS } from '../constants.js';
import { HttpError } from '../util.js';
import { answersSchema, flagSchema, itemSchema, loginSchema, parse, profileSchema, registerSchema, sniffImage } from '../validation.js';
import { itemView } from '../views.js';

export function buildRouter({ repo, storage, agents, config, auth, verifyFirebaseToken }) {
  const r = express.Router();
  const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: config.maxImageBytes, files: 1, fields: 20 } });

  // ---------- auth (built-in email/password; Firebase Auth is used instead when USE_FIREBASE=1) ----------
  r.post('/auth/register', wrap(async (req, res) => {
    if (verifyFirebaseToken) throw new HttpError(404, 'Use Firebase Authentication to sign up');
    const d = parse(registerSchema, req.body);
    if ((await repo.list(COLLECTIONS.users, { email: d.email })).length) throw new HttpError(409, 'Email already registered');
    const user = await repo.create(COLLECTIONS.users, {
      email: d.email, displayName: d.displayName, passwordHash: hashPassword(d.password),
      role: config.adminEmails.includes(d.email) ? 'admin' : 'user',
    });
    res.status(201).json({ token: signJwt({ sub: user.id }, config.jwtSecret), user: publicUser(user) });
  }));
  r.post('/auth/login', wrap(async (req, res) => {
    if (verifyFirebaseToken) throw new HttpError(404, 'Use Firebase Authentication to sign in');
    const d = parse(loginSchema, req.body);
    const user = (await repo.list(COLLECTIONS.users, { email: d.email }))[0];
    if (!user || !checkPassword(d.password, user.passwordHash)) throw new HttpError(401, 'Invalid email or password');
    res.json({ token: signJwt({ sub: user.id }, config.jwtSecret), user: publicUser(user) });
  }));
  r.get('/config', (_req, res) => res.json({ authMode: verifyFirebaseToken ? 'firebase' : 'builtin', aiEnabled: agents.ai.available }));

  // ---------- uploads (authenticated; avoids exposing private bucket objects) ----------
  r.get('/uploads/:name', auth, wrap(async (req, res) => {
    if (!/^[a-f0-9]+\.(png|jpg|webp)$/.test(req.params.name)) throw new HttpError(404, 'Not found');
    try {
      const buf = await storage.read(req.params.name);
      res.type(req.params.name.split('.').pop()).set('Cache-Control', 'private, max-age=3600').send(buf);
    } catch { throw new HttpError(404, 'Not found'); }
  }));

  // everything below requires authentication
  r.use(auth);
  r.get('/me', (req, res) => res.json({ user: publicUser(req.user) }));
  r.put('/me', wrap(async (req, res) => {
    const d = parse(profileSchema, req.body);
    const u = await repo.update(COLLECTIONS.users, req.user.id, { displayName: d.displayName, phone: d.phone || '' });
    res.json({ user: publicUser(u) });
  }));

  // ---------- items ----------
  r.post('/items', upload.single('image'), wrap(async (req, res) => {
    const input = parse(itemSchema, req.body);
    let image = null;
    if (req.file) {
      const kind = sniffImage(req.file.buffer);
      if (!kind) throw new HttpError(400, 'Image must be a PNG, JPEG or WebP file');
      image = { buffer: req.file.buffer, mime: kind.mime, ext: kind.ext };
    }
    let item = await agents.report(req.user, input);
    item = await agents.analyze(item, image);
    const matches = await agents.match(item);
    res.status(201).json({ item: itemView(item, req.user), matchCount: matches.length, matchIds: matches.map((m) => m.id) });
  }));

  r.get('/items', wrap(async (req, res) => {
    const [lost, found] = await Promise.all([repo.list(COLLECTIONS.lost), repo.list(COLLECTIONS.found)]);
    const all = [...lost, ...found].filter((i) => i.status !== ITEM_STATUS.FLAGGED || i.ownerId === req.user.id);
    const mine = req.query.mine === '1';
    res.json({ items: all.filter((i) => !mine || i.ownerId === req.user.id).sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)).map((i) => itemView(i, req.user)) });
  }));

  // ---------- matches ----------
  const loadMatch = async (id) => {
    const m = await repo.get(COLLECTIONS.matches, id);
    if (!m) throw new HttpError(404, 'Match not found');
    return m;
  };
  const canSee = (m, u) => u.role === 'admin' || [m.lostOwnerId, m.foundOwnerId].includes(u.id);

  async function matchView(m, user) {
    const [lost, found, ver] = await Promise.all([
      repo.get(COLLECTIONS.lost, m.lostId), repo.get(COLLECTIONS.found, m.foundId),
      repo.list(COLLECTIONS.verifications, { matchId: m.id }),
    ]);
    const reveal = [MATCH_STATUS.APPROVED, MATCH_STATUS.RECOVERED].includes(m.status);
    const isOwner = m.lostOwnerId === user.id;
    // Claimants never see the found item's private details; the lost-item owner sees only public data of the found item.
    return {
      id: m.id, status: m.status, score: m.score, breakdown: m.breakdown, explanation: m.explanation, createdAt: m.createdAt,
      lost: itemView(lost, user, { revealContact: reveal }),
      found: itemView(found, user, { revealContact: reveal, hidePrivate: isOwner }),
      verification: ver[0] ? { id: ver[0].id, status: ver[0].status, attempts: ver[0].attempts, result: ver[0].result } : null,
      disclaimer: 'AI similarity is a suggestion, not confirmed ownership.',
    };
  }

  r.get('/matches', wrap(async (req, res) => {
    const all = await repo.list(COLLECTIONS.matches);
    const everything = req.user.role === 'admin' && req.query.mine !== '1';
    const mine = all.filter((m) => everything || [m.lostOwnerId, m.foundOwnerId].includes(req.user.id));
    res.json({ matches: await Promise.all(mine.map((m) => matchView(m, req.user))) });
  }));
  r.get('/matches/:id', wrap(async (req, res) => {
    const m = await loadMatch(req.params.id);
    if (!canSee(m, req.user)) throw new HttpError(403, 'Forbidden');
    res.json({ match: await matchView(m, req.user) });
  }));

  // ---------- verification ----------
  r.post('/matches/:id/verification', wrap(async (req, res) => {
    const m = await loadMatch(req.params.id);
    const v = await agents.startVerification(req.user, m);
    res.status(201).json({ verification: { id: v.id, status: v.status, attempts: v.attempts, questions: v.questions.map(({ id, text }) => ({ id, text })) } });
  }));
  r.post('/verifications/:id/answers', wrap(async (req, res) => {
    const v = await repo.get(COLLECTIONS.verifications, req.params.id);
    if (!v) throw new HttpError(404, 'Verification not found');
    const { answers } = parse(answersSchema, req.body);
    const out = await agents.submitAnswers(req.user, v, answers);
    const passed = out.status === 'likely_owner';
    res.json({
      verification: { id: out.id, status: out.status, attempts: out.attempts, maxAttempts: 3 },
      message: passed ? 'Your answers are consistent with the report. An administrator must approve the handover — this is not yet confirmed ownership.'
        : out.status === 'failed' ? 'Verification failed after the maximum number of attempts.' : 'Answers did not match well enough. You may try again.',
    });
  }));

  // ---------- notifications ----------
  r.get('/notifications', wrap(async (req, res) => {
    res.json({ notifications: await repo.list(COLLECTIONS.notifications, { userId: req.user.id }) });
  }));
  r.post('/notifications/:id/read', wrap(async (req, res) => {
    const n = await repo.get(COLLECTIONS.notifications, req.params.id);
    if (!n || n.userId !== req.user.id) throw new HttpError(404, 'Not found');
    res.json({ notification: await repo.update(COLLECTIONS.notifications, n.id, { read: true }) });
  }));

  // ---------- recovery ----------
  const recView = async (rec, user) => {
    const [lost, found] = await Promise.all([repo.get(COLLECTIONS.lost, rec.lostId), repo.get(COLLECTIONS.found, rec.foundId)]);
    return { id: rec.id, matchId: rec.matchId, step: rec.step, history: rec.history, lost: itemView(lost, user, { revealContact: true }), found: itemView(found, user, { revealContact: true }) };
  };
  const recAccess = (rec, u) => u.role === 'admin' || [rec.ownerId, rec.finderId].includes(u.id);
  r.get('/recovery', wrap(async (req, res) => {
    const all = (await repo.list(COLLECTIONS.recovery)).filter((x) => recAccess(x, req.user));
    res.json({ records: await Promise.all(all.map((x) => recView(x, req.user))) });
  }));
  r.get('/recovery/:id', wrap(async (req, res) => {
    const rec = await repo.get(COLLECTIONS.recovery, req.params.id);
    if (!rec || !recAccess(rec, req.user)) throw new HttpError(404, 'Not found');
    res.json({ record: await recView(rec, req.user) });
  }));
  r.post('/recovery/:id/advance', wrap(async (req, res) => {
    const rec = await repo.get(COLLECTIONS.recovery, req.params.id);
    if (!rec || !recAccess(rec, req.user)) throw new HttpError(404, 'Not found');
    res.json({ record: await recView(await agents.advance(req.user, rec), req.user) });
  }));

  // ---------- admin ----------
  const admin = express.Router();
  admin.use(requireAdmin);
  admin.get('/stats', wrap(async (_req, res) => {
    const [lost, found, matches, activities] = await Promise.all([
      repo.list(COLLECTIONS.lost), repo.list(COLLECTIONS.found), repo.list(COLLECTIONS.matches), repo.list(COLLECTIONS.activities)]);
    res.json({
      totalLost: lost.length, totalFound: found.length, potentialMatches: matches.filter((m) => m.status === MATCH_STATUS.SUGGESTED).length,
      pendingVerification: matches.filter((m) => [MATCH_STATUS.VERIFYING, MATCH_STATUS.AWAITING_ADMIN].includes(m.status)).length,
      awaitingApproval: matches.filter((m) => m.status === MATCH_STATUS.AWAITING_ADMIN).length,
      recovered: matches.filter((m) => m.status === MATCH_STATUS.RECOVERED).length,
      recentActivity: activities.slice(0, 15),
    });
  }));
  admin.get('/pending', wrap(async (req, res) => {
    const list = (await repo.list(COLLECTIONS.matches, { status: MATCH_STATUS.AWAITING_ADMIN }));
    res.json({ matches: await Promise.all(list.map((m) => matchView(m, req.user))) });
  }));
  admin.post('/matches/:id/approve', wrap(async (req, res) => {
    const rec = await agents.approve(req.user, await loadMatch(req.params.id));
    res.status(201).json({ record: await recView(rec, req.user) });
  }));
  admin.post('/matches/:id/reject', wrap(async (req, res) => {
    const m = await loadMatch(req.params.id);
    if (![MATCH_STATUS.AWAITING_ADMIN, MATCH_STATUS.SUGGESTED, MATCH_STATUS.VERIFYING].includes(m.status)) throw new HttpError(409, `Match is ${m.status}`);
    await repo.update(COLLECTIONS.matches, m.id, { status: MATCH_STATUS.REJECTED });
    await agents.notify(m.lostOwnerId, 'verification', 'Handover declined', 'An administrator declined this match.', `/matches/${m.id}`);
    await agents.log(req.user.id, 'rejected match', m.id);
    res.json({ ok: true });
  }));
  admin.post('/items/:type/:id/flag', wrap(async (req, res) => {
    if (!['lost', 'found'].includes(req.params.type)) throw new HttpError(404, 'Not found');
    const { reason, note } = parse(flagSchema, req.body);
    const item = await repo.get(agents.col(req.params.type), req.params.id);
    if (!item) throw new HttpError(404, 'Item not found');
    await agents.flag(req.user, req.params.type, item, reason, note);
    res.json({ ok: true });
  }));
  r.use('/admin', admin);

  return r;
}
