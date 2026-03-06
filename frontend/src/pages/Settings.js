/**
 * User settings: profile, labor rates, subscription management.
 */
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import { authAPI, subscriptionAPI } from "../utils/api";
import Layout from "../components/Layout";
import toast from "react-hot-toast";
import { UserCircleIcon, CreditCardIcon } from "@heroicons/react/24/outline";

export default function Settings() {
  const { user, fetchUser } = useAuth();
  const [profile, setProfile] = useState({
    full_name: user?.full_name || "",
    company_name: user?.company_name || "",
    trade_type: user?.trade_type || "hvac",
    labor_rate_per_hour: user?.labor_rate_per_hour || "75.00",
    default_markup_percent: user?.default_markup_percent || "20.00",
  });
  const [saving, setSaving] = useState(false);
  const [openingPortal, setOpeningPortal] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await authAPI.updateProfile(profile);
      await fetchUser();
      toast.success("Settings saved!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleManageBilling = async () => {
    if (!user?.subscription_active) {
      window.location.href = "/pricing";
      return;
    }
    setOpeningPortal(true);
    try {
      const { data } = await subscriptionAPI.portal();
      window.location.href = data.portal_url;
    } catch (err) {
      toast.error("Could not open billing portal.");
    } finally {
      setOpeningPortal(false);
    }
  };

  return (
    <Layout>
      <div className="p-8 max-w-2xl">
        <h1 className="text-2xl font-bold text-primary mb-8">Settings</h1>

        {/* Profile */}
        <div className="card mb-6">
          <div className="flex items-center gap-3 mb-6">
            <UserCircleIcon className="h-6 w-6 text-accent" />
            <h2 className="text-lg font-semibold text-primary">Profile & Defaults</h2>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Full Name</label>
                <input
                  className="input"
                  value={profile.full_name}
                  onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Company Name</label>
                <input
                  className="input"
                  value={profile.company_name}
                  onChange={(e) => setProfile({ ...profile, company_name: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="label">Trade Type</label>
              <select
                className="input"
                value={profile.trade_type}
                onChange={(e) => setProfile({ ...profile, trade_type: e.target.value })}
              >
                <option value="hvac">HVAC</option>
                <option value="electrical">Electrical</option>
                <option value="plumbing">Plumbing</option>
                <option value="general">General Contractor</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Default Labor Rate ($/hr)</label>
                <input
                  type="number"
                  className="input"
                  value={profile.labor_rate_per_hour}
                  min={0}
                  step={0.5}
                  onChange={(e) =>
                    setProfile({ ...profile, labor_rate_per_hour: e.target.value })
                  }
                />
                <p className="text-xs text-gray-400 mt-1">Applied to all new projects</p>
              </div>
              <div>
                <label className="label">Default Markup (%)</label>
                <input
                  type="number"
                  className="input"
                  value={profile.default_markup_percent}
                  min={0}
                  max={200}
                  step={1}
                  onChange={(e) =>
                    setProfile({ ...profile, default_markup_percent: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="pt-2">
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </form>
        </div>

        {/* Subscription */}
        <div className="card">
          <div className="flex items-center gap-3 mb-6">
            <CreditCardIcon className="h-6 w-6 text-accent" />
            <h2 className="text-lg font-semibold text-primary">Subscription</h2>
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl mb-4">
            <div>
              <p className="font-semibold text-primary">
                {(user?.subscription_tier || "free").charAt(0).toUpperCase() +
                  (user?.subscription_tier || "free").slice(1)}{" "}
                Plan
              </p>
              <p className="text-sm text-gray-500">
                {user?.subscription_active ? "Active subscription" : "Free tier"}
              </p>
            </div>
            <span
              className={`badge ${
                user?.subscription_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
              }`}
            >
              {user?.subscription_active ? "Active" : "Free"}
            </span>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleManageBilling}
              disabled={openingPortal}
              className="btn-secondary"
            >
              {openingPortal ? "Opening…" : user?.subscription_active ? "Manage Billing" : "View Plans"}
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
