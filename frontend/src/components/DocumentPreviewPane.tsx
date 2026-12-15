import { useEffect, useRef, useState } from "react";
import { Code2, Eye, Image as ImageIcon } from "lucide-react";
import type { DocumentRecord, InvoiceLineItem, ResumeWorkHistory } from "../types";

interface DocumentPreviewPaneProps {
  doc: DocumentRecord;
  activeField: string | null;
}

export function DocumentPreviewPane({ doc, activeField }: DocumentPreviewPaneProps) {
  const [viewMode, setViewMode] = useState<"rendered" | "source" | "image">("rendered");
  const lineRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const highlightedLines = new Set(
    activeField && doc.field_source_lines?.[activeField] ? doc.field_source_lines[activeField] : []
  );

  useEffect(() => {
    if (viewMode === "source" && highlightedLines.size > 0) {
      const firstLine = Math.min(...Array.from(highlightedLines));
      lineRefs.current[firstLine]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [activeField, viewMode]);

  const rawLines = doc.raw_text.split("\n");

  return (
    <div className="flex flex-col h-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900">
        <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-zinc-950 p-1 rounded-lg border border-slate-200 dark:border-zinc-800">
          <button
            type="button"
            onClick={() => setViewMode("rendered")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === "rendered"
                ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Rendered Preview
          </button>
          <button
            type="button"
            onClick={() => setViewMode("source")}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
              viewMode === "source"
                ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            Source Text
          </button>
          {doc.file_preview_data && (
            <button
              type="button"
              onClick={() => setViewMode("image")}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                viewMode === "image"
                  ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Original Image
            </button>
          )}
        </div>

        <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400 truncate max-w-[200px]">
          {activeField ? `Highlighting: ${activeField}` : `${rawLines.length} source lines`}
        </span>
      </div>

      <div className="flex-1 overflow-auto p-4 sm:p-5">
        {viewMode === "image" && doc.file_preview_data ? (
          <div className="flex items-center justify-center">
            <img
              src={doc.file_preview_data}
              alt={doc.filename}
              className="max-w-full rounded-lg border border-slate-200 dark:border-zinc-800 shadow-lg"
            />
          </div>
        ) : viewMode === "source" ? (
          <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 p-3 font-mono text-xs leading-6">
            {rawLines.map((line, idx) => {
              const lineNum = idx + 1;
              const isHighlighted = highlightedLines.has(lineNum);
              return (
                <div
                  key={lineNum}
                  ref={(el) => {
                    lineRefs.current[lineNum] = el;
                  }}
                  className={`flex rounded px-1.5 transition-colors ${
                    isHighlighted
                      ? "bg-indigo-500/20 text-indigo-900 dark:text-indigo-200 ring-1 ring-indigo-500/40"
                      : "text-slate-700 dark:text-zinc-300"
                  }`}
                >
                  <span className="w-8 shrink-0 select-none text-right pr-3 text-slate-400 dark:text-zinc-600">
                    {lineNum}
                  </span>
                  <span className="whitespace-pre-wrap break-words">{line || " "}</span>
                </div>
              );
            })}
          </div>
        ) : (
          <RenderedDocumentSheet doc={doc} activeField={activeField} />
        )}
      </div>
    </div>
  );
}

function RenderedDocumentSheet({ doc, activeField }: { doc: DocumentRecord; activeField: string | null }) {
  const data = doc.extracted_data;
  const hi = (field: string) =>
    activeField === field ? "ring-2 ring-indigo-500 bg-indigo-500/10 rounded px-1 -mx-1 transition-all" : "";

  if (doc.doc_type === "invoice") {
    const items = (Array.isArray(data.line_items) ? data.line_items : []) as InvoiceLineItem[];
    return (
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 shadow-sm space-y-6 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-zinc-800 pb-4">
          <div>
            <div className={`text-lg font-bold text-slate-900 dark:text-white ${hi("vendor_name")}`}>
              {String(data.vendor_name || "Vendor Name")}
            </div>
            <div className={`font-mono text-xs text-slate-500 dark:text-zinc-400 mt-0.5 ${hi("vendor_email")}`}>
              {String(data.vendor_email || "")}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-semibold uppercase tracking-wider text-indigo-500">INVOICE</div>
            <div className={`font-mono text-base font-semibold text-slate-900 dark:text-white ${hi("invoice_number")}`}>
              {String(data.invoice_number || "INV-0000")}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div className="col-span-2">
            <div className="text-slate-400 dark:text-zinc-500 uppercase font-medium">Bill To</div>
            <div className={`font-semibold text-slate-800 dark:text-zinc-200 mt-0.5 ${hi("client_name")}`}>
              {String(data.client_name || "Client")}
            </div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-zinc-500 uppercase font-medium">Issue Date</div>
            <div className={`font-mono text-slate-800 dark:text-zinc-200 mt-0.5 ${hi("issue_date")}`}>
              {String(data.issue_date || "—")}
            </div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-zinc-500 uppercase font-medium">Due Date</div>
            <div className={`font-mono text-slate-800 dark:text-zinc-200 mt-0.5 ${hi("due_date")}`}>
              {String(data.due_date || "—")}
            </div>
          </div>
        </div>

        <div className={`overflow-x-auto rounded-lg border border-slate-200 dark:border-zinc-800 ${hi("line_items")}`}>
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400">
              <tr>
                <th className="text-left font-medium px-3 py-2">Description</th>
                <th className="text-right font-medium px-3 py-2">Qty</th>
                <th className="text-right font-medium px-3 py-2">Unit Price</th>
                <th className="text-right font-medium px-3 py-2">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
              {items.map((item, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2 text-slate-800 dark:text-zinc-200">{item.description}</td>
                  <td className="px-3 py-2 text-right font-mono">{item.quantity}</td>
                  <td className="px-3 py-2 text-right font-mono">${Number(item.unit_price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td className="px-3 py-2 text-right font-mono font-medium">${Number(item.total).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-60 space-y-1.5 text-xs">
            <div className={`flex justify-between ${hi("subtotal")}`}>
              <span className="text-slate-500 dark:text-zinc-400">Subtotal</span>
              <span className="font-mono font-medium">${Number(data.subtotal || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className={`flex justify-between ${hi("tax_amount")}`}>
              <span className="text-slate-500 dark:text-zinc-400">Tax ({Number(data.tax_rate || 0)}%)</span>
              <span className="font-mono font-medium">${Number(data.tax_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
            <div className={`flex justify-between border-t border-slate-200 dark:border-zinc-800 pt-2 text-sm font-semibold ${hi("total_amount")}`}>
              <span>Total ({String(data.currency || "USD")})</span>
              <span className="font-mono text-indigo-600 dark:text-indigo-400">
                ${Number(data.total_amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (doc.doc_type === "contract") {
    const obligations = (Array.isArray(data.key_obligations) ? data.key_obligations : []) as string[];
    return (
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 shadow-sm space-y-5 text-sm">
        <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
          <div className="text-xs font-mono text-cyan-500 uppercase tracking-wider">Executed Commercial Agreement</div>
          <h3 className={`text-base font-bold text-slate-900 dark:text-white mt-1 ${hi("contract_title")}`}>
            {String(data.contract_title || doc.filename)}
          </h3>
          <div className={`font-mono text-xs text-slate-500 dark:text-zinc-400 mt-1 ${hi("contract_id")}`}>
            ID: {String(data.contract_id || "—")}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-xs">
          <div>
            <div className="text-slate-400 dark:text-zinc-500 uppercase">Provider</div>
            <div className={`font-semibold mt-0.5 ${hi("provider_name")}`}>{String(data.provider_name || "—")}</div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-zinc-500 uppercase">Client</div>
            <div className={`font-semibold mt-0.5 ${hi("client_name")}`}>{String(data.client_name || "—")}</div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-zinc-500 uppercase">Term</div>
            <div className={`font-mono mt-0.5 ${hi("effective_date")}`}>
              {String(data.effective_date || "—")} → {String(data.expiration_date || "—")}
            </div>
          </div>
          <div>
            <div className="text-slate-400 dark:text-zinc-500 uppercase">Contract Value</div>
            <div className={`font-mono font-semibold text-emerald-600 dark:text-emerald-400 mt-0.5 ${hi("contract_value")}`}>
              ${Number(data.contract_value || 0).toLocaleString()} {String(data.currency || "USD")} ({String(data.billing_cycle || "")})
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 dark:bg-zinc-900/70 border border-slate-200 dark:border-zinc-800 p-3.5 text-xs space-y-2">
          <div className="flex flex-wrap gap-4">
            <span className={hi("auto_renewal")}>
              <strong>Auto-Renewal:</strong> {data.auto_renewal ? "Yes" : "No"}
            </span>
            <span className={hi("notice_period_days")}>
              <strong>Notice Period:</strong> {String(data.notice_period_days ?? 30)} days
            </span>
            <span className={hi("governing_law")}>
              <strong>Governing Law:</strong> {String(data.governing_law || "—")}
            </span>
          </div>
          <div className={`text-slate-600 dark:text-zinc-300 ${hi("termination_clause")}`}>
            <strong>Termination:</strong> {String(data.termination_clause || "—")}
          </div>
        </div>

        {obligations.length > 0 && (
          <div className={hi("key_obligations")}>
            <div className="text-xs font-semibold uppercase text-slate-500 dark:text-zinc-400 mb-2">
              Key Obligations &amp; SLA Commitments
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 dark:text-zinc-300 list-disc pl-4">
              {obligations.map((ob, i) => (
                <li key={i}>{ob}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  // Resume preview
  const skills = (Array.isArray(data.skills) ? data.skills : []) as string[];
  const history = (Array.isArray(data.work_history) ? data.work_history : []) as ResumeWorkHistory[];
  return (
    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-6 shadow-sm space-y-5 text-sm">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h3 className={`text-lg font-bold text-slate-900 dark:text-white ${hi("full_name")}`}>
          {String(data.full_name || "Candidate Name")}
        </h3>
        <div className={`text-sm font-medium text-indigo-600 dark:text-indigo-400 ${hi("current_title")}`}>
          {String(data.current_title || "")}
        </div>
        <div className="flex flex-wrap gap-3 text-xs text-slate-500 dark:text-zinc-400 mt-2 font-mono">
          <span className={hi("location")}>{String(data.location || "")}</span>
          <span className={hi("email")}>{String(data.email || "")}</span>
          <span className={hi("phone")}>{String(data.phone || "")}</span>
        </div>
      </div>

      {Boolean(data.summary) && (
        <div className={hi("summary")}>
          <div className="text-xs font-semibold uppercase text-slate-400 dark:text-zinc-500 mb-1">Summary</div>
          <p className="text-xs leading-relaxed text-slate-700 dark:text-zinc-300">{String(data.summary)}</p>
        </div>
      )}

      {skills.length > 0 && (
        <div className={hi("skills")}>
          <div className="text-xs font-semibold uppercase text-slate-400 dark:text-zinc-500 mb-2">Skills</div>
          <div className="flex flex-wrap gap-1.5">
            {skills.map((skill, idx) => (
              <span
                key={idx}
                className="px-2 py-0.5 rounded-md text-xs font-mono bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className={`space-y-3 ${hi("work_history")}`}>
          <div className="text-xs font-semibold uppercase text-slate-400 dark:text-zinc-500">Experience</div>
          {history.map((item, idx) => (
            <div key={idx} className="border-l-2 border-indigo-500/40 pl-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                  {item.role} · {item.company}
                </span>
                <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">{item.period}</span>
              </div>
              {item.highlight && (
                <p className="text-xs text-slate-600 dark:text-zinc-400 mt-1">{item.highlight}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {Boolean(data.education) && (
        <div className={hi("education")}>
          <div className="text-xs font-semibold uppercase text-slate-400 dark:text-zinc-500 mb-1">Education</div>
          <div className="text-xs text-slate-700 dark:text-zinc-300">{String(data.education)}</div>
        </div>
      )}
    </div>
  );
}
