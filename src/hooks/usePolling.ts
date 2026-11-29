import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../api/client";

/** Polling interval for live data. Kept well below the 5 s cross-session requirement. */
export const POLL_MS = 2500;

/**
 * Fetches data immediately, then every `intervalMs`, and whenever the tab
 * becomes visible again. `refresh()` forces an immediate reload (used right
 * after the user's own stock operations).
 */
export function usePolling<T>(fetcher: () => Promise<T>, intervalMs: number = POLL_MS) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;
  const inFlight = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const result = await fetcherRef.current();
      setData(result);
      setError(null);
      setLastUpdated(new Date());
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "unknown", String(e)));
    } finally {
      inFlight.current = false;
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = window.setInterval(refresh, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh, intervalMs]);

  return { data, error, lastUpdated, refresh, loading: data === null && error === null };
}
