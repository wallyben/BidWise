import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { BoltIcon } from "@heroicons/react/24/solid";

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <nav className="bg-white border-b border-gray-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between h-16">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2 font-bold text-xl text-brand-600">
          <BoltIcon className="w-6 h-6" />
          BidWise
        </Link>

        {/* Nav links */}
        <div className="flex items-center gap-4">
          {user ? (
            <>
              <Link to="/dashboard" className="text-sm text-gray-600 hover:text-brand-600 transition">
                Dashboard
              </Link>
              <Link to="/pricing" className="text-sm text-gray-600 hover:text-brand-600 transition">
                Pricing
              </Link>
              <span className="text-sm text-gray-400">|</span>
              <span className="text-sm font-medium text-gray-700">{user.full_name || user.email}</span>
              <button onClick={handleLogout} className="btn-secondary text-xs py-1.5">
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/pricing" className="text-sm text-gray-600 hover:text-brand-600 transition">
                Pricing
              </Link>
              <Link to="/login" className="btn-secondary text-xs py-1.5">
                Sign in
              </Link>
              <Link to="/register" className="btn-primary text-xs py-1.5">
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
