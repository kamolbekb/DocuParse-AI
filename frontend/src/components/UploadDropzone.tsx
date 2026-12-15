import { useRef, useState } from "react";
import { FileSpreadsheet, FileText, Loader2, ScrollText, Sparkles, UploadCloud, UserCheck } from "lucide-react";
import type { SampleDocMeta } from "../types";

interface UploadDropzoneProps {
  samples: SampleDocMeta[];
  loading: boolean;
  onUploadFile: (file: File, docType: string) => void;
  onSelectSample: (sampleKey: string) => void;
}

export function UploadDropzone({
  samples,
  loading,
  onUploadFile,
  onSelectSample,
}: UploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selectedDocType, setSelectedDocType] = useState<string>("auto");

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0 || loading) return;
    onUploadFile(files[0], selectedDocType);
  };

  const sampleIcon = (key: string) => {
    if (key === "invoice") return <FileSpreadsheet className="w-4 h-4 text-violet-500" />;
    if (key === "contract") return <ScrollText className="w-4 h-4 text-cyan-500" />;
    return <UserCheck className="w-4 h-4 text-fuchsia-500" />;
  };

  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => !loading && inputRef.current?.click()}
        className={`relative cursor-pointer rounded-2xl border-2 border-dashed p-10 text-center transition-all ${
          dragging
            ? "border-indigo-500 bg-indigo-500/10 scale-[1.005]"
            : "border-slate-300 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 hover:border-indigo-500/60 hover:bg-slate-50 dark:hover:bg-zinc-900/80"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.txt,.md,.csv,.png,.jpg,.jpeg,.webp"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />

        <div className="mx-auto w-14 h-14 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center mb-4">
          {loading ? (
            <Loader2 className="w-7 h-7 text-indigo-500 animate-spin" />
          ) : (
            <UploadCloud className="w-7 h-7 text-indigo-500" />
          )}
        </div>

        <h3 className="text-base font-semibold text-slate-900 dark:text-zinc-100">
          {loading ? "Extracting structured data..." : "Drop a PDF, TXT, or Image document here"}
        </h3>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1.5 max-w-md mx-auto">
          Supports selectable PDFs (<code className="font-mono">pdfplumber</code> / <code className="font-mono">pypdf</code>), plain text files, and PNG/JPG scans with strict Pydantic v2 validation.
        </p>

        <div
          className="mt-5 inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-100/70 dark:bg-zinc-950 px-3 py-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <span className="text-xs text-slate-500 dark:text-zinc-400">Schema Target:</span>
          <select
            value={selectedDocType}
            onChange={(e) => setSelectedDocType(e.target.value)}
            className="bg-transparent text-xs font-medium text-slate-900 dark:text-zinc-100 focus:outline-none"
          >
            <option value="auto" className="dark:bg-zinc-900">Auto-detect Document Type</option>
            <option value="invoice" className="dark:bg-zinc-900">Invoice Schema</option>
            <option value="contract" className="dark:bg-zinc-900">Contract Schema</option>
            <option value="resume" className="dark:bg-zinc-900">Resume Schema</option>
          </select>
        </div>
      </div>

      {/* 3 One-Click Sample Documents */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-indigo-500" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
            One-Click Sample Documents
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {samples.map((s) => (
            <button
              key={s.key}
              type="button"
              disabled={loading}
              onClick={() => onSelectSample(s.key)}
              className="group text-left rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 hover:border-indigo-500/60 hover:shadow-lg hover:shadow-indigo-500/5 transition-all disabled:opacity-50"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="p-2 rounded-lg bg-slate-100 dark:bg-zinc-800/80 group-hover:bg-indigo-500/10 transition-colors">
                  {sampleIcon(s.key)}
                </div>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400">
                  Run Sample →
                </span>
              </div>
              <div className="font-semibold text-sm text-slate-900 dark:text-zinc-100">{s.title}</div>
              <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">{s.subtitle}</div>
              <div className="mt-2.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-400 dark:text-zinc-500 truncate">
                <FileText className="w-3 h-3 shrink-0" />
                <span className="truncate">{s.filename}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
