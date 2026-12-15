import { useState } from "react";
import { Check, Copy } from "lucide-react";

interface JsonViewerPaneProps {
  data: unknown;
  title?: string;
}

function highlightJsonLine(line: string) {
  // Tokenize JSON keys, string values, numbers, booleans, null
  const match = line.match(/^(\s*)"([^"]+)":\s*(.*)$/);
  if (match) {
    const [, indent, key, rest] = match;
    return (
      <>
        <span>{indent}</span>
        <span className="text-sky-600 dark:text-sky-400">"{key}"</span>
        <span className="text-slate-500 dark:text-zinc-500">: </span>
        <span>{styleValue(rest)}</span>
      </>
    );
  }
  return <span>{styleValue(line)}</span>;
}

function styleValue(val: string) {
  const trimmed = val.trim();
  if (trimmed.startsWith('"')) {
    return <span className="text-emerald-600 dark:text-emerald-400">{val}</span>;
  }
  if (/^(true|false|null),?$/.test(trimmed)) {
    return <span className="text-amber-600 dark:text-amber-400">{val}</span>;
  }
  if (/^-?\d+(\.\d+)?,?$/.test(trimmed)) {
    return <span className="text-violet-600 dark:text-violet-400">{val}</span>;
  }
  return <span className="text-slate-700 dark:text-zinc-300">{val}</span>;
}

export function JsonViewerPane({ data, title = "Structured JSON Payload" }: JsonViewerPaneProps) {
  const [copied, setCopied] = useState(false);
  const formatted = JSON.stringify(data, null, 2);
  const lines = formatted.split("\n");

  const handleCopy = async () => {
    await navigator.clipboard.writeText(formatted);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex flex-col h-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950 overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/70">
        <span className="font-mono text-xs text-slate-600 dark:text-zinc-400">{title}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? "Copied" : "Copy JSON"}
        </button>
      </div>

      <div className="flex-1 overflow-auto p-3 font-mono text-xs leading-5">
        {lines.map((line, i) => (
          <div key={i} className="flex hover:bg-slate-200/50 dark:hover:bg-zinc-900/70 px-1 rounded">
            <span className="w-9 shrink-0 select-none text-right pr-3 text-slate-400 dark:text-zinc-600">
              {i + 1}
            </span>
            <span className="whitespace-pre">{highlightJsonLine(line)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
