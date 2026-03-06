/**
 * Main application layout with sidebar navigation.
 */
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import {
  HomeIcon,
  FolderOpenIcon,
  CogIcon,
  CreditCardIcon,
  ArrowLeftOnRectangleIcon,
  BoltIcon,
} from "@heroicons/react/24/outline";

const navItems = [
  { path: "/dashboard", label: "Dashboard", icon: HomeIcon },
  { path: "/settings", label: "Settings", icon: CogIcon },
  { path: "/pricing", label: "Upgrade", icon: CreditCardIcon },
];

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-primary flex flex-col shrink-0">
        {/* Logo */}
        <div className="p-6 border-b border-primary-600">
          <Link to="/dashboard" className="flex items-center gap-2">
            <BoltIcon className="h-7 w-7 text-yellow-400" />
            <span className="text-xl font-bold text-white">BidWise</span>
          </Link>
          <p className="text-xs text-blue-300 mt-0.5">AI Estimating Platform</p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ path, label, icon: Icon }) => {
            const active = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-accent text-white"
                    : "text-blue-100 hover:bg-primary-600 hover:text-white"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {label}
              </Link>
            );
          })}
        </nav>

        {/* User info + logout */}
        <div className="p-4 border-t border-primary-600">
          <div className="mb-3">
            <p className="text-sm font-medium text-white truncate">
              {user?.full_name || user?.email}
            </p>
            <div className="flex items-center gap-1.5 mt-1">
              <span
                className={`badge ${
                  user?.subscription_active
                    ? "bg-green-100 text-green-800"
                    : "bg-gray-200 text-gray-600"
                }`}
              >
                {user?.subscription_tier?.toUpperCase() || "FREE"}
              </span>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 text-sm text-blue-200 hover:text-white transition-colors"
          >
            <ArrowLeftOnRectangleIcon className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
