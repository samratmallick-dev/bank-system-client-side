import { useCallback, useEffect, useState } from "react";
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

  const load = useCallback(fetcher, deps);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await load());
    } catch (cause) {
      setError(toClientError(cause));
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, loading, error, reload };
}
