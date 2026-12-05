import { openAccount, signedIn, isBuyer } from './account.js';
import { hideRunway, showRunway } from './runway.js';
import { enableBannerDepth, replaceCards } from './storefront-motion.js';

const element = selector => document.querySelector(selector);
const rupiah = value => `Rp${new Intl.NumberFormat('id-ID').format(value)}`;
const dialog = element('#detail-dialog');
const criteriaForm = element('#criteria');
const fields = ['occasion', 'trait', 'color', 'budget'];
let activeRequest;
let lastView;

function route() {
  const [rawView, query = ''] = location.hash.slice(1).split('?');
  const view = ['katalog', 'rekomendasi'].includes(rawView) ? rawView : 'beranda';
  return { view, params: new URLSearchParams(query) };
}

function address(view, params) {
  const query = params.toString();
  return `#${view}${query ? `?${query}` : ''}`;
}

function navigate(view, params) {
  const next = address(view, params);
  if (location.hash === next) render();
  else location.hash = next;
}

function updateSelectionAction() {
  const action = element('#selection-login');
  action.hidden = !element('#detail-variants [aria-pressed=true]') || (signedIn() && !isBuyer());
  action.textContent = isBuyer() ? 'Lanjut ke checkout' : 'Masuk ke akun pembeli';
}

function variantPhoto(image, product, variant) {
  let empty = image.nextElementSibling;
  if (!empty?.classList.contains('missing-photo')) {
    empty = document.createElement('span'); empty.className = 'missing-photo'; image.after(empty);
  }
  image.hidden = !variant.image; empty.hidden = Boolean(variant.image);
  if (variant.image) { image.src = variant.image; image.alt = `${product.name} warna ${variant.color}`; }
  else { image.removeAttribute('src'); empty.textContent = `Foto ${variant.color} belum tersedia`; }
}

function detail(product, variant) {
  variantPhoto(element('#detail-photo'), product, variant);
  element('#detail-name').textContent = product.name;
  element('#detail-price').textContent = rupiah(product.price);
  element('#detail-description').textContent = product.description;
  element('#detail-shape').textContent = product.shape;
  element('#detail-traits').textContent = `${product.material} · ${product.traits.join(' · ')}`;
  const variants = element('#detail-variants');
  variants.replaceChildren();
  element('#selection').textContent = product.notice || '';
  element('#selection-login').hidden = true;
  for (const choice of product.variants) {
    const button = document.createElement('button');
    button.className = 'variant';
    button.type = 'button';
    button.disabled = choice.stock < 1;
    button.setAttribute('aria-pressed', 'false');
    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.setProperty('--swatch', choice.hex);
    button.append(swatch, `${choice.color} · ${choice.stock ? `${choice.stock} tersedia` : 'Habis'}`);
    button.addEventListener('click', () => {
      sessionStorage.setItem('sorella.variant', `${product.id}:${choice.color}`);
      for (const sibling of variants.children) sibling.setAttribute('aria-pressed', String(sibling === button));
      variantPhoto(element('#detail-photo'), product, choice);
      element('#selection').textContent = `Warna dipilih: ${choice.color}.`;
      element('#selection-login').dataset.checkout = new URLSearchParams({ productId: product.id, color: choice.color });
      updateSelectionAction();
    });
    variants.append(button);
    if (!button.disabled && sessionStorage.getItem('sorella.variant') === `${product.id}:${choice.color}`) button.click();
  }
  dialog.showModal();
}

function card(product) {
  const node = element('#card').content.firstElementChild.cloneNode(true);
  node.dataset.productId = product.id;
  const variant = product.variants.find(item => item.color === product.displayColor) ?? product.variants.find(item => item.stock > 0) ?? product.variants.find(item => item.image) ?? product.variants[0];
  const photo = node.querySelector('.photo img');
  variantPhoto(photo, product, variant);
  node.querySelector('.shape').textContent = product.shape;
  node.querySelector('.color-name').textContent = variant.stock ? variant.color : `${variant.color} · Habis`;
  node.querySelector('.color-name').style.setProperty('--swatch', variant.hex);
  node.querySelector('h3').textContent = product.name;
  node.querySelector('.price').textContent = rupiah(product.price);
  for (const [selector, text] of [['.reasons', product.reasons?.join(' · ')], ['.notice', product.notice]]) {
    const target = node.querySelector(selector);
    target.hidden = !text;
    target.textContent = text || '';
  }
  for (const button of node.querySelectorAll('button')) {
    button.setAttribute('aria-label', `Lihat detail ${product.name}`);
    button.addEventListener('click', () => detail(product, variant));
  }
  return node;
}

function message(text, linkText, href) {
  const status = element('#status');
  status.hidden = !text;
  status.replaceChildren(text);
  if (linkText) {
    const link = document.createElement('a');
    link.href = href;
    link.textContent = linkText;
    status.append(link);
  }
}

