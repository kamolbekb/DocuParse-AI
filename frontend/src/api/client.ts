import type {
  DocumentListResponse,
  DocumentRecord,
  DocumentStatus,
  ExtractionSchema,
  LlmSettings,
  SampleDocMeta,
  SchemaField,
  WebhookConfig,
  WebhookDelivery,
} from "../types";

const API_BASE = "/api";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, init);
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      detail = err.detail || detail;
    } catch {
      // ignore non-json error bodies
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getSamples: () => request<SampleDocMeta[]>("/documents/samples"),

  listDocuments: (params?: { search?: string; doc_type?: string; status?: string }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set("search", params.search);
    if (params?.doc_type && params.doc_type !== "all") qs.set("doc_type", params.doc_type);
    if (params?.status && params.status !== "all") qs.set("status", params.status);
    const query = qs.toString();
    return request<DocumentListResponse>(`/documents${query ? `?${query}` : ""}`);
  },

  getDocument: (id: string) => request<DocumentRecord>(`/documents/${id}`),

  parseUpload: (file: File, docType?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    if (docType && docType !== "auto") {
      formData.append("doc_type", docType);
    }
    return request<DocumentRecord>("/documents/parse", {
      method: "POST",
      body: formData,
    });
  },

  parseSample: (sampleKey: string) =>
    request<DocumentRecord>(`/documents/parse-sample/${sampleKey}`, { method: "POST" }),

  updateDocument: (
    id: string,
    payload: {
      extracted_data?: Record<string, unknown>;
      status?: DocumentStatus;
      field_confidences?: Record<string, number>;
    }
  ) =>
    request<DocumentRecord>(`/documents/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  deleteDocument: (id: string) =>
    request<{ deleted: boolean }>(`/documents/${id}`, { method: "DELETE" }),

  downloadExcel: async (id: string, filename: string) => {
    const res = await fetch(`${API_BASE}/documents/${id}/export/excel`);
    if (!res.ok) throw new Error("Failed to export Excel workbook");
    const blob = await res.blob();
    triggerBlobDownload(blob, filename.replace(/\.[^.]+$/, "") + "_extracted.xlsx");
  },

  downloadJson: async (id: string, filename: string) => {
    const res = await fetch(`${API_BASE}/documents/${id}/export/json`);
    if (!res.ok) throw new Error("Failed to export JSON payload");
    const blob = await res.blob();
    triggerBlobDownload(blob, filename.replace(/\.[^.]+$/, "") + "_extracted.json");
  },

  listSchemas: () => request<ExtractionSchema[]>("/schemas"),

  getSchema: (docType: string) => request<ExtractionSchema>(`/schemas/${docType}`),

  updateSchema: (
    docType: string,
    payload: { display_name?: string; description?: string; fields: SchemaField[] }
  ) =>
    request<ExtractionSchema>(`/schemas/${docType}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  getWebhookConfig: () => request<WebhookConfig>("/webhooks/config"),

  updateWebhookConfig: (payload: Omit<WebhookConfig, "id" | "updated_at">) =>
    request<WebhookConfig>("/webhooks/config", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  listWebhookDeliveries: () => request<WebhookDelivery[]>("/webhooks/deliveries"),

  dispatchDocumentWebhook: (docId: string, body?: { target_url?: string; force_simulate?: boolean }) =>
    request<WebhookDelivery>(`/webhooks/dispatch/${docId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    }),

  sendTestWebhook: (body?: { target_url?: string; force_simulate?: boolean }) =>
    request<WebhookDelivery>("/webhooks/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body || {}),
    }),

  getLlmSettings: () => request<LlmSettings>("/settings/llm"),

  updateLlmSettings: (payload: {
    llm_provider: LlmSettings["llm_provider"];
    openai_api_key?: string;
    anthropic_api_key?: string;
    gemini_api_key?: string;
    llm_model?: string;
  }) =>
    request<LlmSettings>("/settings/llm", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),
};

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
