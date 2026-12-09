import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Agents } from './agents/index.js';
import { createAI } from './ai/gemini.js';
import { authMiddleware } from './auth.js';
import { HttpError } from './util.js';
import { buildRouter } from './routes/index.js';

/** Builds the Express app. All dependencies are injectable so tests can run fully in memory. */
export function createApp({ config, repo, storage, verifyFirebaseToken = null, ai = createAI(config), logger = console }) {
  if (!config.jwtSecret) config.jwtSecret = crypto.randomBytes(32).toString('hex'); // ephemeral if not configured
  const app = express();
  app.set('trust proxy', 1); // Cloud Run sits behind a proxy
  app.use(helmet({
    contentSecurityPolicy: { directives: { defaultSrc: ["'self'"], imgSrc: ["'self'", 'data:', 'blob:'], styleSrc: ["'self'", "'unsafe-inline'"], connectSrc: ["'self'", 'https://*.googleapis.com', 'https://identitytoolkit.googleapis.com', 'https://securetoken.googleapis.com'], scriptSrc: ["'self'"], frameSrc: ["'self'", 'https://*.firebaseapp.com'] } },
  }));
  app.use(express.json({ limit: '50kb' }));
  app.use('/api', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 30, standardHeaders: true, legacyHeaders: false }));

  const agents = new Agents({ repo, storage, ai, config });
  const auth = authMiddleware({ repo, config, verifyFirebaseToken });
  app.get('/healthz', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', buildRouter({ repo, storage, agents, config, auth, verifyFirebaseToken }));
  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Not found')));

  // Serve the built React app (single-page app fallback).
  const dist = path.resolve(process.cwd(), process.env.CLIENT_DIST || '../client/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^(?!\/api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err.name === 'MulterError') err = new HttpError(400, err.code === 'LIMIT_FILE_SIZE' ? 'Image must be under 4 MB' : 'Invalid upload');
    if (err.type === 'entity.parse.failed') err = new HttpError(400, 'Malformed JSON');
    const status = err.status || 500;
    if (status >= 500) logger.error?.(err);
    res.status(status).json({ error: status >= 500 ? 'Internal server error' : err.message, details: err.details });
  });
  app.locals.agents = agents;
  return app;
}
