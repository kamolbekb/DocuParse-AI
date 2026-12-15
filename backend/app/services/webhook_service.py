import hashlib
import hmac
import json
import time
import uuid
from datetime import datetime, timezone
from typing import Any
import httpx
from sqlalchemy.orm import Session
from app.models import Document, WebhookConfig, WebhookDelivery


def sign_payload(payload_bytes: bytes, secret: str) -> str:
    digest = hmac.new(secret.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


async def dispatch_webhook(
    db: Session,
    config: WebhookConfig,
    event_type: str,
    payload_dict: dict[str, Any],
    document: Document | None = None,
    override_url: str | None = None,
    force_simulate: bool = False,
) -> WebhookDelivery:
    """Dispatch a signed JSON webhook payload (real HTTP POST or simulated 200 OK trace)."""
    effective_url = (override_url if override_url is not None else config.target_url).strip()
    delivery_id = str(uuid.uuid4())
    timestamp = datetime.now(timezone.utc).isoformat()

    envelope = {
        "delivery_id": delivery_id,
        "event": event_type,
        "timestamp": timestamp,
        "source": "docuparse-ai",
        "data": payload_dict,
    }
    body_bytes = json.dumps(envelope, separators=(",", ":"), default=str).encode("utf-8")
    signature = sign_payload(body_bytes, config.signing_secret or "whsec_docuparse")

    headers: dict[str, str] = {
        "Content-Type": "application/json",
        "User-Agent": "DocuParse-Webhook/1.0",
        "X-DocuParse-Event": event_type,
        "X-DocuParse-Delivery": delivery_id,
        "X-DocuParse-Signature-256": signature,
    }
    if config.api_key_header and config.api_key_value:
        headers[config.api_key_header] = config.api_key_value

    is_real_url = effective_url.startswith(("http://", "https://")) and not force_simulate

    if is_real_url:
        started = time.perf_counter()
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.post(effective_url, content=body_bytes, headers=headers)
            latency_ms = max(1, int((time.perf_counter() - started) * 1000))
            status_code = resp.status_code
            delivery_status = "200 OK" if status_code == 200 else (f"{status_code} OK" if 200 <= status_code < 300 else "Failed")
            try:
                response_body = resp.json()
                if not isinstance(response_body, dict):
                    response_body = {"body": response_body}
            except Exception:
                response_body = {"raw_text": resp.text[:2000]}
        except Exception as exc:
            latency_ms = max(1, int((time.perf_counter() - started) * 1000))
            status_code = 502
            delivery_status = "Failed"
            response_body = {"error": str(exc), "target_url": effective_url}
    else:
        effective_url = effective_url or "https://hooks.docuparse.demo/v1/ingest"
        status_code = 200
        delivery_status = "Simulated"
        latency_ms = 94
        response_body = {
            "ok": True,
            "simulated": True,
            "received_at": timestamp,
            "delivery_id": delivery_id,
            "signature_verified": True,
            "message": "Simulated 200 OK webhook trace (configure an HTTP endpoint URL to execute live POST delivery).",
        }

    # Mask secret headers when persisting for display
    safe_headers = dict(headers)
    if config.api_key_header and config.api_key_value:
        safe_headers[config.api_key_header] = "••••••••" + config.api_key_value[-4:] if len(config.api_key_value) > 4 else "••••"

    delivery = WebhookDelivery(
        id=delivery_id,
        document_id=document.id if document else None,
        document_filename=document.filename if document else None,
        event_type=event_type,
        target_url=effective_url,
        status_code=status_code,
        delivery_status=delivery_status,
        latency_ms=latency_ms,
        request_headers=safe_headers,
        request_payload=envelope,
        response_body=response_body,
    )
    db.add(delivery)

    if document is not None and delivery_status != "Failed":
        document.status = "Dispatched"

    db.commit()
    db.refresh(delivery)
    return delivery
