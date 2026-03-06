/**
 * Public landing page.
 */
import { Link } from "react-router-dom";
import {
  BoltIcon,
  DocumentArrowUpIcon,
  CpuChipIcon,
  DocumentTextIcon,
  CheckIcon,
} from "@heroicons/react/24/outline";

const features = [
  {
    icon: DocumentArrowUpIcon,
    title: "Blueprint Upload",
    desc: "Drag-and-drop PDF blueprints. We handle multi-page plans instantly.",
  },
  {
    icon: CpuChipIcon,
    title: "AI Takeoff",
    desc: "YOLOv8 detects ducts, fixtures, pipes, and more — with confidence scores.",
  },
  {
    icon: DocumentTextIcon,
    title: "Instant Proposals",
    desc: "GPT-4 writes your summary. ReportLab generates a polished PDF bid.",
  },
];

const plans = [
  {
    name: "Starter",
    price: "$49",
    tier: "starter",
    features: ["20 projects/month", "20 pages/project", "AI takeoff", "PDF proposals"],
    highlighted: false,
  },
  {
    name: "Pro",
    price: "$149",
    tier: "pro",
    features: [
      "100 projects/month",
      "50 pages/project",
      "AI takeoff",
      "PDF proposals",
      "Supplier pricing",
    ],
    highlighted: true,
  },
  {
    name: "Agency",
    price: "$399",
    tier: "agency",
    features: [
      "Unlimited projects",
      "100 pages/project",
      "AI takeoff",
      "PDF proposals",
      "Supplier pricing",
      "Multi-user (coming soon)",
    ],
    highlighted: false,
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white">
      {/* Nav */}
      <nav className="sticky top-0 z-10 bg-white border-b border-gray-100 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BoltIcon className="h-7 w-7 text-accent" />
            <span className="text-xl font-bold text-primary">BidWise</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/pricing" className="text-sm text-gray-600 hover:text-gray-900">
              Pricing
            </Link>
            <Link to="/login" className="text-sm text-gray-600 hover:text-gray-900">
              Sign In
            </Link>
            <Link to="/register" className="btn-primary text-sm">
              Get Started Free
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="py-24 px-6 text-center bg-gradient-to-b from-white to-blue-50">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blue-100 text-accent rounded-full text-sm font-medium mb-6">
            <BoltIcon className="h-4 w-4" />
            AI-Powered Estimating
          </div>
          <h1 className="text-5xl md:text-6xl font-extrabold text-primary leading-tight mb-6">
            Turn blueprints into bids.
            <br />
            <span className="text-accent">Instantly.</span>
          </h1>
          <p className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto">
            BidWise automates quantity takeoffs and proposal generation for HVAC, electrical, and
            plumbing contractors — saving your estimators 90 minutes per project.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="btn-primary text-base px-6 py-3">
              Start for Free
            </Link>
            <Link to="/pricing" className="btn-secondary text-base px-6 py-3">
              View Pricing
            </Link>
          </div>
          <p className="text-sm text-gray-400 mt-4">No credit card required · 3 free projects</p>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-6">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-primary mb-12">
            Everything you need to win more bids
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="card text-center">
                <div className="inline-flex p-3 bg-blue-100 rounded-xl mb-4">
                  <Icon className="h-7 w-7 text-accent" />
                </div>
                <h3 className="text-lg font-semibold text-primary mb-2">{title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing preview */}
      <section className="py-20 px-6 bg-gray-50">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-3xl font-bold text-center text-primary mb-4">Simple pricing</h2>
          <p className="text-center text-gray-500 mb-12">
            Start free, upgrade when you're ready.
          </p>
          <div className="grid md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`rounded-2xl p-8 flex flex-col ${
                  plan.highlighted
                    ? "bg-primary text-white shadow-xl ring-2 ring-accent"
                    : "bg-white border border-gray-200"
                }`}
              >
                <h3
                  className={`text-lg font-bold mb-1 ${
                    plan.highlighted ? "text-white" : "text-primary"
                  }`}
                >
                  {plan.name}
                </h3>
                <div className="flex items-end gap-1 mb-6">
                  <span
                    className={`text-4xl font-extrabold ${
                      plan.highlighted ? "text-white" : "text-primary"
                    }`}
                  >
                    {plan.price}
                  </span>
                  <span
                    className={`text-sm mb-1.5 ${
                      plan.highlighted ? "text-blue-200" : "text-gray-400"
                    }`}
                  >
                    /month
                  </span>
                </div>
                <ul className="space-y-2.5 mb-8 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2 text-sm">
                      <CheckIcon
                        className={`h-4 w-4 shrink-0 ${
                          plan.highlighted ? "text-yellow-400" : "text-accent"
                        }`}
                      />
                      <span className={plan.highlighted ? "text-blue-100" : "text-gray-600"}>
                        {f}
                      </span>
                    </li>
                  ))}
                </ul>
                <Link
                  to="/register"
                  className={`text-center rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                    plan.highlighted
                      ? "bg-accent hover:bg-accent-hover text-white"
                      : "bg-gray-100 hover:bg-gray-200 text-primary"
                  }`}
                >
                  Get Started
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-6 text-center text-sm text-gray-400 border-t border-gray-100">
        <p>© 2026 BidWise. Built for trade contractors.</p>
      </footer>
    </div>
  );
}
