import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ClipboardCheck,
  KeyRound,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useApiData } from "@/hooks/useApiData";
import { AccountStatus } from "@/components/ui/StatusBadge";
import { formatDate, titleCaseEnum } from "@/lib/format";
import { accountsApi } from "@/services/accounts.api";
import type { AccountView } from "@/types/account";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length
    ? parts
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join("")
    : "?";
}

export function ProfilePage() {
  const { user, role } = useAuth();
  const accounts = useApiData<AccountView[]>(
    () => accountsApi.list().then((data) => data.accounts),
    [],
  );

  const list = accounts.data ?? [];
  const primary = list.find((account) => account.isPrimary) ?? list[0];
  const settingsTo = primary
    ? `/app/accounts/${primary.id}/settings`
    : "/app/accounts";

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">My profile</h1>
          <p className="page-sub">
            Your sign-in identity and banking relationship, in one place.
          </p>
        </div>
        <div className="page-actions">
          <Link to={settingsTo} className="btn btn-secondary btn-sm">
            Edit account details
          </Link>
        </div>
      </div>

      <section className="panel profile-hero" aria-label="Profile summary">
        <div className="profile-avatar" aria-hidden="true">
          {initials(user?.name ?? "")}
        </div>
        <div className="profile-identity">
          <p className="profile-name">{user?.name ?? "Your account"}</p>
          <p className="profile-email">
            {user?.email ?? "Sign in to see your details."}
          </p>
          <div className="profile-meta">
            <span className="badge" data-tone="info">
              {titleCaseEnum(role ?? user?.role ?? "CUSTOMER")}
            </span>
            <span className="profile-id">
              Customer ID&nbsp; <span className="mono-id">{user?.id ?? "—"}</span>
            </span>
          </div>
        </div>
      </section>

      <div className="stat-row" aria-label="Profile at a glance">
        <div className="stat">
          <p className="stat-value">{accounts.loading ? "—" : list.length}</p>
          <p className="stat-label">Accounts</p>
        </div>
        <div className="stat">
          <p className="stat-value sm">
            {primary ? primary.accountNumber : "—"}
          </p>
          <p className="stat-label">Primary account</p>
          {primary ? <AccountStatus status={primary.status} /> : null}
        </div>
        <div className="stat">
          <p className="stat-value sm">
            {primary?.kycVerifiedAt ? "Verified" : "Pending"}
          </p>
          <p className="stat-label">KYC status</p>
          <p className="stat-detail">
            {primary?.kycVerifiedAt
              ? `Checked ${formatDate(primary.kycVerifiedAt)}`
              : "Complete verification to activate accounts."}
          </p>
        </div>
      </div>

      <div className="split">
        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Personal details</h2>
            <span className="section-note">From your sign-in</span>
          </div>
          <div className="panel panel-tight">
            <dl className="definition-grid">
              <div>
                <dt>Full name</dt>
                <dd>{user?.name ?? "—"}</dd>
              </div>
              <div>
                <dt>Email address</dt>
                <dd>{user?.email ?? "—"}</dd>
              </div>
              <div>
                <dt>Access level</dt>
                <dd>{titleCaseEnum(role ?? user?.role ?? "CUSTOMER")}</dd>
              </div>
              <div>
                <dt>Banking since</dt>
                <dd>{formatDate(primary?.openedAt)}</dd>
              </div>
              <div>
                <dt>Accounts held</dt>
                <dd>{accounts.loading ? "—" : String(list.length)}</dd>
              </div>
              <div>
                <dt>Customer ID</dt>
                <dd className="mono-id">{user?.id ?? "—"}</dd>
              </div>
            </dl>
          </div>
          {accounts.error ? (
            <p className="section-note" role="status">
              Account details could not be loaded.{" "}
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => void accounts.reload()}
              >
                Try again
              </button>
            </p>
          ) : null}
        </section>

        <section className="section">
          <div className="section-head">
            <h2 className="section-title">Security and access</h2>
          </div>
          <div className="panel panel-tight">
            <ul className="link-list">
              <li>
                <Link to="/app/security">
                  <span className="profile-label">
                    <KeyRound size={16} aria-hidden="true" />
                    Change password
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link to="/app/sessions">
                  <span className="profile-label">
                    <ShieldCheck size={16} aria-hidden="true" />
                    Active sessions
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link to="/app/kyc">
                  <span className="profile-label">
                    <ClipboardCheck size={16} aria-hidden="true" />
                    KYC verification
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </li>
              <li>
                <Link to={settingsTo}>
                  <span className="profile-label">
                    <Wallet size={16} aria-hidden="true" />
                    Account holder details
                  </span>
                  <ArrowUpRight size={16} aria-hidden="true" />
                </Link>
              </li>
            </ul>
          </div>
          <p className="section-note">
            Password changes end your current session. Account holder details
            are stored on each bank account, not on your sign-in.
          </p>
        </section>
      </div>
    </>
  );
}
