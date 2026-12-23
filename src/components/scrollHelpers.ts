/**
 * Reliably scrolls the viewport back to a step/recitation anchor (or top of page)
 * across desktop and mobile browsers (Chrome, Firefox, Safari, iOS PWA).
 *
 * Handles:
 * - Blurring focused bottom Next/Prev buttons so focus retention doesn't snap back down
 * - Temporarily bypassing CSS `scroll-behavior: smooth` for an immediate jump
 * - Setting both `window.scrollTo` and `scrollingElement`/`documentElement`/`body` scrollTop
 * - Re-applying after animation frames in case dynamic content reflow shifts scroll position
 */
export function scrollToStepTop(targetEl?: HTMLElement | null): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (
    document.activeElement instanceof HTMLElement &&
    document.activeElement !== document.body
  ) {
    document.activeElement.blur();
  }

  const applyScroll = () => {
    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';

    let targetY = 0;
    if (targetEl && typeof targetEl.getBoundingClientRect === 'function') {
      const headerEl = document.querySelector('header');
      const headerBottom = headerEl ? headerEl.getBoundingClientRect().bottom : 0;
      const rect = targetEl.getBoundingClientRect();
      const currentY =
        window.scrollY ||
        window.pageYOffset ||
        html.scrollTop ||
        document.body.scrollTop ||
        0;
      targetY = Math.max(0, Math.round(currentY + rect.top - headerBottom - 12));
    }

    if (typeof window.scrollTo === 'function') {
      try {
        window.scrollTo({ top: targetY, left: 0, behavior: 'instant' });
      } catch {
        window.scrollTo(0, targetY);
      }
    }

    if (document.scrollingElement) {
      document.scrollingElement.scrollTop = targetY;
    }
    html.scrollTop = targetY;
    if (document.body) {
      document.body.scrollTop = targetY;
    }

    html.style.scrollBehavior = prevBehavior;
  };

  applyScroll();
  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => {
      applyScroll();
      window.requestAnimationFrame(applyScroll);
    });
  }
}
