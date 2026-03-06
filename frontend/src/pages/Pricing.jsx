/**
 * Phase 7: Pricing page with Stripe Checkout integration.
 */
import { useState } from "react";
import { useAuth } from "../hooks/useAuth";
import api from "../utils/api";
import Spinner from "../components/ui/Spinner";
import { toast } from "react-toastify";
import { CheckIcon } from "@heroicons/react/24/solid";

const PLANS = [
  {
    name: "Starter",
    price: 49,
    period: "mo",
    priceId: process.env.REACT_APP_STRIPE_STARTER_PRICE_ID || "",
    description: "Perfect for independent estimators.",
    features: [
      "10 projects / month",
      "AI blueprint takeoff",
      "Material + labour estimates",
      "PDF proposal generation",
      "Email support",
    ],
    cta: "Start Starter",
    highlight: false,
  },
  {
    name: "Pro",
    price: 149,
    period: "mo",
    priceId: process.env.REACT_APP_STRIPE_PRO_PRICE_ID || "",
    description: "For growing contractors.",
    features: [
      "Unlimited projects",
      "Everything in Starter",
      "Live supplier pricing",
      "Priority support",
      "Custom labour rates",
    ],
    cta: "Start Pro",
    highlight: true,
  },
  {
    name: "Agency",
    price: 399,
    period: "mo",
    priceId: process.env.REACT_APP_STRIPE_AGENCY_PRICE_ID || "",
    description: "For multi-trade agencies.",
    features: [
      "Everything in Pro",
      "Up to 10 team members",
      "White-label proposals",
      "API access",
      "Dedicated account manager",
    ],
    cta: "Contact us",
    highlight: false,
  },
];

export default function Pricing() {
  const { user } = useAuth();
  const [loadingPlan, setLoadingPlan] = useState(null);

  const handleCheckout = async (plan) => {
    if (!user) { window.location.href = "/register"; return; }
    if (!plan.priceId) { toast.error("Stripe price ID not configured"); return; }
    setLoadingPlan(plan.name);
    try {
      const { data } = await api.post("/billing/checkout", {
        price_id: plan.priceId,
        success_url: `${window.location.origin}/dashboard?subscription=success`,
        cancel_url: `${window.location.origin}/pricing`,
      });
      window.location.href = data.checkout_url;
    } catch (err) {
      toast.error(err.response?.data?.detail || "Checkout failed");
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-16">
      <div className="text-center mb-12">
        <h1 className="text-4xl font-bold mb-3">Simple, transparent pricing</h1>
        <p className="text-gray-500 text-lg">
          Pay monthly, cancel anytime. All plans include a 7-day free trial.
        </p>
      </div>

      <div className="grid md:grid-cols-3 gap-8">
        {PLANS.map((plan) => (
          <div
            key={plan.name}
            className={`card flex flex-col relative ${
              plan.highlight
                ? "border-brand-500 border-2 shadow-lg shadow-brand-100"
                : ""
            }`}
          >
            {plan.highlight && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-brand-600 text-white text-xs font-bold px-3 py-1 rounded-full">
                Most Popular
              </div>
            )}
            <div className="mb-6">
              <h2 className="text-xl font-bold mb-1">{plan.name}</h2>
              <p className="text-gray-500 text-sm mb-4">{plan.description}</p>
              <div className="flex items-end gap-1">
                <span className="text-4xl font-bold">${plan.price}</span>
                <span className="text-gray-400 pb-1">/{plan.period}</span>
              </div>
            </div>

            <ul className="space-y-3 mb-8 flex-1">
              {plan.features.map((f) => (
                <li key={f} className="flex items-start gap-2 text-sm text-gray-600">
                  <CheckIcon className="w-4 h-4 text-brand-600 mt-0.5 flex-shrink-0" />
                  {f}
                </li>
              ))}
            </ul>

            <button
              onClick={() => handleCheckout(plan)}
              disabled={loadingPlan === plan.name}
              className={plan.highlight ? "btn-primary w-full py-2.5" : "btn-secondary w-full py-2.5"}
            >
              {loadingPlan === plan.name ? <Spinner size="sm" /> : plan.cta}
            </button>
          </div>
        ))}
      </div>

      <p className="text-center text-sm text-gray-400 mt-10">
        All prices in USD. Cancel anytime from your account settings. Questions? Email us at{" "}
        <a href="mailto:hello@bidwise.app" className="text-brand-600 hover:underline">
          hello@bidwise.app
        </a>
      </p>
    </div>
  );
}
