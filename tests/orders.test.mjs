import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Accounts } from '../server/accounts.mjs';
import { Orders, holdTime } from '../server/orders.mjs';

async function fixture(context) {
  const accounts = new Accounts(':memory:');
  context.after(() => accounts.close());
  const { id } = await accounts.register({ name: 'Ayu', email: 'ayu@example.test', password: 'password-test' });
  let time = 1000000;
  const orders = new Orders(accounts.db, () => time);
  const form = { productId: 'voal-hitam', color: 'Hitam', quantity: 2, address: 'Jl. Merdeka 1', requestKey: randomUUID(), unitPrice: 1, shipping: 0 };
  const stock = () => orders.catalog()[0].variants[0].stock;
  return { orders, id, form, stock, advance: duration => { time += duration; } };
}

test('reserve two items once, use server pricing and sell without double deduction', async context => {
  const { orders, id, form, stock } = await fixture(context);
  const order = orders.create(id, form);
  assert.equal(order.total, 150000);
  assert.equal(order.expiresAt - order.createdAt, holdTime);
  assert.equal(stock(), 0);
  assert.equal(orders.create(id, form).id, order.id);
  assert.throws(() => orders.create(id, { ...form, requestKey: randomUUID() }), { status: 409 });
  assert.throws(() => orders.change(id + 1, order.id, 'paid'), { status: 404 });
  assert.equal(orders.change(id, order.id, 'paid').status, 'paid');
  assert.equal(orders.change(id, order.id, 'paid').status, 'paid');
  assert.throws(() => orders.change(id, order.id, 'cancelled'), { status: 409 });
  assert.equal(stock(), 0);
});

test('at the twenty-minute deadline stock is available and payment is closed', async context => {
  const { orders, id, form, stock, advance } = await fixture(context);
  const order = orders.create(id, form);
  advance(holdTime - 1);
  assert.equal(stock(), 0);
  advance(1);
  assert.equal(orders.list(id)[0].status, 'expired');
  assert.equal(stock(), 2);
  assert.throws(() => orders.change(id, order.id, 'paid'), { status: 409 });
  orders.create(id, { ...form, requestKey: randomUUID() });
  assert.equal(stock(), 0);
});

test('cancellation releases only its own variant and never restores twice', async context => {
  const { orders, id, form, stock } = await fixture(context);
  assert.throws(() => orders.create(id, { ...form, address: ' ' }), { status: 400 });
  const order = orders.create(id, form);
  for (let attempt = 0; attempt < 2; attempt++) assert.equal(orders.change(id, order.id, 'cancelled').status, 'cancelled');
  assert.equal(stock(), 2);
  assert.equal(orders.catalog()[0].variants[1].stock, 0);
});

test('reopening the store does not reset purchases or extend pending holds', async context => {
  const directory = mkdtempSync(join(tmpdir(), 'sorella-orders-'));
  const file = join(directory, 'shop.sqlite3');
  let accounts = new Accounts(file);
  context.after(() => { accounts.close(); rmSync(directory, { recursive: true, force: true }); });
  const buyer = await accounts.register({ name: 'Ayu', email: 'ayu@example.test', password: 'test-password' });
  let clock = 1000;
  let orders = new Orders(accounts.db, () => clock);
  const form = { productId: 'voal-hitam', color: 'Hitam', quantity: 1, address: 'Alamat demo' };
  const first = orders.create(buyer.id, { ...form, requestKey: randomUUID() });
  orders.change(buyer.id, first.id, 'paid');
  orders.create(buyer.id, { ...form, requestKey: randomUUID() });
  accounts.close();
  clock += holdTime;
  accounts = new Accounts(file);
  orders = new Orders(accounts.db, () => clock);
  assert.deepEqual(orders.list(buyer.id).map(order => order.status), ['expired', 'paid']);
  assert.equal(orders.catalog()[0].variants[0].stock, 1);
  const shipped = orders.ship(first.id);
  accounts.close();
  accounts = new Accounts(file);
  orders = new Orders(accounts.db, () => clock);
  assert.equal(orders.list(buyer.id)[1].shippedAt, shipped.shippedAt);
  const completed = orders.receive(buyer.id, first.id);
  accounts.close();
  accounts = new Accounts(file);
  orders = new Orders(accounts.db, () => clock);
  assert.deepEqual(orders.list(buyer.id)[1], completed);
  assert.equal(orders.catalog()[0].variants[0].stock, 1);
});

