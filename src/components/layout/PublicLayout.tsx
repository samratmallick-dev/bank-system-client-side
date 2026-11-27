import { Link, Outlet } from "react-router-dom";

export function PublicLayout() {
  return (
    <div className="public-page">
      <header className="public-head">
        <Link to="/" className="wordmark">
          Bank<span>System</span>
        </Link>
        <nav aria-label="Account access" className="public-actions">
          <Link to="/login" className="btn btn-quiet btn-sm">
            Sign in
          </Link>
          <Link to="/register" className="btn btn-primary btn-sm">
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
