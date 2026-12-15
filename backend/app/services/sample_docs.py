from typing import Any

SAMPLE_DOCUMENTS: dict[str, dict[str, Any]] = {
    "invoice": {
        "key": "invoice",
        "title": "B2B SaaS Invoice",
        "subtitle": "NexusCloud Infrastructure -> Meridian FinTech ($9,136.30)",
        "filename": "NexusCloud_Invoice_INV-2026-4819.pdf",
        "file_type": "pdf",
        "doc_type": "invoice",
        "raw_text": """NEXUSCLOUD INFRASTRUCTURE INC.
548 Market St, Suite 41200, San Francisco, CA 94104
Billing Support: billing@nexuscloud.io | Tax ID: 84-3918204

INVOICE
Invoice Number: INV-2026-4819
Issue Date: 2026-11-15
Due Date: 2026-12-15
Payment Terms: Net 30
Currency: USD

Bill To:
Meridian FinTech Corp.
Attn: Accounts Payable
200 Park Avenue, Floor 18, New York, NY 10166

LINE ITEMS
1 | Enterprise GPU Compute Cluster (8x H100 Nodes) | Qty: 2 | Unit Price: $2,450.00 | Total: $4,900.00
2 | Managed Vector Index Storage (10 TB NVMe) | Qty: 4 | Unit Price: $320.00 | Total: $1,280.00
3 | High-Throughput Inference API Gateway (50M req) | Qty: 1 | Unit Price: $1,460.00 | Total: $1,460.00
4 | Dedicated SOC2 Compliance & 24/7 SLA Support | Qty: 1 | Unit Price: $800.00 | Total: $800.00

Subtotal: $8,440.00
Tax (8.25%): $696.30
Total Amount Due: $9,136.30

Remit via ACH: Routing 121000358 | Account 9841200491 | Ref: INV-2026-4819""",
    },
    "contract": {
        "key": "contract",
        "title": "Vendor Contract",
        "subtitle": "ApexData Master Services Agreement ($185,000/yr)",
        "filename": "ApexData_Master_Services_Agreement_2026.pdf",
        "file_type": "pdf",
        "doc_type": "contract",
        "raw_text": """MASTER SOFTWARE & DATA PROCESSING AGREEMENT
Contract ID: MSA-2026-0942
Effective Date: 2026-11-01
Expiration Date: 2027-10-31

BETWEEN:
Provider: ApexData Analytics LLC ("Vendor"), 101 Congress Ave, Austin, TX 78701
Client: Helios Logistics Holdings Inc. ("Customer"), 350 N Orleans St, Chicago, IL 60654

1. COMMERCIAL TERMS & FEES
Total Annual Contract Value: $185,000.00 USD
Billing Cycle: Quarterly in advance ($46,250.00 per quarter)
Auto-Renewal: Yes — automatically renews for successive 12-month periods unless written non-renewal notice is given.
Notice Period: 60 days prior to the end of the then-current term.

2. GOVERNING LAW & JURISDICTION
Governing Law: State of Delaware, United States, without regard to conflict of law principles.

3. TERMINATION CLAUSE
Either party may terminate for uncured material breach upon 30 days prior written notice, or for convenience with 60 days written notice prior to the renewal date without early termination penalty.

4. KEY OBLIGATIONS & SLA COMMITMENTS
- Maintain 99.95% monthly platform uptime with automated multi-region failover and service credits.
- Encrypt all customer telemetry at rest (AES-256) and in transit (TLS 1.3) under SOC 2 Type II controls.
- Deliver quarterly executive usage audits and real-time webhook event streaming for telemetry alerts.
- Notify Client within 24 hours of any confirmed security incident affecting Client data.""",
    },
    "resume": {
        "key": "resume",
        "title": "Candidate Resume",
        "subtitle": "Elena Rostova — Staff ML & Fullstack Engineer",
        "filename": "Elena_Rostova_Senior_AI_Engineer_Resume.pdf",
        "file_type": "pdf",
        "doc_type": "resume",
        "raw_text": """ELENA ROSTOVA
Staff Machine Learning & Fullstack Engineer
San Francisco, CA | elena.rostova@mlcraft.dev | +1 (415) 890-3341
LinkedIn: https://linkedin.com/in/elena-rostova-ai

EXECUTIVE SUMMARY
8 years of experience architecting production LLM pipelines, low-latency inference services, and React/TypeScript enterprise workspaces. Led extraction & document intelligence systems processing 4M+ enterprise PDFs/month with 99.2% structured accuracy.

TECHNICAL SKILLS
Skills: Python, FastAPI, TypeScript, React, Pydantic, PostgreSQL, PyTorch, Docker, Kubernetes, OpenAI & Anthropic APIs

EXPERIENCE
Senior Staff AI Engineer | VectorForge Labs | 2023 - Present
- Architected multi-model document extraction router reducing P95 parsing latency from 3.8s to 1.2s across 140 enterprise tenants.

Lead Backend Engineer | FinSight Intelligence | 2020 - 2023
- Built deterministic financial table extraction engine and HMAC-signed webhook delivery pipeline handling 120k daily events.

Software Engineer | CloudScale Analytics | 2018 - 2020
- Developed high-throughput ETL ingestion microservices in Python, SQLAlchemy, and Redis.

EDUCATION
M.S. in Computer Science (AI Track) — Stanford University, 2018""",
    },
}


def list_sample_metadata() -> list[dict[str, str]]:
    return [
        {
            "key": sample["key"],
            "title": sample["title"],
            "subtitle": sample["subtitle"],
            "filename": sample["filename"],
            "doc_type": sample["doc_type"],
        }
        for sample in SAMPLE_DOCUMENTS.values()
    ]
