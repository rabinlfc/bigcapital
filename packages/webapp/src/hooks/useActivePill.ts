import { useEffect, useRef } from 'react';

/**
 * Keeps a highlight behind the active child of a vertical menu. The position
 * is published as `--pill-y` / `--pill-height`, and `data-pill` is set once
 * there is something to highlight; the stylesheet draws and animates it.
 */
export function useActivePill<T extends HTMLElement>(activeSelector: string) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;

    let frame = 0;

    const update = () => {
      const active = container.querySelector<HTMLElement>(activeSelector);
      if (!active) {
        container.removeAttribute('data-pill');
        return;
      }
      const top =
        active.getBoundingClientRect().top -
        container.getBoundingClientRect().top;
      container.style.setProperty('--pill-y', `${top}px`);
      container.style.setProperty('--pill-height', `${active.offsetHeight}px`);

      // The first placement jumps; later ones slide from the previous item.
      if (!container.hasAttribute('data-pill')) {
        container.setAttribute('data-pill', 'placed');
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          frame = requestAnimationFrame(() => {
            if (container.hasAttribute('data-pill')) {
              container.setAttribute('data-pill', 'ready');
            }
          });
        });
      }
    };
    update();

    const mutations = new MutationObserver((records) => {
      if (records.some((record) => record.target !== container)) update();
    });
    mutations.observe(container, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class'],
    });
    const resizes = new ResizeObserver(update);
    resizes.observe(container);

    return () => {
      mutations.disconnect();
      resizes.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [activeSelector]);

  return ref;
}
