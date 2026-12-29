import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { shopApp, recommendationApp } from '../server/apps.mjs';
import { Accounts, adminEmail } from '../server/accounts.mjs';
import { products } from '../server/catalog.mjs';

async function serve(app) {

  const server = await new Promise(resolve => {

    const instance = app.listen(
      0,
      '127.0.0.1',
      () => resolve(instance)
    );

  });

  return {
    url: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise(
      resolve => server.close(resolve)
    )
  };

}


// ======================================
// PENGUJIAN API DAN KATALOG
// ======================================

test('HTTP contract, input validation and catalog availability without recommendations', async context => {

  let recommendationUrl;

  const accounts = new Accounts(':memory:');

  context.after(() => accounts.close());

  const shop = await serve(
    shopApp(() => recommendationUrl, accounts)
  );

  context.after(shop.close);

  const service = await serve(
    recommendationApp(shop.url)
  );

  recommendationUrl = service.url;

  try {

    const response = await fetch(
      `${shop.url}/api/recommendations?budget=75000&color=Sage`
    );

    assert.equal(response.status, 200);

    assert.equal(
      (await response.json()).length,
      2
    );

    assert.equal(
      (await fetch(
        `${shop.url}/api/recommendations?budget=-2`
      )).status,
      400
    );

  } finally {

    await service.close();

  }

  assert.equal(
    (await fetch(
      `${shop.url}/api/recommendations`
    )).status,
    503
  );

  assert.equal(
    (await (await fetch(
      `${shop.url}/api/catalog`
    )).json()).length,
    products.length
  );

});


// ======================================
// PENGUJIAN LOGIN DAN HAK AKSES
// ======================================

