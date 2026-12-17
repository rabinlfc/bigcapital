import { useEffect, useRef } from 'react';

/**
 * Marks a sticky bar with `data-scrolled` while the page content directly
 * beneath it is scrolled, so the bar can show its separator only when content
 * actually passes under it (a scroll edge, not a permanent hard divider).
 *
 * Only scrollers whose top edge sits at the bar's bottom edge count: tables and
 * panels nested further down the page keep their own scrolling to themselves.
 */
export function useScrollEdge<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const bar = ref.current;
    if (!bar) return;

    let frame = 0;
    let scroller: Element | null = null;

    const update = () => {
      frame = 0;
      const scrolled = !!scroller && scroller.scrollTop > 0;
      bar.toggleAttribute('data-scrolled', scrolled);
    };

    const handleScroll = (event: Event) => {
      const target =
        event.target === document
          ? document.scrollingElement
          : (event.target as Element);
      if (!(target instanceof Element) || bar.contains(target)) return;

      // Page-level scroller: starts right below the bar (within a pixel).
      const barBottom = bar.getBoundingClientRect().bottom;
      const top =
        target === document.scrollingElement
          ? 0
          : target.getBoundingClientRect().top;
      if (Math.abs(top - barBottom) > 1 && target !== document.scrollingElement)
        return;

      scroller = target;
      if (!frame) frame = requestAnimationFrame(update);
    };

    document.addEventListener('scroll', handleScroll, {
      capture: true,
      passive: true,
    });
    return () => {
      document.removeEventListener('scroll', handleScroll, { capture: true });
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return ref;
}
