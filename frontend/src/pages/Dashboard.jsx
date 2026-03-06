import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../utils/api";
import { date } from "../utils/format";
import Spinner from "../components/ui/Spinner";
import EmptyState from "../components/ui/EmptyState";
import { toast } from "react-toastify";
import {
  FolderOpenIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";

const STATUS_COLORS = {
  draft: "bg-gray-100 text-gray-600",
  processing: "bg-yellow-100 text-yellow-700",
  complete: "bg-green-100 text-green-700",
};

const TRADE_LABEL = {
  hvac: "HVAC",
  electrical: "Electrical",
  plumbing: "Plumbing",
  general: "General",
};

export default function Dashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: "", client_name: "", trade: "hvac" });

  const fetchProjects = async () => {
    try {
      const { data } = await api.get("/projects/");
      setProjects(data);
    } catch {
      toast.error("Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchProjects(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await api.post("/projects/", form);
      setProjects([data, ...projects]);
      setShowModal(false);
      setForm({ name: "", client_name: "", trade: "hvac" });
      toast.success("Project created!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create project");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this project? This cannot be undone.")) return;
    try {
      await api.delete(`/projects/${id}`);
      setProjects(projects.filter((p) => p.id !== id));
      toast.success("Project deleted");
    } catch {
      toast.error("Failed to delete project");
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-10">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-gray-500 text-sm mt-1">Manage your blueprint takeoffs and bids</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary">
          <PlusIcon className="w-4 h-4" />
          New Project
        </button>
      </div>

      {/* Project grid */}
      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" /></div>
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderOpenIcon}
          title="No projects yet"
          description="Create your first project and upload a blueprint to get started."
          action={
            <button onClick={() => setShowModal(true)} className="btn-primary">
              <PlusIcon className="w-4 h-4" />
              Create project
            </button>
          }
        />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="card hover:shadow-md transition flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <span className={`badge ${STATUS_COLORS[p.status]} mb-2`}>{p.status}</span>
                  <h3 className="font-semibold text-gray-900 leading-tight">{p.name}</h3>
                  {p.client_name && <p className="text-sm text-gray-500 mt-0.5">{p.client_name}</p>}
                </div>
                <button
                  onClick={() => handleDelete(p.id)}
                  className="text-gray-300 hover:text-red-500 transition ml-2 flex-shrink-0"
                  title="Delete project"
                >
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2 mt-auto pt-4 border-t border-gray-100">
                <span className="badge bg-blue-50 text-blue-600">{TRADE_LABEL[p.trade]}</span>
                <span className="text-xs text-gray-400 ml-auto">{date(p.created_at)}</span>
              </div>
              <Link
                to={`/project/${p.id}`}
                className="btn-primary w-full mt-3 text-sm"
              >
                Open project
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* New project modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
            <h2 className="text-lg font-bold mb-5">New Project</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Project name *</label>
                <input
                  className="input"
                  placeholder="Office HVAC Renovation"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Client name</label>
                <input
                  className="input"
                  placeholder="Acme Corp"
                  value={form.client_name}
                  onChange={(e) => setForm({ ...form, client_name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Trade</label>
                <select
                  className="input"
                  value={form.trade}
                  onChange={(e) => setForm({ ...form, trade: e.target.value })}
                >
                  <option value="hvac">HVAC</option>
                  <option value="electrical">Electrical</option>
                  <option value="plumbing">Plumbing</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="btn-secondary flex-1"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary flex-1" disabled={creating}>
                  {creating ? <Spinner size="sm" /> : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
