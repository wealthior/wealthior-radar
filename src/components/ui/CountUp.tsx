import { useLayoutEffect, useState } from 'react';

const DURATION = 900;

interface CountUpProps {
  value: number;
  format: (value: number) => string;
}

/**
 * Counts from zero to the value when it appears or changes. People who ask
 * for reduced motion get the value at once.
 */
export function CountUp({ value, format }: CountUpProps) {
  const [shown, setShown] = useState(value);

  useLayoutEffect(() => {
    const still =
      typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) return setShown(value);

    // Whole numbers stay whole on the way, percentages keep their decimal.
    const precision = Number.isInteger(value) ? 1 : 10;
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      // The first frame can carry a timestamp from just before the effect ran.
      const progress = Math.min(1, Math.max(0, (now - start) / DURATION));
      const eased = 1 - (1 - progress) ** 3;
      setShown(progress === 1 ? value : Math.round(value * eased * precision) / precision);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    setShown(0);
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <>{format(shown)}</>;
}
