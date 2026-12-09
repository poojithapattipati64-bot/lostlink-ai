import crypto from 'node:crypto';
import { COLLECTIONS } from './constants.js';
import { HttpError } from './util.js';

const b64 = (b) => Buffer.from(b).toString('base64url');

/** Minimal HS256 JWT (used for built-in email/password auth when Firebase Auth isn't configured). */
export function signJwt(payload, secret, ttlSec = 12 * 3600) {
  const body = { ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec };
  const data = `${b64(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))}.${b64(JSON.stringify(body))}`;
  return `${data}.${crypto.createHmac('sha256', secret).update(data).digest('base64url')}`;
}
export function verifyJwt(token, secret) {
  const [h, p, s] = String(token).split('.');
  if (!h || !p || !s) throw new Error('malformed');
  const expected = crypto.createHmac('sha256', secret).update(`${h}.${p}`).digest();
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) throw new Error('bad signature');
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
  if (payload.exp < Date.now() / 1000) throw new Error('expired');
  return payload;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  return `${salt.toString('hex')}:${crypto.scryptSync(password, salt, 64).toString('hex')}`;
}
export function checkPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const h = crypto.scryptSync(password, Buffer.from(salt, 'hex'), 64);
  const want = Buffer.from(hash, 'hex');
  return h.length === want.length && crypto.timingSafeEqual(h, want);
}

/** Resolves the caller into a user record (creating it on first Firebase sign-in). */
export function authMiddleware({ repo, config, verifyFirebaseToken }) {
  return async (req, _res, next) => {
    try {
      const m = /^Bearer (.+)$/.exec(req.headers.authorization || '');
      if (!m) throw new HttpError(401, 'Authentication required');
      let user;
      if (verifyFirebaseToken) {
        let decoded;
        try { decoded = await verifyFirebaseToken(m[1]); } catch { throw new HttpError(401, 'Invalid or expired token'); }
        user = await repo.get(COLLECTIONS.users, decoded.uid);
        if (!user) {
          const email = (decoded.email || '').toLowerCase();
          user = await repo.create(COLLECTIONS.users, {
            email, displayName: decoded.name || email.split('@')[0],
            role: config.adminEmails.includes(email) ? 'admin' : 'user',
          }, decoded.uid);
        }
      } else {
        let payload;
        try { payload = verifyJwt(m[1], config.jwtSecret); } catch { throw new HttpError(401, 'Invalid or expired token'); }
        user = await repo.get(COLLECTIONS.users, payload.sub);
        if (!user) throw new HttpError(401, 'Unknown user');
      }
      if (user.disabled) throw new HttpError(403, 'Account disabled');
      req.user = user;
      next();
    } catch (e) { next(e); }
  };
}

export const requireAdmin = (req, _res, next) =>
  req.user?.role === 'admin' ? next() : next(new HttpError(403, 'Administrator access required'));

export const publicUser = (u) => ({ id: u.id, email: u.email, displayName: u.displayName, role: u.role, phone: u.phone || '' });
