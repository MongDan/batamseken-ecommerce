import { useEffect, useRef } from 'react';

export const DEFAULT_IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 menit (900.000 ms)
export const DEFAULT_WARNING_MS = 60 * 1000; // 1 menit sebelum logout (pop-up muncul di menit ke-14)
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
  paused?: boolean;
  timeoutMs?: number;
  warningMs?: number;
  throttleMs?: number;
  onWarning?: () => void;
  onTimeout: () => void | Promise<void>;
}

/**
 * Monitors user activity across mouse, keyboard, scroll, and touch events
 * with throttled listener handling, triggers `onWarning` before logout when
 * `warningMs` > 0, and triggers `onTimeout` after `timeoutMs` of inactivity.
 */
export function useIdleTimeout({
  enabled,
  paused = false,
  timeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
  warningMs = DEFAULT_WARNING_MS,
  throttleMs = DEFAULT_THROTTLE_MS,
  onWarning,
  onTimeout,
}: UseIdleTimeoutOptions): void {
  const onWarningRef = useRef(onWarning);
  const onTimeoutRef = useRef(onTimeout);
  onWarningRef.current = onWarning;
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    if (!enabled || paused) {
      return;
    }

    const safeThrottleMs = Math.max(1000, throttleMs);
    const hasWarningStage =
      Boolean(onWarningRef.current) && warningMs > 0 && warningMs < timeoutMs;
    const waitMs = hasWarningStage ? timeoutMs - warningMs : timeoutMs;

    let timerId: number | undefined;
    let lastResetAt = Date.now();
    let lastActivityAt = lastResetAt;
    let hasTriggered = false;

    const triggerExpiration = () => {
      if (hasTriggered) return;
      hasTriggered = true;
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
        timerId = undefined;
      }
      if (hasWarningStage && onWarningRef.current) {
        onWarningRef.current();
      } else {
        void onTimeoutRef.current();
      }
    };

    const scheduleTimer = () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      timerId = window.setTimeout(triggerExpiration, waitMs);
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
      const elapsed = Date.now() - lastActivityAt;
      if (elapsed >= timeoutMs) {
        hasTriggered = true;
        if (timerId !== undefined) {
          window.clearTimeout(timerId);
          timerId = undefined;
        }
        void onTimeoutRef.current();
      } else if (elapsed >= waitMs) {
        triggerExpiration();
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
  }, [enabled, paused, timeoutMs, warningMs, throttleMs]);
}