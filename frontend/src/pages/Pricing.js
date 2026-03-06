/**
 * Pricing page with Stripe Checkout integration.
 * Phase 7.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { subscriptionAPI } from "../utils/api";
import toast from "react-hot-toast";
import { BoltIcon, CheckIcon } from "@heroicons/react/24/outline";

const PLANS = [
  {
    name: "Free",
    price: "$0",
    tier: "free",
    period: "",
    description: "Try it out",
    features: [
      "3 projects / month",
      "5 pages / project",
      "AI takeoff",
      "PDF proposals",
    ],
    cta: "Current Plan",
    disabled: true,
  },
  {
    name: "Starter",
    price: "$49",
    tier: "starter",
    period: "/mo",
    description: "Solo estimators",
    features: [
      "20 projects / month",
      "20 pages / project",
      "AI takeoff",
      "PDF proposals",
      "Email support",
    ],
    cta: "Get Started",
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$149",
    tier: "pro",
    period: "/mo",
    description: "Growing teams",
    features: [
      "100 projects / month",
      "50 pages / project",
      "AI takeoff",
      "PDF proposals",
      "Live supplier pricing",
      "Priority support",
    ],
    cta: "Get Pro",
    highlighted: true,
  },
  {
    name: "Agency",
    price: "$399",
    tier: "agency",
    period: "/mo",
    description: "Large contractors",
    features: [
      "Unlimited projects",
      "100 pages / project",
      "AI takeoff",
      "PDF proposals",
      "Live supplier pricing",
      "Multi-user (coming soon)",
      "Dedicated support",
    ],
    cta: "Get Agency",
    highlighted: false,
  },
];

export default function Pricing() {
  const { user } = useAuth();
  const [loadingTier, setLoadingTier] = useState(null);

  const handleSubscribe = async (tier) => {
    if (!user) {
      window.location.href = "/register";
      return;
    }
    setLoadingTier(tier);
    try {
      const { data } = await subscriptionAPI.checkout(tier);
      window.location.href = data.checkout_url;
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not start checkout.");
    } finally {
      setLoadingTier(null);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Nav */}
      <nav className="bg-white border-b border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <BoltIcon className="h-7 w-7 text-accent" />
            <span className="text-xl font-bold text-primary">BidWise</span>
          </Link>
          {user ? (
            <Link to="/dashboard" className="btn-secondary text-sm">
              Dashboard
            </Link>
          ) : (
            <Link to="/register" className="btn-primary text-sm">
              Sign Up Free
            </Link>
          )}
        </div>
      </nav>

      <div className="py-16 px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl font-extrabold text-primary mb-4">Simple, transparent pricing</h1>
            <p className="text-gray-500 text-lg">
              Save 90+ minutes per project. Pay only for what you need.
            </p>
          </div>

          <div className="grid md:grid-cols-4 gap-6">
            {PLANS.map((plan) => {
              const isCurrent = user?.subscription_tier === plan.tier;
              return (
                <div
                  key={plan.tier}
                  className={`rounded-2xl p-8 flex flex-col relative ${
                    plan.highlighted
                      ? "bg-primary text-white shadow-2xl ring-2 ring-accent"
                      : "bg-white border border-gray-200"
                  }`}
                >
                  {plan.highlighted && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-accent text-white text-xs font-semibold px-3 py-1 rounded-full">
                      MOST POPULAR
                    </div>
                  )}

                  <h3
                    className={`text-lg font-bold mb-1 ${
                      plan.highlighted ? "text-white" : "text-primary"
                    }`}
                  >
                    {plan.name}
                  </h3>
                  <p
                    className={`text-sm mb-4 ${
                      plan.highlighted ? "text-blue-200" : "text-gray-400"
                    }`}
                  >
                    {plan.description}
                  </p>
                  <div className="flex items-end gap-1 mb-6">
                    <span
                      className={`text-4xl font-extrabold ${
                        plan.highlighted ? "text-white" : "text-primary"
                      }`}
                    >
                      {plan.price}
                    </span>
                    {plan.period && (
                      <span
                        className={`text-sm mb-1.5 ${
                          plan.highlighted ? "text-blue-200" : "text-gray-400"
                        }`}
                      >
                        {plan.period}
                      </span>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <CheckIcon
                          className={`h-4 w-4 shrink-0 mt-0.5 ${
                            plan.highlighted ? "text-yellow-400" : "text-accent"
                          }`}
                        />
                        <span className={plan.highlighted ? "text-blue-100" : "text-gray-600"}>
                          {f}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {isCurrent ? (
                    <div
                      className={`text-center rounded-lg py-2.5 text-sm font-semibold ${
                        plan.highlighted
                          ? "bg-white/20 text-white"
                          : "bg-gray-100 text-gray-400"
                      }`}
                    >
                      ✓ Current Plan
                    </div>
                  ) : plan.disabled ? (
                    <div className="text-center rounded-lg py-2.5 text-sm font-semibold bg-gray-100 text-gray-400">
                      Free Forever
                    </div>
                  ) : (
                    <button
                      onClick={() => handleSubscribe(plan.tier)}
                      disabled={loadingTier === plan.tier}
                      className={`text-center rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                        plan.highlighted
                          ? "bg-accent hover:bg-accent-hover text-white"
                          : "bg-primary hover:bg-primary-600 text-white"
                      }`}
                    >
                      {loadingTier === plan.tier ? "Loading…" : plan.cta}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-center text-sm text-gray-400 mt-8">
            All plans include a 14-day money-back guarantee. Cancel anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
