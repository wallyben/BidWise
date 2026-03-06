/**
 * Dashboard: list of projects with create/search capabilities.
 */
import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { projectsAPI } from "../utils/api";
import Layout from "../components/Layout";
import toast from "react-hot-toast";
import {
  PlusIcon,
  FolderOpenIcon,
  TrashIcon,
  DocumentDuplicateIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";

const STATUS_COLORS = {
  draft: "bg-gray-100 text-gray-600",
  processing: "bg-yellow-100 text-yellow-700",
  takeoff_ready: "bg-blue-100 text-blue-700",
  estimated: "bg-purple-100 text-purple-700",
  proposal_ready: "bg-green-100 text-green-700",
};

const STATUS_LABELS = {
  draft: "Draft",
  processing: "Processing",
  takeoff_ready: "Takeoff Ready",
  estimated: "Estimated",
  proposal_ready: "Proposal Ready",
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newProject, setNewProject] = useState({
    name: "",
    client_name: "",
    trade_type: user?.trade_type || "hvac",
  });

  const fetchProjects = useCallback(async () => {
    try {
      const { data } = await projectsAPI.list();
      setProjects(data);
    } catch {
      toast.error("Failed to load projects.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newProject.name.trim()) return;
    setCreating(true);
    try {
      const { data } = await projectsAPI.create(newProject);
      toast.success("Project created!");
      navigate(`/projects/${data.id}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Failed to create project.");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      await projectsAPI.delete(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
      toast.success("Project deleted.");
    } catch {
      toast.error("Failed to delete project.");
    }
  };

  const handleDuplicate = async (id) => {
    try {
      const { data } = await projectsAPI.duplicate(id);
      setProjects((prev) => [data, ...prev]);
      toast.success("Project duplicated!");
    } catch {
      toast.error("Failed to duplicate project.");
    }
  };

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.client_name || "").toLowerCase().includes(search.toLowerCase())
  );

  const stats = {
    total: projects.length,
    ready: projects.filter((p) => p.status === "proposal_ready").length,
    estimated: projects.filter((p) => ["estimated", "proposal_ready"].includes(p.status)).length,
    totalValue: projects.reduce((sum, p) => sum + (p.grand_total || 0), 0),
  };

  return (
    <Layout>
      <div className="p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-primary">
              Welcome back, {user?.full_name?.split(" ")[0] || "Contractor"}!
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              {projects.length} project{projects.length !== 1 ? "s" : ""} total
            </p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary"
          >
            <PlusIcon className="h-4 w-4" />
            New Project
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Projects", value: stats.total },
            { label: "Proposals Ready", value: stats.ready },
            { label: "Estimated", value: stats.estimated },
            { label: "Total Bid Value", value: `$${stats.totalValue.toLocaleString()}` },
          ].map(({ label, value }) => (
            <div key={label} className="card text-center py-4">
              <p className="text-2xl font-bold text-primary">{value}</p>
              <p className="text-xs text-gray-500 mt-1">{label}</p>
            </div>
          ))}
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <MagnifyingGlassIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search projects or clients…"
            className="input pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* Project list */}
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-accent" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="card text-center py-16">
            <FolderOpenIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-600 mb-2">
              {search ? "No projects match your search" : "No projects yet"}
            </h3>
            <p className="text-gray-400 text-sm mb-6">
              {search ? "Try a different search term." : "Create your first project to get started."}
            </p>
            {!search && (
              <button onClick={() => setShowCreateModal(true)} className="btn-primary mx-auto">
                <PlusIcon className="h-4 w-4" />
                Create First Project
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="table-header">Project</th>
                  <th className="table-header">Client</th>
                  <th className="table-header">Trade</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Bid Total</th>
                  <th className="table-header">Date</th>
                  <th className="table-header w-24">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((project) => (
                  <tr
                    key={project.id}
                    className="hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/projects/${project.id}`)}
                  >
                    <td className="table-cell font-medium text-primary">{project.name}</td>
                    <td className="table-cell text-gray-500">{project.client_name || "—"}</td>
                    <td className="table-cell">
                      <span className="badge bg-blue-50 text-blue-700">
                        {project.trade_type?.toUpperCase() || "—"}
                      </span>
                    </td>
                    <td className="table-cell">
                      <span
                        className={`badge ${STATUS_COLORS[project.status] || "bg-gray-100 text-gray-600"}`}
                      >
                        {STATUS_LABELS[project.status] || project.status}
                      </span>
                    </td>
                    <td className="table-cell font-medium">
                      {project.grand_total ? `$${project.grand_total.toLocaleString()}` : "—"}
                    </td>
                    <td className="table-cell text-gray-400 text-xs">
                      {new Date(project.updated_at).toLocaleDateString()}
                    </td>
                    <td className="table-cell">
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleDuplicate(project.id)}
                          className="p-1.5 text-gray-400 hover:text-accent hover:bg-blue-50 rounded"
                          title="Duplicate"
                        >
                          <DocumentDuplicateIcon className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(project.id, project.name)}
                          className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <TrashIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Project Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <h2 className="text-lg font-bold text-primary mb-4">New Project</h2>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="label">Project Name *</label>
                <input
                  className="input"
                  placeholder="e.g. Office HVAC Renovation"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  required
                  autoFocus
                />
              </div>
              <div>
                <label className="label">Client Name</label>
                <input
                  className="input"
                  placeholder="e.g. Acme Corporation"
                  value={newProject.client_name}
                  onChange={(e) => setNewProject({ ...newProject, client_name: e.target.value })}
                />
              </div>
              <div>
                <label className="label">Trade Type</label>
                <select
                  className="input"
                  value={newProject.trade_type}
                  onChange={(e) => setNewProject({ ...newProject, trade_type: e.target.value })}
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
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary flex-1 justify-center"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1 justify-center"
                  disabled={creating || !newProject.name.trim()}
                >
                  {creating ? "Creating…" : "Create Project"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
