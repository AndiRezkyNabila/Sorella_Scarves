import { randomBytes } from 'node:crypto';
import { Accounts, adminEmail } from './accounts.mjs';

const accounts = new Accounts();
try {
  const password = randomBytes(18).toString('base64url');
  await accounts.createAdmin(password);
  console.log(`Email: ${adminEmail}\nKata sandi (ditampilkan sekali): ${password}`);
} catch (error) {
  console.error(error.status === 409 ? 'Akun admin sudah ada. Kata sandi lama tidak diubah.' : 'Gagal membuat admin. Periksa database lokal.');
  process.exitCode = 1;
} finally { accounts.close(); }