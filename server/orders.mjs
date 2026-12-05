import { randomUUID } from 'node:crypto';
import { CatalogStore } from './catalog-store.mjs';

export const shippingFee = 10000;
export const holdTime = 20 * 60 * 1000;

export class OrderError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const selectOrder = `SELECT id, product_id AS productId, name, color, quantity, unit_price AS unitPrice,
  shipping, quantity*unit_price+shipping AS total, address, created_at AS createdAt, expires_at AS expiresAt,
  shipped_at AS shippedAt, received_at AS receivedAt,
  CASE WHEN received_at IS NOT NULL THEN 'completed' WHEN shipped_at IS NOT NULL THEN 'shipped'
    WHEN state='pending' AND expires_at<=? THEN 'expired' ELSE state END AS status
  FROM shop_orders LEFT JOIN shop_deliveries ON order_id=shop_orders.id`;

export class Orders {
  constructor(db, now = Date.now) {
    this.db = db;
    this.now = now;
    db.exec(`PRAGMA busy_timeout=3000;
      CREATE TABLE IF NOT EXISTS shop_variants (
        product_id TEXT NOT NULL, color TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>=0),
        PRIMARY KEY(product_id,color));
      CREATE TABLE IF NOT EXISTS shop_orders (
        id TEXT PRIMARY KEY, buyer INTEGER NOT NULL REFERENCES users(id), request_key TEXT NOT NULL,
        product_id TEXT NOT NULL, color TEXT NOT NULL, name TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity>0),
        unit_price INTEGER NOT NULL, shipping INTEGER NOT NULL, address TEXT NOT NULL,
        state TEXT NOT NULL CHECK(state IN ('pending','paid','cancelled')), created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
        FOREIGN KEY(product_id,color) REFERENCES shop_variants(product_id,color), UNIQUE(buyer,request_key));
      CREATE TABLE IF NOT EXISTS shop_deliveries (
        order_id TEXT PRIMARY KEY NOT NULL REFERENCES shop_orders(id), shipped_at INTEGER NOT NULL, received_at INTEGER);
      CREATE INDEX IF NOT EXISTS order_variant ON shop_orders(product_id,color,state,expires_at);
      CREATE INDEX IF NOT EXISTS order_buyer ON shop_orders(buyer,created_at);`);
    this.products = new CatalogStore(db, now);
  }

  catalog() {
    return this.products.list();
  }

  list(buyer) {
    return this.db.prepare(`${selectOrder} WHERE buyer=? ORDER BY created_at DESC, shop_orders.rowid DESC`).all(this.now(), buyer);
  }

  recent() {
    return this.db.prepare(`${selectOrder} ORDER BY created_at DESC, shop_orders.rowid DESC LIMIT 50`).all(this.now());
  }

  awaitingShipment() {
    return this.db.prepare(`${selectOrder} WHERE state='paid' AND order_id IS NULL
      ORDER BY created_at, shop_orders.rowid`).all(this.now());
  }

  #one(buyer, id, timestamp) {
    const order = this.db.prepare(`${selectOrder} WHERE buyer=? AND id=?`).get(timestamp, buyer, id);
    if (!order) throw new OrderError(404, 'Pesanan tidak ditemukan.');
    return order;
  }

  #write(operation) {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = operation(this.now());
      this.db.exec('COMMIT');
      return result;
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
  }

  create(buyer, { productId, color, quantity, address, requestKey, quotedUnitPrice }) {
    if (typeof productId !== 'string' || typeof color !== 'string') throw new OrderError(400, 'Pilih produk dan warna yang valid.');
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 999) throw new OrderError(400, 'Jumlah harus antara 1 dan 999.');
    if (typeof address !== 'string' || !address.trim() || address.trim().length > 500) throw new OrderError(400, 'Alamat pengiriman wajib diisi, maksimal 500 karakter.');
    if (typeof requestKey !== 'string' || !/^[a-zA-Z0-9-]{16,64}$/.test(requestKey)) throw new OrderError(400, 'Permintaan checkout tidak valid.');
    return this.#write(timestamp => {
      const prior = this.db.prepare(`${selectOrder} WHERE buyer=? AND request_key=?`).get(timestamp, buyer, requestKey);
      if (prior) {
        if (prior.productId !== productId || prior.color !== color || prior.quantity !== quantity || prior.address !== address.trim()) throw new OrderError(409, 'Permintaan checkout telah dipakai untuk pesanan lain.');
        return prior;
      }
      const product = this.products.activeProduct(productId);
      if (!product?.variants.some(variant => variant.color === color)) throw new OrderError(409, 'Produk atau warna tidak lagi tersedia.');
      if (quotedUnitPrice !== undefined && quotedUnitPrice !== product.price) throw new OrderError(409, 'Harga berubah. Periksa total terbaru sebelum membuat pesanan.');
      const available = this.products.available(productId, color, timestamp);
      if (quantity > available) throw new OrderError(409, `Stok ${color} tidak mencukupi. Tersedia ${available}.`);
      const id = `SS-${randomUUID()}`;
      this.db.prepare(`INSERT INTO shop_orders(id,buyer,request_key,product_id,color,name,quantity,unit_price,shipping,address,state,created_at,expires_at)
        VALUES(?,?,?,?,?,?,?,?,?,?,'pending',?,?)`).run(id, buyer, requestKey, productId, color, product.name, quantity, product.price, shippingFee, address.trim(), timestamp, timestamp + holdTime);
      return this.#one(buyer, id, timestamp);
    });
  }

  change(buyer, id, state) {
    if (!['paid', 'cancelled'].includes(state)) throw new OrderError(400, 'Tindakan tidak tersedia.');
    return this.#write(timestamp => {
      const order = this.#one(buyer, id, timestamp);
      if (order.status === state || (state === 'paid' && ['shipped', 'completed'].includes(order.status))) return order;
      if (order.status !== 'pending') throw new OrderError(409, order.status === 'expired' ? 'Batas pembayaran sudah berakhir.' : 'Status pesanan sudah berubah.');
      this.db.prepare('UPDATE shop_orders SET state=? WHERE buyer=? AND id=?').run(state, buyer, id);
      return this.#one(buyer, id, timestamp);
    });
  }

  ship(id) {
    return this.#write(timestamp => {
      const read = () => this.db.prepare(`${selectOrder} WHERE id=?`).get(timestamp, id);
      const order = read();
      if (!order) throw new OrderError(404, 'Pesanan tidak ditemukan.');
      if (order.shippedAt !== null) return order;
      if (order.status !== 'paid') throw new OrderError(409, 'Hanya pesanan lunas yang dapat dikirim.');
      this.db.prepare('INSERT INTO shop_deliveries(order_id,shipped_at) VALUES(?,?)').run(id, timestamp);
      return read();
    });
  }

  receive(buyer, id) {
    return this.#write(timestamp => {
      const order = this.#one(buyer, id, timestamp);
      if (order.status === 'completed') return order;
      if (order.status !== 'shipped') throw new OrderError(409, 'Pesanan belum dikirim.');
      this.db.prepare('UPDATE shop_deliveries SET received_at=? WHERE order_id=?').run(timestamp, id);
      return this.#one(buyer, id, timestamp);
    });
  }
}