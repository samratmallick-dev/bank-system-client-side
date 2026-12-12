import { createContext, useContext } from "react";

export type FeedbackKind = "success" | "error";

export interface FeedbackContextValue {
  notify: (kind: FeedbackKind, message: string) => void;
  success: (message: string) => void;
  failure: (message: string) => void;
}

export const FeedbackContext = createContext<FeedbackContextValue | null>(null);

export function useFeedback(): FeedbackContextValue {
  const context = useContext(FeedbackContext);
  if (!context)
    throw new Error("useFeedback must be used inside FeedbackProvider");
  return context;
}
