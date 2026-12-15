from datetime import datetime, timezone
import uuid
from sqlalchemy import Boolean, DateTime, Float, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Document(Base):
    __tablename__ = "documents"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    filename: Mapped[str] = mapped_column(String(255), nullable=False)
    file_type: Mapped[str] = mapped_column(String(32), nullable=False, default="pdf")
    doc_type: Mapped[str] = mapped_column(String(32), nullable=False, default="invoice")
    status: Mapped[str] = mapped_column(String(32), nullable=False, default="Needs Review")
    raw_text: Mapped[str] = mapped_column(Text, nullable=False, default="")
    file_preview_data: Mapped[str | None] = mapped_column(Text, nullable=True)
    extracted_data: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    field_confidences: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    field_source_lines: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    overall_confidence: Mapped[float] = mapped_column(Float, nullable=False, default=0.95)
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=1400)
    extraction_provider: Mapped[str] = mapped_column(String(64), nullable=False, default="demo")
    extraction_model: Mapped[str] = mapped_column(String(128), nullable=False, default="deterministic-v2")
    is_sample: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)


class ExtractionSchema(Base):
    __tablename__ = "extraction_schemas"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    doc_type: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    fields: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)


class WebhookConfig(Base):
    __tablename__ = "webhook_configs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    target_url: Mapped[str] = mapped_column(String(1024), nullable=False, default="")
    signing_secret: Mapped[str] = mapped_column(String(256), nullable=False, default="whsec_docuparse_9f8a7c6b5e4d3a21")
    api_key_header: Mapped[str] = mapped_column(String(128), nullable=False, default="X-API-Key")
    api_key_value: Mapped[str] = mapped_column(String(256), nullable=False, default="")
    auto_dispatch_on_approve: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)


class WebhookDelivery(Base):
    __tablename__ = "webhook_deliveries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    document_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    document_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False, default="document.parsed")
    target_url: Mapped[str] = mapped_column(String(1024), nullable=False, default="https://hooks.docuparse.demo/v1/ingest")
    status_code: Mapped[int] = mapped_column(Integer, nullable=False, default=200)
    delivery_status: Mapped[str] = mapped_column(String(32), nullable=False, default="Simulated")
    latency_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=110)
    request_headers: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    request_payload: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    response_body: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now)


class AppSettings(Base):
    __tablename__ = "app_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, default=1)
    llm_provider: Mapped[str] = mapped_column(String(32), nullable=False, default="auto")
    openai_api_key: Mapped[str] = mapped_column(String(256), nullable=False, default="")
    anthropic_api_key: Mapped[str] = mapped_column(String(256), nullable=False, default="")
    gemini_api_key: Mapped[str] = mapped_column(String(256), nullable=False, default="")
    llm_model: Mapped[str] = mapped_column(String(128), nullable=False, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now)
