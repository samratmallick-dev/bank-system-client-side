import { Link, Outlet } from "react-router-dom";

export function PublicLayout() {
  return (
    <div className="container" style={{ paddingInline: "var(--gutter)" }}>
      <header className="public-head">
        <Link to="/" className="wordmark">
          Bank<span>System</span>
        </Link>
        <nav
          aria-label="Account access"
          style={{ display: "flex", gap: "16px" }}
        >
          <Link to="/login" className="btn btn-quiet btn-sm">
            Sign in
          </Link>
          <Link to="/register" className="btn btn-secondary btn-sm">
            Open an account
          </Link>
        </nav>
      </header>
      <main id="main-content">
        <Outlet />
      </main>
    </div>
  );
}
