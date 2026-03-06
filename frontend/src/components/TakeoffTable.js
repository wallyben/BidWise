/**
 * Editable takeoff items table.
 * Phase 4: display AI-detected quantities, allow manual override.
 */
import { useState } from "react";
import { projectsAPI } from "../utils/api";
import toast from "react-hot-toast";
import { PencilIcon, CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";

function ConfidenceBadge({ score }) {
  const pct = Math.round((score || 0) * 100);
  const color =
    pct >= 80 ? "bg-green-100 text-green-700" : pct >= 60 ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700";
  return <span className={`badge ${color}`}>{pct}%</span>;
}

function EditableRow({ item, projectId, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({
    quantity: item.quantity,
    unit_material_cost: item.unit_material_cost || 0,
    labor_hours_per_unit: item.labor_hours_per_unit || 0,
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const { data } = await projectsAPI.updateItem(projectId, item.id, draft);
      onUpdated(data);
      setEditing(false);
      toast.success("Item updated.");
    } catch {
      toast.error("Failed to update item.");
    } finally {
      setSaving(false);
    }
  };

  const materialTotal = (draft.quantity * (draft.unit_material_cost || 0)).toFixed(2);
  const laborHrsTotal = (draft.quantity * (draft.labor_hours_per_unit || 0)).toFixed(1);

  return (
    <tr className={`hover:bg-gray-50 transition-colors ${item.is_manually_overridden ? "bg-yellow-50" : ""}`}>
      <td className="table-cell font-medium">
        {item.description || item.item_class}
        {item.is_manually_overridden && (
          <span className="ml-2 badge bg-yellow-100 text-yellow-700">edited</span>
        )}
      </td>
      <td className="table-cell">
        {editing ? (
          <input
            type="number"
            className="input w-20 text-right"
            value={draft.quantity}
            min={0}
            step={0.5}
            onChange={(e) => setDraft({ ...draft, quantity: parseFloat(e.target.value) || 0 })}
          />
        ) : (
          <span>{item.quantity}</span>
        )}
      </td>
      <td className="table-cell">{item.unit}</td>
      <td className="table-cell">
        {editing ? (
          <input
            type="number"
            className="input w-24 text-right"
            value={draft.unit_material_cost}
            min={0}
            step={0.01}
            onChange={(e) =>
              setDraft({ ...draft, unit_material_cost: parseFloat(e.target.value) || 0 })
            }
          />
        ) : (
          <span>${(item.unit_material_cost || 0).toFixed(2)}</span>
        )}
      </td>
      <td className="table-cell font-medium">${parseFloat(materialTotal).toLocaleString()}</td>
      <td className="table-cell">
        {editing ? (
          <input
            type="number"
            className="input w-20 text-right"
            value={draft.labor_hours_per_unit}
            min={0}
            step={0.25}
            onChange={(e) =>
              setDraft({ ...draft, labor_hours_per_unit: parseFloat(e.target.value) || 0 })
            }
          />
        ) : (
          <span>{(item.labor_hours_per_unit || 0).toFixed(2)} hr</span>
        )}
      </td>
      <td className="table-cell">{laborHrsTotal} hrs</td>
      <td className="table-cell">
        <ConfidenceBadge score={item.confidence_avg} />
      </td>
      <td className="table-cell">
        {editing ? (
          <div className="flex gap-1">
            <button
              onClick={handleSave}
              disabled={saving}
              className="p-1.5 bg-green-100 text-green-600 rounded hover:bg-green-200"
            >
              <CheckIcon className="h-4 w-4" />
            </button>
            <button
              onClick={() => setEditing(false)}
              className="p-1.5 bg-gray-100 text-gray-500 rounded hover:bg-gray-200"
            >
              <XMarkIcon className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => setEditing(true)}
            className="p-1.5 text-gray-400 hover:text-accent hover:bg-blue-50 rounded"
          >
            <PencilIcon className="h-4 w-4" />
          </button>
        )}
      </td>
    </tr>
  );
}

export default function TakeoffTable({ items, projectId, onItemUpdated }) {
  if (!items || items.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400 text-sm">
        No takeoff items. Run AI takeoff to detect objects.
      </div>
    );
  }

  const totalMaterial = items.reduce((s, i) => s + (i.total_material_cost || 0), 0);
  const totalLaborHrs = items.reduce((s, i) => s + (i.total_labor_hours || 0), 0);

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200">
      <table className="w-full">
        <thead className="bg-gray-50 border-b border-gray-200">
          <tr>
            <th className="table-header">Item</th>
            <th className="table-header">Qty</th>
            <th className="table-header">Unit</th>
            <th className="table-header">Unit Cost</th>
            <th className="table-header">Material $</th>
            <th className="table-header">Labor/Unit</th>
            <th className="table-header">Total Hrs</th>
            <th className="table-header">Confidence</th>
            <th className="table-header w-16">Edit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {items.map((item) => (
            <EditableRow
              key={item.id}
              item={item}
              projectId={projectId}
              onUpdated={onItemUpdated}
            />
          ))}
        </tbody>
        <tfoot className="bg-gray-50 border-t-2 border-gray-200">
          <tr>
            <td className="table-cell font-bold text-primary" colSpan={4}>
              Totals
            </td>
            <td className="table-cell font-bold text-primary">
              ${totalMaterial.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </td>
            <td />
            <td className="table-cell font-bold text-primary">{totalLaborHrs.toFixed(1)} hrs</td>
            <td colSpan={2} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
