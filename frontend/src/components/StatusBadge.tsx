import { CheckCircle2, Clock, FileCheck2, FileText, ScrollText, Send, UserCheck, AlertTriangle } from "lucide-react";

export function StatusBadge({ status }: { status: string }) {
  if (status === "Verified") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Verified
      </span>
    );
  }
  if (status === "Dispatched") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border border-indigo-500/25">
        <Send className="w-3.5 h-3.5" />
        Dispatched
      </span>
    );
  }
  if (status === "Needs Review") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30">
        <Clock className="w-3.5 h-3.5" />
        Needs Review
      </span>
    );
  }
  if (status === "200 OK" || status.endsWith("OK")) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
        {status}
      </span>
    );
  }
  if (status === "Simulated") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-medium bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/25">
        Simulated · 200 OK
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-medium bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25">
      <AlertTriangle className="w-3 h-3" />
      {status}
    </span>
  );
}

export function DocTypeBadge({ docType }: { docType: string }) {
  if (docType === "invoice") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium bg-violet-500/10 text-violet-700 dark:text-violet-300 border border-violet-500/25">
        <FileText className="w-3.5 h-3.5" />
        Invoice
      </span>
    );
  }
  if (docType === "contract") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25">
        <ScrollText className="w-3.5 h-3.5" />
        Contract
      </span>
    );
  }
  if (docType === "resume") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300 border border-fuchsia-500/25">
        <UserCheck className="w-3.5 h-3.5" />
        Resume
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium bg-zinc-500/10 text-zinc-600 dark:text-zinc-300 border border-zinc-500/25">
      <FileCheck2 className="w-3.5 h-3.5" />
      {docType}
    </span>
  );
}
