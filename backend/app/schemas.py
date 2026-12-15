from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field


DocType = Literal["invoice", "contract", "resume"]
DocumentStatus = Literal["Verified", "Needs Review", "Dispatched"]
FieldDataType = Literal["string", "number", "boolean", "date", "array"]


class InvoiceLineItem(BaseModel):
    model_config = ConfigDict(extra="allow")

    description: str = Field(default="")
    quantity: float = Field(default=1.0, ge=0)
    unit_price: float = Field(default=0.0, ge=0)
    total: float = Field(default=0.0, ge=0)


class InvoiceExtraction(BaseModel):
    model_config = ConfigDict(extra="allow")

    invoice_number: str = ""
    vendor_name: str = ""
    vendor_email: str = ""
    client_name: str = ""
    issue_date: str = ""
    due_date: str = ""
    currency: str = "USD"
    payment_terms: str = ""
    subtotal: float = Field(default=0.0, ge=0)
    tax_rate: float = Field(default=0.0, ge=0)
    tax_amount: float = Field(default=0.0, ge=0)
    total_amount: float = Field(default=0.0, ge=0)
    line_items: list[InvoiceLineItem] = Field(default_factory=list)


class ContractExtraction(BaseModel):
    model_config = ConfigDict(extra="allow")

    contract_title: str = ""
    contract_id: str = ""
    provider_name: str = ""
    client_name: str = ""
    effective_date: str = ""
    expiration_date: str = ""
    contract_value: float = Field(default=0.0, ge=0)
    currency: str = "USD"
    billing_cycle: str = ""
    auto_renewal: bool = False
    notice_period_days: int = Field(default=30, ge=0)
    governing_law: str = ""
    termination_clause: str = ""
    key_obligations: list[str] = Field(default_factory=list)


class ResumeWorkHistory(BaseModel):
    model_config = ConfigDict(extra="allow")

    company: str = ""
    role: str = ""
    period: str = ""
    highlight: str = ""


class ResumeExtraction(BaseModel):
    model_config = ConfigDict(extra="allow")

    full_name: str = ""
    email: str = ""
    phone: str = ""
    location: str = ""
    current_title: str = ""
    years_experience: float = Field(default=0.0, ge=0)
    education: str = ""
    summary: str = ""
    skills: list[str] = Field(default_factory=list)
    work_history: list[ResumeWorkHistory] = Field(default_factory=list)
    linkedin_url: str = ""


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    filename: str
    file_type: str
    doc_type: str
    status: str
    raw_text: str
    file_preview_data: str | None = None
    extracted_data: dict[str, Any]
    field_confidences: dict[str, float]
    field_source_lines: dict[str, list[int]]
    overall_confidence: float
    latency_ms: int
    extraction_provider: str
    extraction_model: str
    is_sample: bool
    created_at: datetime
    updated_at: datetime


class DocumentUpdateRequest(BaseModel):
    extracted_data: dict[str, Any] | None = None
    status: DocumentStatus | None = None
    field_confidences: dict[str, float] | None = None


class DashboardStats(BaseModel):
    total_documents: int
    avg_accuracy: float
    avg_latency_ms: int
    webhooks_delivered: int


class DocumentListResponse(BaseModel):
    items: list[DocumentOut]
    stats: DashboardStats


class SampleDocMeta(BaseModel):
    key: DocType
    title: str
    subtitle: str
    filename: str
    doc_type: DocType


class SchemaFieldDef(BaseModel):
    name: str = Field(min_length=1, max_length=64)
    label: str = Field(min_length=1, max_length=128)
    data_type: FieldDataType = "string"
    description: str = ""
    required: bool = False
    is_custom: bool = True


class ExtractionSchemaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    doc_type: DocType
    display_name: str
    description: str
    fields: list[SchemaFieldDef]
    json_schema: dict[str, Any]
    pydantic_code: str
    updated_at: datetime


class ExtractionSchemaUpdateRequest(BaseModel):
    display_name: str | None = None
    description: str | None = None
    fields: list[SchemaFieldDef]


class WebhookConfigOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    target_url: str
    signing_secret: str
    api_key_header: str
    api_key_value: str
    auto_dispatch_on_approve: bool
    enabled: bool
    updated_at: datetime


class WebhookConfigUpdateRequest(BaseModel):
    target_url: str = ""
    signing_secret: str = "whsec_docuparse_9f8a7c6b5e4d3a21"
    api_key_header: str = "X-API-Key"
    api_key_value: str = ""
    auto_dispatch_on_approve: bool = False
    enabled: bool = True


class WebhookDeliveryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    document_id: str | None = None
    document_filename: str | None = None
    event_type: str
    target_url: str
    status_code: int
    delivery_status: str
    latency_ms: int
    request_headers: dict[str, Any]
    request_payload: dict[str, Any]
    response_body: dict[str, Any]
    created_at: datetime


class WebhookDispatchRequest(BaseModel):
    target_url: str | None = None
    event_type: str = "document.verified"
    force_simulate: bool = False


class WebhookTestRequest(BaseModel):
    target_url: str | None = None
    force_simulate: bool = False


class LlmSettingsOut(BaseModel):
    llm_provider: Literal["auto", "demo", "openai", "anthropic", "gemini"]
    active_provider: str
    active_model: str
    has_openai_key: bool
    has_anthropic_key: bool
    has_gemini_key: bool
    openai_key_masked: str
    anthropic_key_masked: str
    gemini_key_masked: str
    llm_model: str
    updated_at: datetime | None = None


class LlmSettingsUpdateRequest(BaseModel):
    llm_provider: Literal["auto", "demo", "openai", "anthropic", "gemini"] = "auto"
    openai_api_key: str | None = None
    anthropic_api_key: str | None = None
    gemini_api_key: str | None = None
    llm_model: str = ""
