/**
 * Main project detail page.
 * Orchestrates: blueprint upload → AI takeoff → estimate → proposal.
 */
import { useState, useEffect, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { projectsAPI } from "../utils/api";
import Layout from "../components/Layout";
import BlueprintUpload from "../components/BlueprintUpload";
import BlueprintViewer from "../components/BlueprintViewer";
import TakeoffTable from "../components/TakeoffTable";
import EstimatePanel from "../components/EstimatePanel";
import toast from "react-hot-toast";
import {
  ArrowLeftIcon,
  BoltIcon,
  DocumentTextIcon,
  CpuChipIcon,
} from "@heroicons/react/24/outline";

const STEPS = [
  { key: "upload", label: "Blueprint", icon: DocumentTextIcon },
  { key: "takeoff", label: "AI Takeoff", icon: CpuChipIcon },
  { key: "estimate", label: "Estimate", icon: BoltIcon },
];

const STATUS_TO_STEP = {
  draft: "upload",
  processing: "upload",
  takeoff_ready: "takeoff",
  estimated: "estimate",
  proposal_ready: "estimate",
};

export default function ProjectPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [runningTakeoff, setRunningTakeoff] = useState(false);
  const [activeTab, setActiveTab] = useState("upload");

  const fetchProject = useCallback(async () => {
    try {
      const { data } = await projectsAPI.get(id);
      setProject(data);
      setActiveTab(STATUS_TO_STEP[data.status] || "upload");
    } catch {
      toast.error("Project not found.");
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    fetchProject();
  }, [fetchProject]);

  const handleUploadComplete = (updatedProject) => {
    setProject(updatedProject);
    setActiveTab("takeoff");
  };

  const handleRunTakeoff = async () => {
    setRunningTakeoff(true);
    try {
      const { data } = await projectsAPI.runTakeoff(id);
      setProject(data);
      setActiveTab("takeoff");
      toast.success(`Takeoff complete! Found ${data.takeoff_items?.length || 0} item types.`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Takeoff failed.");
    } finally {
      setRunningTakeoff(false);
    }
  };

  const handleItemUpdated = (updatedItem) => {
    setProject((prev) => ({
      ...prev,
      takeoff_items: prev.takeoff_items.map((i) =>
        i.id === updatedItem.id ? updatedItem : i
      ),
    }));
  };

  const handleEstimated = (estimateData) => {
    setProject((prev) => ({
      ...prev,
      status: "estimated",
      material_total: estimateData.material_subtotal,
      labor_total: estimateData.labor_subtotal,
      grand_total: estimateData.grand_total,
      markup_percent: estimateData.markup_percent,
      takeoff_items: estimateData.line_items,
    }));
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-accent" />
        </div>
      </Layout>
    );
  }

  const canRunTakeoff =
    project.status !== "draft" && project.pages?.length > 0 && !runningTakeoff;

  return (
    <Layout>
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <Link
            to="/dashboard"
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
          >
            <ArrowLeftIcon className="h-5 w-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold text-primary truncate">{project.name}</h1>
            <p className="text-sm text-gray-500">
              {project.client_name && `${project.client_name} · `}
              {project.trade_type?.toUpperCase()} ·{" "}
              {project.page_count > 0 && `${project.page_count} pages · `}
              {project.grand_total && `$${project.grand_total.toLocaleString()} estimated`}
            </p>
          </div>
          {/* Status badge */}
          <span className="badge bg-blue-100 text-blue-700 text-sm px-3 py-1">
            {project.status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
          </span>
        </div>

        {/* Step tabs */}
        <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 w-fit">
          {STEPS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeTab === key
                  ? "bg-white text-primary shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="space-y-6">
          {activeTab === "upload" && (
            <div className="grid lg:grid-cols-2 gap-6">
              <div>
                <h2 className="text-lg font-semibold text-primary mb-4">Upload Blueprint</h2>
                <BlueprintUpload
                  projectId={project.id}
                  onUploadComplete={handleUploadComplete}
                />
              </div>
              {project.pages?.length > 0 && (
                <div>
                  <h2 className="text-lg font-semibold text-primary mb-4">Uploaded Pages</h2>
                  <BlueprintViewer pages={project.pages} />
                </div>
              )}
            </div>
          )}

          {activeTab === "takeoff" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-primary">AI Takeoff</h2>
                <button
                  onClick={handleRunTakeoff}
                  disabled={!canRunTakeoff}
                  className="btn-primary"
                >
                  <CpuChipIcon className="h-4 w-4" />
                  {runningTakeoff ? "Running…" : "Run AI Takeoff"}
                </button>
              </div>

              {project.pages?.length > 0 && (
                <div className="mb-4">
                  <BlueprintViewer pages={project.pages} />
                </div>
              )}

              {project.takeoff_items?.length > 0 && (
                <>
                  <p className="text-sm text-gray-500">
                    {project.takeoff_items.length} item types detected. Edit quantities as needed.
                  </p>
                  <TakeoffTable
                    items={project.takeoff_items}
                    projectId={project.id}
                    onItemUpdated={handleItemUpdated}
                  />
                  <div className="flex justify-end mt-4">
                    <button
                      onClick={() => setActiveTab("estimate")}
                      className="btn-primary"
                    >
                      Continue to Estimate →
                    </button>
                  </div>
                </>
              )}

              {!project.takeoff_items?.length && project.pages?.length > 0 && (
                <div className="card text-center py-10 text-gray-500">
                  <CpuChipIcon className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                  <p className="font-medium">Ready to analyze</p>
                  <p className="text-sm mt-1">Click "Run AI Takeoff" to detect objects.</p>
                </div>
              )}

              {!project.pages?.length && (
                <div className="card text-center py-10 text-gray-500">
                  <p>Upload a blueprint first.</p>
                  <button
                    onClick={() => setActiveTab("upload")}
                    className="mt-3 btn-secondary mx-auto"
                  >
                    ← Back to Upload
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === "estimate" && (
            <div className="grid lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2">
                <h2 className="text-lg font-semibold text-primary mb-4">Cost Breakdown</h2>
                {project.takeoff_items?.length > 0 ? (
                  <TakeoffTable
                    items={project.takeoff_items}
                    projectId={project.id}
                    onItemUpdated={handleItemUpdated}
                  />
                ) : (
                  <div className="card text-center py-10 text-gray-400">
                    Run AI takeoff first.
                    <button
                      onClick={() => setActiveTab("takeoff")}
                      className="mt-3 btn-secondary mx-auto"
                    >
                      ← AI Takeoff
                    </button>
                  </div>
                )}
              </div>
              <div>
                <h2 className="text-lg font-semibold text-primary mb-4">Summary & Proposal</h2>
                <EstimatePanel
                  project={project}
                  onEstimated={handleEstimated}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
