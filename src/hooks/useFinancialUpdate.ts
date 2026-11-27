import { useEffect, useRef } from "react";

export const FINANCIAL_UPDATE_EVENT = "bank:financial-update";
export const KYC_UPDATE_EVENT = "bank:kyc-update";
export const ADMIN_DATA_EVENT = "bank:admin-data-changed";
export const ADMIN_KYC_EVENT = "bank:admin-kyc-update";
export const ADMIN_TRANSACTION_EVENT = "bank:admin-transaction-update";
export const ADMIN_ACCOUNT_EVENT = "bank:admin-account-update";
export const ADMIN_RECONCILIATION_EVENT = "bank:admin-reconciliation-update";
export const ADMIN_WEBHOOK_EVENT = "bank:admin-webhook-update";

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

/** Refreshes admin views whose data changed without a more specific event. */
export const useAdminDataUpdate = (...callbacks: Array<() => void>): void =>
  useReloadOnEvent(ADMIN_DATA_EVENT, callbacks);

export const useAdminKycUpdate = (...callbacks: Array<() => void>): void =>
  useReloadOnEvent(ADMIN_KYC_EVENT, callbacks);

export const useAdminTransactionUpdate = (
  ...callbacks: Array<() => void>
): void => useReloadOnEvent(ADMIN_TRANSACTION_EVENT, callbacks);

export const useAdminAccountUpdate = (...callbacks: Array<() => void>): void =>
  useReloadOnEvent(ADMIN_ACCOUNT_EVENT, callbacks);

export const useAdminReconciliationUpdate = (
  ...callbacks: Array<() => void>
): void => useReloadOnEvent(ADMIN_RECONCILIATION_EVENT, callbacks);

export const useAdminWebhookUpdate = (...callbacks: Array<() => void>): void =>
  useReloadOnEvent(ADMIN_WEBHOOK_EVENT, callbacks);
