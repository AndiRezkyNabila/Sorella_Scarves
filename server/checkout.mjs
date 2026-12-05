import express from 'express';
import { jsonWrites, sessionUser } from './auth.mjs';
import { holdTime, OrderError, shippingFee } from './orders.mjs';

export function checkoutRoutes(accounts, orders) {
  const router = express.Router();
  router.use((request, response, next) => {
    response.set('Cache-Control', 'no-store');
    const user = sessionUser(request, accounts);
    if (!user) return response.status(401).json({ error: 'Masuk kembali untuk membuka pesanan.' });
    if (user.role !== 'buyer') return response.status(403).json({ error: 'Checkout hanya tersedia untuk pembeli.' });
    response.locals.buyer = user.id;
    next();
  }, jsonWrites);
  router.get('/quote', (request, response) => {
    const product = orders.catalog().find(item => item.id === request.query.productId);
    const variant = product?.variants.find(item => item.color === request.query.color);
    if (!variant) throw new OrderError(404, 'Produk atau warna tidak ditemukan.');
    response.json({ productId: product.id, name: product.name, unitPrice: product.price, ...variant, shipping: shippingFee, holdMinutes: holdTime / 60000 });
  });
  router.get('/', (_request, response) => response.json({ orders: orders.list(response.locals.buyer), serverTime: orders.now() }));
  router.post('/', (request, response) => response.status(201).json(orders.create(response.locals.buyer, request.body || {})));
  router.post('/:id/pay', (request, response) => response.json(orders.change(response.locals.buyer, request.params.id, 'paid')));
  router.post('/:id/cancel', (request, response) => response.json(orders.change(response.locals.buyer, request.params.id, 'cancelled')));
  router.post('/:id/receive', (request, response) => response.json(orders.receive(response.locals.buyer, request.params.id)));
  router.use(orderErrors);
  return router;
}

export function adminOrderRoutes(orders) {
  const router = express.Router();
  router.get('/', (request, response) => response.json(request.query.queue === 'paid' ? orders.awaitingShipment() : orders.recent()));
  router.post('/:id/ship', jsonWrites, (request, response) => response.json(orders.ship(request.params.id)));
  router.use(orderErrors);
  return router;
}

function orderErrors(error, _request, response, next) {
  if (error instanceof OrderError) return response.status(error.status).json({ error: error.message });
  if (['entity.parse.failed', 'entity.too.large'].includes(error.type)) return response.status(error.status).json({ error: 'Isi permintaan tidak valid.' });
  next(error);
}