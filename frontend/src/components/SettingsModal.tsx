import { useEffect, useState } from "react";
import { Cpu, KeyRound, Save, X } from "lucide-react";
import { api } from "../api/client";
import { useToast } from "../context/ToastContext";
import type { LlmSettings } from "../types";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated?: (settings: LlmSettings) => void;
}

export function SettingsModal({ open, onClose, onUpdated }: SettingsModalProps) {
  const { addToast } = useToast();
  const [settings, setSettings] = useState<LlmSettings | null>(null);
  const [provider, setProvider] = useState<LlmSettings["llm_provider"]>("auto");
  const [model, setModel] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    api.getLlmSettings().then((data) => {
      setSettings(data);
      setProvider(data.llm_provider);
      setModel(data.llm_model || "");
      setOpenaiKey("");
      setAnthropicKey("");
      setGeminiKey("");
    }).catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Parameters<typeof api.updateLlmSettings>[0] = {
        llm_provider: provider,
        llm_model: model,
      };
      if (openaiKey.trim()) payload.openai_api_key = openaiKey.trim();
      if (anthropicKey.trim()) payload.anthropic_api_key = anthropicKey.trim();
      if (geminiKey.trim()) payload.gemini_api_key = geminiKey.trim();

      const updated = await api.updateLlmSettings(payload);
      setSettings(updated);
      onUpdated?.(updated);
      addToast({
        title: "Extraction Engine Updated",
        description: `Active mode: ${updated.active_provider} (${updated.active_model})`,
        type: "success",
      });
      onClose();
    } catch (err) {
      addToast({
        title: "Failed to save settings",
        description: err instanceof Error ? err.message : "Unknown error",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-zinc-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-500">
              <Cpu className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">LLM Extraction Engine</h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400">
                Configure API keys or run in deterministic Safe Demo Mode
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4">
          {settings && (
            <div className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-950/60 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Currently Active</span>
              <span className="font-mono font-medium text-emerald-600 dark:text-emerald-400">
                {settings.active_provider} · {settings.active_model}
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Provider Strategy
              </label>
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as LlmSettings["llm_provider"])}
                className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="auto">Auto (Key if set, else Demo)</option>
                <option value="demo">Safe Demo Mode (Deterministic)</option>
                <option value="openai">OpenAI (GPT-4o / 4o-mini)</option>
                <option value="anthropic">Anthropic (Claude 3.5 Sonnet)</option>
                <option value="gemini">Google Gemini (2.0 Flash)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                Model Override (Optional)
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. gpt-4o-mini"
                className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-zinc-400">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Optional Provider API Keys (leave blank to keep existing)</span>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="text-slate-700 dark:text-zinc-300">OpenAI API Key</label>
                {settings?.has_openai_key && (
                  <span className="font-mono text-emerald-500">{settings.openai_key_masked}</span>
                )}
              </div>
              <input
                type="password"
                value={openaiKey}
                onChange={(e) => setOpenaiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="text-slate-700 dark:text-zinc-300">Anthropic API Key</label>
                {settings?.has_anthropic_key && (
                  <span className="font-mono text-emerald-500">{settings.anthropic_key_masked}</span>
                )}
              </div>
              <input
                type="password"
                value={anthropicKey}
                onChange={(e) => setAnthropicKey(e.target.value)}
                placeholder="sk-ant-..."
                className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <label className="text-slate-700 dark:text-zinc-300">Gemini API Key</label>
                {settings?.has_gemini_key && (
                  <span className="font-mono text-emerald-500">{settings.gemini_key_masked}</span>
                )}
              </div>
              <input
                type="password"
                value={geminiKey}
                onChange={(e) => setGeminiKey(e.target.value)}
                placeholder="AIza..."
                className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save Configuration"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
