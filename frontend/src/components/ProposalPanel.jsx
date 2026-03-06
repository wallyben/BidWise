/**
 * Phase 6: Proposal generation panel.
 */
import { useState } from "react";
import api from "../utils/api";
import Spinner from "./ui/Spinner";
import { toast } from "react-toastify";
import { DocumentArrowDownIcon, SparklesIcon } from "@heroicons/react/24/outline";

export default function ProposalPanel({ projectId, estimateDone }) {
  const [loading, setLoading] = useState(false);
  const [proposal, setProposal] = useState(null);

  const generate = async () => {
    if (!estimateDone) {
      toast.error("Compute an estimate first");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post(`/projects/${projectId}/proposal`);
      setProposal(data);
      toast.success("Proposal generated!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Proposal generation failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-4 mb-6">
        <button onClick={generate} className="btn-primary" disabled={loading || !estimateDone}>
          {loading ? <Spinner size="sm" /> : <SparklesIcon className="w-4 h-4" />}
          {loading ? "Generating…" : "Generate Proposal"}
        </button>
        {!estimateDone && (
          <span className="text-sm text-gray-400">Complete the Estimate step first.</span>
        )}
      </div>

      {proposal && (
        <div className="space-y-5">
          {/* GPT-4 summary */}
          <div className="card border-l-4 border-brand-500">
            <h3 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1">
              <SparklesIcon className="w-4 h-4 text-brand-500" />
              AI-Generated Summary
            </h3>
            <p className="text-sm text-gray-600 leading-relaxed whitespace-pre-line">
              {proposal.summary_text}
            </p>
          </div>

          {/* Download */}
          <a
            href={proposal.pdf_url}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-primary inline-flex"
          >
            <DocumentArrowDownIcon className="w-4 h-4" />
            Download PDF Proposal
          </a>
        </div>
      )}
    </div>
  );
}
