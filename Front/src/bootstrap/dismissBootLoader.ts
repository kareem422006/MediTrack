declare global {
  interface Window {
    __BOOT_WATCHDOG__?: number;
  }
}

/**
 * Clears the pre-hydration watchdog, fades out `#app-boot-loader`,
 * and detaches both the loader node and its inline `<style>` tag.
 */
export function dismissBootLoader(): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  if (window.__BOOT_WATCHDOG__ !== undefined) {
    window.clearTimeout(window.__BOOT_WATCHDOG__);
    window.__BOOT_WATCHDOG__ = undefined;
  }

  const loader = document.getElementById('app-boot-loader');
  if (!loader) {
    return;
  }

  const cleanup = () => {
    loader.remove();
    document.getElementById('boot-loader-style')?.remove();
  };

  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      loader.setAttribute('aria-busy', 'false');
      loader.setAttribute('data-state', 'exiting');

      if (prefersReducedMotion) {
        cleanup();
        return;
      }

      let finished = false;
      const done = () => {
        if (finished) return;
        finished = true;
        cleanup();
      };

      loader.addEventListener('transitionend', done, { once: true });
      window.setTimeout(done, 320);
    });
  });
}
