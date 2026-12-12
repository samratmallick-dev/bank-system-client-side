import { useCallback, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { CheckCircle2, CircleAlert, X } from "lucide-react";

import {
  FeedbackContext,
  type FeedbackContextValue,
  type FeedbackKind,
} from "@/contexts/feedback-context";

interface Feedback {
  id: number;
  kind: FeedbackKind;
  message: string;
  pathname: string;
}

let nextId = 1;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Feedback[]>([]);
  const { pathname } = useLocation();

  // Messages are tied to the route they were raised on. Deriving the visible
  // list from the current pathname clears them on navigation without an
  // additional state update inside an effect.
  const visibleItems = items.filter((item) => item.pathname === pathname);

  const notify = useCallback(
    (kind: FeedbackKind, message: string) => {
      const id = nextId++;
      setItems((current) => [...current, { id, kind, message, pathname }]);
      window.setTimeout(() => {
        setItems((current) => current.filter((item) => item.id !== id));
      }, 6000);
    },
    [pathname],
  );

  const value = useMemo<FeedbackContextValue>(
    () => ({
      notify,
      success: (message: string) => notify("success", message),
      failure: (message: string) => notify("error", message),
    }),
    [notify],
  );

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      <div className="feedback-stack" aria-live="polite">
        {visibleItems.map((item) => (
          <div
            key={item.id}
            className="feedback-item"
            role={item.kind === "error" ? "alert" : "status"}
          >
            {item.kind === "success" ? (
              <CheckCircle2 className="feedback-icon" aria-hidden="true" />
            ) : (
              <CircleAlert className="feedback-icon" aria-hidden="true" />
            )}
            <span>{item.message}</span>
            <button
              type="button"
              className="feedback-close"
              aria-label="Dismiss message"
              onClick={() =>
                setItems((current) =>
                  current.filter((entry) => entry.id !== item.id),
                )
              }
            >
              <X aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </FeedbackContext.Provider>
  );
}