test('guest, buyer and locally provisioned admin have distinct access', async context => {

  const accounts = new Accounts(':memory:');

  const shop = await serve(
    shopApp(() => '', accounts)
  );

  context.after(async () => {
    await shop.close();
    accounts.close();
  });

  const post = (action, data, cookie = '') =>
    fetch(`${shop.url}/api/auth/${action}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        cookie
      },
      body: JSON.stringify(data)
    });

  const get = (path, cookie = '') =>
    fetch(`${shop.url}${path}`, {
      headers: { cookie }
    });

  assert.equal(
    (await get('/admin')).status,
    401
  );

  assert.equal(
    (await get('/api/admin/overview')).status,
    401
  );

  const buyer = {
    name: 'Ayu',
    email: 'ayu@example.test',
    password: 'test-password'
  };

  const signup = await post('register', buyer);

  assert.equal(signup.status, 201);

  assert.match(
    signup.headers.get('set-cookie'),
    /HttpOnly/
  );

  const buyerCookie =
    signup.headers.get('set-cookie').split(';')[0];

  assert.equal(
    (await (await get(
      '/api/auth/me',
      buyerCookie
    )).json()).user.role,
    'buyer'
  );

  assert.equal(
    (await get('/admin', buyerCookie)).status,
    403
  );

  assert.equal(
    (await get(
      '/api/admin/overview',
      buyerCookie
    )).status,
    403
  );

  assert.equal(
    (await post('logout', {}, buyerCookie)).status,
    204
  );

  assert.equal(
    (await (await get(
      '/api/auth/me',
      buyerCookie
    )).json()).user,
    null
  );

  assert.equal(
    (await post('login', buyer)).status,
    200
  );

  await accounts.createAdmin('local-test-password');

  const login = await post('login', {
    email: adminEmail,
    password: 'local-test-password'
  });

  const adminCookie =
    login.headers.get('set-cookie').split(';')[0];

  assert.equal(
    (await get('/admin', adminCookie)).status,
    200
  );

  assert.equal(
    (await (await get(
      '/api/admin/overview',
      adminCookie
    )).json()).buyers,
    1
  );

});


// ======================================
// PENGUJIAN STOK DAN CHECKOUT
// ======================================

test('concurrent buyers cannot reserve the same units; catalog, recommendation and admin agree', async context => {

  const accounts = new Accounts(':memory:');

  let recUrl;

  const shop = await serve(
    shopApp(() => recUrl, accounts)
  );

  const service = await serve(
    recommendationApp(shop.url)
  );

  recUrl = service.url;

  context.after(async () => {
    await service.close();
    await shop.close();
    accounts.close();
  });

  const request = (path, cookie = '', body) =>
    fetch(shop.url + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        cookie,
        'Content-Type': 'application/json'
      },
      body: body && JSON.stringify(body)
    });

  const cookies = await Promise.all(

    ['Ayu', 'Nisa'].map(async name => {

      const buyer = await accounts.register({
        name,
        email: `${name}@example.test`,
        password: 'test-password'
      });

      return `sorella_session=${accounts.begin(buyer.id)}`;

    })

  );

  const form = {
    productId: 'voal-hitam',
    color: 'Hitam',
    quantity: 2,
    address: 'Alamat demo'
  };

  assert.equal(
    (await request('/api/orders')).status,
    401
  );

  const responses = await Promise.all(

    cookies.map(cookie =>
      request('/api/orders', cookie, {
        ...form,
        requestKey: randomUUID()
      })
    )

  );

  assert.deepEqual(
    responses.map(response => response.status).sort(),
    [201, 409]
  );

  const winner = responses.findIndex(
    response => response.status === 201
  );

  const receipt = await responses[winner].json();

  assert.equal(
    (await request(
      `/api/orders/${receipt.id}/pay`,
      cookies[1 - winner],
      {}
    )).status,
    404
  );

  assert.equal(
    (await (await request(
      '/api/orders',
      cookies[1 - winner]
    )).json()).orders.length,
    0
  );

  assert.equal(
    (await (await request(
      '/api/catalog'
    )).json())[0].variants[0].stock,
    0
  );

  assert.equal(
    (await (await request(
      '/api/recommendations?budget=75000'
    )).json()).length,
    1
  );

  assert.equal(
    (await request(
      '/api/admin/orders',
      cookies[winner]
    )).status,
    403
  );

  const admin = await accounts.createAdmin(
    'local-test-password'
  );

  const adminCookie =
    `sorella_session=${accounts.begin(admin.id)}`;

  assert.equal(
    (await (await request(
      '/api/admin/orders',
      adminCookie
    )).json())[0].id,
    receipt.id
  );

  assert.equal(
    (await request(
      '/api/orders',
      adminCookie,
      form
    )).status,
    403
  );

  assert.equal(
    (await (await request(
      `/api/orders/${receipt.id}/cancel`,
      cookies[winner],
      {}
    )).json()).status,
    'cancelled'
  );

  assert.equal(
    (await (await request(
      '/api/catalog'
    )).json())[0].variants[0].stock,
    2
  );

});


// ======================================
// PENGUJIAN PENGIRIMAN DAN PENERIMAAN
// ======================================

test('shipping and receipt enforce roles, ownership and a shared order status', async context => {

  const accounts = new Accounts(':memory:');

  const shop = await serve(
    shopApp(() => '', accounts)
  );

  context.after(async () => {
    await shop.close();
    accounts.close();
  });

  const [buyer, other, admin] = await Promise.all([

    ...['Ayu', 'Nisa'].map(name =>
      accounts.register({
        name,
        email: `${name}@example.test`,
        password: 'buyer-test'
      })
    ),

    accounts.createAdmin('admin-test')

  ]);

  const token = user =>
    `sorella_session=${accounts.begin(user.id)}`;

  const buyerCookie = token(buyer);
  const otherCookie = token(other);
  const adminCookie = token(admin);

  const request = (path, cookie, data) =>
    fetch(shop.url + path, {
      method: data ? 'POST' : 'GET',
      headers: {
        cookie,
        'Content-Type': 'application/json'
      },
      body: data && JSON.stringify(data)
    });

  const { id } = await (await request(
    '/api/orders',
    buyerCookie,
    {
      productId: 'voal-hitam',
      color: 'Hitam',
      quantity: 1,
      address: 'Jalan Mawar 2',
      requestKey: randomUUID()
    }
  )).json();

  const ship = `/api/admin/orders/${id}/ship`;

  const receive = `/api/orders/${id}/receive`;

  assert.equal(
    (await request(ship, '', {})).status,
    401
  );

  assert.equal(
    (await request(ship, buyerCookie, {})).status,
    403
  );

  assert.equal(
    (await request(ship, adminCookie, {})).status,
    409
  );

  await request(
    `/api/orders/${id}/pay`,
    buyerCookie,
    {}
  );

  assert.equal(
    (await request(
      receive,
      buyerCookie,
      {}
    )).status,
    409
  );

  assert.equal(
    (await (await request(
      '/api/admin/orders?queue=paid',
      adminCookie
    )).json())[0].id,
    id
  );

  assert.equal(
    (await (await request(
      ship,
      adminCookie,
      {}
    )).json()).status,
    'shipped'
  );

  assert.equal(
    (await request(
      receive,
      otherCookie,
      {}
    )).status,
    404
  );

  assert.equal(
    (await request(
      receive,
      adminCookie,
      {}
    )).status,
    403
  );

  assert.equal(
    (await (await request(
      receive,
      buyerCookie,
      {}
    )).json()).status,
    'completed'
  );

  assert.deepEqual(
    await (await request(
      '/api/admin/orders?queue=paid',
      adminCookie
    )).json(),
    []
  );

  assert.equal(
    (await (await request(
      '/api/admin/orders',
      adminCookie
    )).json())[0].status,
    'completed'
  );

  assert.equal(
    (await (await request(
      '/api/orders',
      buyerCookie
    )).json()).orders[0].status,
    'completed'
  );

});


// ======================================
// PENGUJIAN PENGELOLAAN KATALOG ADMIN
// ======================================

test('admin catalog edits preserve holds and historical prices across checkout and recommendations', async context => {

  const accounts = new Accounts(':memory:');

  let recommendationUrl;

  const shop = await serve(
    shopApp(() => recommendationUrl, accounts)
  );

  const rec = await serve(
    recommendationApp(shop.url)
  );

  recommendationUrl = rec.url;

  context.after(async () => {
    await rec.close();
    await shop.close();
    accounts.close();
  });

  const admin =
    `sorella_session=${accounts.begin(
      (await accounts.createAdmin('test-password')).id
    )}`;

  const buyer =
    `sorella_session=${accounts.begin(
      (await accounts.register({
        name: 'Ayu',
        email: 'ayu@example.test',
        password: 'buyer-test'
      })).id
    )}`;

  const call = (path, cookie = '', body) =>
    fetch(shop.url + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        cookie,
        'Content-Type': 'application/json'
      },
      body: body && JSON.stringify(body)
    });

  const adminPath = '/api/admin/catalog';

  const read = async () =>
    (await (await call(
      adminPath,
      admin
    )).json()).products[0];

  assert.equal(
    (await call(adminPath)).status,
    401
  );

  assert.equal(
    (await call(adminPath, buyer, {})).status,
    403
  );

  const original = await read();

  const path = `${adminPath}/${original.id}`;

  const form = {
    productId: original.id,
    color: 'Hitam',
    quantity: 1,
    address: 'Jl. Mawar',
    requestKey: randomUUID()
  };

  const receipt = await (await call(
    '/api/orders',
    buyer,
    form
  )).json();

  const edit = {
    ...original,
    price: 78000,
    variants: original.variants.map(
      ({ color, image }) => ({ color, image })
    )
  };

  edit.variants[0] = {
    ...edit.variants[0],
    stock: 5,
    previousStock: 2
  };

  assert.equal(
    (await call(path, admin, edit)).status,
    409
  );

  assert.equal(
    (await read()).price,
    70000
  );

  edit.variants[0].previousStock = 1;

  assert.equal(
    (await call(path, admin, edit)).status,
    200
  );

  assert.equal(
    (await read()).variants[0].held,
    1
  );

  assert.equal(
    (await read()).variants[0].stock,
    5
  );

  assert.equal(
    (await call(path, admin, edit)).status,
    409
  );

  assert.equal(
    (await (await call(
      '/api/recommendations?budget=75000'
    )).json()).some(
      item => item.id === original.id
    ),
    false
  );

  assert.equal(
    (await call('/api/orders', buyer, {
      ...form,
      requestKey: randomUUID(),
      quotedUnitPrice: 70000
    })).status,
    409
  );

  const newest = await (await call(
    '/api/orders',
    buyer,
    {
      ...form,
      requestKey: randomUUID()
    }
  )).json();

  assert.equal(newest.unitPrice, 78000);

  const history = (await (await call(
    '/api/orders',
    buyer
  )).json()).orders;

  assert.equal(
    history.find(
      item => item.id === receipt.id
    ).unitPrice,
    70000
  );

  await call(
    `/api/orders/${receipt.id}/cancel`,
    buyer,
    {}
  );

  assert.equal(
    (await read()).variants[0].stock,
    5
  );

  assert.ok(
    !(Object.hasOwn(
      (await (await call(
        '/api/catalog'
      )).json())[0].variants[0],
      'held'
    ))
  );

});