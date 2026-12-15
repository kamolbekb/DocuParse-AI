export type DocType = "invoice" | "contract" | "resume";
export type DocumentStatus = "Verified" | "Needs Review" | "Dispatched";
export type FieldDataType = "string" | "number" | "boolean" | "date" | "array";

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
}

export interface ResumeWorkHistory {
  company: string;
  role: string;
  period: string;
  highlight: string;
}

export interface DocumentRecord {
  id: string;
  filename: string;
  file_type: string;
  doc_type: DocType;
  status: DocumentStatus;
  raw_text: string;
  file_preview_data: string | null;
  extracted_data: Record<string, unknown>;
  field_confidences: Record<string, number>;
  field_source_lines: Record<string, number[]>;
  overall_confidence: number;
  latency_ms: number;
  extraction_provider: string;
  extraction_model: string;
  is_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface DashboardStats {
  total_documents: number;
  avg_accuracy: number;
  avg_latency_ms: number;
  webhooks_delivered: number;
}

export interface DocumentListResponse {
  items: DocumentRecord[];
  stats: DashboardStats;
}

export interface SampleDocMeta {
  key: DocType;
  title: string;
  subtitle: string;
  filename: string;
  doc_type: DocType;
}

export interface SchemaField {
  name: string;
  label: string;
  data_type: FieldDataType;
  description: string;
  required: boolean;
  is_custom: boolean;
}

export interface ExtractionSchema {
  id: string;
  doc_type: DocType;
  display_name: string;
  description: string;
  fields: SchemaField[];
  json_schema: Record<string, unknown>;
  pydantic_code: string;
  updated_at: string;
}

export interface WebhookConfig {
  id: number;
  target_url: string;
  signing_secret: string;
  api_key_header: string;
  api_key_value: string;
  auto_dispatch_on_approve: boolean;
  enabled: boolean;
  updated_at: string;
}

export interface WebhookDelivery {
  id: string;
  document_id: string | null;
  document_filename: string | null;
  event_type: string;
  target_url: string;
  status_code: number;
  delivery_status: string;
  latency_ms: number;
  request_headers: Record<string, string>;
  request_payload: Record<string, unknown>;
  response_body: Record<string, unknown>;
  created_at: string;
}

export interface LlmSettings {
  llm_provider: "auto" | "demo" | "openai" | "anthropic" | "gemini";
  active_provider: string;
  active_model: string;
  has_openai_key: boolean;
  has_anthropic_key: boolean;
  has_gemini_key: boolean;
  openai_key_masked: string;
  anthropic_key_masked: string;
  gemini_key_masked: string;
  llm_model: string;
  updated_at: string | null;
}
