import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const derive = promisify(scrypt);
const digest = token => createHash('sha256').update(token).digest('hex');
const fallbackSalt = randomBytes(16).toString('hex');
const fallbackHash = Buffer.alloc(64);
export const adminEmail = 'admin@sorella.test';
export const sessionAge = 7 * 24 * 60 * 60 * 1000;
const defaultFile = fileURLToPath(new URL('../data/accounts.sqlite3', import.meta.url));

export class AccountError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function emailAddress(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AccountError(400, 'Masukkan alamat email yang valid.');
  return email;
}

export class Accounts {
  constructor(file = process.env.SORELLA_DB || defaultFile) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(file);
    this.db.exec(`PRAGMA foreign_keys = ON;
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('buyer','admin')), salt TEXT NOT NULL, password_hash TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL
      );`);
  }

  async #create(name, email, password, role) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) throw new AccountError(400, 'Nama wajib diisi, maksimal 80 karakter.');
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) throw new AccountError(400, 'Gunakan kata sandi 8 sampai 128 karakter.');
    const salt = randomBytes(16).toString('hex');
    const hash = await derive(password, salt, 64);
    const result = this.db.prepare('INSERT INTO users(email,name,role,salt,password_hash) VALUES(?,?,?,?,?) ON CONFLICT(email) DO NOTHING')
      .run(email, name.trim(), role, salt, hash.toString('hex'));
    if (!result.changes) throw new AccountError(409, 'Email tidak tersedia untuk pendaftaran.');
    return { id: Number(result.lastInsertRowid), name: name.trim(), email, role };
  }

  register({ name, email, password }) {
    const normalized = emailAddress(email);
    if (normalized === adminEmail) throw new AccountError(409, 'Email tidak tersedia untuk pendaftaran.');
    return this.#create(name, normalized, password, 'buyer');
  }

  createAdmin(password) { return this.#create('Admin Sorella', adminEmail, password, 'admin'); }

  async authenticate({ email, password }) {
    const normalized = emailAddress(email);
    const invalid = () => new AccountError(401, 'Email atau kata sandi salah.');
    if (typeof password !== 'string' || !password || password.length > 128) throw invalid();
    const stored = this.db.prepare('SELECT * FROM users WHERE email=?').get(normalized);
    const hash = await derive(password, stored?.salt || fallbackSalt, 64);
    if (!timingSafeEqual(hash, stored ? Buffer.from(stored.password_hash, 'hex') : fallbackHash) || !stored) throw invalid();
    return { id: stored.id, email: stored.email, name: stored.name, role: stored.role };
  }

  begin(id) {
    const token = randomBytes(32).toString('hex');
    this.db.prepare('DELETE FROM sessions WHERE expires <= ?').run(Date.now());
    this.db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), id, Date.now() + sessionAge);
    return token;
  }

  current(token) {
    if (!token) return null;
    return this.db.prepare(`SELECT u.id,u.email,u.name,u.role FROM users u JOIN sessions s ON s.user_id=u.id
      WHERE s.token_hash=? AND s.expires>?`).get(digest(token), Date.now()) || null;
  }

  end(token) { if (token) this.db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(token)); }
  buyerCount() { return this.db.prepare("SELECT COUNT(*) AS count FROM users WHERE role='buyer'").get().count; }
  close() { this.db.close(); }
}