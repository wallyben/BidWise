/**
 * Phase 4: Takeoff results table.
 * Displays AI-detected quantities with confidence badges.
 * Allows user to override quantities inline.
 */
import { useState } from "react";
import api from "../utils/api";
import Spinner from "./ui/Spinner";
import { toast } from "react-toastify";
import { PencilIcon, CheckIcon, XMarkIcon, SparklesIcon } from "@heroicons/react/24/outline";

const CONF_COLOR = (c) => {
  if (c >= 0.85) return "bg-green-100 text-green-700";
  if (c >= 0.65) return "bg-yellow-100 text-yellow-700";
  return "bg-red-100 text-red-700";
};

export default function TakeoffTable({ projectId, onTakeoffDone }) {
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const [editIdx, setEditIdx] = useState(null);
  const [editVal, setEditVal] = useState("");

  const runTakeoff = async () => {
    setLoading(true);
    try {
      const { data } = await api.post(`/projects/${projectId}/takeoff`);
      setItems(data.summary);
      onTakeoffDone(data.summary);
      toast.success("Takeoff complete!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Takeoff failed");
    } finally {
      setLoading(false);
    }
  };

  const saveEdit = (idx) => {
    const qty = parseFloat(editVal);
    if (isNaN(qty) || qty < 0) { toast.error("Enter a valid quantity"); return; }
    const updated = [...items];
    updated[idx] = { ...updated[idx], quantity: qty };
    setItems(updated);
    onTakeoffDone(updated);
    setEditIdx(null);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">AI Takeoff</h2>
        <button onClick={runTakeoff} className="btn-primary" disabled={loading}>
          {loading ? <Spinner size="sm" /> : <SparklesIcon className="w-4 h-4" />}
          {loading ? "Running…" : "Run Takeoff"}
        </button>
      </div>

      {items.length === 0 && !loading && (
        <div className="text-center py-10 text-gray-400 text-sm">
          Click "Run Takeoff" to analyse the blueprint pages.
        </div>
      )}

      {items.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="px-4 py-3 font-medium text-gray-600">Item</th>
                <th className="px-4 py-3 font-medium text-gray-600 text-right">Quantity</th>
                <th className="px-4 py-3 font-medium text-gray-600">Unit</th>
                <th className="px-4 py-3 font-medium text-gray-600">Confidence</th>
                <th className="px-4 py-3 font-medium text-gray-600 text-center">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {items.map((item, i) => (
                <tr key={i} className="hover:bg-gray-50 transition">
                  <td className="px-4 py-3 font-medium text-gray-800">{item.notes || item.label}</td>
                  <td className="px-4 py-3 text-right font-mono">
                    {editIdx === i ? (
                      <input
                        type="number"
                        className="input w-24 text-right py-1 text-sm"
                        value={editVal}
                        onChange={(e) => setEditVal(e.target.value)}
                        autoFocus
                      />
                    ) : (
                      item.quantity.toFixed(0)
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{item.unit.replace("_", " ")}</td>
                  <td className="px-4 py-3">
                    <span className={`badge ${CONF_COLOR(item.confidence)}`}>
                      {(item.confidence * 100).toFixed(0)}%
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {editIdx === i ? (
                      <div className="flex items-center justify-center gap-1">
                        <button onClick={() => saveEdit(i)} className="text-green-600 hover:text-green-800">
                          <CheckIcon className="w-4 h-4" />
                        </button>
                        <button onClick={() => setEditIdx(null)} className="text-gray-400 hover:text-gray-600">
                          <XMarkIcon className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => { setEditIdx(i); setEditVal(String(item.quantity)); }}
                        className="text-gray-300 hover:text-brand-600"
                      >
                        <PencilIcon className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
