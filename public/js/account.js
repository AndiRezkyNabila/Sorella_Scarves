const select = selector => document.querySelector(selector);
const modal = select('#account-dialog');
const form = select('#auth-form');
const trigger = select('#account-button');
const status = select('#auth-message');
let user = null;
let mode = 'login';
let busy = false;
let revision = 0;

async function api(action, payload) {
  const response = await fetch(`/api/auth/${action}`, payload === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  });
  const result = response.status === 204 ? {} : await response.json();
  if (!response.ok) throw new Error(result.error || 'Layanan akun tidak tersedia.');
  return result;
}

export function signedIn() { return Boolean(user); }
export function isBuyer() { return user?.role === 'buyer'; }

function paint() {
  const register = mode === 'register';
  trigger.querySelector('span').textContent = user ? user.name : 'Masuk';
  trigger.title = user ? `Akun: ${user.name}` : 'Masuk ke akun';
  select('#account-title').textContent = user ? user.name : register ? 'Daftar pembeli' : 'Masuk ke Sorella';
  select('#auth-modes').hidden = form.hidden = Boolean(user);
  select('#profile').hidden = !user;
  select('#name-label').hidden = select('#password-hint').hidden = !register;
  form.elements.name.disabled = !register;
  form.elements.name.required = register;
  form.elements.password.minLength = register ? 8 : 1;
  form.elements.password.autocomplete = register ? 'new-password' : 'current-password';
  select('#auth-submit').textContent = register ? 'Buat akun pembeli' : 'Masuk';
  select('#profile-email').textContent = user?.email || '';
  select('#profile-role').textContent = user?.role === 'admin' ? 'Administrator' : 'Pembeli';
  select('#admin-link').hidden = user?.role !== 'admin';
  select('#orders-link').hidden = !isBuyer();
  for (const button of select('#auth-modes').children) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
}

async function refresh() {
  const started = ++revision;
  try {
    const result = await api('me');
    if (started !== revision) return;
    user = result.user;
    paint();
    document.dispatchEvent(new Event('accountchange'));
  } catch { if (modal.open) status.textContent = 'Tidak dapat memeriksa sesi. Coba lagi.'; }
}

export function openAccount() {
  mode = 'login'; form.reset(); status.textContent = ''; paint();
  if (!modal.open) modal.showModal();
  if (!user) form.elements.email.focus();
  refresh();
}

trigger.addEventListener('click', openAccount);
select('#account-close').addEventListener('click', () => modal.close());
modal.addEventListener('close', () => { form.elements.password.value = ''; });
for (const button of select('#auth-modes').children) button.addEventListener('click', () => {
  if (busy) return;
  mode = button.dataset.mode; status.textContent = ''; form.elements.password.value = ''; paint();
  (mode === 'register' ? form.elements.name : form.elements.email).focus();
});

async function submit(action, data) {
  if (busy) return;
  busy = true; ++revision;
  const submitButton = action === 'logout' ? select('#logout-button') : select('#auth-submit');
  submitButton.disabled = true; status.textContent = '';
  try {
    const result = await api(action, data);
    user = result.user || null;
    if (!user) sessionStorage.removeItem('sorella.variant');
    paint();
    document.dispatchEvent(new Event('accountchange'));
    modal.close();
    if (user?.role === 'admin') location.assign('/admin');
  } catch (error) { status.textContent = error instanceof TypeError ? 'Koneksi gagal. Coba lagi.' : error.message; }
  finally { busy = false; submitButton.disabled = false; }
}

form.addEventListener('submit', event => { event.preventDefault(); submit(mode, Object.fromEntries(new FormData(form))); });
select('#logout-button').addEventListener('click', () => submit('logout', {}));
window.addEventListener('pageshow', refresh);