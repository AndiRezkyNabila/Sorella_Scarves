import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { fileURLToPath } from 'node:url';
import { AccountError, sessionAge } from './accounts.mjs';

const cookieName = 'sorella_session';
const tokenOf = request => /(?:^|;\s*)sorella_session=([a-f0-9]{64})(?:;|$)/.exec(request.headers.cookie || '')?.[1];
const cookieOptions = request => ({ httpOnly: true, sameSite: 'lax', secure: request.secure, path: '/' });

export const sessionUser = (request, accounts) => accounts.current(tokenOf(request));
export const jsonWrites = [(request, response, next) => {
    if (request.method === 'POST') {
      const origin = request.get('origin');
      if (origin && origin !== `${request.protocol}://${request.get('host')}`) return response.status(403).json({ error: 'Asal permintaan tidak diizinkan.' });
      if (!request.is('application/json')) return response.status(415).json({ error: 'Gunakan JSON.' });
    }
    next();
  }, express.json({ limit: '4kb' })];

export function accountRoutes(accounts) {
  const router = express.Router();
  router.use(['/api/auth', '/api/admin', '/admin'], (_request, response, next) => { response.set('Cache-Control', 'no-store'); next(); });
  router.use('/api/auth', jsonWrites);
  router.use(['/api/auth/login', '/api/auth/register'], rateLimit({
    windowMs: 15 * 60 * 1000, limit: 30, skipSuccessfulRequests: true,
    standardHeaders: 'draft-7', legacyHeaders: false, message: { error: 'Terlalu banyak percobaan. Coba lagi nanti.' }
  }));
  const start = method => async (request, response) => {
    const user = await accounts[method](request.body || {});
    accounts.end(tokenOf(request));
    response.cookie(cookieName, accounts.begin(user.id), { ...cookieOptions(request), maxAge: sessionAge });
    response.status(method === 'register' ? 201 : 200).json({ user });
  };
  router.get('/api/auth/me', (request, response) => response.json({ user: accounts.current(tokenOf(request)) }));
  router.post('/api/auth/register', start('register'));
  router.post('/api/auth/login', start('authenticate'));
  router.post('/api/auth/logout', (request, response) => {
    accounts.end(tokenOf(request));
    response.clearCookie(cookieName, cookieOptions(request)).sendStatus(204);
  });
  router.use(['/admin', '/api/admin'], (request, response, next) => {
    const user = accounts.current(tokenOf(request));
    if (user?.role === 'admin') return next();
    const message = user ? 'Halaman ini khusus admin.' : 'Silakan masuk dengan akun admin.';
    const status = user ? 403 : 401;
    if (request.originalUrl.startsWith('/api/')) return response.status(status).json({ error: message });
    response.status(status).type('html').send(`<!doctype html><html lang="id"><meta charset="utf-8"><title>Akses admin | Sorella Scarves</title><p>${message}</p><a href="/">Kembali ke toko</a></html>`);
  });
  router.get('/admin', (_request, response) => response.sendFile(fileURLToPath(new URL('./views/admin.html', import.meta.url))));
  router.get('/api/admin/overview', (_request, response) => response.json({ buyers: accounts.buyerCount() }));
  router.use((error, _request, response, next) => {
    if (error instanceof AccountError) return response.status(error.status).json({ error: error.message });
    if (error.type === 'entity.parse.failed' || error.type === 'entity.too.large') return response.status(error.status).json({ error: 'Isi permintaan tidak valid.' });
    next(error);
  });
  return router;
}