/* Optional presentation effects. The bookshelf remains usable without this file. */
(() => {
  'use strict';

  const root = document.documentElement;
  const requestFrame = typeof window.requestAnimationFrame === 'function'
    ? callback => window.requestAnimationFrame(callback)
    : callback => window.setTimeout(callback, 16);
  const cancelFrame = typeof window.cancelAnimationFrame === 'function'
    ? frame => window.cancelAnimationFrame(frame)
    : frame => window.clearTimeout(frame);
  const preference = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  const finePointer = typeof window.matchMedia === 'function'
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : null;
  const activeAnimations = new Set();
  const scopedAnimations = new WeakMap();
  const elementAnimations = new WeakMap();
  const galleryFrames = new WeakMap();
  const observedDialogs = new WeakSet();
  const maximumCards = 24;
  const easing = 'cubic-bezier(.2,.75,.2,1)';
  let revealObserver = null;
  let scrollFrame = null;
  let pointerFrame = null;
  let pointerPosition = null;
  let heroShowcase = null;

  const reduced = () => Boolean(preference?.matches);
  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
  const canAnimate = element => !reduced() && typeof element?.animate === 'function';

  function cancelScope(scope) {
    const animations = scopedAnimations.get(scope);
    if (!animations) return;
    for (const animation of [...animations]) animation.cancel();
  }

  function animate(element, keyframes, options, scope = element) {
    if (!canAnimate(element)) return;
    elementAnimations.get(element)?.cancel();
    let animation;
    try {
      animation = element.animate(keyframes, { easing, ...options });
    } catch (_) {
      return;
    }
    activeAnimations.add(animation);
    let animations = scopedAnimations.get(scope);
    if (!animations) {
      animations = new Set();
      scopedAnimations.set(scope, animations);
    }
    animations.add(animation);
    elementAnimations.set(element, animation);
    const release = () => {
      activeAnimations.delete(animation);
      animations.delete(animation);
      if (elementAnimations.get(element) === animation) elementAnimations.delete(element);
    };
    animation.onfinish = release;
    animation.oncancel = release;
  }

  function visible(rect) {
    const height = window.innerHeight || root.clientHeight;
    const width = window.innerWidth || root.clientWidth;
    return rect.width > 0 && rect.height > 0 && rect.bottom > -80
      && rect.top < height + 80 && rect.right > 0 && rect.left < width;
  }

  function cards(shelf) {
    if (!shelf?.children) return [];
    return [...shelf.children].map(element => ({
      element,
      id: element.querySelector?.('[data-item-id]')?.dataset.itemId,
    })).filter(card => card.id);
  }

  function capture(shelf) {
    if (reduced() || !shelf?.getBoundingClientRect) return null;
    const snapshot = new Map();
    for (const card of cards(shelf)) {
      const rect = card.element.getBoundingClientRect();
      if (!visible(rect)) continue;
      snapshot.set(card.id, { left: rect.left, top: rect.top, width: rect.width, height: rect.height });
      if (snapshot.size >= maximumCards) break;
    }
    return snapshot;
  }

  function play(shelf, snapshot) {
    if (!shelf?.getBoundingClientRect) return;
    const scheduled = galleryFrames.get(shelf);
    if (scheduled !== undefined) cancelFrame(scheduled);
    galleryFrames.delete(shelf);
    cancelScope(shelf);
    if (reduced()) return;
    const frame = requestFrame(() => {
      galleryFrames.delete(shelf);
      if (reduced() || !shelf.isConnected) return;
      const visibleCards = [];
      for (const card of cards(shelf)) {
        const rect = card.element.getBoundingClientRect();
        if (!visible(rect)) continue;
        visibleCards.push({ ...card, rect });
        if (visibleCards.length >= maximumCards) break;
      }
      let enteringIndex = 0;
      for (const { element, id, rect } of visibleCards) {
        const previous = snapshot?.get?.(id);
        if (previous && previous.width > 0 && previous.height > 0) {
          const x = previous.left - rect.left;
          const y = previous.top - rect.top;
          const scaleX = clamp(previous.width / rect.width, .4, 2.5);
          const scaleY = clamp(previous.height / rect.height, .4, 2.5);
          if (Math.abs(x) < 1 && Math.abs(y) < 1
            && Math.abs(scaleX - 1) < .01 && Math.abs(scaleY - 1) < .01) continue;
          animate(element, [
            { transform: `translate3d(${x}px, ${y}px, 0) scale(${scaleX}, ${scaleY})`, transformOrigin: '0 0' },
            { transform: 'none', transformOrigin: '0 0' },
          ], { duration: 360 }, shelf);
        } else {
          const delay = Math.min(enteringIndex++ * 20, 140);
          animate(element, [
            { opacity: 0, transform: 'translate3d(0, 18px, 0) scale(.985)' },
            { opacity: 1, transform: 'none' },
          ], { duration: 340, delay, fill: 'backwards' }, shelf);
        }
      }
    });
    galleryFrames.set(shelf, frame);
  }

  function open(dialog, detailArt, originRect) {
    if (!dialog?.open || reduced()) return;
    cancelScope(dialog);
    if (!observedDialogs.has(dialog)) {
      dialog.addEventListener('close', () => {
        cancelScope(dialog);
        elementAnimations.get(detailArt)?.cancel();
      });
      observedDialogs.add(dialog);
    }
    const content = dialog.querySelector('.detail-content') || dialog;
    animate(content, [
      { opacity: 0, transform: 'translate3d(0, 14px, 0) scale(.985)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 320 }, dialog);
    if (!detailArt?.getBoundingClientRect || !originRect) return;
    const target = detailArt.getBoundingClientRect();
    if (!(originRect.width > 0 && originRect.height > 0 && target.width > 0 && target.height > 0)) return;
    const width = window.innerWidth || root.clientWidth;
    const height = window.innerHeight || root.clientHeight;
    const x = clamp(originRect.left - target.left, -width, width);
    const y = clamp(originRect.top - target.top, -height, height);
    const scaleX = clamp(originRect.width / target.width, .1, 1.3);
    const scaleY = clamp(originRect.height / target.height, .1, 1.3);
    animate(detailArt, [
      { opacity: .25, transform: `translate3d(${x}px, ${y}px, 0) scale(${scaleX}, ${scaleY})`, transformOrigin: '0 0' },
      { opacity: 1, transform: 'none', transformOrigin: '0 0' },
    ], { duration: 380 }, dialog);
  }

  function detail(detailArt) {
    animate(detailArt, [
      { opacity: .3, transform: 'translate3d(9px, 0, 0)' },
      { opacity: 1, transform: 'none' },
    ], { duration: 240 });
  }

  window.ShelfMotion = Object.freeze({ capture, play, open, detail });

  function resetPointer() {
    pointerPosition = null;
    if (pointerFrame !== null) cancelFrame(pointerFrame);
    pointerFrame = null;
    heroShowcase?.style.setProperty('--pointer-x', '0');
    heroShowcase?.style.setProperty('--pointer-y', '0');
  }

  function revealAll() {
    revealObserver?.disconnect();
    revealObserver = null;
    for (const element of document.querySelectorAll('[data-reveal]')) element.classList.add('is-visible');
  }

  function preferenceChanged() {
    if (!reduced()) return;
    for (const animation of [...activeAnimations]) animation.cancel();
    resetPointer();
    revealAll();
  }
  if (typeof preference?.addEventListener === 'function') preference.addEventListener('change', preferenceChanged);
  else if (typeof preference?.addListener === 'function') preference.addListener(preferenceChanged);
  if (typeof finePointer?.addEventListener === 'function') finePointer.addEventListener('change', resetPointer);

  function initialize() {
    heroShowcase = document.querySelector('.hero-showcase');
    const hero = heroShowcase?.closest('section') || document.querySelector('.intro');
    const data = window.SHELF_DATA;
    const covers = window.SHELF_COVERS || {};
    const items = Array.isArray(data?.items) ? data.items : [];
    const covered = items.filter(item => typeof covers[item.title]?.url === 'string' && covers[item.title].url.trim()).length;
    for (const element of document.querySelectorAll('[data-hero-total]')) element.textContent = items.length.toLocaleString('ko-KR');
    for (const element of document.querySelectorAll('[data-hero-covered]')) element.textContent = covered.toLocaleString('ko-KR');

    const updateScroll = () => {
      scrollFrame = null;
      const position = Math.max(0, window.scrollY || window.pageYOffset || 0);
      const distance = Math.max(240, (hero?.offsetHeight || 600) * .85);
      root.style.setProperty('--hero-progress', clamp(position / distance, 0, 1).toFixed(3));
      document.body?.classList.toggle('is-scrolled', position > 20);
    };
    const queueScroll = () => {
      if (scrollFrame === null) scrollFrame = requestFrame(updateScroll);
    };
    window.addEventListener('scroll', queueScroll, { passive: true });
    window.addEventListener('resize', queueScroll, { passive: true });
    updateScroll();

    if (heroShowcase) {
      resetPointer();
      heroShowcase.addEventListener('pointermove', event => {
        if (reduced() || !finePointer?.matches || event.pointerType === 'touch') return;
        pointerPosition = { x: event.clientX, y: event.clientY };
        if (pointerFrame !== null) return;
        pointerFrame = requestFrame(() => {
          pointerFrame = null;
          if (!pointerPosition || reduced() || !finePointer?.matches) return;
          const rect = heroShowcase.getBoundingClientRect();
          if (!(rect.width > 0 && rect.height > 0)) return;
          heroShowcase.style.setProperty('--pointer-x', clamp((pointerPosition.x - rect.left) / rect.width * 2 - 1, -1, 1).toFixed(3));
          heroShowcase.style.setProperty('--pointer-y', clamp((pointerPosition.y - rect.top) / rect.height * 2 - 1, -1, 1).toFixed(3));
        });
      }, { passive: true });
      heroShowcase.addEventListener('pointerleave', resetPointer, { passive: true });
    }

    const reveals = document.querySelectorAll('[data-reveal]');
    if (reduced() || typeof window.IntersectionObserver !== 'function') {
      revealAll();
    } else if (reveals.length) {
      revealObserver = new window.IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add('is-visible');
          revealObserver?.unobserve(entry.target);
        }
      }, { threshold: .12, rootMargin: '0px 0px 32px 0px' });
      for (const element of reveals) revealObserver.observe(element);
    }
    root.classList.add('motion-ready');

    for (const button of document.querySelectorAll('[data-focus-search]')) {
      button.addEventListener('click', event => {
        const search = document.querySelector('#search');
        if (!search) return;
        event.preventDefault();
        document.querySelector('#collection')?.scrollIntoView?.({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
        try { search.focus({ preventScroll: true }); }
        catch (_) { search.focus(); }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();
