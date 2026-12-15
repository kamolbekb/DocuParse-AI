from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import Document, WebhookConfig, WebhookDelivery
from app.schemas import (
    WebhookConfigOut,
    WebhookConfigUpdateRequest,
    WebhookDeliveryOut,
    WebhookDispatchRequest,
    WebhookTestRequest,
)
from app.services.webhook_service import dispatch_webhook

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


def _get_or_create_config(db: Session) -> WebhookConfig:
    cfg = db.query(WebhookConfig).filter(WebhookConfig.id == 1).first()
    if not cfg:
        cfg = WebhookConfig(id=1)
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


@router.get("/config", response_model=WebhookConfigOut)
def get_webhook_config(db: Session = Depends(get_db)) -> WebhookConfigOut:
    return WebhookConfigOut.model_validate(_get_or_create_config(db))


@router.put("/config", response_model=WebhookConfigOut)
def update_webhook_config(
    payload: WebhookConfigUpdateRequest,
    db: Session = Depends(get_db),
) -> WebhookConfigOut:
    cfg = _get_or_create_config(db)
    cfg.target_url = payload.target_url.strip()
    cfg.signing_secret = payload.signing_secret.strip() or cfg.signing_secret
    cfg.api_key_header = payload.api_key_header.strip() or "X-API-Key"
    cfg.api_key_value = payload.api_key_value.strip()
    cfg.auto_dispatch_on_approve = payload.auto_dispatch_on_approve
    cfg.enabled = payload.enabled
    db.commit()
    db.refresh(cfg)
    return WebhookConfigOut.model_validate(cfg)


@router.get("/deliveries", response_model=list[WebhookDeliveryOut])
def list_webhook_deliveries(db: Session = Depends(get_db)) -> list[WebhookDeliveryOut]:
    rows = db.query(WebhookDelivery).order_by(WebhookDelivery.created_at.desc()).limit(100).all()
    return [WebhookDeliveryOut.model_validate(r) for r in rows]


@router.post("/dispatch/{doc_id}", response_model=WebhookDeliveryOut)
async def dispatch_document_webhook(
    doc_id: str,
    payload: WebhookDispatchRequest | None = None,
    db: Session = Depends(get_db),
) -> WebhookDeliveryOut:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")

    cfg = _get_or_create_config(db)
    req = payload or WebhookDispatchRequest()
    delivery = await dispatch_webhook(
        db=db,
        config=cfg,
        event_type=req.event_type,
        payload_dict={
            "document_id": doc.id,
            "filename": doc.filename,
            "doc_type": doc.doc_type,
            "status": doc.status,
            "overall_confidence": doc.overall_confidence,
            "extracted_data": doc.extracted_data,
        },
        document=doc,
        override_url=req.target_url,
        force_simulate=req.force_simulate,
    )
    return WebhookDeliveryOut.model_validate(delivery)


@router.post("/test", response_model=WebhookDeliveryOut)
async def send_test_webhook(
    payload: WebhookTestRequest | None = None,
    db: Session = Depends(get_db),
) -> WebhookDeliveryOut:
    cfg = _get_or_create_config(db)
    req = payload or WebhookTestRequest()
    delivery = await dispatch_webhook(
        db=db,
        config=cfg,
        event_type="webhook.test",
        payload_dict={
            "ping": True,
            "message": "DocuParse AI webhook endpoint verification ping",
            "sample_summary": {
                "invoice_number": "INV-2026-TEST",
                "total_amount": 9136.30,
                "currency": "USD",
            },
        },
        document=None,
        override_url=req.target_url,
        force_simulate=req.force_simulate,
    )
    return WebhookDeliveryOut.model_validate(delivery)
