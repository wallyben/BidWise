/**
 * Estimate panel: cost breakdown, markup control, proposal generation.
 * Phases 5 & 6.
 */
import { useState } from "react";
import { projectsAPI } from "../utils/api";
import { useAuth } from "../hooks/useAuth";
import toast from "react-hot-toast";
import { DocumentArrowDownIcon, CalculatorIcon } from "@heroicons/react/24/outline";

function LineItem({ label, value, bold, accent }) {
  return (
    <div
      className={`flex justify-between py-2 border-b border-gray-100 last:border-0 ${
        bold ? "font-bold" : ""
      } ${accent ? "text-accent" : ""}`}
    >
      <span className={bold ? "text-primary" : "text-gray-600"}>{label}</span>
      <span className={bold ? "text-primary text-lg" : ""}>{value}</span>
    </div>
  );
}

export default function EstimatePanel({ project, onEstimated }) {
  const { user } = useAuth();
  const [markup, setMarkup] = useState(project.markup_percent || 20);
  const [laborRate, setLaborRate] = useState(
    parseFloat(user?.labor_rate_per_hour || 75)
  );
  const [estimating, setEstimating] = useState(false);
  const [generatingProposal, setGeneratingProposal] = useState(false);
  const [estimate, setEstimate] = useState(null);

  const handleEstimate = async () => {
    setEstimating(true);
    try {
      const { data } = await projectsAPI.generateEstimate(project.id, {
        markup_percent: markup,
        labor_rate_per_hour: laborRate,
      });
      setEstimate(data);
      onEstimated(data);
      toast.success("Estimate calculated!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Estimation failed.");
    } finally {
      setEstimating(false);
    }
  };

  const handleGenerateProposal = async () => {
    setGeneratingProposal(true);
    try {
      const response = await projectsAPI.generateProposal(project.id);
      const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${project.name}_proposal.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("Proposal downloaded!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Proposal generation failed.");
    } finally {
      setGeneratingProposal(false);
    }
  };

  const displayEstimate = estimate || {
    material_subtotal: project.material_total || 0,
    labor_subtotal: project.labor_total || 0,
    subtotal: (project.material_total || 0) + (project.labor_total || 0),
    markup_percent: project.markup_percent || 20,
    markup_amount:
      ((project.material_total || 0) + (project.labor_total || 0)) *
      ((project.markup_percent || 20) / 100),
    grand_total: project.grand_total || 0,
  };

  const hasEstimate = project.status === "estimated" || project.status === "proposal_ready" || estimate;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="card">
        <h3 className="font-semibold text-primary mb-4">Estimate Settings</h3>
        <div className="grid grid-cols-2 gap-4 mb-5">
          <div>
            <label className="label">Labor Rate ($/hr)</label>
            <input
              type="number"
              className="input"
              value={laborRate}
              min={0}
              step={5}
              onChange={(e) => setLaborRate(parseFloat(e.target.value) || 0)}
            />
          </div>
          <div>
            <label className="label">Markup (%)</label>
            <input
              type="number"
              className="input"
              value={markup}
              min={0}
              max={200}
              step={1}
              onChange={(e) => setMarkup(parseFloat(e.target.value) || 0)}
            />
          </div>
        </div>
        <button
          onClick={handleEstimate}
          disabled={estimating}
          className="btn-primary w-full justify-center"
        >
          <CalculatorIcon className="h-4 w-4" />
          {estimating ? "Calculating…" : "Calculate Estimate"}
        </button>
      </div>

      {/* Cost breakdown */}
      {hasEstimate && (
        <div className="card">
          <h3 className="font-semibold text-primary mb-4">Cost Breakdown</h3>
          <LineItem
            label="Material Subtotal"
            value={`$${(displayEstimate.material_subtotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
          />
          <LineItem
            label="Labor Subtotal"
            value={`$${(displayEstimate.labor_subtotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
          />
          <LineItem
            label="Subtotal"
            value={`$${(displayEstimate.subtotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
          />
          <LineItem
            label={`Markup (${displayEstimate.markup_percent || markup}%)`}
            value={`$${(displayEstimate.markup_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
          />
          <LineItem
            label="GRAND TOTAL"
            value={`$${(displayEstimate.grand_total || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`}
            bold
            accent
          />
        </div>
      )}

      {/* Proposal generation */}
      {hasEstimate && (
        <div className="card border-accent border-2">
          <h3 className="font-semibold text-primary mb-2">Generate Proposal</h3>
          <p className="text-sm text-gray-500 mb-4">
            GPT-4 will write a professional summary. ReportLab will generate a polished PDF ready
            to send to your client.
          </p>
          <button
            onClick={handleGenerateProposal}
            disabled={generatingProposal}
            className="btn-primary w-full justify-center"
          >
            <DocumentArrowDownIcon className="h-4 w-4" />
            {generatingProposal ? "Generating PDF…" : "Generate & Download Proposal"}
          </button>
        </div>
      )}
    </div>
  );
}
