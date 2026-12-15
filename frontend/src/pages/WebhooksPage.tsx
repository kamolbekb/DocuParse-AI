import { Fragment, useEffect, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  KeyRound,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Webhook,
} from "lucide-react";
import { api } from "../api/client";
import { StatusBadge } from "../components/StatusBadge";
import { useToast } from "../context/ToastContext";
import type { LlmSettings, WebhookConfig, WebhookDelivery } from "../types";

export function WebhooksPage() {
  const { addToast } = useToast();

  const [config, setConfig] = useState<WebhookConfig | null>(null);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [savingConfig, setSavingConfig] = useState(false);
  const [testing, setTesting] = useState(false);

  // LLM Settings state
  const [llm, setLlm] = useState<LlmSettings | null>(null);
  const [llmProvider, setLlmProvider] = useState<LlmSettings["llm_provider"]>("auto");
  const [llmModel, setLlmModel] = useState("");
  const [openaiKey, setOpenaiKey] = useState("");
  const [anthropicKey, setAnthropicKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [savingLlm, setSavingLlm] = useState(false);

  const loadAll = async () => {
    try {
      const [cfg, dels, llmData] = await Promise.all([
        api.getWebhookConfig(),
        api.listWebhookDeliveries(),
        api.getLlmSettings(),
      ]);
      setConfig(cfg);
      setDeliveries(dels);
      setLlm(llmData);
      setLlmProvider(llmData.llm_provider);
      setLlmModel(llmData.llm_model || "");
    } catch (err) {
      addToast({
        title: "Failed to load webhook center",
        description: err instanceof Error ? err.message : "Network error",
        type: "error",
      });
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config) return;
    setSavingConfig(true);
    try {
      const updated = await api.updateWebhookConfig({
        target_url: config.target_url,
        signing_secret: config.signing_secret,
        api_key_header: config.api_key_header,
        api_key_value: config.api_key_value,
        auto_dispatch_on_approve: config.auto_dispatch_on_approve,
        enabled: config.enabled,
      });
      setConfig(updated);
      addToast({
        title: "Webhook Configuration Saved",
        description: updated.target_url ? `Endpoint: ${updated.target_url}` : "Simulation mode active",
        type: "success",
      });
    } catch (err) {
      addToast({
        title: "Failed to save webhook config",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      // Save target URL changes first if any
      if (config) {
        await api.updateWebhookConfig({
          target_url: config.target_url,
          signing_secret: config.signing_secret,
          api_key_header: config.api_key_header,
          api_key_value: config.api_key_value,
          auto_dispatch_on_approve: config.auto_dispatch_on_approve,
          enabled: config.enabled,
        });
      }
      const delivery = await api.sendTestWebhook({ target_url: config?.target_url });
      setDeliveries((prev) => [delivery, ...prev]);
      setExpandedId(delivery.id);
      addToast({
        title: `Test Webhook: ${delivery.delivery_status}`,
        description: `Completed in ${delivery.latency_ms}ms`,
        type: delivery.delivery_status === "Failed" ? "error" : "success",
      });
    } catch (err) {
      addToast({
        title: "Test Payload Failed",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setTesting(false);
    }
  };

  const regenerateSecret = () => {
    if (!config) return;
    const rand = Array.from(crypto.getRandomValues(new Uint8Array(12)))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    setConfig({ ...config, signing_secret: `whsec_docuparse_${rand}` });
  };

  const handleSaveLlm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLlm(true);
    try {
      const payload: Parameters<typeof api.updateLlmSettings>[0] = {
        llm_provider: llmProvider,
        llm_model: llmModel,
      };
      if (openaiKey.trim()) payload.openai_api_key = openaiKey.trim();
      if (anthropicKey.trim()) payload.anthropic_api_key = anthropicKey.trim();
      if (geminiKey.trim()) payload.gemini_api_key = geminiKey.trim();

      const updated = await api.updateLlmSettings(payload);
      setLlm(updated);
      setOpenaiKey("");
      setAnthropicKey("");
      setGeminiKey("");
      addToast({
        title: "LLM API Settings Saved",
        description: `Active engine: ${updated.active_provider} (${updated.active_model})`,
        type: "success",
      });
    } catch (err) {
      addToast({
        title: "Failed to save LLM settings",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSavingLlm(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Webhook &amp; API Integration Center</h1>
        <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
          Route verified JSON payloads to HubSpot, NetSuite, Zapier, n8n, or Make with HMAC-SHA256 request signing and inspect delivery traces.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Webhook Endpoint Config */}
        <form
          onSubmit={handleSaveConfig}
          className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Webhook className="w-4 h-4 text-indigo-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Destination Endpoint</h2>
            </div>
            <button
              type="button"
              onClick={handleSendTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3.5 py-1.5 text-xs font-semibold shadow-sm disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {testing ? "Sending..." : "Send Test Payload"}
            </button>
          </div>

          {config && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  Target Webhook URL (leave blank for instant simulated 200 OK trace)
                </label>
                <input
                  type="url"
                  value={config.target_url}
                  onChange={(e) => setConfig({ ...config, target_url: e.target.value })}
                  placeholder="https://hooks.zapier.com/hooks/catch/... or n8n/Make URL"
                  className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                  HMAC-SHA256 Signing Secret (<code className="font-mono text-[11px] text-indigo-400">X-DocuParse-Signature-256</code>)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={config.signing_secret}
                    onChange={(e) => setConfig({ ...config, signing_secret: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100"
                  />
                  <button
                    type="button"
                    onClick={regenerateSecret}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-zinc-700 px-3 py-2 text-xs font-medium hover:bg-slate-100 dark:hover:bg-zinc-800"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Rotate
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                    Custom Auth Header Name
                  </label>
                  <input
                    type="text"
                    value={config.api_key_header}
                    onChange={(e) => setConfig({ ...config, api_key_header: e.target.value })}
                    className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300 mb-1.5">
                    Custom Auth Header Token
                  </label>
                  <input
                    type="password"
                    value={config.api_key_value}
                    onChange={(e) => setConfig({ ...config, api_key_value: e.target.value })}
                    placeholder="Bearer ... or secret token"
                    className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 font-mono text-xs text-slate-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200 dark:border-zinc-800">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.auto_dispatch_on_approve}
                    onChange={(e) => setConfig({ ...config, auto_dispatch_on_approve: e.target.checked })}
                  />
                  Auto-dispatch webhook when document is approved
                </label>

                <button
                  type="submit"
                  disabled={savingConfig}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {savingConfig ? "Saving..." : "Save Webhook Settings"}
                </button>
              </div>
            </>
          )}
        </form>

        {/* LLM API Key Configuration Card */}
        <form
          onSubmit={handleSaveLlm}
          className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-violet-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">LLM Provider &amp; API Keys</h2>
            </div>
            {llm && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                {llm.active_provider}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1">Provider</label>
              <select
                value={llmProvider}
                onChange={(e) => setLlmProvider(e.target.value as LlmSettings["llm_provider"])}
                className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 text-xs"
              >
                <option value="auto">Auto (Key or Demo)</option>
                <option value="demo">Safe Demo Mode</option>
                <option value="openai">OpenAI</option>
                <option value="anthropic">Anthropic</option>
                <option value="gemini">Gemini</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-zinc-400 mb-1">Model Override</label>
              <input
                type="text"
                value={llmModel}
                onChange={(e) => setLlmModel(e.target.value)}
                placeholder="gpt-4o-mini"
                className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-2 font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-2">
            <input
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder={llm?.has_openai_key ? `OpenAI (${llm.openai_key_masked})` : "OpenAI API Key (sk-...)"}
              className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 font-mono text-xs"
            />
            <input
              type="password"
              value={anthropicKey}
              onChange={(e) => setAnthropicKey(e.target.value)}
              placeholder={llm?.has_anthropic_key ? `Anthropic (${llm.anthropic_key_masked})` : "Anthropic API Key (sk-ant-...)"}
              className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 font-mono text-xs"
            />
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder={llm?.has_gemini_key ? `Gemini (${llm.gemini_key_masked})` : "Gemini API Key (AIza...)"}
              className="w-full rounded-lg border border-slate-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-1.5 font-mono text-xs"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-zinc-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Keys stored locally in backend DB
            </span>
            <button
              type="submit"
              disabled={savingLlm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-zinc-800 hover:bg-slate-800 dark:hover:bg-zinc-700 text-white px-3 py-1.5 text-xs font-medium"
            >
              <Save className="w-3.5 h-3.5" />
              {savingLlm ? "Saving..." : "Save Keys"}
            </button>
          </div>
        </form>
      </div>

      {/* Delivery Log */}
      <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Webhook Delivery Log ({deliveries.length})
          </h2>
          <span className="text-xs text-slate-500 dark:text-zinc-400">
            Click any row to inspect signed headers, request &amp; response JSON
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 border-b border-slate-200 dark:border-zinc-800">
              <tr>
                <th className="w-8 px-3 py-2.5" />
                <th className="text-left font-medium px-3 py-2.5">Status</th>
                <th className="text-left font-medium px-3 py-2.5">Event</th>
                <th className="text-left font-medium px-3 py-2.5">Document</th>
                <th className="text-left font-medium px-3 py-2.5">Target URL</th>
                <th className="text-right font-medium px-4 py-2.5">Latency</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
              {deliveries.map((del) => {
                const isExpanded = expandedId === del.id;
                return (
                  <Fragment key={del.id}>
                    <tr
                      onClick={() => setExpandedId(isExpanded ? null : del.id)}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-zinc-900/80 transition-colors"
                    >
                      <td className="px-3 py-3 text-slate-400">
                        {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={del.delivery_status} />
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-700 dark:text-zinc-200">{del.event_type}</td>
                      <td className="px-3 py-3 text-slate-700 dark:text-zinc-300">
                        {del.document_filename || "Test Payload"}
                      </td>
                      <td className="px-3 py-3 font-mono text-slate-500 dark:text-zinc-400 max-w-[260px] truncate">
                        {del.target_url}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-600 dark:text-zinc-300">
                        {del.latency_ms}ms
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-slate-50/90 dark:bg-zinc-950/90">
                        <td colSpan={6} className="p-4">
                          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div>
                              <div className="font-mono text-[11px] font-semibold uppercase text-slate-500 dark:text-zinc-400 mb-1.5">
                                Request Headers &amp; Signed Payload
                              </div>
                              <pre className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 font-mono text-[11px] overflow-auto max-h-64 text-slate-800 dark:text-zinc-200">
                                {JSON.stringify(
                                  { headers: del.request_headers, payload: del.request_payload },
                                  null,
                                  2
                                )}
                              </pre>
                            </div>
                            <div>
                              <div className="font-mono text-[11px] font-semibold uppercase text-slate-500 dark:text-zinc-400 mb-1.5">
                                Response Body (HTTP {del.status_code})
                              </div>
                              <pre className="rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 font-mono text-[11px] overflow-auto max-h-64 text-emerald-700 dark:text-emerald-300">
                                {JSON.stringify(del.response_body, null, 2)}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
