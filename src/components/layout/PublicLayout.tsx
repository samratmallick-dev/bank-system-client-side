import { Link, Outlet } from "react-router-dom";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BrandLogo } from "@/components/ui/BrandLogo";

export function PublicLayout() {
  return (
    <div className="public-page">
      <header className="public-head">
        <Link to="/" className="brand-link" aria-label="Arthivora home">
          <BrandLogo variant="standard" size="md" responsive />
        </Link>
        <nav aria-label="Account access" className="public-actions">
          <ThemeToggle />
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
