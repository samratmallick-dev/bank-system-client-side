export type UserRole = "CUSTOMER" | "ADMIN";

export interface UserResponse {
  id: string;
  email: string;
  name: string;
  role?: UserRole;
}

export interface AuthResponse {
  user: UserResponse;
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

export interface RegisterResponse {
  user: UserResponse;
  requiresLogin?: true;
  accessToken?: string;
  tokenType?: "Bearer";
  expiresIn?: number;
}

export interface SessionView {
  id: string;
  userId: string;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  updatedAt: string;
  lastUsedAt: string | null;
  expiresAt: string;
  revokedAt: string | null;
  isActive: boolean;
  isCurrent: boolean;
}

export interface MeResponse {
  user: UserResponse;
  sessionId: string;
}
