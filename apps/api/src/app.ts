import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { csrfProtection, loadUser } from './auth.js';
import { config, repoRoot } from './config.js';
import { pool } from './db.js';
import { HttpError, errorHandler } from './errors.js';
import { accountRouter } from './routes/account.js';
import { adminRouter } from './routes/admin.js';
import { cartRouter } from './routes/cart.js';
import { mediaRouter } from './routes/media.js';
import { ownerRouter } from './routes/owner.js';
import { publicRouter } from './routes/public.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // correct client IPs for rate limiting behind a host's proxy

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:'], // blob: = local previews before an upload
          styleSrc: ["'self'", "'unsafe-inline'"],
          fontSrc: ["'self'", 'data:'],
          scriptSrc: ["'self'"],
          connectSrc: ["'self'"],
          // HTTPS is enforced by the hosting platform; keep local http:// production tests working.
          upgradeInsecureRequests: null,
        },
      },
    }),
  );
  app.use(express.json({ limit: '50kb' }));
  app.use(cookieParser());

  const api = express.Router();
  api.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ ok: true, database: 'connected' });
    } catch {
      res.status(503).json({ ok: false, database: 'unavailable' });
    }
  });
  api.use(loadUser);
  api.use(csrfProtection);
  api.use(publicRouter);
  api.use(mediaRouter);
  api.use(accountRouter);
  api.use('/cart', cartRouter);
  api.use('/owner', ownerRouter);
  api.use('/admin', adminRouter);
  api.use((_req, _res, next) => next(new HttpError(404, 'API route not found.', 'not_found')));
  app.use('/api', api);

  // Production: serve the built React app from the same origin.
  const webDist = path.join(repoRoot, 'apps', 'web', 'dist');
  if (config.isProduction && fs.existsSync(webDist)) {
    app.use(express.static(webDist, { index: false, maxAge: '1h' }));
    app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
