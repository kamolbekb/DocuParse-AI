import json
from pathlib import Path
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile
from sqlalchemy import or_
from sqlalchemy.orm import Session
from app.config import get_settings
from app.database import get_db
from app.models import AppSettings, Document, ExtractionSchema, WebhookConfig, WebhookDelivery
from app.schemas import (
    DashboardStats,
    DocumentListResponse,
    DocumentOut,
    DocumentUpdateRequest,
    SampleDocMeta,
)
from app.services.excel_exporter import generate_excel_workbook
from app.services.llm_extractor import extract_document_structured
from app.services.sample_docs import SAMPLE_DOCUMENTS, list_sample_metadata
from app.services.text_extractor import extract_text_from_upload
from app.services.webhook_service import dispatch_webhook

router = APIRouter(prefix="/documents", tags=["documents"])


def _resolve_llm_credentials(db: Session) -> tuple[str, str, str, str, str]:
    env = get_settings()
    row = db.query(AppSettings).filter(AppSettings.id == 1).first()
    provider = row.llm_provider if row and row.llm_provider else env.LLM_PROVIDER
    openai_key = (row.openai_api_key if row and row.openai_api_key else "") or env.OPENAI_API_KEY
    anthropic_key = (row.anthropic_api_key if row and row.anthropic_api_key else "") or env.ANTHROPIC_API_KEY
    gemini_key = (row.gemini_api_key if row and row.gemini_api_key else "") or env.GEMINI_API_KEY
    model = (row.llm_model if row and row.llm_model else "") or env.LLM_MODEL
    return provider, openai_key, anthropic_key, gemini_key, model


def _get_schema_fields(db: Session, doc_type: str) -> list[dict]:
    schema = db.query(ExtractionSchema).filter(ExtractionSchema.doc_type == doc_type).first()
    return list(schema.fields) if schema and schema.fields else []


@router.get("/samples", response_model=list[SampleDocMeta])
def get_sample_documents() -> list[SampleDocMeta]:
    return [SampleDocMeta(**item) for item in list_sample_metadata()]


@router.get("", response_model=DocumentListResponse)
def list_documents(
    search: str = Query(default=""),
    doc_type: str = Query(default="all"),
    status: str = Query(default="all"),
    db: Session = Depends(get_db),
) -> DocumentListResponse:
    all_docs = db.query(Document).order_by(Document.created_at.desc()).all()
    total_documents = len(all_docs)
    avg_accuracy = round(sum(d.overall_confidence for d in all_docs) / total_documents, 4) if total_documents else 0.0
    avg_latency_ms = round(sum(d.latency_ms for d in all_docs) / total_documents) if total_documents else 0
    webhooks_delivered = db.query(WebhookDelivery).filter(WebhookDelivery.delivery_status != "Failed").count()

    query = db.query(Document)
    if doc_type and doc_type != "all":
        query = query.filter(Document.doc_type == doc_type)
    if status and status != "all":
        query = query.filter(Document.status == status)
    if search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(or_(Document.filename.ilike(term), Document.raw_text.ilike(term)))

    filtered = query.order_by(Document.created_at.desc()).all()
    return DocumentListResponse(
        items=[DocumentOut.model_validate(d) for d in filtered],
        stats=DashboardStats(
            total_documents=total_documents,
            avg_accuracy=avg_accuracy,
            avg_latency_ms=avg_latency_ms,
            webhooks_delivered=webhooks_delivered,
        ),
    )


