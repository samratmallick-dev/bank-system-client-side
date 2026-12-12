import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router-dom";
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
  UserRound,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useNotifications } from "@/contexts/socket-context";
import { useFeedback } from "@/contexts/feedback-context";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BrandLogo } from "@/components/ui/BrandLogo";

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
      { to: "/app/profile", label: "My profile", icon: UserRound },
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

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function AppLayout({ area }: { area: "customer" | "admin" }) {
  const { user, logout } = useAuth();
  const { unreadCount, connected } = useNotifications();
  const { success, failure } = useFeedback();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // The menu is open only for the route it was opened on. Deriving this from
  // the pathname closes it on any navigation without an effect-driven update.
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const menuOpen = openMenuPath === pathname;
  const menuRef = useRef<HTMLButtonElement>(null);
  const railRef = useRef<HTMLElement>(null);
  const nav = area === "customer" ? customerNav : adminNav;

  const closeMenu = useCallback((restoreFocus = false) => {
    setOpenMenuPath(null);
    if (restoreFocus) menuRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const rail = railRef.current;
    const focusables = () =>
      rail ? Array.from(rail.querySelectorAll<HTMLElement>(FOCUSABLE)) : [];
    focusables()[0]?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen, closeMenu]);

  useEffect(() => {
    if (!menuOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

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
          <div className="topbar-brand">
            <Link
              to={area === "customer" ? "/app" : "/admin"}
              className="brand-link"
              aria-label="Arthivora home"
            >
              <BrandLogo variant="standard" size="hero" responsive />
            </Link>
          </div>
          <div className="topbar-main">
            <span className="topbar-context">
              {area === "customer" ? "Customer banking" : "Bank operations"}
              {!connected ? (
                <span className="live-indicator" role="status">
                  Live updates disconnected — reconnecting…
                </span>
              ) : null}
            </span>
            <div className="topbar-actions">
              <span
                className="topbar-user"
                aria-label={`Signed in as ${user?.name ?? "user"}`}
              >
                {user?.name}
              </span>
              <ThemeToggle />
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={onLogout}
              >
                <LogOut size={16} aria-hidden="true" />
                <span className="topbar-label">Sign out</span>
              </button>
              <button
                type="button"
                ref={menuRef}
                className="btn btn-quiet btn-sm menu-toggle"
                aria-expanded={menuOpen}
                aria-controls="app-rail"
                onClick={() =>
                  setOpenMenuPath((current) =>
                    current === pathname ? null : pathname,
                  )
                }
              >
                {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {menuOpen ? (
        <button
          type="button"
          className="rail-backdrop"
          aria-label="Close navigation"
          onClick={() => closeMenu(true)}
        />
      ) : null}

      <div className="shell-body">
        <aside
          id="app-rail"
          ref={railRef}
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
                    onClick={() => setOpenMenuPath(null)}
                  >
                    <item.icon size={16} aria-hidden="true" />
                    {item.label}
                    {item.to === "/app/notifications" && unreadCount > 0 ? (
                      <span className="count" aria-label={`${unreadCount} unread`}>
                        {unreadCount}
                      </span>
                    ) : null}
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
