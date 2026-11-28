import { useCallback, useSyncExternalStore } from "react";

const STORAGE_PREFIX = "bank-system:reveal:";

const values = new Map<string, boolean>();
const listeners = new Map<string, Set<() => void>>();

function storageKey(key: string) {
  return `${STORAGE_PREFIX}${key}`;
}

function read(key: string, initial: boolean): boolean {
  if (values.has(key)) return values.get(key) as boolean;

  let value = initial;
  try {
    const stored = localStorage.getItem(storageKey(key));
    if (stored !== null) value = stored === "true";
  } catch {
    // localStorage can be unavailable (private mode / non-browser env).
  }
  values.set(key, value);
  return value;
}

function subscribe(key: string, listener: () => void): () => void {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}

export function useReveal(key: string, initial = true) {
  const getSnapshot = useCallback(() => read(key, initial), [key, initial]);
  const subscribeToKey = useCallback(
    (listener: () => void) => subscribe(key, listener),
    [key],
  );

  const revealed = useSyncExternalStore(
    subscribeToKey,
    getSnapshot,
    getSnapshot,
  );

  const toggle = useCallback(() => {
    const next = !read(key, initial);
    values.set(key, next);
    try {
      localStorage.setItem(storageKey(key), String(next));
    } catch {
      // Ignore storage failures; in-memory state still works for this session.
    }
    listeners.get(key)?.forEach((listener) => listener());
  }, [key, initial]);

  return { revealed, toggle };
}
