import { deliveryDates, money, when, statuses } from './order-display.js';

const message = document.querySelector('#admin-message');
const queue = document.querySelector('#order-queue');
async function load(notice = '') {
  document.querySelector('#reload').disabled = true;
  queue.disabled = true;
  try {
    const responses = await Promise.all(['/api/admin/overview', `/api/admin/orders?queue=${queue.value}`].map(path => fetch(path)));
    if (responses.some(response => [401, 403].includes(response.status))) return location.replace('/');
    if (!responses.every(response => response.ok)) throw new Error();
    const [overview, orders] = await Promise.all(responses.map(response => response.json()));
    document.querySelector('#buyers').textContent = overview.buyers;
    const list = document.querySelector('#admin-orders');
    const expanded = new Set([...list.querySelectorAll('details[open]')].map(item => item.dataset.id));
    list.replaceChildren(...orders.map(order => {
      const item = document.createElement('details'); item.className = 'receipt';
      item.dataset.id = order.id; item.open = expanded.has(order.id);
      const summary = document.createElement('summary');
      const badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = statuses[order.status];
      summary.append(`${order.name} · ${order.color} × ${order.quantity}`, badge);
      const fields = document.createElement('dl'); fields.className = 'receipt-fields';
      for (const [label, value] of [['Nomor pesanan', order.id], ['Dibuat', when(order.createdAt)], ['Total', money(order.total)], ['Alamat', order.address], ...deliveryDates(order)]) {
        const term = document.createElement('dt'); term.textContent = label;
        const definition = document.createElement('dd'); definition.textContent = value;
        fields.append(term, definition);
      }
      item.append(summary, fields);
      if (order.status === 'paid') {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'action primary ship-order'; button.textContent = 'Tandai dikirim';
        button.addEventListener('click', async () => {
          button.disabled = true;
          try {
            const response = await fetch(`/api/admin/orders/${order.id}/ship`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
            if ([401, 403].includes(response.status)) return location.replace('/');
            const result = await response.json();
            await load(response.ok ? `Status pesanan ${order.id}: ${statuses[result.status]}.` : result.error);
          } catch { message.textContent = 'Status pengiriman belum dapat dipastikan. Perbarui daftar sebelum mencoba lagi.'; }
          finally { button.disabled = false; }
        });
        item.append(button);
      }
      return item;
    }));
    message.textContent = [notice, orders.length ? '' : queue.value === 'paid' ? 'Tidak ada pesanan yang perlu dikirim.' : 'Belum ada pesanan.'].filter(Boolean).join(' ');
  } catch { message.textContent = 'Data admin tidak dapat dimuat. Gunakan Perbarui untuk mencoba lagi.'; }
  finally { document.querySelector('#reload').disabled = false; queue.disabled = false; }
}
window.addEventListener('pageshow', () => load());
document.querySelector('#reload').addEventListener('click', () => load());
queue.addEventListener('change', () => load());
document.querySelector('#logout').addEventListener('click', async () => {
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    if (!response.ok) throw new Error();
    sessionStorage.removeItem('sorella.variant');
    location.replace('/');
  } catch { message.textContent = 'Belum berhasil keluar. Coba lagi.'; }
});