async function render() {
  const { view, params } = route();
  const home = view === 'beranda';
  const finder = view === 'rekomendasi';
  activeRequest?.abort();
  const request = new AbortController();
  activeRequest = request;
  hideRunway();
  if (dialog.open) dialog.close();
  element('#categories').open = false;
  element('#home').hidden = !home;
  element('#edits').hidden = !home;
  element('#finder').hidden = !finder;
  element('#catalog-crumb').hidden = view !== 'katalog';
  element('#see-all').hidden = !home;
  element('.tools').hidden = home;
  element('#shapes').hidden = finder;
  const title = element('#collection-title');
  title.textContent = finder ? 'Hasil rekomendasi' : home ? 'Koleksi ' : 'Katalog hijab';
  if (home) { const mark = document.createElement('em'); mark.textContent = 'Sorella'; title.append(mark); }
  document.title = `${home ? 'Beranda' : finder ? 'Rekomendasi' : 'Katalog'} | Sorella Scarves`;
  for (const item of document.querySelectorAll('[data-view]')) {
    if (item.dataset.view === view) item.setAttribute('aria-current', 'page'); else item.removeAttribute('aria-current');
  }
  for (const item of document.querySelectorAll('[data-shape]')) {
    const next = new URLSearchParams(params);
    if (item.dataset.shape) next.set('shape', item.dataset.shape); else next.delete('shape');
    item.href = address('katalog', next);
    item.setAttribute('aria-current', String(item.dataset.shape === (params.get('shape') || '')));
  }
  const keyword = params.get('q') || '';
  element('#keyword').value = keyword;
  for (const field of fields) criteriaForm.elements[field].value = params.get(field) || '';
  element('#sort').options[0].textContent = finder ? 'Paling cocok' : 'Urutan koleksi';
  element('#sort').value = params.get('sort') || 'match';
  const area = element('#products');
  const sameResultsView = !home && view === lastView;
  if (!sameResultsView) area.replaceChildren();
  area.inert = true;
  area.setAttribute('aria-busy', 'true');
  if (!area.childElementCount) { element('#count').textContent = ''; message('Memuat koleksi...'); }
  if (lastView && lastView !== view) { window.scrollTo(0, 0); element('#main').focus({ preventScroll: true }); }
  lastView = view;
  try {
    const response = await fetch(finder ? `/api/recommendations?${params}` : '/api/catalog', { signal: request.signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Koleksi tidak bisa dimuat.');
    let results = data;
    if (!finder) {
      const term = keyword.trim().toLocaleLowerCase('id');
      results = data.filter(product => (!params.get('shape') || product.shape === params.get('shape')) &&
        [product.name, product.material, product.shape, ...product.variants.map(item => item.color)].join(' ').toLocaleLowerCase('id').includes(term));
      if (params.get('sort') === 'price') results.sort((first, second) => first.price - second.price);
    }
    if (request.signal.aborted) return;
    replaceCards(area, results.map(card), sameResultsView);
    if (home) void showRunway(results, request.signal, rupiah);
    element('#count').textContent = `${results.length} produk`;
    if (results.length) message('');
    else message(finder ? 'Belum ada hijab tersedia untuk kriteria ini.' : 'Tidak ada produk yang cocok dengan pencarianmu.',
      finder ? 'Reset preferensi' : 'Lihat semua produk', finder ? '#rekomendasi' : '#katalog');
  } catch (error) {
    if (request.signal.aborted) return;
    area.replaceChildren();
    element('#count').textContent = '';
    message(error.message === 'Failed to fetch' ? 'Koneksi terputus. Koleksi belum bisa dimuat.' : error.message, finder ? 'Buka katalog' : '', '#katalog');
    const retry = document.createElement('button'); retry.textContent = 'Coba lagi'; retry.onclick = render; element('#status').append(retry);
  } finally {
    if (!request.signal.aborted) { area.inert = false; area.setAttribute('aria-busy', 'false'); }
  }
}

element('#search').addEventListener('submit', event => {
  event.preventDefault(); const params = new URLSearchParams(); const term = element('#keyword').value.trim();
  if (term) params.set('q', term); navigate('katalog', params);
});
criteriaForm.addEventListener('submit', event => {
  event.preventDefault(); const params = new URLSearchParams();
  for (const [key, value] of new FormData(criteriaForm)) if (value !== '') params.set(key, value);
  if (element('#sort').value === 'price') params.set('sort', 'price');
  navigate('rekomendasi', params);
});
element('#reset-criteria').addEventListener('click', event => { event.preventDefault(); navigate('rekomendasi', new URLSearchParams()); });
element('#sort').addEventListener('change', event => {
  const { view, params } = route(); params.set('sort', event.target.value); navigate(view, params);
});
element('#up').addEventListener('click', event => { event.preventDefault(); window.scrollTo(0, 0); element('.wordmark').focus(); });
element('.skip').addEventListener('click', event => { event.preventDefault(); element('#main').focus(); });
element('#close-detail').addEventListener('click', () => dialog.close());
element('#selection-login').addEventListener('click', event => {
  if (!signedIn()) openAccount();
  else if (isBuyer()) location.assign(`/pesanan.html?${event.currentTarget.dataset.checkout}`);
});
document.addEventListener('accountchange', updateSelectionAction);
window.addEventListener('pageshow', event => { if (event.persisted) render(); });
dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
document.addEventListener('click', event => { if (!event.target.closest('#categories')) element('#categories').open = false; });
window.addEventListener('hashchange', render);
enableBannerDepth(element('.hero'));
render();