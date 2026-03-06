import { Link } from "react-router-dom";
import {
  BoltIcon,
  DocumentMagnifyingGlassIcon,
  CurrencyDollarIcon,
  DocumentTextIcon,
} from "@heroicons/react/24/outline";

const features = [
  {
    icon: DocumentMagnifyingGlassIcon,
    title: "AI Blueprint Takeoff",
    desc: "Upload any PDF blueprint. Our YOLOv8 vision model detects ducts, fixtures, pipes and more — in seconds.",
  },
  {
    icon: CurrencyDollarIcon,
    title: "Real-Time Pricing",
    desc: "Material costs pulled from supplier catalogues. Labour hours calculated automatically.",
  },
  {
    icon: DocumentTextIcon,
    title: "Instant Proposals",
    desc: "GPT-4 writes a professional summary. ReportLab renders a polished PDF — ready to send.",
  },
];

export default function Home() {
  return (
    <div>
      {/* Hero */}
      <section className="bg-gradient-to-br from-brand-900 to-brand-600 text-white py-24 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full text-sm mb-6">
            <BoltIcon className="w-4 h-4 text-yellow-300" />
            Save 90 minutes per project
          </div>
          <h1 className="text-5xl font-bold mb-6 leading-tight">
            Turn blueprints into bids.
            <br />
            <span className="text-yellow-300">Instantly.</span>
          </h1>
          <p className="text-xl text-blue-100 mb-10 max-w-2xl mx-auto">
            BidWise automates quantity takeoffs, material pricing, and proposal generation for HVAC,
            electrical, and plumbing contractors.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/register" className="btn-primary text-base px-6 py-3">
              Start for free
            </Link>
            <Link to="/pricing" className="btn-secondary text-base px-6 py-3 !text-white !bg-white/10 !border-white/30">
              See pricing
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">Everything you need to bid faster</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {features.map((f) => (
              <div key={f.title} className="card text-center hover:shadow-md transition">
                <f.icon className="w-10 h-10 text-brand-600 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
                <p className="text-gray-500 text-sm">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand-50 py-16 px-4 text-center">
        <h2 className="text-2xl font-bold mb-3">Ready to win more bids?</h2>
        <p className="text-gray-600 mb-6">Join trade contractors who bid smarter with BidWise.</p>
        <Link to="/register" className="btn-primary px-8 py-3 text-base">
          Get started free
        </Link>
      </section>
    </div>
  );
}
