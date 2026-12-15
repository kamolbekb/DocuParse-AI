import base64
import io
from pathlib import Path
import pdfplumber
from PIL import Image
from pypdf import PdfReader


IMAGE_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp", ".gif"}
TEXT_EXTENSIONS = {".txt", ".md", ".csv", ".json", ".log"}


def extract_text_from_upload(
    filename: str,
    content: bytes,
    content_type: str | None = None,
) -> tuple[str, str, str | None]:
    """Extract raw text, normalized file_type, and optional image data URL from an uploaded file."""
    ext = Path(filename).suffix.lower()

    if ext == ".pdf" or (content_type and "pdf" in content_type.lower()):
        text = _extract_pdf_text(content)
        return text, "pdf", None

    if ext in IMAGE_EXTENSIONS or (content_type and content_type.lower().startswith("image/")):
        mime = content_type if (content_type and content_type.lower().startswith("image/")) else _guess_image_mime(ext)
        encoded = base64.b64encode(content).decode("ascii")
        data_url = f"data:{mime};base64,{encoded}"
        dims = ""
        fmt = ext.lstrip(".").upper() or "IMAGE"
        try:
            with Image.open(io.BytesIO(content)) as img:
                dims = f"{img.width}x{img.height}px"
                fmt = img.format or fmt
        except Exception:
            dims = "unknown dimensions"

        stem_hint = Path(filename).stem.replace("_", " ").replace("-", " ")
        fallback_text = (
            f"Uploaded Image Document: {filename}\n"
            f"Format: {fmt} ({dims})\n"
            f"Document Hint: {stem_hint}\n"
            "Note: Image uploaded cleanly. Connect an OpenAI/Anthropic/Gemini vision API key in Settings "
            "for direct OCR extraction, or edit/verify extracted fields in the right pane."
        )
        return fallback_text, "image", data_url

    # Text-based documents (.txt, .md, .csv, etc.)
    for encoding in ("utf-8", "utf-8-sig", "latin-1"):
        try:
            decoded = content.decode(encoding)
            return decoded.strip(), "txt", None
        except UnicodeDecodeError:
            continue

    return content.decode("utf-8", errors="replace").strip(), "txt", None


def _extract_pdf_text(content: bytes) -> str:
    pages: list[str] = []
    try:
        with pdfplumber.open(io.BytesIO(content)) as pdf:
            for page in pdf.pages:
                page_text = page.extract_text(layout=True) or page.extract_text() or ""
                if page_text.strip():
                    pages.append(page_text.strip())
    except Exception:
        pages = []

    if not pages:
        try:
            reader = PdfReader(io.BytesIO(content))
            for page in reader.pages:
                page_text = page.extract_text() or ""
                if page_text.strip():
                    pages.append(page_text.strip())
        except Exception:
            pass

    if not pages:
        return "[No selectable text found in PDF — scanned or empty PDF. Review and populate fields manually or use a vision LLM key.]"

    return "\n\n".join(pages)


def _guess_image_mime(ext: str) -> str:
    mapping = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".webp": "image/webp",
        ".gif": "image/gif",
    }
    return mapping.get(ext, "image/png")