test('only paid orders ship, only their buyer confirms receipt, stock and timestamps stay stable', async context => {
  const { orders, id, form, stock, advance } = await fixture(context);
  const order = orders.create(id, form);
  assert.throws(() => orders.ship(order.id), { status: 409 });
  orders.change(id, order.id, 'paid');
  assert.throws(() => orders.receive(id, order.id), { status: 409 });
  advance(holdTime + 1);
  const shipped = orders.ship(order.id);
  assert.equal(shipped.status, 'shipped');
  assert.equal(stock(), 0);
  advance(1000);
  assert.equal(orders.ship(order.id).shippedAt, shipped.shippedAt);
  assert.throws(() => orders.receive(id + 1, order.id), { status: 404 });
  const received = orders.receive(id, order.id);
  assert.equal(received.status, 'completed');
  assert.ok(received.receivedAt > shipped.shippedAt);
  advance(1000);
  assert.equal(orders.receive(id, order.id).receivedAt, received.receivedAt);
  assert.equal(orders.ship(order.id).status, 'completed');
  assert.equal(orders.recent()[0].status, 'completed');
  assert.equal(stock(), 0);
});

test('new models, archive state and variant adjustments persist without replacing existing orders', async context => {
  const directory = mkdtempSync(join(tmpdir(), 'sorella-catalog-'));
  const file = join(directory, 'shop.sqlite3');
  let accounts = new Accounts(file);
  context.after(() => { accounts.close(); rmSync(directory, { recursive: true, force: true }); });
  const buyer = await accounts.register({ name: 'Nisa', email: 'nisa@example.test', password: 'test-password' });
  let orders = new Orders(accounts.db);
  const model = { name: 'Voal Baru', shape: 'Segi empat', material: 'Voal', description: '', active: true,
    price: 60000, occasions: ['Kuliah'], traits: ['Ringan'], variants: [{ color: 'Hitam', stock: 3 }] };
  const productId = orders.products.save(null, model);
  const form = { productId, color: 'Hitam', quantity: 1, address: 'Jl. Melati', requestKey: randomUUID() };
  const receipt = orders.create(buyer.id, form);
  const archive = { ...model, active: false, revision: 1, variants: [{ color: 'Hitam', stock: 4, previousStock: 2 }] };
  orders.products.save(productId, archive);
  accounts.close(); accounts = new Accounts(file); orders = new Orders(accounts.db);
  assert.equal(orders.catalog().some(item => item.id === productId), false);
  assert.equal(orders.create(buyer.id, form).id, receipt.id);
  assert.throws(() => orders.create(buyer.id, { ...form, requestKey: randomUUID() }), { status: 409 });
  assert.equal(orders.change(buyer.id, receipt.id, 'paid').status, 'paid');
  const saved = orders.products.list(true).find(item => item.id === productId);
  assert.equal(saved.variants[0].stock, 4); assert.equal(saved.variants[0].held, 0);
  assert.throws(() => orders.products.save(productId, { ...model, revision: 2, variants: [{ color: 'Hitam', stock: -1 }] }), { status: 400 });
  orders.products.save(productId, { ...model, active: true, revision: 2, variants: [{ color: 'Hitam' }, { color: 'Sage', stock: 2 }] });
  assert.deepEqual(orders.catalog().find(item => item.id === productId).variants.map(item => item.stock), [4, 2]);
});