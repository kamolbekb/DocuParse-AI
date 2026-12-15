import io
from typing import Any
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from app.models import Document


HEADER_FILL = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
SUBHEADER_FILL = PatternFill(start_color="1E293B", end_color="1E293B", fill_type="solid")
GREEN_FILL = PatternFill(start_color="DCFCE7", end_color="DCFCE7", fill_type="solid")
AMBER_FILL = PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid")
ALT_ROW_FILL = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")

HEADER_FONT = Font(name="Calibri", size=11, bold=True, color="FFFFFF")
TITLE_FONT = Font(name="Calibri", size=14, bold=True, color="0F172A")
BOLD_FONT = Font(name="Calibri", size=11, bold=True, color="0F172A")
BODY_FONT = Font(name="Calibri", size=11, color="1E293B")
THIN_BORDER = Border(
    left=Side(style="thin", color="CBD5E1"),
    right=Side(style="thin", color="CBD5E1"),
    top=Side(style="thin", color="CBD5E1"),
    bottom=Side(style="thin", color="CBD5E1"),
)


def _format_cell_value(val: Any) -> str:
    if isinstance(val, list):
        return ", ".join(str(v) if not isinstance(v, dict) else f"{v.get('role', '')} @ {v.get('company', '')}" for v in val)
    if isinstance(val, bool):
        return "Yes" if val else "No"
    if val is None:
        return ""
    return str(val)


