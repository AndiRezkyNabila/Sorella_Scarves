import express from 'express';
import { fileURLToPath } from 'node:url';
import { Orders } from './orders.mjs';
import { adminOrderRoutes, checkoutRoutes } from './checkout.mjs';
import { accountRoutes } from './auth.mjs';
import { adminCatalogRoutes } from './admin-catalog.mjs';
import { CriteriaBuilder, RecommendationFacade } from './recommendations.mjs';

const directory = relative =>
  fileURLToPath(new URL(relative, import.meta.url));

const timeout = () => AbortSignal.timeout(2000);


// =======================================
// APLIKASI UTAMA SORELLA SCARVES
// =======================================

export function shopApp(recommendationUrl, accounts) {

  const app = express();

  // Konfigurasi proxy untuk hosting HTTPS

  if (process.env.TRUST_PROXY === '1') {
    app.set('trust proxy', 1);
  }

  const orders = new Orders(accounts.db);

  app.disable('x-powered-by');


  // API KATALOG

  app.get('/api/catalog', (_request, response) => {

    response
      .set('Cache-Control', 'no-store')
      .json(orders.catalog());

  });


  // API REKOMENDASI

  app.get('/api/recommendations', async (request, response) => {

    try {

      const query = new URL(
        request.originalUrl,
        'http://localhost'
      ).search;

      const upstream = await fetch(
        `${recommendationUrl()}/recommendations${query}`,
        { signal: timeout() }
      );

      response
        .status(upstream.status)
        .json(await upstream.json());

    } catch {

      response.status(503).json({
        error: 'Rekomendasi sedang tidak tersedia. Katalog tetap bisa dibuka.'
      });

    }

  });


  // ICON DAN ANIMASI SWIPER

  app.use(
    '/icons',
    express.static(
      directory('../node_modules/lucide-static/icons/')
    )
  );

  app.use(
    '/vendor/swiper',
    express.static(
      directory('../node_modules/swiper/'),
      { index: false }
    )
  );


  // LOGIN DAN REGISTRASI

  app.use(accountRoutes(accounts));


  // PENGELOLAAN KATALOG ADMIN

  app.use(
    '/api/admin/catalog',
    adminCatalogRoutes(orders.products)
  );


  // PENGELOLAAN PESANAN ADMIN

  app.use(
    '/api/admin/orders',
    adminOrderRoutes(orders)
  );


  // CHECKOUT DAN PESANAN CLIENT

  app.use(
    '/api/orders',
    checkoutRoutes(accounts, orders)
  );


  // HALAMAN WEBSITE

  app.use(
    express.static(directory('../public/'))
  );

  return app;

}


// =======================================
// APLIKASI LAYANAN REKOMENDASI
// =======================================

export function recommendationApp(shopUrl) {

  const app = express();

  app.disable('x-powered-by');

  const facade = new RecommendationFacade(async () => {

    const response = await fetch(
      `${shopUrl}/api/catalog`,
      { signal: timeout() }
    );

    if (!response.ok) {
      throw new Error('catalog');
    }

    return response.json();

  });


  app.get('/recommendations', async (request, response) => {

    try {

      const params = new URL(
        request.originalUrl,
        'http://localhost'
      ).searchParams;

      const builder = new CriteriaBuilder()
        .budget(params.get('budget'));

      for (const key of [
        'occasion',
        'trait',
        'color',
        'shape',
        'sort'
      ]) {

        builder.option(key, params.get(key));

      }

      response.json(
        await facade.search(builder.build())
      );

    } catch (error) {

      const invalid = error instanceof RangeError;

      response.status(invalid ? 400 : 503).json({

        error: invalid
          ? error.message
          : 'Data katalog belum tersedia.'

      });

    }

  });

  return app;

}