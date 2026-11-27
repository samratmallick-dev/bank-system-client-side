import { useCallback, useEffect, useRef, useState } from "react";
import { toClientError } from "@/lib/errors";

interface RateLimitState {
  message: string;
  hasRetryAfter: boolean;
}

/** Tracks a 429 without ever clearing the user's entered values. */
export function useRateLimit() {
  const [state, setState] = useState<RateLimitState | null>(null);
  const [active, setActive] = useState(false);
  const [remaining, setRemaining] = useState(0);
  const interval = useRef<number | undefined>(undefined);
  const timeout = useRef<number | undefined>(undefined);

  const stopTimers = useCallback(() => {
    window.clearInterval(interval.current);
    window.clearTimeout(timeout.current);
    interval.current = undefined;
    timeout.current = undefined;
  }, []);

  useEffect(() => stopTimers, [stopTimers]);

  const capture = useCallback(
    (error: unknown) => {
      const normalized = toClientError(error);
      if (!normalized.isRateLimited) return false;
      stopTimers();
      const seconds = normalized.retryAfterSeconds;
      setState({
        message: normalized.message,
        hasRetryAfter: Boolean(seconds),
      });
      setActive(true);
      setRemaining(seconds ?? 0);
      if (seconds) {
        interval.current = window.setInterval(() => {
          setRemaining((current) => Math.max(0, current - 1));
        }, 1000);
        timeout.current = window.setTimeout(() => setActive(false), seconds * 1000);
      }
      return true;
    },
    [stopTimers],
  );

  const clear = useCallback(() => {
    stopTimers();
    setState(null);
    setActive(false);
    setRemaining(0);
  }, [stopTimers]);

  return { state, active, remaining, capture, clear };
}
