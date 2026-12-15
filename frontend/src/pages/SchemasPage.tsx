import { useEffect, useState } from "react";
import { Check, Code2, Copy, Plus, Save, Trash2 } from "lucide-react";
import { api } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { DocType, ExtractionSchema, FieldDataType, SchemaField } from "../types";

export function SchemasPage() {
  const { addToast } = useToast();
  const [schemas, setSchemas] = useState<ExtractionSchema[]>([]);
  const [activeType, setActiveType] = useState<DocType>("invoice");
  const [fields, setFields] = useState<SchemaField[]>([]);
  const [codeTab, setCodeTab] = useState<"pydantic" | "json">("pydantic");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  // Add custom field form state
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<FieldDataType>("string");
  const [newDesc, setNewDesc] = useState("");
  const [newRequired, setNewRequired] = useState(false);

  const loadSchemas = async () => {
    try {
      const data = await api.listSchemas();
      setSchemas(data);
      const current = data.find((s) => s.doc_type === activeType) || data[0];
      if (current) {
        setActiveType(current.doc_type);
        setFields(current.fields);
      }
    } catch (err) {
      addToast({
        title: "Failed to load schemas",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    }
  };

  useEffect(() => {
    loadSchemas();
  }, []);

  const currentSchema = schemas.find((s) => s.doc_type === activeType);

  const handleSelectTab = (docType: DocType) => {
    setActiveType(docType);
    const found = schemas.find((s) => s.doc_type === docType);
    if (found) setFields(found.fields);
  };

  const handleAddField = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = newName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!normalized) return;
    if (fields.some((f) => f.name === normalized)) {
      addToast({
        title: "Duplicate field name",
        description: `Field "${normalized}" already exists on ${activeType}`,
        type: "error",
      });
      return;
    }

    const label = normalized
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

    setFields((prev) => [
      ...prev,
      {
        name: normalized,
        label,
        data_type: newType,
        description: newDesc.trim() || `Custom ${label} field`,
        required: newRequired,
        is_custom: true,
      },
    ]);
    setNewName("");
    setNewDesc("");
    setNewRequired(false);
  };

  const handleSaveSchema = async () => {
    setSaving(true);
    try {
      const updated = await api.updateSchema(activeType, { fields });
      setSchemas((prev) => prev.map((s) => (s.doc_type === activeType ? updated : s)));
      setFields(updated.fields);
      addToast({
        title: "Schema Saved",
        description: `Updated ${updated.display_name} (${updated.fields.length} fields)`,
        type: "success",
      });
    } catch (err) {
      addToast({
        title: "Failed to save schema",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const codePreview =
    codeTab === "pydantic"
      ? currentSchema?.pydantic_code || ""
      : JSON.stringify(currentSchema?.json_schema || {}, null, 2);

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(codePreview);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Extraction Schemas</h1>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
            Inspect Pydantic v2 / JSON Schema definitions and add custom extraction fields extracted automatically on future uploads.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveSchema}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-semibold shadow-sm disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "Saving..." : "Save Schema Changes"}
        </button>
      </div>

      {/* Document Type Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-zinc-800 pb-3">
        {(["invoice", "contract", "resume"] as DocType[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => handleSelectTab(t)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
              activeType === t
                ? "bg-slate-900 text-white dark:bg-indigo-600 dark:text-white"
                : "bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100"
            }`}
          >
            {t} Schema
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Field Editor + Add Custom Field */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleAddField}
            className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 space-y-3"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Add Custom Extraction Field
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Field name (e.g. cost_center)"
                className="rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100"
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as FieldDataType)}
                className="rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
              >
                <option value="string">string</option>
                <option value="number">number</option>
                <option value="boolean">boolean</option>
                <option value="date">date</option>
                <option value="array">array</option>
              </select>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Description for LLM prompt"
                className="rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs text-slate-900 dark:text-zinc-100"
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newRequired}
                  onChange={(e) => setNewRequired(e.target.checked)}
                  className="rounded border-slate-300 dark:border-zinc-700 text-indigo-600"
                />
                Required field
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-zinc-800 hover:bg-slate-800 dark:hover:bg-zinc-700 text-white px-3 py-1.5 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Field
              </button>
            </div>
          </form>

          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                Schema Fields ({fields.length})
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                Remember to click Save Schema Changes
              </span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-zinc-800">
              {fields.map((field, idx) => (
                <div key={field.name} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                        {field.name}
                      </span>
                      <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300">
                        {field.data_type}
                      </span>
                      {field.is_custom && (
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-500 border border-indigo-500/20">
                          custom
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 truncate">
                      {field.description || field.label}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-zinc-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => {
                          const next = [...fields];
                          next[idx] = { ...field, required: e.target.checked };
                          setFields(next);
                        }}
                      />
                      Required
                    </label>

                    {field.is_custom && (
                      <button
                        type="button"
                        onClick={() => setFields(fields.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                        title="Remove custom field"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Live Pydantic v2 / JSON Schema Preview */}
        <div className="lg:col-span-5">
          <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 overflow-hidden sticky top-20">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-950 p-1 rounded-lg border border-slate-200 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setCodeTab("pydantic")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                    codeTab === "pydantic"
                      ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  <Code2 className="w-3.5 h-3.5" />
                  Pydantic v2
                </button>
                <button
                  type="button"
                  onClick={() => setCodeTab("json")}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium ${
                    codeTab === "json"
                      ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                      : "text-slate-600 dark:text-zinc-400"
                  }`}
                >
                  JSON Schema
                </button>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-zinc-300 hover:text-indigo-500"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="p-4 font-mono text-xs leading-5 whitespace-pre-wrap break-words text-slate-800 dark:text-zinc-200">
              {codePreview}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
