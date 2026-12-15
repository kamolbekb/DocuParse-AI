import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Braces,
  CheckCircle2,
  Clock,
  FileJson,
  FileSpreadsheet,
  FormInput,
  Loader2,
  Send,
  Sparkles,
} from "lucide-react";
import { api } from "../api/client";
import { DocumentPreviewPane } from "../components/DocumentPreviewPane";
import { JsonViewerPane } from "../components/JsonViewerPane";
import { DocTypeBadge, StatusBadge } from "../components/StatusBadge";
import { StructuredFormPane } from "../components/StructuredFormPane";
import { UploadDropzone } from "../components/UploadDropzone";
import { useToast } from "../context/ToastContext";
import type { DocumentRecord, ExtractionSchema, SampleDocMeta } from "../types";

export function WorkspacePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast } = useToast();

  const [samples, setSamples] = useState<SampleDocMeta[]>([]);
  const [recentDocs, setRecentDocs] = useState<DocumentRecord[]>([]);
  const [schemasMap, setSchemasMap] = useState<Record<string, ExtractionSchema>>({});
  const [activeDoc, setActiveDoc] = useState<DocumentRecord | null>(null);
  const [draftData, setDraftData] = useState<Record<string, unknown>>({});
  const [rightTab, setRightTab] = useState<"form" | "json">("form");
  const [activeField, setActiveField] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  const loadBootstrap = async () => {
    try {
      const [sList, dList, schList] = await Promise.all([
        api.getSamples(),
        api.listDocuments(),
        api.listSchemas(),
      ]);
      setSamples(sList);
      setRecentDocs(dList.items.slice(0, 4));
      const map: Record<string, ExtractionSchema> = {};
      for (const s of schList) map[s.doc_type] = s;
      setSchemasMap(map);
    } catch {
      // ignore initial network race
    }
  };

  useEffect(() => {
    loadBootstrap();
  }, []);

  useEffect(() => {
    const docId = searchParams.get("doc");
    if (!docId) return;
    api
      .getDocument(docId)
      .then((doc) => {
        setActiveDoc(doc);
        setDraftData(doc.extracted_data || {});
      })
      .catch((err) => {
        addToast({
          title: "Could not load document",
          description: err instanceof Error ? err.message : "Document not found",
          type: "error",
        });
      });
  }, [searchParams]);

  const openDoc = (doc: DocumentRecord) => {
    setActiveDoc(doc);
    setDraftData(doc.extracted_data || {});
    setRightTab("form");
    setSearchParams({ doc: doc.id });
  };

  const handleUploadFile = async (file: File, docType: string) => {
    setParsing(true);
    try {
      const doc = await api.parseUpload(file, docType);
      openDoc(doc);
      addToast({
        title: "Document Extracted",
        description: `Parsed ${doc.filename} as ${doc.doc_type} in ${(doc.latency_ms / 1000).toFixed(2)}s`,
        type: "success",
      });
      loadBootstrap();
    } catch (err) {
      addToast({
        title: "Extraction Failed",
        description: err instanceof Error ? err.message : "Could not parse document",
        type: "error",
      });
    } finally {
      setParsing(false);
    }
  };

  const handleSelectSample = async (sampleKey: string) => {
    setParsing(true);
    try {
      const doc = await api.parseSample(sampleKey);
      openDoc(doc);
      addToast({
        title: "Sample Parsed",
        description: `Extracted ${Object.keys(doc.extracted_data).length} structured fields in ${doc.latency_ms}ms`,
        type: "success",
      });
      loadBootstrap();
    } catch (err) {
      addToast({
        title: "Sample Parsing Failed",
        description: err instanceof Error ? err.message : "Error parsing sample",
        type: "error",
      });
    } finally {
      setParsing(false);
    }
  };

  const handleApproveAndSave = async () => {
    if (!activeDoc) return;
    setSaving(true);
    try {
      const updated = await api.updateDocument(activeDoc.id, {
        extracted_data: draftData,
        status: "Verified",
      });
      setActiveDoc(updated);
      setDraftData(updated.extracted_data);
      addToast({
        title: "Approved & Saved",
        description: `${updated.filename} marked as Verified`,
        type: "success",
      });
    } catch (err) {
      addToast({
        title: "Save Failed",
        description: err instanceof Error ? err.message : "Could not save changes",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDispatchWebhook = async () => {
    if (!activeDoc) return;
    setDispatching(true);
    try {
      // Persist latest edits first before dispatch
      const saved = await api.updateDocument(activeDoc.id, { extracted_data: draftData });
      const delivery = await api.dispatchDocumentWebhook(saved.id);
      const refreshed = await api.getDocument(saved.id);
      setActiveDoc(refreshed);
      addToast({
        title: `Webhook ${delivery.delivery_status}`,
        description: `Delivered to ${delivery.target_url} in ${delivery.latency_ms}ms`,
        type: delivery.delivery_status === "Failed" ? "error" : "success",
      });
    } catch (err) {
      addToast({
        title: "Webhook Dispatch Failed",
        description: err instanceof Error ? err.message : "Could not dispatch webhook",
        type: "error",
      });
    } finally {
      setDispatching(false);
    }
  };

  const handleDownloadExcel = async () => {
    if (!activeDoc) return;
    try {
      await api.updateDocument(activeDoc.id, { extracted_data: draftData });
      await api.downloadExcel(activeDoc.id, activeDoc.filename);
      addToast({
        title: "Excel Downloaded",
        description: "Multi-sheet .xlsx report exported with formatted tables & formulas",
        type: "info",
      });
    } catch (err) {
      addToast({
        title: "Export Failed",
        description: err instanceof Error ? err.message : "Excel export failed",
        type: "error",
      });
    }
  };

  const handleDownloadJson = async () => {
    if (!activeDoc) return;
    try {
      await api.updateDocument(activeDoc.id, { extracted_data: draftData });
      await api.downloadJson(activeDoc.id, activeDoc.filename);
      addToast({
        title: "JSON Downloaded",
        description: "Validated Pydantic v2 JSON payload exported",
        type: "info",
      });
    } catch (err) {
      addToast({
        title: "Export Failed",
        description: err instanceof Error ? err.message : "JSON export failed",
        type: "error",
      });
    }
  };

  if (!activeDoc) {
    return (
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/25 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              LLM Extraction + Pydantic v2 Verification Workspace
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Turn unstructured documents into verified API payloads
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1.5 max-w-2xl">
              Upload any invoice, contract, or resume — or launch a one-click sample below to test split-screen human-in-the-loop verification, Excel export, and HMAC-signed webhook dispatch.
            </p>
          </div>
        </div>

        <UploadDropzone
          samples={samples}
          loading={parsing}
          onUploadFile={handleUploadFile}
          onSelectSample={handleSelectSample}
        />

        {recentDocs.length > 0 && (
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-3">
              Recently Processed (Click to Open in Split-Screen)
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {recentDocs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => openDoc(doc)}
                  className="text-left rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 p-3.5 hover:border-indigo-500/50 transition-all"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <DocTypeBadge docType={doc.doc_type} />
                    <StatusBadge status={doc.status} />
                  </div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                    {doc.filename}
                  </div>
                  <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                    <span>Conf: {Math.round(doc.overall_confidence * 100)}%</span>
                    <span>{(doc.latency_ms / 1000).toFixed(2)}s</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  const schemaFields = schemasMap[activeDoc.doc_type]?.fields || [];

  return (
    <div className="space-y-4">
      {/* Top Action & Metadata Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              setActiveDoc(null);
              setSearchParams({});
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-zinc-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            New Document
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-sm font-semibold text-slate-900 dark:text-white truncate max-w-[280px] sm:max-w-md">
                {activeDoc.filename}
              </h1>
              <DocTypeBadge docType={activeDoc.doc_type} />
              <StatusBadge status={activeDoc.status} />
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-1 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              <span>Confidence: {Math.round(activeDoc.overall_confidence * 100)}%</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {(activeDoc.latency_ms / 1000).toFixed(2)}s
              </span>
              <span>
                Engine: {activeDoc.extraction_provider}/{activeDoc.extraction_model}
              </span>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleApproveAndSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-2 text-xs font-semibold shadow-sm disabled:opacity-50 transition-colors"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
            Approve &amp; Save
          </button>

          <button
            type="button"
            onClick={handleDispatchWebhook}
            disabled={dispatching}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 text-xs font-semibold shadow-sm disabled:opacity-50 transition-colors"
          >
            {dispatching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Dispatch Webhook
          </button>

          <button
            type="button"
            onClick={handleDownloadExcel}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
            Download Excel (.xlsx)
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-50 dark:hover:bg-zinc-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-zinc-200 transition-colors"
          >
            <FileJson className="w-3.5 h-3.5 text-sky-500" />
            Download JSON
          </button>
        </div>
      </div>

      {/* 50/50 Split-Screen Verification Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch" style={{ minHeight: "calc(100vh - 14rem)" }}>
        {/* Left Pane: Rendered Preview / Source Text */}
        <DocumentPreviewPane doc={activeDoc} activeField={activeField} />

        {/* Right Pane: Structured Form / Raw JSON */}
        <div className="flex flex-col rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-900">
            <div className="flex items-center gap-1 bg-slate-200/70 dark:bg-zinc-950 p-1 rounded-lg border border-slate-200 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setRightTab("form")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  rightTab === "form"
                    ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                }`}
              >
                <FormInput className="w-3.5 h-3.5" />
                Structured Form
              </button>
              <button
                type="button"
                onClick={() => setRightTab("json")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  rightTab === "json"
                    ? "bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200"
                }`}
              >
                <Braces className="w-3.5 h-3.5" />
                Raw JSON
              </button>
            </div>

            <span className="font-mono text-[11px] text-slate-500 dark:text-zinc-400">
              Pydantic v2 Validated
            </span>
          </div>

          <div className="flex-1 overflow-auto p-4 sm:p-5">
            {rightTab === "form" ? (
              <StructuredFormPane
                doc={activeDoc}
                schemaFields={schemaFields}
                extractedData={draftData}
                onChange={setDraftData}
                onFieldFocus={setActiveField}
              />
            ) : (
              <JsonViewerPane data={draftData} title={`${activeDoc.doc_type}_payload.json`} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
