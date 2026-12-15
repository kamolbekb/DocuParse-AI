import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  ExternalLink,
  FileCheck2,
  Gauge,
  Search,
  Send,
  Trash2,
  Webhook,
} from "lucide-react";
import { api } from "../api/client";
import { ConfidenceBadge } from "../components/ConfidenceBadge";
import { DocTypeBadge, StatusBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import type { DashboardStats, DocumentRecord } from "../types";

export function DocumentsPage() {
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [stats, setStats] = useState<DashboardStats>({
    total_documents: 0,
    avg_accuracy: 0,
    avg_latency_ms: 1400,
    webhooks_delivered: 0,
  });
  const [search, setSearch] = useState("");
  const [docTypeFilter, setDocTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res = await api.listDocuments({
        search,
        doc_type: docTypeFilter,
        status: statusFilter,
      });
      setDocs(res.items);
      setStats(res.stats);
    } catch (err) {
      addToast({
        title: "Failed to load documents",
        description: err instanceof Error ? err.message : "Network error",
        type: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [docTypeFilter, statusFilter, search]);

  const handleDispatch = async (doc: DocumentRecord) => {
    try {
      const del = await api.dispatchDocumentWebhook(doc.id);
      addToast({
        title: `Webhook ${del.delivery_status}`,
        description: `Sent ${doc.filename} (${del.latency_ms}ms)`,
        type: "success",
      });
      fetchDocuments();
    } catch (err) {
      addToast({
        title: "Webhook Failed",
        description: err instanceof Error ? err.message : "Failed to dispatch",
        type: "error",
      });
    }
  };

  const handleDelete = async (doc: DocumentRecord) => {
    try {
      await api.deleteDocument(doc.id);
      addToast({
        title: "Document Deleted",
        description: doc.filename,
        type: "info",
      });
      fetchDocuments();
    } catch (err) {
      addToast({
        title: "Delete Failed",
        description: err instanceof Error ? err.message : "Failed to delete",
        type: "error",
      });
    }
  };

  const avgLatencySec = (stats.avg_latency_ms / 1000).toFixed(1) + "s";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Document Queue &amp; History</h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
          Inspect parsed extractions, confidence scores, processing latency, and dispatch payloads to downstream webhooks.
        </p>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Documents Parsed"
          value={String(stats.total_documents)}
          hint="Invoices, Contracts & Resumes"
          icon={<FileCheck2 className="w-4 h-4 text-indigo-500" />}
        />
        <KpiCard
          label="Avg. Extraction Accuracy"
          value={`${(stats.avg_accuracy * 100).toFixed(1)}%`}
          hint="Per-field calibrated confidence"
          icon={<Gauge className="w-4 h-4 text-emerald-500" />}
        />
        <KpiCard
          label="Avg. Latency"
          value={avgLatencySec}
          hint={`${stats.avg_latency_ms} ms mean parse time`}
          icon={<Activity className="w-4 h-4 text-sky-500" />}
        />
        <KpiCard
          label="Webhooks Delivered"
          value={String(stats.webhooks_delivered)}
          hint="Signed JSON event deliveries"
          icon={<Webhook className="w-4 h-4 text-violet-500" />}
        />
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search filename or document contents..."
            className="w-full rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 pl-9 pr-3 py-2 text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-zinc-950 p-1 rounded-lg border border-slate-200 dark:border-zinc-800">
            {["all", "invoice", "contract", "resume"].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setDocTypeFilter(t)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                  docTypeFilter === t
                    ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Statuses</option>
            <option value="Verified">Verified</option>
            <option value="Needs Review">Needs Review</option>
            <option value="Dispatched">Dispatched</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-b border-slate-200 dark:border-zinc-800">
              <tr>
                <th className="text-left font-medium px-4 py-3">Filename</th>
                <th className="text-left font-medium px-4 py-3">Document Type</th>
                <th className="text-left font-medium px-4 py-3">Status</th>
                <th className="text-left font-medium px-4 py-3">Confidence</th>
                <th className="text-left font-medium px-4 py-3">Latency</th>
                <th className="text-right font-medium px-4 py-3">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-zinc-800/80">
              {loading && docs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-zinc-400">
                    Loading document queue...
                  </td>
                </tr>
              ) : docs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500 dark:text-zinc-400">
                    No documents match your current filters.
                  </td>
                </tr>
              ) : (
                docs.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/80 dark:hover:bg-zinc-900/80 transition-colors">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/?doc=${doc.id}`)}
                        className="font-medium text-slate-900 dark:text-zinc-100 hover:text-indigo-500 text-left"
                      >
                        {doc.filename}
                      </button>
                      <div className="font-mono text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                        {doc.id.slice(0, 12)} · {doc.file_type.toUpperCase()}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <DocTypeBadge docType={doc.doc_type} />
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={doc.status} />
                    </td>
                    <td className="px-4 py-3">
                      <ConfidenceBadge score={doc.overall_confidence} compact />
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-zinc-300">
                      {(doc.latency_ms / 1000).toFixed(2)}s
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate(`/?doc=${doc.id}`)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Open in Editor
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDispatch(doc)}
                          className="inline-flex items-center gap-1 rounded-md bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 px-2.5 py-1 text-[11px] font-medium hover:bg-indigo-500/20"
                        >
                          <Send className="w-3 h-3" />
                          Send Webhook
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${doc.filename}`}
                          onClick={() => handleDelete(doc)}
                          className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">{label}</span>
        <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800">{icon}</div>
      </div>
      <div className="font-mono text-2xl font-bold text-slate-900 dark:text-white mt-2">{value}</div>
      <div className="text-[11px] text-slate-400 dark:text-zinc-500 mt-1">{hint}</div>
    </div>
  );
}
