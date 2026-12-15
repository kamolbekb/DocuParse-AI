# DocuParse AI

Production-grade **AI Document Parser & Signed Webhook API** built for structured LLM data extraction, human-in-the-loop verification, Excel/JSON export, and CRM/automation webhook delivery.

## Key Features

- **Multi-Format Document Ingestion:** Upload real **PDFs** (`pdfplumber` + `pypdf` extraction), **TXT** files, or **Images** (`PNG`, `JPG`, `WEBP`), or launch **3 one-click sample documents** (*B2B SaaS Invoice*, *Vendor Contract*, *Candidate Resume*).
- **Split-Screen Verification Workspace (`/`):**
  - **Left Pane:** Styled rendered preview of the parsed invoice, contract, or resume alongside a numbered Source Text inspector that cross-highlights matching source lines when hovering or focusing extracted fields.
  - **Right Pane:** Toggle between a **Structured Form** (with per-field AI confidence badges such as `99%`, `92%`, `Review`, plus an interactive invoice **Line-Item Editor Table** with real-time subtotal/tax math validation) and syntax-highlighted **Raw JSON**.
  - **Export & Dispatch:** Approve & Save (`Verified`), Dispatch signed webhook (`Dispatched`), Download formatted multi-sheet **Excel (`.xlsx`)** with live `=SUM(...)` formulas, or Download validated **JSON**.
- **Document Queue & KPI Analytics (`/documents`):** Pre-seeded with 12 realistic processed documents, KPI cards (*Documents Parsed*, *Avg. Extraction Accuracy*, *Avg. Latency*, *Webhooks Delivered*), search, filters, and quick actions.
- **Dynamic Extraction Schemas (`/schemas`):** Inspect generated **Pydantic v2** classes and **JSON Schema** specs for Invoices, Contracts, and Resumes, and add custom extraction fields extracted on future document uploads.
- **Webhook & API Integration Center (`/webhooks`):** Configure target Webhook URLs (Zapier, n8n, Make, HubSpot, custom APIs), rotate HMAC-SHA256 signing secrets, configure LLM API keys, inspect request/response delivery traces, and fire **Send Test Payload**.
- **Safe Demo Mode + Multi-Provider LLM Support:** Works out of the box with zero API keys via deterministic structured extraction, and supports real extraction with **OpenAI**, **Anthropic**, or **Google Gemini** keys configured via `.env` or UI Settings.

---

## Tech Stack

- **Backend:** Python 3.12, FastAPI, Pydantic v2, SQLAlchemy 2.0, PostgreSQL (with automatic SQLite fallback), `pdfplumber`, `pypdf`, `openpyxl`, `httpx`
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide React
- **Infrastructure:** Docker & Docker Compose (`db` + `backend` + `frontend` Nginx reverse proxy)

---

## Quick Start with Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

- **Frontend UI:** `http://localhost:3000`
- **Backend API & Swagger Docs:** `http://localhost:8000/docs`
- **PostgreSQL:** `localhost:5432` (database `docuparse`, auto-seeded on first startup)

---

## Local Development Setup (Zero Config)

### 1. Backend (SQLite fallback — no external DB required)

```bash
cd backend
python -m venv .venv

# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run backend automated tests:

```bash
python -m pytest -v
```

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` — Vite automatically proxies `/api/*` requests to `http://127.0.0.1:8000`.

---

## LLM API Key Configuration

DocuParse AI defaults to **`LLM_PROVIDER=auto`**:
- If no API key is configured, it runs cleanly in **Safe Demo Mode** using the deterministic structured parser.
- If `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY` is provided in `.env` (or saved in the **LLM Engine** UI settings modal), DocuParse AI dispatches live structured JSON extraction requests to the selected provider and validates the response against Pydantic v2 schemas.

---

## Webhook Payload Verification (HMAC-SHA256)

Every outgoing webhook request includes an `X-DocuParse-Signature-256` header (`sha256=<hex_digest>`):

```python
import hmac
import hashlib

def verify_docuparse_signature(raw_body: bytes, header_sig: str, secret: str) -> bool:
    expected = "sha256=" + hmac.new(secret.encode(), raw_body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, header_sig)
```

---

## Core REST Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/documents` | List documents + KPI dashboard metrics |
| `GET` | `/api/documents/samples` | List 3 built-in sample documents |
| `POST` | `/api/documents/parse` | Upload & parse PDF / TXT / Image |
| `POST` | `/api/documents/parse-sample/{key}` | Parse sample (`invoice`, `contract`, `resume`) |
| `PUT` | `/api/documents/{id}` | Save edited fields or approve (`Verified`) |
| `GET` | `/api/documents/{id}/export/excel` | Download formatted `.xlsx` workbook |
| `GET` | `/api/documents/{id}/export/json` | Download validated JSON payload |
| `GET` / `PUT` | `/api/schemas/{doc_type}` | Read or update custom extraction fields |
| `GET` / `PUT` | `/api/webhooks/config` | Configure target URL & HMAC signing secret |
| `POST` | `/api/webhooks/dispatch/{doc_id}` | Dispatch signed webhook for a document |
| `POST` | `/api/webhooks/test` | Send test ping (live or simulated `200 OK`) |
| `GET` / `PUT` | `/api/settings/llm` | Inspect or update active LLM provider & API keys |
