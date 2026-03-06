import { CheckIcon } from "@heroicons/react/24/solid";

const STEPS = ["Upload", "Takeoff", "Estimate", "Proposal"];

export default function ProgressSteps({ current }) {
  return (
    <nav className="flex items-center gap-0 mb-8">
      {STEPS.map((step, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <div key={step} className="flex items-center flex-1 last:flex-none">
            <div
              className={`flex items-center justify-center w-8 h-8 rounded-full text-sm font-semibold flex-shrink-0 transition
                ${done ? "bg-brand-600 text-white" : active ? "bg-brand-50 border-2 border-brand-600 text-brand-600" : "bg-gray-100 text-gray-400"}`}
            >
              {done ? <CheckIcon className="w-4 h-4" /> : i + 1}
            </div>
            <span
              className={`ml-2 text-sm font-medium hidden sm:inline ${active ? "text-brand-600" : done ? "text-gray-700" : "text-gray-400"}`}
            >
              {step}
            </span>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-0.5 mx-3 ${done ? "bg-brand-600" : "bg-gray-200"}`} />
            )}
          </div>
        );
      })}
    </nav>
  );
}
