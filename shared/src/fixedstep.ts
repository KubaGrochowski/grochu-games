/** Fizyka minigier liczy się zawsze tyloma krokami na sekundę — niezależnie od odświeżania ekranu. */
export const STEPS_PER_SEC = 120;

const PI = 3.141592653589793;

/**
 * Sinus z samych działań podstawowych. `Math.sin` może się różnić na ostatnim miejscu
 * między przeglądarkami (Safari / Chrome), a różnice w niestabilnej fizyce rosną.
 */
export function dsin(x: number): number {
  x -= 2 * PI * Math.floor(x / (2 * PI) + 0.5);
  if (x > PI / 2) x = PI - x;
  else if (x < -PI / 2) x = -PI - x;
  const y = x * x;
  return x * (1 - (y / 6) * (1 - (y / 20) * (1 - (y / 42) * (1 - (y / 72) * (1 - y / 110)))));
}
