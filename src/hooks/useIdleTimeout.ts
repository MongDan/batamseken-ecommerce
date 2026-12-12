import { useEffect, useRef } from 'react';

const DEFAULT_IDLE_TIMEOUT_MS = 15 * 1000;
const DEFAULT_THROTTLE_MS = 1000;

const ACTIVITY_EVENTS: ReadonlyArray<keyof WindowEventMap> = [
  'mousemove',
  'mousedown',
  'keydown',
  'scroll',
  'touchstart',
];

export interface UseIdleTimeoutOptions {
  enabled: boolean;
  timeoutMs?: number;
  throttleMs?: number;
  onTimeout: () => void | Promise<void>;
}


export function useIdleTimeout({
  enabled,
  timeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
  throttleMs = DEFAULT_THROTTLE_MS,
  onTimeout,
}: UseIdleTimeoutOptions): void {
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const safeThrottleMs = Math.max(1000, throttleMs);
    let timerId: number | undefined;
    let lastResetAt = Date.now();
    let lastActivityAt = lastResetAt;
    let hasTriggered = false;

    const triggerTimeout = () => {
      if (hasTriggered) return;
      hasTriggered = true;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        timerId = undefined;
      }
      void onTimeoutRef.current();
    };

    const scheduleTimer = () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      timerId = window.setTimeout(triggerTimeout, timeoutMs);
    };

    const handleActivity = () => {
      if (hasTriggered) return;
      const now = Date.now();
      if (now - lastResetAt < safeThrottleMs) {
        return;
      }
      lastResetAt = now;
      lastActivityAt = now;
      scheduleTimer();
    };

    const handleVisibilityChange = () => {
      if (hasTriggered || document.visibilityState !== 'visible') {
        return;
      }
      if (Date.now() - lastActivityAt >= timeoutMs) {
        triggerTimeout();
      }
    };

    scheduleTimer();

    for (const eventName of ACTIVITY_EVENTS) {
      window.addEventListener(eventName, handleActivity, {
        passive: true,
        capture: true,
      });
    }
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      for (const eventName of ACTIVITY_EVENTS) {
        window.removeEventListener(eventName, handleActivity, {
          capture: true,
        });
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled, timeoutMs, throttleMs]);
}