def generate_excel_workbook(doc: Document) -> bytes:
    """Build a styled multi-sheet Excel workbook (.xlsx) for any parsed document."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Extracted Fields"

    ws["A1"] = f"DocuParse AI — {doc.doc_type.title()} Extraction Report"
    ws["A1"].font = TITLE_FONT
    ws["A2"] = f"Source File: {doc.filename} | Status: {doc.status} | Overall Confidence: {round(doc.overall_confidence * 100, 1)}%"
    ws["A2"].font = Font(name="Calibri", size=10, color="475569")

    headers = ["Field", "Extracted Value", "AI Confidence", "Verification Status"]
    row_idx = 4
    for col_idx, header in enumerate(headers, start=1):
        cell = ws.cell(row=row_idx, column=col_idx, value=header)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.border = THIN_BORDER
        cell.alignment = Alignment(horizontal="left", vertical="center")

    extracted = doc.extracted_data or {}
    confidences = doc.field_confidences or {}
    skip_nested = {"line_items", "work_history", "key_obligations"}

    row_idx += 1
    for key, val in extracted.items():
        if key in skip_nested:
            continue
        conf = float(confidences.get(key, doc.overall_confidence))
        pct_str = f"{round(conf * 100)}%"
        review_status = "High Confidence" if conf >= 0.90 else ("Good" if conf >= 0.85 else "Needs Review")

        c1 = ws.cell(row=row_idx, column=1, value=key.replace("_", " ").title())
        c2 = ws.cell(row=row_idx, column=2, value=_format_cell_value(val))
        c3 = ws.cell(row=row_idx, column=3, value=pct_str)
        c4 = ws.cell(row=row_idx, column=4, value=review_status)

        for col, cell in enumerate((c1, c2, c3, c4), start=1):
            cell.font = BOLD_FONT if col == 1 else BODY_FONT
            cell.border = THIN_BORDER
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if row_idx % 2 == 0:
                cell.fill = ALT_ROW_FILL

        if conf >= 0.95:
            c3.fill = GREEN_FILL
        elif conf < 0.85:
            c3.fill = AMBER_FILL
            c4.fill = AMBER_FILL

        row_idx += 1

    ws.column_dimensions["A"].width = 28
    ws.column_dimensions["B"].width = 52
    ws.column_dimensions["C"].width = 16
    ws.column_dimensions["D"].width = 20

    # Sheet 2: Line Items / Structured Details
    if doc.doc_type == "invoice":
        _add_invoice_line_items_sheet(wb, extracted)
    elif doc.doc_type == "contract":
        _add_contract_obligations_sheet(wb, extracted)
    elif doc.doc_type == "resume":
        _add_resume_details_sheet(wb, extracted)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


def _add_invoice_line_items_sheet(wb: Workbook, extracted: dict[str, Any]) -> None:
    ws = wb.create_sheet("Line Items")
    ws["A1"] = "Invoice Line Items & Totals"
    ws["A1"].font = TITLE_FONT

    headers = ["#", "Description", "Quantity", "Unit Price", "Line Total"]
    for col_idx, header in enumerate(headers, start=1):
        cell = ws.cell(row=3, column=col_idx, value=header)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.border = THIN_BORDER

    items = extracted.get("line_items") or []
    start_row = 4
    current_row = start_row
    for idx, item in enumerate(items, start=1):
        ws.cell(row=current_row, column=1, value=idx).border = THIN_BORDER
        ws.cell(row=current_row, column=2, value=item.get("description", "")).border = THIN_BORDER
        qty_cell = ws.cell(row=current_row, column=3, value=float(item.get("quantity", 0)))
        qty_cell.border = THIN_BORDER
        qty_cell.number_format = "#,##0.##"

        up_cell = ws.cell(row=current_row, column=4, value=float(item.get("unit_price", 0)))
        up_cell.border = THIN_BORDER
        up_cell.number_format = "$#,##0.00"

        tot_cell = ws.cell(row=current_row, column=5, value=f"=C{current_row}*D{current_row}")
        tot_cell.border = THIN_BORDER
        tot_cell.number_format = "$#,##0.00"
        current_row += 1

    end_row = max(start_row, current_row - 1)
    summary_row = current_row + 1
    tax_rate = float(extracted.get("tax_rate", 0)) / 100.0

    ws.cell(row=summary_row, column=4, value="Subtotal").font = BOLD_FONT
    sub_cell = ws.cell(row=summary_row, column=5, value=f"=SUM(E{start_row}:E{end_row})" if items else 0)
    sub_cell.font = BOLD_FONT
    sub_cell.number_format = "$#,##0.00"

    ws.cell(row=summary_row + 1, column=4, value=f"Tax ({extracted.get('tax_rate', 0)}%)").font = BOLD_FONT
    tax_cell = ws.cell(row=summary_row + 1, column=5, value=f"=E{summary_row}*{tax_rate}")
    tax_cell.number_format = "$#,##0.00"

    ws.cell(row=summary_row + 2, column=4, value="Grand Total").font = BOLD_FONT
    gt_cell = ws.cell(row=summary_row + 2, column=5, value=f"=E{summary_row}+E{summary_row + 1}")
    gt_cell.font = BOLD_FONT
    gt_cell.number_format = "$#,##0.00"

    widths = {1: 8, 2: 48, 3: 14, 4: 18, 5: 18}
    for col, w in widths.items():
        ws.column_dimensions[get_column_letter(col)].width = w


def _add_contract_obligations_sheet(wb: Workbook, extracted: dict[str, Any]) -> None:
    ws = wb.create_sheet("Key Obligations")
    ws["A1"] = "Key Contractual Obligations"
    ws["A1"].font = TITLE_FONT
    for col_idx, h in enumerate(("#", "Obligation / SLA Commitment"), start=1):
        c = ws.cell(row=3, column=col_idx, value=h)
        c.fill = HEADER_FILL
        c.font = HEADER_FONT
        c.border = THIN_BORDER
    for idx, ob in enumerate(extracted.get("key_obligations") or [], start=1):
        r = 3 + idx
        ws.cell(row=r, column=1, value=idx).border = THIN_BORDER
        c = ws.cell(row=r, column=2, value=str(ob))
        c.border = THIN_BORDER
        c.alignment = Alignment(wrap_text=True)
    ws.column_dimensions["A"].width = 8
    ws.column_dimensions["B"].width = 80


def _add_resume_details_sheet(wb: Workbook, extracted: dict[str, Any]) -> None:
    ws = wb.create_sheet("Work History")
    ws["A1"] = "Candidate Work History"
    ws["A1"].font = TITLE_FONT
    headers = ["Company", "Role", "Period", "Key Highlight"]
    for col_idx, h in enumerate(headers, start=1):
        c = ws.cell(row=3, column=col_idx, value=h)
        c.fill = HEADER_FILL
        c.font = HEADER_FONT
        c.border = THIN_BORDER
    for idx, item in enumerate(extracted.get("work_history") or [], start=1):
        r = 3 + idx
        ws.cell(row=r, column=1, value=item.get("company", "")).border = THIN_BORDER
        ws.cell(row=r, column=2, value=item.get("role", "")).border = THIN_BORDER
        ws.cell(row=r, column=3, value=item.get("period", "")).border = THIN_BORDER
        c = ws.cell(row=r, column=4, value=item.get("highlight", ""))
        c.border = THIN_BORDER
        c.alignment = Alignment(wrap_text=True)
    ws.column_dimensions["A"].width = 24
    ws.column_dimensions["B"].width = 28
    ws.column_dimensions["C"].width = 18
    ws.column_dimensions["D"].width = 60
