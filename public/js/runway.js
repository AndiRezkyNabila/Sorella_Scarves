const section = document.querySelector('#runway');
const track = section.querySelector('.swiper');
const wrapper = track.querySelector('.swiper-wrapper');
const controls = section.querySelector('.runway-controls');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const cutouts = new Map(['voal-hitam', 'pashmina-sage', 'voal-premium-sage'].map(name => [
  `/images/${name}.jpg`, `/images/${name}-cutout.png`
]));
const number = value => String(value).padStart(2, '0');
let slider;

function step(direction) {
  if (!slider || slider.slides.length < 2) return;
  const count = slider.slides.length;
  slider.slideTo((slider.activeIndex + direction + count) % count);
}

for (const button of controls.querySelectorAll('button')) button.addEventListener('click', () => step(Number(button.dataset.step)));
section.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault(); step(event.key === 'ArrowLeft' ? -1 : 1);
});
reducedMotion.addEventListener('change', () => {
  if (slider) slider.params.speed = reducedMotion.matches ? 0 : 550;
});

function makeSlide({ product, variant }, index, total) {
  const slide = document.querySelector('#runway-slide').content.firstElementChild.cloneNode(true);
  slide.setAttribute('aria-label', `${index + 1} dari ${total}: ${product.name}`);
  slide.querySelector('.runway-number').textContent = number(index + 1);
  slide.querySelector('strong').textContent = product.name;
  slide.querySelector('.runway-label span').style.backgroundColor = variant.hex;
  const image = slide.querySelector('img');
  image.alt = `${product.name} warna ${variant.color}`;
  image.src = cutouts.get(variant.image) ?? variant.image;
  if (cutouts.has(variant.image)) image.addEventListener('error', () => { image.src = variant.image; }, { once: true });
  return slide;
}

export function hideRunway() {
  slider?.destroy(true, true); slider = undefined;
  section.hidden = true; wrapper.replaceChildren();
}

export async function showRunway(products, signal, formatPrice) {
  const items = products.map(product => ({ product, variant: product.variants.find(item => item.stock > 0 && item.image) })).filter(item => item.variant);
  if (!items.length) return;
  try {
    const [{ default: Swiper }, { default: EffectCoverflow }] = await Promise.all([
      import('/vendor/swiper/swiper.mjs'), import('/vendor/swiper/modules/effect-coverflow.mjs')
    ]);
    if (signal.aborted) return;
    wrapper.replaceChildren(...items.map((item, index) => makeSlide(item, index, items.length)));
    controls.hidden = items.length < 2;
    section.hidden = false;
    const caption = instance => {
      const { product, variant } = items[instance.activeIndex];
      section.querySelector('[data-count]').textContent = `${number(instance.activeIndex + 1)} / ${number(items.length)}`;
      section.querySelector('[data-name]').textContent = product.name;
      section.querySelector('[data-variant]').textContent = `${product.shape} · ${variant.color}`;
      section.querySelector('[data-price]').textContent = formatPrice(product.price);
    };
    slider = new Swiper(track, {
      modules: [EffectCoverflow], effect: 'coverflow', centeredSlides: true, slidesPerView: 'auto',
      grabCursor: items.length > 1, allowTouchMove: items.length > 1, slideToClickedSlide: true,
      spaceBetween: 10, initialSlide: items.length >= 3 ? 1 : 0, speed: reducedMotion.matches ? 0 : 550,
      coverflowEffect: { rotate: 43, stretch: 0, depth: 145, scale: 0.88, modifier: 1, slideShadows: false },
      on: { init: caption, slideChange: caption }
    });
  } catch (error) {
    if (!signal.aborted) { hideRunway(); console.warn('Runway tidak dapat ditampilkan.', error); }
  }
}