const motionAllowed = matchMedia('(prefers-reduced-motion: no-preference)');

function cardPositions(grid) {
  const origin = grid.getBoundingClientRect();
  return new Map(Array.from(grid.children, card => {
    const rect = card.getBoundingClientRect();
    return [card.dataset.productId, { left: rect.left - origin.left, top: rect.top - origin.top }];
  }));
}

export function replaceCards(grid, cards, animate) {
  const before = animate && motionAllowed.matches ? cardPositions(grid) : null;
  grid.replaceChildren(...cards);
  if (!before) return;
  const after = cardPositions(grid);
  for (const card of cards) {
    const id = card.dataset.productId;
    const previous = before.get(id);
    if (previous) {
      const left = previous.left - after.get(id).left;
      const top = previous.top - after.get(id).top;
      if (Math.abs(left) < 1 && Math.abs(top) < 1) continue;
      card.style.setProperty('--from-x', `${left}px`);
      card.style.setProperty('--from-y', `${top}px`);
      card.classList.add('card-reflow');
    } else {
      card.classList.add('card-enter');
    }
  }
}

export function enableBannerDepth(hero) {
  let frame = 0;
  function reset() {
    cancelAnimationFrame(frame);
    hero.style.removeProperty('--depth-x');
    hero.style.removeProperty('--depth-y');
  }
  function move(event) {
    if (!motionAllowed.matches || !event.isPrimary) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const bounds = hero.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const offset = (position, size) => Math.max(-1, Math.min(1, 2 * position / size - 1));
      hero.style.setProperty('--depth-x', `${14 * offset(event.clientX - bounds.left, bounds.width)}px`);
      hero.style.setProperty('--depth-y', `${7 * offset(event.clientY - bounds.top, bounds.height)}px`);
    });
  }
  hero.addEventListener('pointermove', move, { passive: true });
  hero.addEventListener('pointerdown', move, { passive: true });
  hero.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') reset(); });
  hero.addEventListener('pointerleave', reset);
  hero.addEventListener('pointercancel', reset);
  motionAllowed.addEventListener('change', reset);
  window.addEventListener('blur', reset);
  window.addEventListener('hashchange', reset);
}