@router.post("/parse", response_model=DocumentOut)
async def parse_uploaded_document(
    file: UploadFile = File(...),
    doc_type: str | None = Form(default=None),
    db: Session = Depends(get_db),
) -> DocumentOut:
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    filename = file.filename or "uploaded_document.txt"
    raw_text, file_type, preview_data_url = extract_text_from_upload(filename, content, file.content_type)
    provider, openai_key, anthropic_key, gemini_key, model = _resolve_llm_credentials(db)

    from app.services.llm_extractor import detect_doc_type

    resolved_type = doc_type if doc_type in ("invoice", "contract", "resume") else detect_doc_type(raw_text, filename)
    schema_fields = _get_schema_fields(db, resolved_type)

    result = await extract_document_structured(
        raw_text=raw_text,
        filename=filename,
        requested_doc_type=resolved_type,
        schema_fields=schema_fields,
        llm_provider=provider,
        openai_key=openai_key,
        anthropic_key=anthropic_key,
        gemini_key=gemini_key,
        llm_model=model,
    )

    doc = Document(
        filename=filename,
        file_type=file_type,
        doc_type=result.doc_type,
        status=result.status,
        raw_text=raw_text,
        file_preview_data=preview_data_url,
        extracted_data=result.extracted_data,
        field_confidences=result.field_confidences,
        field_source_lines=result.field_source_lines,
        overall_confidence=result.overall_confidence,
        latency_ms=result.latency_ms,
        extraction_provider=result.provider,
        extraction_model=result.model,
        is_sample=False,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return DocumentOut.model_validate(doc)


@router.post("/parse-sample/{sample_key}", response_model=DocumentOut)
async def parse_sample_document(sample_key: str, db: Session = Depends(get_db)) -> DocumentOut:
    sample = SAMPLE_DOCUMENTS.get(sample_key)
    if not sample:
        raise HTTPException(status_code=404, detail=f"Unknown sample key: {sample_key}")

    provider, openai_key, anthropic_key, gemini_key, model = _resolve_llm_credentials(db)
    schema_fields = _get_schema_fields(db, sample["doc_type"])

    result = await extract_document_structured(
        raw_text=sample["raw_text"],
        filename=sample["filename"],
        requested_doc_type=sample["doc_type"],
        schema_fields=schema_fields,
        llm_provider=provider,
        openai_key=openai_key,
        anthropic_key=anthropic_key,
        gemini_key=gemini_key,
        llm_model=model,
    )

    doc = Document(
        filename=sample["filename"],
        file_type=sample["file_type"],
        doc_type=result.doc_type,
        status="Needs Review",
        raw_text=sample["raw_text"],
        file_preview_data=None,
        extracted_data=result.extracted_data,
        field_confidences=result.field_confidences,
        field_source_lines=result.field_source_lines,
        overall_confidence=result.overall_confidence,
        latency_ms=result.latency_ms,
        extraction_provider=result.provider,
        extraction_model=result.model,
        is_sample=True,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return DocumentOut.model_validate(doc)


@router.get("/{doc_id}", response_model=DocumentOut)
def get_document(doc_id: str, db: Session = Depends(get_db)) -> DocumentOut:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    return DocumentOut.model_validate(doc)


@router.put("/{doc_id}", response_model=DocumentOut)
async def update_document(
    doc_id: str,
    payload: DocumentUpdateRequest,
    db: Session = Depends(get_db),
) -> DocumentOut:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    if payload.extracted_data is not None:
        doc.extracted_data = payload.extracted_data
    if payload.field_confidences is not None:
        doc.field_confidences = payload.field_confidences
        if payload.field_confidences:
            doc.overall_confidence = round(
                sum(payload.field_confidences.values()) / len(payload.field_confidences), 4
            )
    if payload.status is not None:
        doc.status = payload.status

    db.commit()
    db.refresh(doc)

    # Optional auto-dispatch on approve
    if payload.status == "Verified":
        cfg = db.query(WebhookConfig).filter(WebhookConfig.id == 1).first()
        if cfg and cfg.enabled and cfg.auto_dispatch_on_approve:
            await dispatch_webhook(
                db=db,
                config=cfg,
                event_type="document.verified",
                payload_dict={
                    "document_id": doc.id,
                    "filename": doc.filename,
                    "doc_type": doc.doc_type,
                    "status": doc.status,
                    "overall_confidence": doc.overall_confidence,
                    "extracted_data": doc.extracted_data,
                },
                document=doc,
            )
            db.refresh(doc)

    return DocumentOut.model_validate(doc)


@router.delete("/{doc_id}")
def delete_document(doc_id: str, db: Session = Depends(get_db)) -> dict[str, bool]:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    db.delete(doc)
    db.commit()
    return {"deleted": True}


@router.get("/{doc_id}/export/excel")
def export_document_excel(doc_id: str, db: Session = Depends(get_db)) -> Response:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    xlsx_bytes = generate_excel_workbook(doc)
    stem = Path(doc.filename).stem or "document"
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{stem}_extracted.xlsx"'},
    )


@router.get("/{doc_id}/export/json")
def export_document_json(doc_id: str, db: Session = Depends(get_db)) -> Response:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    payload = {
        "document_id": doc.id,
        "filename": doc.filename,
        "doc_type": doc.doc_type,
        "status": doc.status,
        "overall_confidence": doc.overall_confidence,
        "extraction_provider": doc.extraction_provider,
        "extraction_model": doc.extraction_model,
        "extracted_data": doc.extracted_data,
        "field_confidences": doc.field_confidences,
    }
    stem = Path(doc.filename).stem or "document"
    return Response(
        content=json.dumps(payload, indent=2, default=str),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{stem}_extracted.json"'},
    )
