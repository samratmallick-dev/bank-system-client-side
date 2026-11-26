import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { CheckCircle2, CircleAlert, X } from "lucide-react";

type FeedbackKind = "success" | "error";
interface Feedback {
  id: number;
  kind: FeedbackKind;
  message: string;
}

interface FeedbackContextValue {
  notify: (kind: FeedbackKind, message: string) => void;
  success: (message: string) => void;
  failure: (message: string) => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);
let nextId = 1;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Feedback[]>([]);
  const { pathname } = useLocation();

  // A message about the previous screen must not sit on top of the next one.
  useEffect(() => {
    setItems([]);
  }, [pathname]);

  const notify = useCallback((kind: FeedbackKind, message: string) => {
    const id = nextId++;
    setItems((current) => [...current, { id, kind, message }]);
    window.setTimeout(() => {
      setItems((current) => current.filter((item) => item.id !== id));
    }, 6000);
  }, []);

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
        {items.map((item) => (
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

export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext);
  if (!context)
    throw new Error("useFeedback must be used inside FeedbackProvider");
  return context;
}
