import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Accounts, adminEmail } from '../server/accounts.mjs';

test('account and session survive reopening SQLite; logout revokes the saved token', async context => {
  const dir = mkdtempSync(join(tmpdir(), 'sorella-test-'));
  const file = join(dir, 'accounts.db');
  let accounts = new Accounts(file);
  context.after(() => { accounts.close(); rmSync(dir, { recursive: true, force: true }); });
  const form = { name: 'Ayu', email: ' AYU@example.test ', password: 'test-password', role: 'admin' };
  const user = await accounts.register(form);
  assert.equal(user.role, 'buyer');
  const token = accounts.begin(user.id);
  accounts.close();
  accounts = new Accounts(file);
  assert.equal(accounts.current(token).email, 'ayu@example.test');
  assert.equal((await accounts.authenticate(form)).id, user.id);
  await assert.rejects(accounts.authenticate({ ...form, password: 'incorrect' }), { status: 401 });
  await assert.rejects(accounts.register(form), { status: 409 });
  assert.throws(() => accounts.register({ ...form, email: adminEmail }), { status: 409 });
  accounts.end(token);
  assert.equal(accounts.current(token), null);
});