import { api, requestData } from "@/api/client";
import type { ApiEnvelope } from "@/types/api";
import type {
  AdminAccountView,
  AuditLogView,
  Reconciliation,
  WebhookEventView,
} from "@/types/admin";

export const adminApi = {
  audit(params: { action?: string; targetType?: string } = {}) {
    const query = new URLSearchParams();
    if (params.action) query.set("action", params.action);
    if (params.targetType) query.set("targetType", params.targetType);
    const suffix = query.size ? `?${query.toString()}` : "";
    return requestData(
      api.get<ApiEnvelope<{ auditLogs: AuditLogView[] }>>(
        `/admin/audit${suffix}`,
      ),
    );
  },

  account(accountId: string) {
    return requestData(
      api.get<ApiEnvelope<{ account: AdminAccountView }>>(
        `/admin/accounts/${accountId}`,
      ),
    );
  },

  reconcile() {
    return requestData(
      api.get<ApiEnvelope<{ reconciliation: Reconciliation }>>(
        "/admin/reconcile",
      ),
    );
  },

  async processDeposits(): Promise<string> {
    const response = await api.post<ApiEnvelope<never>>(
      "/admin/jobs/process-deposits",
    );
    return response.data.message;
  },

  recoverWebhooks() {
    return requestData(
      api.post<ApiEnvelope<{ processed: number }>>(
        "/admin/jobs/recover-webhooks",
      ),
    );
  },

  deadLetters() {
    return requestData(
      api.get<ApiEnvelope<{ events: WebhookEventView[] }>>(
        "/admin/webhooks/dead-letter",
      ),
    );
  },

  async deactivateUser(userId: string): Promise<string> {
    const response = await api.post<ApiEnvelope<never>>(
      `/admin/users/${userId}/deactivate`,
    );
    return response.data.message;
  },
};
