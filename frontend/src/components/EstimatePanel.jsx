/**
 * Phase 5: Pricing & labour estimate panel.
 */
import { useState } from "react";
import api from "../utils/api";
import Spinner from "./ui/Spinner";
import { currency } from "../utils/format";
import { toast } from "react-toastify";
import { CalculatorIcon } from "@heroicons/react/24/outline";

export default function EstimatePanel({ projectId, takeoffItems, onEstimateDone }) {
  const [loading, setLoading] = useState(false);
  const [estimate, setEstimate] = useState(null);
  const [settings, setSettings] = useState({ overhead_pct: 20, hourly_rate: 85 });

  const computeEstimate = async () => {
    if (!takeoffItems?.length) {
      toast.error("Run a takeoff first");
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post(`/projects/${projectId}/estimate`, {
        items: takeoffItems,
        ...settings,
      });
      setEstimate(data);
      onEstimateDone(data);
      toast.success("Estimate computed!");
    } catch (err) {
      toast.error(err.response?.data?.detail || "Estimate failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Controls */}
      <div className="flex flex-wrap items-end gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Hourly rate ($/hr)</label>
          <input
            type="number"
            className="input w-32"
            value={settings.hourly_rate}
            min={0}
            onChange={(e) => setSettings({ ...settings, hourly_rate: parseFloat(e.target.value) })}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Overhead & profit (%)</label>
          <input
            type="number"
            className="input w-28"
            value={settings.overhead_pct}
            min={0}
            max={100}
            onChange={(e) => setSettings({ ...settings, overhead_pct: parseFloat(e.target.value) })}
          />
        </div>
        <button onClick={computeEstimate} className="btn-primary" disabled={loading}>
          {loading ? <Spinner size="sm" /> : <CalculatorIcon className="w-4 h-4" />}
          {loading ? "Computing…" : "Compute Estimate"}
        </button>
      </div>

      {estimate && (
        <div className="space-y-6">
          {/* Materials */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Materials</h3>
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium text-gray-600">Item</th>
                    <th className="px-4 py-2 font-medium text-gray-600 text-right">Qty</th>
                    <th className="px-4 py-2 font-medium text-gray-600 text-right">Unit Cost</th>
                    <th className="px-4 py-2 font-medium text-gray-600 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {estimate.materials.map((m, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-2">{m.label}</td>
                      <td className="px-4 py-2 text-right font-mono">{m.quantity}</td>
                      <td className="px-4 py-2 text-right font-mono">{currency(m.unit_cost)}</td>
                      <td className="px-4 py-2 text-right font-mono font-medium">{currency(m.total_cost)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-50 font-semibold">
                    <td colSpan={3} className="px-4 py-2 text-right text-gray-600">Subtotal</td>
                    <td className="px-4 py-2 text-right">{currency(estimate.material_subtotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Labor */}
          <div>
            <h3 className="text-sm font-semibold text-gray-700 mb-2">Labor</h3>
            <div className="overflow-x-auto rounded-xl border border-gray-200">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 text-left">
                  <tr>
                    <th className="px-4 py-2 font-medium text-gray-600">Item</th>
                    <th className="px-4 py-2 font-medium text-gray-600 text-right">Hours</th>
                    <th className="px-4 py-2 font-medium text-gray-600 text-right">Rate</th>
                    <th className="px-4 py-2 font-medium text-gray-600 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {estimate.labor.map((l, i) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-2">{l.label}</td>
                      <td className="px-4 py-2 text-right font-mono">{l.total_hours.toFixed(1)}</td>
                      <td className="px-4 py-2 text-right font-mono">{currency(l.hourly_rate)}/hr</td>
                      <td className="px-4 py-2 text-right font-mono font-medium">{currency(l.total_cost)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-50 font-semibold">
                    <td colSpan={3} className="px-4 py-2 text-right text-gray-600">Subtotal</td>
                    <td className="px-4 py-2 text-right">{currency(estimate.labor_subtotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Summary totals */}
          <div className="card max-w-sm ml-auto">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Materials</span>
                <span className="font-medium">{currency(estimate.material_subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Labor</span>
                <span className="font-medium">{currency(estimate.labor_subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Overhead &amp; Profit ({estimate.overhead_pct}%)</span>
                <span className="font-medium">{currency(estimate.overhead_amount)}</span>
              </div>
              <div className="border-t pt-2 flex justify-between text-base font-bold text-brand-600">
                <span>TOTAL</span>
                <span>{currency(estimate.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
