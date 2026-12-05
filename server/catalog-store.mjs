import { products } from './catalog.mjs';
import { randomUUID } from 'node:crypto';
import { criteriaOptions } from './preferences.mjs';

const examples = products.flatMap(product => product.variants.map(variant => ({ ...variant, name: product.name })));
export const catalogOptions = { ...criteriaOptions, variants: criteriaOptions.color.map(color => ({ color,
  hex: examples.find(item => item.color === color).hex,
  photos: examples.filter(item => item.color === color && item.image).map(({ name, image }) => ({ name, image })) })) };

export class CatalogError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function text(value, label, limit, required = true) {
  if (typeof value !== 'string' || (required && !value.trim()) || value.trim().length > limit) throw new CatalogError(400, `${label} tidak valid (maksimal ${limit} karakter).`);
  return value.trim();
}

function tags(values, allowed) {
  if (!Array.isArray(values) || values.some(value => !allowed.includes(value))) throw new CatalogError(400, 'Pilihan acara atau karakter bahan tidak valid.');
  return [...new Set(values)];
}

function productDetails(input) {
  if (!Number.isSafeInteger(input.price) || input.price < 1 || input.price > 1000000000) throw new CatalogError(400, 'Harga harus antara Rp1 dan Rp1 miliar.');
  if (!criteriaOptions.shape.includes(input.shape) || typeof input.active !== 'boolean') throw new CatalogError(400, 'Bentuk atau status produk tidak valid.');
  if (!Array.isArray(input.variants) || !input.variants.length || input.variants.length > catalogOptions.variants.length) throw new CatalogError(400, 'Pilih minimal satu varian warna.');
  const colors = new Set();
  const variants = input.variants.map(item => {
    const choice = catalogOptions.variants.find(option => option.color === item?.color);
    if (!choice || colors.has(item.color)) throw new CatalogError(400, 'Varian warna tidak valid atau duplikat.');
    colors.add(item.color);
    if (item.image != null && !choice.photos.some(photo => photo.image === item.image)) throw new CatalogError(400, 'Foto tidak tersedia untuk warna tersebut.');
    if (item.stock !== undefined && (!Number.isSafeInteger(item.stock) || item.stock < 0 || item.stock > 1000000)) throw new CatalogError(400, 'Stok tersedia harus bilangan bulat dari 0 sampai 1 juta.');
    return { color: choice.color, hex: choice.hex, image: item.image ?? null };
  });
  return { name: text(input.name, 'Nama produk', 80), shape: input.shape, material: text(input.material, 'Bahan', 80),
    description: text(input.description, 'Deskripsi', 400, false), price: input.price,
    occasions: tags(input.occasions, criteriaOptions.occasion), traits: tags(input.traits, criteriaOptions.trait), variants };
}

const availability = `SELECT v.product_id, v.color, v.quantity - COALESCE(SUM(o.quantity), 0) AS available,
  COALESCE(SUM(CASE WHEN o.state='pending' THEN o.quantity ELSE 0 END),0) AS held
  FROM shop_variants v LEFT JOIN shop_orders o ON o.product_id=v.product_id AND o.color=v.color
  AND (o.state='paid' OR (o.state='pending' AND o.expires_at>?))`;

export class CatalogStore {
  constructor(db, now = Date.now) {
    this.db = db;
    this.now = now;
    db.exec(`CREATE TABLE IF NOT EXISTS shop_products (
      id TEXT PRIMARY KEY NOT NULL, details TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
      revision INTEGER NOT NULL DEFAULT 1)`);
    const model = db.prepare('INSERT INTO shop_products(id,details) VALUES(?,?) ON CONFLICT(id) DO NOTHING');
    const variant = db.prepare('INSERT INTO shop_variants VALUES(?,?,?) ON CONFLICT(product_id,color) DO NOTHING');
    db.exec('BEGIN IMMEDIATE');
    try {
      for (const { id, variants, ...details } of products) {
        model.run(id, JSON.stringify({ ...details, variants: variants.map(({ color, image, hex }) => ({ color, image, hex })) }));
        for (const item of variants) variant.run(id, item.color, item.stock);
      }
      db.exec('COMMIT');
    } catch (error) { db.exec('ROLLBACK'); throw error; }
  }

  list(admin = false) {
    const rows = this.db.prepare(`${availability} GROUP BY v.product_id,v.color`).all(this.now());
    return this.db.prepare(`SELECT * FROM shop_products ${admin ? '' : 'WHERE active=1'} ORDER BY rowid`).all().map(row => {
      const details = JSON.parse(row.details);
      return { id: row.id, ...details, ...(admin ? { active: Boolean(row.active), revision: row.revision } : {}),
        variants: details.variants.map(item => {
          const stock = rows.find(variant => variant.product_id === row.id && variant.color === item.color);
          return { ...item, stock: stock.available, ...(admin ? { held: stock.held } : {}) };
        }) };
    });
  }

  available(id, color, timestamp) {
    return this.db.prepare(`${availability} WHERE v.product_id=? AND v.color=? GROUP BY v.product_id,v.color`).get(timestamp, id, color)?.available;
  }

  activeProduct(id) {
    const row = this.db.prepare('SELECT details FROM shop_products WHERE id=? AND active=1').get(id);
    return row ? JSON.parse(row.details) : null;
  }

  save(id, input) {
    const details = productDetails(input);
    const productId = id ?? randomUUID();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const timestamp = this.now();
      if (id) {
        const prior = this.db.prepare('SELECT details, revision FROM shop_products WHERE id=?').get(id);
        if (!prior) throw new CatalogError(404, 'Produk tidak ditemukan.');
        if (prior.revision !== input.revision) throw new CatalogError(409, 'Produk sudah diubah. Muat ulang data sebelum menyimpan.');
        if (JSON.parse(prior.details).variants.some(item => !details.variants.some(variant => variant.color === item.color))) throw new CatalogError(400, 'Varian lama harus tetap tercatat. Atur stok tersedia ke 0 bila habis.');
        this.db.prepare('UPDATE shop_products SET details=?, active=?, revision=revision+1 WHERE id=?').run(JSON.stringify(details), Number(input.active), id);
      } else {
        this.db.prepare('INSERT INTO shop_products(id,details,active) VALUES(?,?,?)').run(productId, JSON.stringify(details), Number(input.active));
      }
      for (const variant of input.variants) {
        const available = this.available(productId, variant.color, timestamp);
        if (available === undefined) {
          if (variant.stock === undefined) throw new CatalogError(400, 'Isi stok awal untuk varian baru.');
          this.db.prepare('INSERT INTO shop_variants VALUES(?,?,?)').run(productId, variant.color, variant.stock);
        } else if (variant.stock !== undefined) {
          if (variant.previousStock !== available) throw new CatalogError(409, `Stok ${variant.color} berubah. Muat ulang data sebelum menyimpan.`);
          this.db.prepare('UPDATE shop_variants SET quantity=quantity+? WHERE product_id=? AND color=?').run(variant.stock - available, productId, variant.color);
        }
      }
      this.db.exec('COMMIT');
    } catch (error) { this.db.exec('ROLLBACK'); throw error; }
    return productId;
  }
}