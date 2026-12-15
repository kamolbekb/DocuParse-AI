import io
import os
import tempfile
from pathlib import Path
import openpyxl
import pytest
from fastapi.testclient import TestClient

# Isolate test database before importing app modules
_tmp_db = Path(tempfile.gettempdir()) / "docuparse_test.db"
if _tmp_db.exists():
    _tmp_db.unlink()
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp_db.as_posix()}"

from app.main import app  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    if _tmp_db.exists():
        try:
            _tmp_db.unlink()
        except OSError:
            pass


def _build_minimal_pdf(text_lines: list[str]) -> bytes:
    """Create a minimal valid single-page PDF containing selectable text."""
    stream_cmds = ["BT", "/F1 11 Tf", "50 750 Td"]
    for idx, line in enumerate(text_lines):
        escaped = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        if idx > 0:
            stream_cmds.append("0 -16 Td")
        stream_cmds.append(f"({escaped}) Tj")
    stream_cmds.append("ET")
    stream_data = "\n".join(stream_cmds).encode("latin-1")

    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n",
        f"4 0 obj\n<< /Length {len(stream_data)} >>\nstream\n".encode("latin-1") + stream_data + b"\nendstream\nendobj\n",
        b"5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]

    buf = io.BytesIO()
    buf.write(b"%PDF-1.4\n")
    offsets = []
    for obj in objects:
        offsets.append(buf.tell())
        buf.write(obj)
    xref_pos = buf.tell()
    buf.write(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
    buf.write(b"0000000000 65535 f \n")
    for off in offsets:
        buf.write(f"{off:010d} 00000 n \n".encode("latin-1"))
    buf.write(f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode("latin-1"))
    return buf.getvalue()


def test_health_and_seeded_database(client: TestClient):
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"

    docs_res = client.get("/api/documents")
    assert docs_res.status_code == 200
    body = docs_res.json()
    assert len(body["items"]) == 12
    assert body["stats"]["total_documents"] == 12
    assert 1350 <= body["stats"]["avg_latency_ms"] <= 1450
    assert body["stats"]["webhooks_delivered"] == 6

    schemas_res = client.get("/api/schemas")
    assert schemas_res.status_code == 200
    assert {s["doc_type"] for s in schemas_res.json()} == {"invoice", "contract", "resume"}


def test_parse_all_three_samples(client: TestClient):
    samples_res = client.get("/api/documents/samples")
    assert samples_res.status_code == 200
    assert len(samples_res.json()) == 3

    inv = client.post("/api/documents/parse-sample/invoice")
    assert inv.status_code == 200
    inv_data = inv.json()
    assert inv_data["doc_type"] == "invoice"
    assert inv_data["extracted_data"]["invoice_number"] == "INV-2026-4819"
    assert inv_data["extracted_data"]["total_amount"] == 9136.30
    assert len(inv_data["extracted_data"]["line_items"]) == 4

    con = client.post("/api/documents/parse-sample/contract")
    assert con.status_code == 200
    con_data = con.json()
    assert con_data["doc_type"] == "contract"
    assert con_data["extracted_data"]["contract_id"] == "MSA-2026-0942"
    assert con_data["extracted_data"]["contract_value"] == 185000.0

    res = client.post("/api/documents/parse-sample/resume")
    assert res.status_code == 200
    res_data = res.json()
    assert res_data["doc_type"] == "resume"
    assert res_data["extracted_data"]["full_name"] == "Elena Rostova"
    assert len(res_data["extracted_data"]["skills"]) >= 5


def test_real_pdf_and_txt_upload_edit_and_exports(client: TestClient):
    pdf_bytes = _build_minimal_pdf([
        "ACME CLOUD CORP",
        "Invoice Number: INV-2026-7700",
        "Issue Date: 2026-11-20",
        "Due Date: 2026-12-20",
        "Bill To: Zenith Labs Inc.",
        "1 | GPU Cluster Hours | Qty: 2 | Unit Price: $500.00 | Total: $1,000.00",
        "Subtotal: $1,000.00",
        "Tax (10%): $100.00",
        "Total Amount Due: $1,100.00",
    ])
    upload = client.post(
        "/api/documents/parse",
        files={"file": ("acme_invoice.pdf", pdf_bytes, "application/pdf")},
    )
    assert upload.status_code == 200
    doc = upload.json()
    assert doc["file_type"] == "pdf"
    assert doc["doc_type"] == "invoice"
    assert doc["extracted_data"]["invoice_number"] == "INV-2026-7700"
    assert doc["extracted_data"]["total_amount"] == 1100.0

    # Edit and approve document
    updated_data = dict(doc["extracted_data"])
    updated_data["payment_terms"] = "Net 15"
    put_res = client.put(
        f"/api/documents/{doc['id']}",
        json={"extracted_data": updated_data, "status": "Verified"},
    )
    assert put_res.status_code == 200
    assert put_res.json()["status"] == "Verified"
    assert put_res.json()["extracted_data"]["payment_terms"] == "Net 15"

    # Excel export
    xlsx_res = client.get(f"/api/documents/{doc['id']}/export/excel")
    assert xlsx_res.status_code == 200
    wb = openpyxl.load_workbook(io.BytesIO(xlsx_res.content))
    assert "Extracted Fields" in wb.sheetnames
    assert "Line Items" in wb.sheetnames

    # JSON export
    json_res = client.get(f"/api/documents/{doc['id']}/export/json")
    assert json_res.status_code == 200
    assert json_res.json()["extracted_data"]["payment_terms"] == "Net 15"


def test_custom_schema_field_and_webhook_dispatch(client: TestClient):
    schema_res = client.get("/api/schemas/invoice")
    assert schema_res.status_code == 200
    fields = schema_res.json()["fields"]
    fields.append({
        "name": "po_number",
        "label": "PO Number",
        "data_type": "string",
        "description": "Buyer purchase order reference",
        "required": False,
        "is_custom": True,
    })

    upd = client.put("/api/schemas/invoice", json={"fields": fields})
    assert upd.status_code == 200
    assert "po_number" in upd.json()["pydantic_code"]
    assert "po_number" in upd.json()["json_schema"]["properties"]

    # Upload TXT with custom field present
    txt_content = (
        "ORBIT COMPUTE INC.\nInvoice Number: INV-991\nPO Number: PO-44510\n"
        "Bill To: Alpha Corp\n1 | API Gateway | Qty: 1 | Unit Price: $400.00 | Total: $400.00\n"
        "Subtotal: $400.00\nTotal Amount Due: $400.00\n"
    ).encode("utf-8")
    parsed = client.post(
        "/api/documents/parse",
        files={"file": ("orbit.txt", txt_content, "text/plain")},
    )
    assert parsed.status_code == 200
    doc = parsed.json()
    assert doc["extracted_data"]["po_number"] == "PO-44510"

    # Test webhook ping
    ping = client.post("/api/webhooks/test", json={"force_simulate": True})
    assert ping.status_code == 200
    assert ping.json()["delivery_status"] == "Simulated"

    # Dispatch document webhook
    disp = client.post(f"/api/webhooks/dispatch/{doc['id']}", json={"force_simulate": True})
    assert disp.status_code == 200
    assert disp.json()["document_id"] == doc["id"]

    # Confirm document status transitioned to Dispatched
    doc_check = client.get(f"/api/documents/{doc['id']}")
    assert doc_check.status_code == 200
    assert doc_check.json()["status"] == "Dispatched"

    # Check LLM settings endpoint
    llm_res = client.get("/api/settings/llm")
    assert llm_res.status_code == 200
    assert llm_res.json()["active_provider"] == "demo"
