const PRESS_ANIMATION_MS = 260;
const REPLAY_DELAY_MS = 250;

const BUTTON_TARGET_SELECTOR = [
  'button:not(:disabled):not([data-custom-press="true"]):not([role="option"])',
  'a:not(.skip-link):not([data-custom-press="true"])[class*="rounded-"]',
].join(', ');

function isImmediateControl(el: HTMLElement): boolean {
  return Boolean(
    el.classList.contains('ios-picker-trigger') ||
      el.hasAttribute('aria-haspopup') ||
      el.getAttribute('role') === 'tab' ||
      el.getAttribute('role') === 'radio' ||
      el.getAttribute('role') === 'option',
  );
}

function hasButtonSurface(el: HTMLElement): boolean {
  const styles = window.getComputedStyle(el);
  const hasBg =
    styles.backgroundColor !== 'rgba(0, 0, 0, 0)' && styles.backgroundColor !== 'transparent';
  const hasBorder = parseFloat(styles.borderTopWidth) > 0;
  return hasBg || hasBorder;
}

function playPressAnimation(el: HTMLElement): void {
  const animClass = hasButtonSurface(el) ? 'site-btn-pressing' : 'site-btn-pressing-text';
  el.classList.remove('site-btn-pressing', 'site-btn-pressing-text');
  // Force reflow so rapid consecutive clicks restart the animation cleanly
  void el.offsetWidth;
  el.classList.add(animClass);

  const cleanup = () => {
    el.classList.remove(animClass);
    delete el.dataset.sitePressing;
  };

  window.setTimeout(cleanup, PRESS_ANIMATION_MS + 30);
}

export function installGlobalButtonPressEffect(): () => void {
  const replayingElements = new WeakSet<HTMLElement>();

  const handleClickCapture = (event: MouseEvent) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const rawTarget = event.target;
    if (!(rawTarget instanceof Element)) return;

    const target = rawTarget.closest<HTMLElement>(BUTTON_TARGET_SELECTOR);
    if (!target) return;

    if (replayingElements.has(target)) {
      replayingElements.delete(target);
      return;
    }

    if (!event.isTrusted) return;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    // Immediate controls (dropdown triggers, tabs, segmented radios) animate without delaying click
    if (isImmediateControl(target)) {
      playPressAnimation(target);
      return;
    }

    // Ignore duplicate taps while the press-and-rebound animation is running
    if (target.dataset.sitePressing === '1') {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();

    target.dataset.sitePressing = '1';
    playPressAnimation(target);

    window.setTimeout(() => {
      if (!target.isConnected) return;
      if (target instanceof HTMLButtonElement && target.disabled) return;
      replayingElements.add(target);
      target.click();
    }, REPLAY_DELAY_MS);
  };

  document.addEventListener('click', handleClickCapture, true);
  return () => {
    document.removeEventListener('click', handleClickCapture, true);
  };
}
