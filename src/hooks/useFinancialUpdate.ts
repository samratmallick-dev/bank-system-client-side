import { useEffect, useRef } from "react";

export const FINANCIAL_UPDATE_EVENT = "bank:financial-update";
export const KYC_UPDATE_EVENT = "bank:kyc-update";

const useReloadOnEvent = (
  eventName: string,
  callbacks: Array<() => void>,
): void => {
  const callbacksRef = useRef(callbacks);

  useEffect(() => {
    callbacksRef.current = callbacks;
  }, [callbacks]);

  useEffect(() => {
    const handler = () => {
      callbacksRef.current.forEach((callback) => void callback());
    };
    window.addEventListener(eventName, handler);
    return () => window.removeEventListener(eventName, handler);
  }, [eventName]);
};

/** Refreshes data when a realtime transaction/balance notification arrives. */
export const useFinancialUpdate = (...callbacks: Array<() => void>): void =>
  useReloadOnEvent(FINANCIAL_UPDATE_EVENT, callbacks);

/** Refreshes data when a realtime KYC status notification arrives. */
export const useKycUpdate = (...callbacks: Array<() => void>): void =>
  useReloadOnEvent(KYC_UPDATE_EVENT, callbacks);
