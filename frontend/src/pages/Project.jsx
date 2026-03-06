/**
 * Main project workspace — orchestrates all phases in a step-by-step UI.
 */
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import api from "../utils/api";
import Spinner from "../components/ui/Spinner";
import ProgressSteps from "../components/ui/ProgressSteps";
import BlueprintUpload from "../components/BlueprintUpload";
import TakeoffTable from "../components/TakeoffTable";
import EstimatePanel from "../components/EstimatePanel";
import ProposalPanel from "../components/ProposalPanel";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";

const STEP = { UPLOAD: 0, TAKEOFF: 1, ESTIMATE: 2, PROPOSAL: 3 };

export default function Project() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(STEP.UPLOAD);
  const [takeoffItems, setTakeoffItems] = useState([]);
  const [estimateDone, setEstimateDone] = useState(false);

  useEffect(() => {
    api
      .get(`/projects/${id}`)
      .then(({ data }) => { setProject(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="flex justify-center py-24"><Spinner size="lg" /></div>;
  if (!project) return <div className="text-center py-24 text-gray-500">Project not found.</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      {/* Breadcrumb */}
      <Link to="/dashboard" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-brand-600 mb-6 transition">
        <ArrowLeftIcon className="w-4 h-4" />
        Back to dashboard
      </Link>

      {/* Project header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold">{project.name}</h1>
        {project.client_name && (
          <p className="text-gray-500 text-sm mt-1">Client: {project.client_name}</p>
        )}
      </div>

      {/* Steps navigator */}
      <ProgressSteps current={step} />

      {/* Step panels */}
      <div className="card">
        {step === STEP.UPLOAD && (
          <div>
            <h2 className="text-lg font-semibold mb-4">Upload Blueprint</h2>
            <BlueprintUpload
              projectId={id}
              onUploadComplete={(pages) => {
                if (pages.length) setStep(STEP.TAKEOFF);
              }}
            />
            {step === STEP.UPLOAD && (
              <div className="mt-4 text-right">
                <button onClick={() => setStep(STEP.TAKEOFF)} className="btn-secondary text-sm">
                  Skip upload →
                </button>
              </div>
            )}
          </div>
        )}

        {step === STEP.TAKEOFF && (
          <div>
            <TakeoffTable
              projectId={id}
              onTakeoffDone={(items) => {
                setTakeoffItems(items);
              }}
            />
            <div className="flex justify-between mt-6 pt-4 border-t border-gray-100">
              <button onClick={() => setStep(STEP.UPLOAD)} className="btn-secondary">
                ← Back
              </button>
              <button
                onClick={() => setStep(STEP.ESTIMATE)}
                className="btn-primary"
                disabled={!takeoffItems.length}
              >
                Next: Estimate →
              </button>
            </div>
          </div>
        )}

        {step === STEP.ESTIMATE && (
          <div>
            <EstimatePanel
              projectId={id}
              takeoffItems={takeoffItems}
              onEstimateDone={(est) => {
                setEstimateDone(true);
              }}
            />
            <div className="flex justify-between mt-6 pt-4 border-t border-gray-100">
              <button onClick={() => setStep(STEP.TAKEOFF)} className="btn-secondary">
                ← Back
              </button>
              <button
                onClick={() => setStep(STEP.PROPOSAL)}
                className="btn-primary"
                disabled={!estimateDone}
              >
                Next: Proposal →
              </button>
            </div>
          </div>
        )}

        {step === STEP.PROPOSAL && (
          <div>
            <h2 className="text-lg font-semibold mb-4">Generate Proposal</h2>
            <ProposalPanel projectId={id} estimateDone={estimateDone} />
            <div className="flex mt-6 pt-4 border-t border-gray-100">
              <button onClick={() => setStep(STEP.ESTIMATE)} className="btn-secondary">
                ← Back
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
