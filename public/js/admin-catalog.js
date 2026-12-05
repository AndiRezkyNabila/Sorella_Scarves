import { money } from './order-display.js';

const find = selector => document.querySelector(selector);
const modal = find('#product-editor');
const form = find('#product-form');
const notice = find('#editor-notice');
let options, editing;
let models = [];
let saving = false;

async function api(suffix = '', payload) {
  const response = await fetch(`/api/admin/catalog${suffix}`, payload ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) } : {});
  if ([401, 403].includes(response.status)) { location.replace('/'); throw new Error('Sesi admin berakhir.'); }
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Katalog tidak dapat disimpan.'), { status: response.status });
  return result;
}

function node(tag, content) {
  const item = document.createElement(tag);
  if (content !== undefined) item.textContent = content;
  return item;
}

function drawRows() {
  const body = find('#catalog-rows'); body.replaceChildren();
  for (const product of models) {
    product.variants.forEach((variant, index) => {
      const row = body.insertRow();
      if (!index) {
        const name = node('th', product.name); name.scope = 'rowgroup'; name.rowSpan = product.variants.length;
        name.append(node('small', `${product.shape} · ${product.material}`)); row.append(name);
        const price = row.insertCell(); price.textContent = money(product.price); price.rowSpan = product.variants.length;
      }
      for (const value of [variant.color, variant.stock, variant.held]) row.insertCell().textContent = value;
      if (!index) {
        const state = row.insertCell(); state.textContent = product.active ? 'Aktif' : 'Nonaktif'; state.rowSpan = product.variants.length;
        const commands = row.insertCell(); commands.rowSpan = product.variants.length;
        const button = node('button'); button.type = 'button'; button.title = `Edit ${product.name}`; button.setAttribute('aria-label', button.title);
        const icon = node('i'); icon.dataset.icon = 'pencil'; button.append(icon);
        button.addEventListener('click', () => openEditor(product)); commands.append(button);
      }
    });
  }
}

async function loadCatalog(message = '') {
  const data = await api(); options = data.options; models = data.products;
  drawRows(); find('#catalog-notice').textContent = message || `${models.length} produk`;
  find('#add-product').disabled = false;
}

function refresh() { return loadCatalog().catch(() => { find('#catalog-notice').textContent = 'Katalog belum dapat dimuat. Coba perbarui.'; }); }

function tabs() {
  const catalog = location.hash === '#katalog';
  find('#orders-panel').hidden = catalog; find('#catalog-panel').hidden = !catalog;
  for (const [selector, active] of [['#orders-tab', !catalog], ['#catalog-tab', catalog]]) {
    if (active) find(selector).setAttribute('aria-current', 'page'); else find(selector).removeAttribute('aria-current');
  }
  if (catalog) refresh();
}

function checkbox(name, value, checked) {
  const input = node('input'); input.type = 'checkbox'; input.name = name; input.value = value; input.checked = checked;
  const label = node('label'); label.append(input, ` ${value}`); return label;
}

function openEditor(product = null) {
  editing = product;
  form.reset(); notice.textContent = ''; find('#reload-editor').hidden = true;
  find('#editor-title').textContent = product ? 'Edit produk' : 'Tambah produk';
  form.elements.shape.replaceChildren(...options.shape.map(value => new Option(value, value)));
  for (const field of ['name','price','material','description']) form.elements[field].value = product?.[field] ?? '';
  form.elements.shape.value = product?.shape ?? options.shape[0]; form.elements.active.checked = product?.active ?? true;
  for (const [target, name, choices] of [['#occasion-options','occasions',options.occasion], ['#trait-options','traits',options.trait]]) {
    find(target).replaceChildren(...choices.map(value => checkbox(name, value, product?.[name].includes(value) ?? false)));
  }
  const savedColors = product?.variants.map(variant => variant.color) ?? [];
  const orderedColors = [...new Set([...savedColors, ...options.color])];
  find('#variant-options').replaceChildren(...orderedColors.map(color => {
    const choice = options.variants.find(option => option.color === color);
    const existing = product?.variants.find(item => item.color === choice.color);
    const row = node('div'); row.className = 'variant-editor'; row.dataset.color = choice.color;
    const toggle = checkbox('colors', choice.color, Boolean(existing)); const enabled = toggle.firstChild;
    enabled.disabled = Boolean(existing);
    const amount = node('input'); amount.type = 'number'; amount.min = '0'; amount.max = '1000000'; amount.required = true; amount.value = existing?.stock ?? 0;
    const stockLabel = node('label','Tersedia'); stockLabel.append(amount); amount.setAttribute('aria-label', `Stok tersedia ${choice.color}`);
    const photo = node('select'); photo.setAttribute('aria-label', `Foto ${choice.color}`);
    photo.append(new Option('Tanpa foto',''), ...choice.photos.map(image => new Option(image.name,image.image)));
    photo.value = existing?.image || '';
    const photoLabel = node('label','Foto'); photoLabel.append(photo);
    const sync = () => { amount.disabled = photo.disabled = !enabled.checked; };
    enabled.addEventListener('change', sync); sync();
    row.append(toggle, stockLabel, node('small', `Ditahan: ${existing?.held ?? 0}`), photoLabel); return row;
  }));
  if (!modal.open) modal.showModal(); form.elements.name.focus();
}

form.addEventListener('submit', async event => {
  event.preventDefault(); if (saving) return;
  const values = new FormData(form);
  const variants = [...form.querySelectorAll('.variant-editor')].filter(row => row.querySelector('[type=checkbox]').checked).map(row => {
    const color = row.dataset.color;
    const stock = row.querySelector('[type=number]').valueAsNumber;
    const prior = editing?.variants.find(item => item.color === color);
    return { color, image: row.querySelector('select').value || null, ...(stock !== prior?.stock ? { stock, previousStock: prior?.stock } : {}) };
  });
  if (!variants.length) { notice.textContent = 'Pilih minimal satu varian warna.'; return; }
  const payload = { name: values.get('name'), shape: values.get('shape'), material: values.get('material'), description: values.get('description'),
    price: form.elements.price.valueAsNumber, active: form.elements.active.checked, occasions: values.getAll('occasions'), traits: values.getAll('traits'), variants, revision: editing?.revision };
  saving = true; find('#save-product').disabled = true; find('#close-editor').disabled = true; notice.textContent = '';
  try {
    await api(editing ? `/${editing.id}` : '', payload);
    modal.close();
    try { await loadCatalog(`Produk ${payload.name} tersimpan.`); }
    catch { find('#catalog-notice').textContent = 'Produk tersimpan. Perbarui untuk melihat daftar terbaru.'; }
  } catch (error) { notice.textContent = error.message; find('#reload-editor').hidden = error.status !== 409; }
  finally { saving = false; find('#save-product').disabled = false; find('#close-editor').disabled = false; }
});

find('#reload-editor').addEventListener('click', async () => {
  try { await loadCatalog(); openEditor(models.find(product => product.id === editing.id)); }
  catch { notice.textContent = 'Gagal memuat data terbaru.'; }
});
find('#close-editor').addEventListener('click', () => modal.close());
modal.addEventListener('cancel', event => { if (saving) event.preventDefault(); });
find('#add-product').addEventListener('click', () => openEditor());
find('#refresh-catalog').addEventListener('click', refresh);
window.addEventListener('hashchange', tabs); window.addEventListener('pageshow', tabs);