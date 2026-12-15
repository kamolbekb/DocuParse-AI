interface ConfidenceBadgeProps {
  score: number;
  compact?: boolean;
}

export function ConfidenceBadge({ score, compact = false }: ConfidenceBadgeProps) {
  const pct = Math.round(score * 100);

  if (pct >= 95) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25"
        title={`AI confidence: ${pct}%`}
      >
        {pct}%
      </span>
    );
  }

  if (pct >= 85) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/25"
        title={`AI confidence: ${pct}%`}
      >
        {pct}%
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[11px] font-medium bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
      title={`Low confidence (${pct}%) — please verify manually`}
    >
      {compact ? `Review ${pct}%` : `Review · ${pct}%`}
    </span>
  );
}
