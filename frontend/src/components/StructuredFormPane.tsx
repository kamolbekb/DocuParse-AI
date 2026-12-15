import { useState } from "react";
import { AlertTriangle, CheckCircle2, Plus, RefreshCw, Trash2 } from "lucide-react";
import type { DocumentRecord, InvoiceLineItem, ResumeWorkHistory, SchemaField } from "../types";
import { ConfidenceBadge } from "./ConfidenceBadge";

interface StructuredFormPaneProps {
  doc: DocumentRecord;
  schemaFields: SchemaField[];
  extractedData: Record<string, unknown>;
  onChange: (nextData: Record<string, unknown>) => void;
  onFieldFocus: (fieldName: string | null) => void;
}

const SKIP_GENERIC_FIELDS = new Set(["line_items", "key_obligations", "skills", "work_history"]);

export function StructuredFormPane({
  doc,
  schemaFields,
  extractedData,
  onChange,
  onFieldFocus,
}: StructuredFormPaneProps) {
  const [newSkill, setNewSkill] = useState("");
  const confidences = doc.field_confidences || {};

  const updateField = (name: string, value: unknown) => {
    onChange({ ...extractedData, [name]: value });
  };

  // Merge schemaFields with any extra keys present in extractedData
  const fieldDefs: SchemaField[] = [...schemaFields];
  const knownNames = new Set(fieldDefs.map((f) => f.name));
  for (const key of Object.keys(extractedData)) {
    if (!knownNames.has(key)) {
      fieldDefs.push({
        name: key,
        label: key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        data_type: typeof extractedData[key] === "number" ? "number" : typeof extractedData[key] === "boolean" ? "boolean" : "string",
        description: "",
        required: false,
        is_custom: true,
      });
    }
  }

  const scalarFields = fieldDefs.filter((f) => !SKIP_GENERIC_FIELDS.has(f.name));

  return (
    <div className="space-y-6">
      {/* Scalar Fields Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        {scalarFields.map((field) => {
          const val = extractedData[field.name];
          const conf = confidences[field.name] ?? doc.overall_confidence;
          const isLong =
            field.name === "summary" ||
            field.name === "termination_clause" ||
            (typeof val === "string" && val.length > 65);

          return (
            <div
              key={field.name}
              onMouseEnter={() => onFieldFocus(field.name)}
              onMouseLeave={() => onFieldFocus(null)}
              className={isLong ? "sm:col-span-2" : ""}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="text-xs font-medium text-slate-700 dark:text-zinc-300 flex items-center gap-1.5">
                  <span>{field.label}</span>
                  {field.is_custom && (
                    <span className="text-[10px] font-mono px-1 py-0.2 rounded bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                      custom
                    </span>
                  )}
                </label>
                <ConfidenceBadge score={conf} />
              </div>

              {field.data_type === "boolean" ? (
                <button
                  type="button"
                  onFocus={() => onFieldFocus(field.name)}
                  onClick={() => updateField(field.name, !Boolean(val))}
                  className={`w-full flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                    Boolean(val)
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : "border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  <span>{Boolean(val) ? "Enabled / True" : "Disabled / False"}</span>
                  <span className="font-mono text-[11px]">{String(Boolean(val))}</span>
                </button>
              ) : isLong ? (
                <textarea
                  rows={2}
                  value={String(val ?? "")}
                  onFocus={() => onFieldFocus(field.name)}
                  onChange={(e) => updateField(field.name, e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-zinc-700/90 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              ) : (
                <input
                  type={field.data_type === "number" ? "number" : "text"}
                  step={field.data_type === "number" ? "any" : undefined}
                  value={val === undefined || val === null ? "" : String(val)}
                  onFocus={() => onFieldFocus(field.name)}
                  onChange={(e) => {
                    const nextVal =
                      field.data_type === "number"
                        ? e.target.value === ""
                          ? 0
                          : Number(e.target.value)
                        : e.target.value;
                    updateField(field.name, nextVal);
                  }}
                  className={`w-full rounded-lg border px-3 py-2 text-xs text-slate-900 dark:text-zinc-100 bg-white dark:bg-zinc-950 focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                    field.data_type === "number" || field.data_type === "date" ? "font-mono" : ""
                  } ${
                    conf < 0.85
                      ? "border-amber-500/60 dark:border-amber-500/50"
                      : "border-slate-300 dark:border-zinc-700/90"
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Invoice Line-Item Editor + Math Validation */}
      {doc.doc_type === "invoice" && (
        <InvoiceLineItemsEditor
          extractedData={extractedData}
          confidence={confidences.line_items ?? 0.95}
          onChange={onChange}
          onFieldFocus={onFieldFocus}
        />
      )}

      {/* Contract Obligations Editor */}
      {doc.doc_type === "contract" && (
        <div
          onMouseEnter={() => onFieldFocus("key_obligations")}
          onMouseLeave={() => onFieldFocus(null)}
          className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-zinc-800"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Key Obligations &amp; SLAs
              </span>
              <ConfidenceBadge score={confidences.key_obligations ?? 0.92} />
            </div>
            <button
              type="button"
              onClick={() => {
                const list = Array.isArray(extractedData.key_obligations) ? [...extractedData.key_obligations] : [];
                list.push("");
                updateField("key_obligations", list);
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> Add Obligation
            </button>
          </div>
          <div className="space-y-2">
            {(Array.isArray(extractedData.key_obligations) ? extractedData.key_obligations : []).map((ob, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  value={String(ob)}
                  onChange={(e) => {
                    const next = [...(extractedData.key_obligations as string[])];
                    next[idx] = e.target.value;
                    updateField("key_obligations", next);
                  }}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs text-slate-900 dark:text-zinc-100"
                />
                <button
                  type="button"
                  onClick={() => {
                    const next = (extractedData.key_obligations as string[]).filter((_, i) => i !== idx);
                    updateField("key_obligations", next);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Resume Skills & Work History Editors */}
      {doc.doc_type === "resume" && (
        <div className="space-y-5 pt-2 border-t border-slate-200 dark:border-zinc-800">
          <div
            onMouseEnter={() => onFieldFocus("skills")}
            onMouseLeave={() => onFieldFocus(null)}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                Skills
              </span>
              <ConfidenceBadge score={confidences.skills ?? 0.95} />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Array.isArray(extractedData.skills) ? extractedData.skills : []).map((skill, idx) => (
                <span
                  key={idx}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-mono bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20"
                >
                  {String(skill)}
                  <button
                    type="button"
                    onClick={() => {
                      const next = (extractedData.skills as string[]).filter((_, i) => i !== idx);
                      updateField("skills", next);
                    }}
                    className="hover:text-rose-500"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSkill}
                onChange={(e) => setNewSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newSkill.trim()) {
                    e.preventDefault();
                    const next = [...((extractedData.skills as string[]) || []), newSkill.trim()];
                    updateField("skills", next);
                    setNewSkill("");
                  }
                }}
                placeholder="Add skill & press Enter"
                className="flex-1 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSkill.trim()) return;
                  const next = [...((extractedData.skills as string[]) || []), newSkill.trim()];
                  updateField("skills", next);
                  setNewSkill("");
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-xs font-medium hover:bg-slate-200 dark:hover:bg-zinc-700"
              >
                Add
              </button>
            </div>
          </div>

          <div
            onMouseEnter={() => onFieldFocus("work_history")}
            onMouseLeave={() => onFieldFocus(null)}
            className="space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Work History
                </span>
                <ConfidenceBadge score={confidences.work_history ?? 0.93} />
              </div>
              <button
                type="button"
                onClick={() => {
                  const list = Array.isArray(extractedData.work_history)
                    ? [...(extractedData.work_history as ResumeWorkHistory[])]
                    : [];
                  list.push({ company: "", role: "", period: "", highlight: "" });
                  updateField("work_history", list);
                }}
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                <Plus className="w-3.5 h-3.5" /> Add Role
              </button>
            </div>
            <div className="space-y-2.5">
              {(Array.isArray(extractedData.work_history) ? (extractedData.work_history as ResumeWorkHistory[]) : []).map(
                (entry, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 p-3 space-y-2"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        placeholder="Role"
                        value={entry.role}
                        onChange={(e) => {
                          const next = [...(extractedData.work_history as ResumeWorkHistory[])];
                          next[idx] = { ...entry, role: e.target.value };
                          updateField("work_history", next);
                        }}
                        className="rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs"
                      />
                      <input
                        placeholder="Company"
                        value={entry.company}
                        onChange={(e) => {
                          const next = [...(extractedData.work_history as ResumeWorkHistory[])];
                          next[idx] = { ...entry, company: e.target.value };
                          updateField("work_history", next);
                        }}
                        className="rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs"
                      />
                      <div className="flex gap-1">
                        <input
                          placeholder="Period"
                          value={entry.period}
                          onChange={(e) => {
                            const next = [...(extractedData.work_history as ResumeWorkHistory[])];
                            next[idx] = { ...entry, period: e.target.value };
                            updateField("work_history", next);
                          }}
                          className="w-full rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (extractedData.work_history as ResumeWorkHistory[]).filter((_, i) => i !== idx);
                            updateField("work_history", next);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <input
                      placeholder="Key achievement"
                      value={entry.highlight}
                      onChange={(e) => {
                        const next = [...(extractedData.work_history as ResumeWorkHistory[])];
                        next[idx] = { ...entry, highlight: e.target.value };
                        updateField("work_history", next);
                      }}
                      className="w-full rounded border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2 py-1 text-xs"
                    />
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function InvoiceLineItemsEditor({
  extractedData,
  confidence,
  onChange,
  onFieldFocus,
}: {
  extractedData: Record<string, unknown>;
  confidence: number;
  onChange: (next: Record<string, unknown>) => void;
  onFieldFocus: (field: string | null) => void;
}) {
  const items = (Array.isArray(extractedData.line_items) ? extractedData.line_items : []) as InvoiceLineItem[];
  const calcSubtotal = Number(items.reduce((acc, item) => acc + Number(item.total || 0), 0).toFixed(2));
  const taxRate = Number(extractedData.tax_rate || 0);
  const calcTax = Number(((calcSubtotal * taxRate) / 100).toFixed(2));
  const calcTotal = Number((calcSubtotal + calcTax).toFixed(2));

  const storedSubtotal = Number(extractedData.subtotal || 0);
  const storedTotal = Number(extractedData.total_amount || 0);
  const subtotalMatch = Math.abs(calcSubtotal - storedSubtotal) < 0.02;
  const totalMatch = Math.abs(calcTotal - storedTotal) < 0.02;
  const isMathValid = subtotalMatch && totalMatch;

  const updateLineItem = (idx: number, patch: Partial<InvoiceLineItem>) => {
    const nextItems = items.map((item, i) => {
      if (i !== idx) return item;
      const merged = { ...item, ...patch };
      if ("quantity" in patch || "unit_price" in patch) {
        merged.total = Number((Number(merged.quantity || 0) * Number(merged.unit_price || 0)).toFixed(2));
      }
      return merged;
    });
    onChange({ ...extractedData, line_items: nextItems });
  };

  const addRow = () => {
    onChange({
      ...extractedData,
      line_items: [...items, { description: "New Line Item", quantity: 1, unit_price: 0, total: 0 }],
    });
  };

  const removeRow = (idx: number) => {
    onChange({
      ...extractedData,
      line_items: items.filter((_, i) => i !== idx),
    });
  };

  const syncCalculatedTotals = () => {
    onChange({
      ...extractedData,
      subtotal: calcSubtotal,
      tax_amount: calcTax,
      total_amount: calcTotal,
    });
  };

  return (
    <div
      onMouseEnter={() => onFieldFocus("line_items")}
      onMouseLeave={() => onFieldFocus(null)}
      className="space-y-3 pt-3 border-t border-slate-200 dark:border-zinc-800"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            Line-Item Editor
          </span>
          <ConfidenceBadge score={confidence} />
        </div>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/20 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Line Item
        </button>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-zinc-800">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400">
            <tr>
              <th className="text-left font-medium px-2.5 py-2">Description</th>
              <th className="text-right font-medium px-2 py-2 w-16">Qty</th>
              <th className="text-right font-medium px-2 py-2 w-24">Unit Price</th>
              <th className="text-right font-medium px-2 py-2 w-24">Total</th>
              <th className="w-8 px-1.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 bg-white dark:bg-zinc-950">
            {items.map((item, idx) => (
              <tr key={idx}>
                <td className="p-1.5">
                  <input
                    type="text"
                    aria-label={`Line item ${idx + 1} description`}
                    value={item.description}
                    onChange={(e) => updateLineItem(idx, { description: e.target.value })}
                    className="w-full rounded border border-slate-200 dark:border-zinc-800 bg-transparent px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    type="number"
                    step="any"
                    aria-label={`Line item ${idx + 1} quantity`}
                    value={item.quantity}
                    onChange={(e) => updateLineItem(idx, { quantity: Number(e.target.value) })}
                    className="w-full text-right font-mono rounded border border-slate-200 dark:border-zinc-800 bg-transparent px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    type="number"
                    step="any"
                    aria-label={`Line item ${idx + 1} unit price`}
                    value={item.unit_price}
                    onChange={(e) => updateLineItem(idx, { unit_price: Number(e.target.value) })}
                    className="w-full text-right font-mono rounded border border-slate-200 dark:border-zinc-800 bg-transparent px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </td>
                <td className="p-1.5">
                  <input
                    type="number"
                    step="any"
                    aria-label={`Line item ${idx + 1} total`}
                    value={item.total}
                    onChange={(e) => updateLineItem(idx, { total: Number(e.target.value) })}
                    className="w-full text-right font-mono font-medium rounded border border-slate-200 dark:border-zinc-800 bg-transparent px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </td>
                <td className="p-1 text-center">
                  <button
                    type="button"
                    aria-label={`Remove line item ${idx + 1}`}
                    onClick={() => removeRow(idx)}
                    className="p-1 rounded text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Subtotal / Tax Validation Banner */}
      {isMathValid ? (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>
              Subtotal &amp; tax validated: <span className="font-mono font-semibold">${calcSubtotal.toFixed(2)}</span> +{" "}
              <span className="font-mono font-semibold">${calcTax.toFixed(2)}</span> tax ={" "}
              <span className="font-mono font-semibold">${calcTotal.toFixed(2)}</span>
            </span>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-300">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Totals mismatch: lines calculate to{" "}
              <strong className="font-mono">${calcSubtotal.toFixed(2)}</strong> subtotal /{" "}
              <strong className="font-mono">${calcTotal.toFixed(2)}</strong> total (stored:{" "}
              <span className="font-mono">${storedTotal.toFixed(2)}</span>).
            </span>
          </div>
          <button
            type="button"
            onClick={syncCalculatedTotals}
            className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold px-2.5 py-1 text-xs transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            Sync Calculated Totals
          </button>
        </div>
      )}
    </div>
  );
}
