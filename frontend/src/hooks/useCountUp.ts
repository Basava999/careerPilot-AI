import { useEffect, useState } from 'react';

export function useCountUp(target: number, durationMs = 550): number {
  const [value, setValue] = useState(target);

  useEffect(() => {
    let frameId = 0;
    const start = performance.now();
    const initial = value;
    const diff = target - initial;
    if (Math.abs(diff) < 0.01) {
      setValue(target);
      return;
    }

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Number((initial + diff * eased).toFixed(1)));
      if (t < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, durationMs]);

  return value;
}
