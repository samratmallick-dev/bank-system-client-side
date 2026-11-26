import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeftRight,
  Banknote,
  Bell,
  BookOpen,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  Gauge,
  Landmark,
  ListChecks,
  LogOut,
  Menu,
  ReceiptText,
  RefreshCw,
  ScrollText,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useNotifications } from "@/contexts/SocketContext";
import { useFeedback } from "@/contexts/FeedbackContext";

type NavItem = { to: string; label: string; icon: typeof Wallet };

const customerNav: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Your money",
    items: [
      { to: "/app", label: "Overview", icon: Gauge },
      { to: "/app/accounts", label: "My accounts", icon: Wallet },
      { to: "/app/transfer", label: "Transfers", icon: ArrowLeftRight },
      { to: "/app/withdraw", label: "Withdrawals", icon: Banknote },
      { to: "/app/transactions", label: "Transactions", icon: ReceiptText },
    ],
  },
  {
    title: "Your records",
    items: [
      { to: "/app/kyc", label: "KYC verification", icon: FileCheck2 },
      { to: "/app/notifications", label: "Notifications", icon: Bell },
      { to: "/app/banks", label: "Banks and branches", icon: Landmark },
    ],
  },
  {
    title: "Your access",
    items: [
      { to: "/app/sessions", label: "Active sessions", icon: ShieldCheck },
      { to: "/app/security", label: "Change password", icon: ClipboardCheck },
    ],
  },
];

const adminNav: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Operations",
    items: [
      { to: "/admin", label: "Overview", icon: Gauge },
      { to: "/admin/kyc", label: "KYC review queue", icon: FileCheck2 },
      { to: "/admin/accounts", label: "Account inspection", icon: CreditCard },
      { to: "/admin/reconciliation", label: "Reconciliation", icon: RefreshCw },
    ],
  },
  {
    title: "Ledger and controls",
    items: [
      { to: "/admin/deposits", label: "Deposit processing", icon: Activity },
      {
        to: "/admin/webhooks",
        label: "Webhook dead letters",
        icon: ListChecks,
      },
      { to: "/admin/audit", label: "Audit log", icon: ScrollText },
    ],
  },
  {
    title: "Administration",
    items: [
      { to: "/admin/banks", label: "Banks and branches", icon: Landmark },
      { to: "/admin/users", label: "User management", icon: Users },
      { to: "/app", label: "Customer portal", icon: BookOpen },
    ],
  },
];

export function AppLayout({ area }: { area: "customer" | "admin" }) {
  const { user, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const { success, failure } = useFeedback();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const nav = area === "customer" ? customerNav : adminNav;

  async function onLogout() {
    try {
      await logout();
      success("You have been signed out.");
      navigate("/login", { replace: true });
    } catch (error) {
      failure(error instanceof Error ? error.message : "Sign out failed.");
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="btn btn-quiet btn-sm menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="app-rail"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            Menu
          </button>
          <Link
            to={area === "customer" ? "/app" : "/admin"}
            className="wordmark"
          >
            Bank<span>System</span>
          </Link>
          <span className="topbar-context">
            {area === "customer" ? "Customer banking" : "Bank operations"}
          </span>
          <div className="topbar-actions">
            {area === "customer" ? (
              <Link to="/app/notifications" className="btn btn-quiet btn-sm">
                <Bell size={16} aria-hidden="true" />
                <span className="topbar-label">Notifications</span>
                {unreadCount > 0 ? (
                  <span className="count">{unreadCount}</span>
                ) : null}
              </Link>
            ) : null}
            <span className="topbar-user">{user?.name}</span>
            <button
              type="button"
              className="btn btn-quiet btn-sm"
              onClick={onLogout}
            >
              <LogOut size={16} aria-hidden="true" />
              <span className="topbar-label">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="shell-body">
        <aside
          id="app-rail"
          className="rail"
          data-open={menuOpen}
          aria-label="Main navigation"
        >
          <nav className="rail-scroller">
            {nav.map((group) => (
              <div className="rail-group" key={group.title}>
                <p className="rail-group-title">{group.title}</p>
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/app" || item.to === "/admin"}
                    className="rail-link"
                    onClick={() => setMenuOpen(false)}
                  >
                    <item.icon size={16} aria-hidden="true" />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
        </aside>

        <main className="main" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
