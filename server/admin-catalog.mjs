import express from 'express';
import { jsonWrites } from './auth.mjs';
import { catalogOptions, CatalogError } from './catalog-store.mjs';

export function adminCatalogRoutes(store) {
  const router = express.Router();
  router.get('/', (_request, response) => response.json({ products: store.list(true), options: catalogOptions }));
  router.post('/', jsonWrites, (request, response) => response.status(201).json({ id: store.save(null, request.body || {}) }));
  router.post('/:id', jsonWrites, (request, response) => response.json({ id: store.save(request.params.id, request.body || {}) }));
  router.use((error, _request, response, next) => {
    if (error instanceof CatalogError) return response.status(error.status).json({ error: error.message });
    if (['entity.parse.failed', 'entity.too.large'].includes(error.type)) return response.status(error.status).json({ error: 'Isi permintaan tidak valid.' });
    next(error);
  });
  return router;
}