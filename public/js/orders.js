import { deliveryDates, money, when, statuses } from './order-display.js';

const find = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const form = find('#checkout');
let quote;
const requestKey = crypto.randomUUID();
let clockOffset = 0;
let refreshing = false;
let busy = false;

async function api(path = '', data) {
  const response = await fetch(`/api/orders${path}`, data ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  } : { cache: 'no-store' });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Pesanan tidak dapat diproses.'), { status: response.status });
  return result;
}

function report(error) {
  const area = find('#order-message');
  area.textContent = error.status ? error.message : 'Koneksi gagal. Periksa riwayat pesanan sebelum mencoba lagi.';
  if (error.status === 401 || error.status === 403) {
    form.hidden = true;
    find('#receipts').replaceChildren();
    const link = document.createElement('a'); link.href = '/'; link.textContent = 'Kembali ke toko'; link.className = 'all'; area.append(' ', link);
  }
}

function totals() {
  const quantity = find('#quantity').valueAsNumber;
  const valid = Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= quote.stock;
  find('#subtotal').textContent = valid ? money(quote.unitPrice * quantity) : '-';
  find('#shipping').textContent = money(quote.shipping);
  find('#total').textContent = valid ? money(quote.unitPrice * quantity + quote.shipping) : '-';
  find('#place').disabled = busy || !valid;
}

async function loadQuote() {
  quote = await api(`/quote?${params}`);
  form.hidden = false;
  find('#item-image').hidden = !quote.image;
  if (quote.image) { find('#item-image').src = quote.image; find('#item-image').alt = `${quote.name} warna ${quote.color}`; }
  find('#item-name').textContent = quote.name;
  find('#item-price').textContent = `${money(quote.unitPrice)} per hijab`;
  find('#item-color').textContent = `${quote.color} · ${quote.stock} tersedia`;
  find('#quantity').max = Math.min(999, quote.stock);
  find('#hold-note').textContent = quote.stock ? `Stok ditahan ${quote.holdMinutes} menit setelah pesanan dibuat. Pembayaran simulasi, tanpa transfer uang.` : 'Warna ini sudah habis.';
  totals();
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (busy) return;
  busy = true; find('#place').disabled = true;
  try {
    const result = await api('', { productId: quote.productId, color: quote.color, quantity: find('#quantity').valueAsNumber, address: find('#address').value.trim(), quotedUnitPrice: quote.unitPrice, requestKey });
    location.replace(`/pesanan.html#${result.id}`);
  } catch (error) {
    report(error);
    busy = false;
    if (error.status === 409) {
      try { await loadQuote(); }
      catch (refreshError) { form.hidden = true; report(refreshError); return; }
    }
    totals();
  }
});
find('#quantity').addEventListener('input', totals);

function receipt(order, expanded) {
  const node = find('#receipt').content.firstElementChild.cloneNode(true);
  node.dataset.id = order.id;
  node.open = expanded;
  node.querySelector('.receipt-product').textContent = `${order.name} · ${order.color} × ${order.quantity}`;
  node.querySelector('.badge').textContent = statuses[order.status];
  const fields = node.querySelector('.receipt-fields');
  for (const [key, value] of [['Nomor pesanan', order.id], ['Dibuat', when(order.createdAt)], ['Harga per hijab', money(order.unitPrice)], ['Subtotal', money(order.quantity * order.unitPrice)], ['Ongkir', money(order.shipping)], ['Total', money(order.total)], ['Alamat pengiriman', order.address], ...deliveryDates(order)]) {
    const term = document.createElement('dt'); term.textContent = key;
    const definition = document.createElement('dd'); definition.textContent = value;
    fields.append(term, definition);
  }
  const actions = order.status === 'pending' ? ['pay', 'cancel'] : order.status === 'shipped' ? ['receive'] : [];
  node.querySelector('.order-actions').hidden = actions.length === 0;
  for (const button of node.querySelectorAll('[data-action]')) if (!actions.includes(button.dataset.action)) button.remove();
  if (order.status === 'paid') node.querySelector('.deadline').textContent = 'Menunggu pengiriman.';
  if (order.status === 'pending') node.querySelector('.deadline').dataset.expires = order.expiresAt;
  if (order.status === 'expired') node.querySelector('.deadline').textContent = 'Waktu pembayaran habis. Stok dilepas.';
  for (const button of node.querySelectorAll('[data-action]')) button.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    for (const action of node.querySelectorAll('button')) action.disabled = true;
    try { await api(`/${order.id}/${button.dataset.action}`, {}); find('#order-message').textContent = ''; }
    catch (error) { report(error); }
    finally { busy = false; await loadOrders(); }
  });
  return node;
}

function tick() {
  let expired = false;
  for (const label of document.querySelectorAll('[data-expires]')) {
    const expires = Number(label.dataset.expires);
    const seconds = Math.max(0, Math.ceil((expires - (Date.now() + clockOffset)) / 1000));
    const remaining = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    label.textContent = `Bayar sebelum ${when(expires)} · Sisa ${remaining}`;
    if (!seconds) {
      for (const button of label.parentElement.querySelectorAll('button')) button.disabled = true;
      expired = true;
    }
  }
  return expired;
}

async function loadOrders() {
  if (refreshing || busy) return;
  refreshing = true;
  find('#refresh-orders').disabled = true;
  try {
    const { orders, serverTime } = await api();
    clockOffset = serverTime - Date.now();
    const list = find('#receipts');
    const open = new Set([...list.querySelectorAll('details[open]')].map(node => node.dataset.id));
    if (!list.children.length && orders.length) open.add(location.hash.slice(1) || orders[0].id);
    list.replaceChildren(...orders.map(order => receipt(order, open.has(order.id))));
    if (!orders.length) find('#order-message').textContent = 'Belum ada pesanan.';
    tick();
  } catch (error) { report(error); }
  finally { refreshing = false; find('#refresh-orders').disabled = false; }
}

if (params.has('productId')) {
  find('#order-title').textContent = 'Checkout'; document.title = 'Checkout | Sorella Scarves';
  loadQuote().catch(report);
} else {
  find('#refresh-orders').hidden = false;
  find('#refresh-orders').addEventListener('click', () => { find('#order-message').textContent = ''; loadOrders(); });
  loadOrders();
  setInterval(() => { if (!document.hidden && !busy && tick()) loadOrders(); }, 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !busy) loadOrders(); });
}
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });