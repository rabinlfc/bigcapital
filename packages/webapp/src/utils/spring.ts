/**
 * Minimal interruptible spring, parameterised the way Apple's UIKit springs
 * are: a damping ratio (1 = critically damped, < 1 overshoots) and a response
 * (seconds to reach the target; not a fixed duration).
 *
 * The spring always starts from the given current value and velocity, so it
 * can be stopped mid-flight and re-targeted without a jump or a velocity
 * discontinuity.
 */
export interface SpringOptions {
  /** Damping ratio. 1 = no overshoot. Default 1. */
  damping?: number;
  /** Response in seconds. Lower = snappier. Default 0.35. */
  response?: number;
  /** Initial velocity in units per second (e.g. the pointer's release velocity). */
  velocity?: number;
  onUpdate: (value: number, velocity: number) => void;
  onComplete?: () => void;
}

export interface SpringHandle {
  /** Stops the spring, returning its live (presentation) value and velocity. */
  stop: () => { value: number; velocity: number };
}

const REST_DISTANCE = 0.5;
const REST_VELOCITY = 5;
const MAX_STEP = 1 / 120;

export function animateSpring(
  from: number,
  to: number,
  {
    damping = 1,
    response = 0.35,
    velocity = 0,
    onUpdate,
    onComplete,
  }: SpringOptions,
): SpringHandle {
  // Unit mass: stiffness and damping coefficient from ratio + response.
  const stiffness = Math.pow((2 * Math.PI) / response, 2);
  const friction = (4 * Math.PI * damping) / response;

  let value = from;
  let v = velocity;
  let last = performance.now();
  let frame = requestAnimationFrame(tick);
  let stopped = false;

  function tick(now: number) {
    let dt = Math.min((now - last) / 1000, 0.064);
    last = now;

    // Semi-implicit Euler in small sub-steps for stability.
    while (dt > 0) {
      const step = Math.min(dt, MAX_STEP);
      const force = -stiffness * (value - to) - friction * v;
      v += force * step;
      value += v * step;
      dt -= step;
    }
    if (Math.abs(value - to) < REST_DISTANCE && Math.abs(v) < REST_VELOCITY) {
      onUpdate(to, 0);
      onComplete?.();
      return;
    }
    onUpdate(value, v);
    if (!stopped) frame = requestAnimationFrame(tick);
  }

  return {
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
      return { value, velocity: v };
    },
  };
}

/**
 * Distance a gesture would travel if it decelerated like a scroll view
 * (Apple's projection from "Designing Fluid Interfaces").
 * @param velocity - units per second.
 * @param decelerationRate - 0.998 normal, 0.99 fast.
 */
export function projectMomentum(velocity: number, decelerationRate = 0.998) {
  return ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

/**
 * Progressive resistance past a boundary: the further past, the less it follows.
 */
export function rubberband(
  overshoot: number,
  dimension: number,
  constant = 0.55,
) {
  return (
    (overshoot * dimension * constant) /
    (dimension + constant * Math.abs(overshoot))
  );
}
