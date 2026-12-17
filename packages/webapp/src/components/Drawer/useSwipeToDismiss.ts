import { useEffect, useRef } from 'react';
import {
  animateSpring,
  projectMomentum,
  rubberband,
  SpringHandle,
} from '@/utils/spring';

const DRAG_THRESHOLD = 10; // px of hysteresis before committing to a drag.
const VELOCITY_WINDOW = 100; // ms of pointer history used for release velocity.
const INTERACTIVE =
  'button, a, input, select, textarea, label, [role="button"], [contenteditable]';

const prefersReducedMotion = () =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Lets a right-hand drawer be dragged closed by its header.
 *
 * The drawer tracks the pointer 1:1 (respecting where it was grabbed), resists
 * past its open position, and on release projects the gesture's momentum: if
 * it would come to rest past half its width it closes, otherwise it springs
 * back. The release velocity is handed to the spring so there is no seam, and
 * grabbing the drawer mid-animation picks it up from where it is on screen.
 *
 * Returns a ref for any element rendered inside the drawer.
 */
export function useSwipeToDismiss<T extends HTMLElement>(
  onDismiss: () => void,
  enabled = true,
) {
  const anchorRef = useRef<T>(null);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    const drawer = anchorRef.current?.closest<HTMLElement>(
      '.bp6-drawer.bp6-position-right',
    );
    if (!enabled || !drawer) return;

    const backdrop = drawer
      .closest('.bp6-overlay')
      ?.querySelector<HTMLElement>('.bp6-overlay-backdrop');

    let x = 0; // presentation value: what's on screen right now.
    let spring: SpringHandle | null = null;
    let gesture: {
      pointerId: number;
      startX: number;
      startY: number;
      baseX: number;
      dragging: boolean;
      history: Array<{ x: number; t: number }>;
    } | null = null;

    const render = (value: number) => {
      x = value;
      const width = drawer.offsetWidth || 1;
      drawer.style.transform = value ? `translateX(${value}px)` : '';
      if (backdrop) {
        const progress = Math.min(Math.max(value / width, 0), 1);
        backdrop.style.opacity = progress ? String(1 - progress) : '';
      }
    };

    const reset = () => {
      drawer.style.transition = '';
      drawer.removeAttribute('data-swipe-dragging');
      if (x === 0) render(0);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || !event.isPrimary) return;
      const target = event.target as Element;
      if (!target.closest('.bp6-drawer-header') || target.closest(INTERACTIVE))
        return;

      // Interrupt: pick the drawer up from its live position.
      if (spring) {
        x = spring.stop().value;
        spring = null;
      }
      gesture = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        baseX: x,
        dragging: x !== 0,
        history: [{ x: event.clientX, t: event.timeStamp }],
      };
      if (gesture.dragging) beginDrag(event.pointerId);
    };

    const beginDrag = (pointerId: number) => {
      drawer.setPointerCapture(pointerId);
      drawer.style.transition = 'none';
      drawer.setAttribute('data-swipe-dragging', '');
    };

    const onPointerMove = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;

      if (!gesture.dragging) {
        if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        // Vertical intent: let the page have it.
        if (Math.abs(dy) > Math.abs(dx)) {
          gesture = null;
          return;
        }
        gesture.dragging = true;
        // Start tracking from here so the drawer doesn't jump by the threshold.
        gesture.startX = event.clientX;
        beginDrag(event.pointerId);
      }
      const raw = gesture.baseX + (event.clientX - gesture.startX);
      const width = drawer.offsetWidth;
      render(raw < 0 ? rubberband(raw, width) : raw);

      gesture.history.push({ x: event.clientX, t: event.timeStamp });
      while (
        gesture.history.length > 2 &&
        event.timeStamp - gesture.history[0].t > VELOCITY_WINDOW
      ) {
        gesture.history.shift();
      }
    };

    const releaseVelocity = (history: Array<{ x: number; t: number }>) => {
      const first = history[0];
      const last = history[history.length - 1];
      const dt = (last.t - first.t) / 1000;
      return dt > 0 ? (last.x - first.x) / dt : 0;
    };

    const onPointerUp = (event: PointerEvent) => {
      if (!gesture || event.pointerId !== gesture.pointerId) return;
      const { dragging, history } = gesture;
      gesture = null;
      if (!dragging) return;

      if (drawer.hasPointerCapture(event.pointerId)) {
        drawer.releasePointerCapture(event.pointerId);
      }
      const width = drawer.offsetWidth;
      const velocity =
        event.type === 'pointercancel' ? 0 : releaseVelocity(history);
      const dismiss = x + projectMomentum(velocity) > width / 2;
      const target = dismiss ? width : 0;

      const finish = () => {
        spring = null;
        if (dismiss) {
          drawer.removeAttribute('data-swipe-dragging');
          onDismissRef.current();
        } else {
          reset();
        }
      };
      if (prefersReducedMotion()) {
        render(target);
        finish();
        return;
      }
      // Closing continues the throw without bounce; snapping back carried
      // momentum, so it may settle with a slight overshoot.
      spring = animateSpring(x, target, {
        velocity,
        damping: dismiss ? 1 : 0.8,
        response: 0.3,
        onUpdate: (value) => render(value),
        onComplete: finish,
      });
    };

    drawer.addEventListener('pointerdown', onPointerDown);
    drawer.addEventListener('pointermove', onPointerMove);
    drawer.addEventListener('pointerup', onPointerUp);
    drawer.addEventListener('pointercancel', onPointerUp);

    return () => {
      spring?.stop();
      drawer.style.transform = '';
      drawer.style.transition = '';
      drawer.removeAttribute('data-swipe-dragging');
      if (backdrop) backdrop.style.opacity = '';
      drawer.removeEventListener('pointerdown', onPointerDown);
      drawer.removeEventListener('pointermove', onPointerMove);
      drawer.removeEventListener('pointerup', onPointerUp);
      drawer.removeEventListener('pointercancel', onPointerUp);
    };
  }, [enabled]);

  return anchorRef;
}
