import { api, requestData } from "@/api/client";
import type {
  AuthResponse,
  MeResponse,
  RegisterResponse,
  SessionView,
} from "@/types/auth";
import type { ApiEnvelope } from "@/types/api";

export const authApi = {
  register(input: { email: string; name: string; password: string }) {
    return requestData(
      api.post<ApiEnvelope<RegisterResponse>>("/auth/register", input),
    );
  },

  login(input: { email: string; password: string }) {
    return requestData(
      api.post<ApiEnvelope<AuthResponse>>("/auth/login", input),
    );
  },

  refresh() {
    return requestData(api.post<ApiEnvelope<AuthResponse>>("/auth/refresh"));
  },

  async logout(): Promise<void> {
    await api.post("/auth/logout");
  },

  async logoutAll(): Promise<number> {
    const data = await requestData(
      api.post<ApiEnvelope<{ revoked: number }>>("/auth/logout-all"),
    );
    return data.revoked;
  },

  async changePassword(input: {
    currentPassword: string;
    newPassword: string;
  }): Promise<void> {
    await api.post("/auth/change-password", input);
  },

  me() {
    return requestData(api.get<ApiEnvelope<MeResponse>>("/auth/me"));
  },

  async sessionStatus(): Promise<void> {
    await api.get("/auth/session-status");
  },

  sessions() {
    return requestData(
      api.get<ApiEnvelope<{ sessions: SessionView[] }>>("/auth/sessions"),
    );
  },

  revokeSession(id: string) {
    return requestData(
      api.delete<ApiEnvelope<{ session: SessionView }>>(
        `/auth/sessions/${encodeURIComponent(id)}`,
      ),
    );
  },
};
