import { useCallback, useEffect, useRef, useState } from "react";
import { toClientError, type ApiClientError } from "@/lib/errors";

interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: ApiClientError | null;
  reload: () => Promise<void>;
}

export function useApiData<T>(
  fetcher: () => Promise<T>,
  deps: readonly unknown[],
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);

  const fetcherRef = useRef(fetcher);
  const requestId = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const reload = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      if (!mounted.current || id !== requestId.current) return;
      setData(result);
    } catch (cause) {
      if (!mounted.current || id !== requestId.current) return;
      setError(toClientError(cause));
    } finally {
      if (mounted.current && id === requestId.current) {
        setLoading(false);
      }
    }
  }, []);

  const depsKey = JSON.stringify(deps);

  useEffect(() => {
    mounted.current = true;
    const frame = requestAnimationFrame(() => void reload());
    return () => {
      cancelAnimationFrame(frame);
      mounted.current = false;
      requestId.current += 1;
    };
  }, [depsKey, reload]);

  return { data, loading, error, reload };
}
