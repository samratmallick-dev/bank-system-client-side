import { Link, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import { ProtectedRoute } from "@/components/common/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { LoginPage } from "@/features/auth/LoginPage";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { OverviewPage } from "@/features/customer/OverviewPage";
import { AccountsPage } from "@/features/customer/AccountsPage";
import { CreateAccountPage } from "@/features/customer/CreateAccountPage";
import { AccountDetailPage } from "@/features/customer/AccountDetailPage";
import { AccountSettingsPage } from "@/features/customer/AccountSettingsPage";
import { TransferPage } from "@/features/customer/TransferPage";
import { WithdrawPage } from "@/features/customer/WithdrawPage";
import { TransactionsPage } from "@/features/customer/TransactionsPage";
import { TransactionDetailPage } from "@/features/customer/TransactionDetailPage";
import { KycPage } from "@/features/customer/KycPage";
import { NotificationsPage } from "@/features/customer/NotificationsPage";
import { SessionsPage } from "@/features/customer/SessionsPage";
import { ProfilePage } from "@/features/customer/ProfilePage";
import { ChangePasswordPage } from "@/features/customer/ChangePasswordPage";
import { BanksPage } from "@/features/customer/BanksPage";
import { AdminOverviewPage } from "@/features/admin/AdminOverviewPage";
import { AdminKycPage } from "@/features/admin/AdminKycPage";
import { AdminAccountsPage } from "@/features/admin/AdminAccountsPage";
import { AdminBanksPage } from "@/features/admin/AdminBanksPage";
import { AdminAuditPage } from "@/features/admin/AdminAuditPage";
import { AdminReconciliationPage } from "@/features/admin/AdminReconciliationPage";
import { AdminDepositsPage } from "@/features/admin/AdminDepositsPage";
import { AdminWebhooksPage } from "@/features/admin/AdminWebhooksPage";
import { AdminUsersPage } from "@/features/admin/AdminUsersPage";

function HomeRedirect() {
  const { status, role } = useAuth();
  if (status === "loading" || (status === "authenticated" && !role)) {
    return (
      <div className="main" aria-busy="true">
        <span className="skeleton" style={{ width: "40%" }} />
      </div>
    );
  }
  if (status === "anonymous") return <Navigate to="/login" replace />;
  return <Navigate to={role === "ADMIN" ? "/admin" : "/app"} replace />;
}

function NotFoundPage() {
  return (
    <div className="empty" style={{ marginTop: "64px" }}>
      <p className="empty-title">This page does not exist</p>
      <p>The address may be mistyped, or the page may have moved.</p>
      <Link to="/" className="btn btn-secondary btn-sm">
        Go to the start
      </Link>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      <Route path="/app" element={<ProtectedRoute role="CUSTOMER" />}>
        <Route element={<AppLayout area="customer" />}>
          <Route index element={<OverviewPage />} />
          <Route path="accounts" element={<AccountsPage />} />
          <Route path="accounts/new" element={<CreateAccountPage />} />
          <Route path="accounts/:id" element={<AccountDetailPage />} />
          <Route
            path="accounts/:id/settings"
            element={<AccountSettingsPage />}
          />
          <Route path="transfer" element={<TransferPage />} />
          <Route path="withdraw" element={<WithdrawPage />} />
          <Route path="transactions" element={<TransactionsPage />} />
          <Route path="transactions/:id" element={<TransactionDetailPage />} />
          <Route path="kyc" element={<KycPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="banks" element={<BanksPage />} />
          <Route path="sessions" element={<SessionsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="security" element={<ChangePasswordPage />} />
        </Route>
      </Route>

      <Route path="/admin" element={<ProtectedRoute role="ADMIN" />}>
        <Route element={<AppLayout area="admin" />}>
          <Route index element={<AdminOverviewPage />} />
          <Route path="kyc" element={<AdminKycPage />} />
          <Route path="accounts" element={<AdminAccountsPage />} />
          <Route path="banks" element={<AdminBanksPage />} />
          <Route path="audit" element={<AdminAuditPage />} />
          <Route path="reconciliation" element={<AdminReconciliationPage />} />
          <Route path="deposits" element={<AdminDepositsPage />} />
          <Route path="webhooks" element={<AdminWebhooksPage />} />
          <Route path="users" element={<AdminUsersPage />} />
        </Route>
      </Route>

      <Route path="/" element={<HomeRedirect />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
