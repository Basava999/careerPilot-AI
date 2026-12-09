"""PDF extraction service built on PyMuPDF with strict safety & quality checks."""

from __future__ import annotations

from dataclasses import dataclass
import fitz  # PyMuPDF

MAX_PDF_BYTES = 10 * 1024 * 1024  # 10 MB
MIN_TEXT_CHARS = 25


class PDFExtractionError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 400):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


@dataclass
class PDFExtractionResult:
    filename: str
    page_count: int
    char_count: int
    raw_text: str


def extract_text_from_pdf(file_bytes: bytes, filename: str) -> PDFExtractionResult:
    if not filename or not filename.lower().endswith(".pdf"):
        raise PDFExtractionError(
            code="INVALID_FILE_TYPE",
            message="Only .pdf resume files are supported.",
            status_code=400,
        )

    if not file_bytes:
        raise PDFExtractionError(
            code="EMPTY_FILE",
            message="Uploaded file is empty (0 bytes).",
            status_code=400,
        )

    if len(file_bytes) > MAX_PDF_BYTES:
        raise PDFExtractionError(
            code="FILE_TOO_LARGE",
            message="PDF exceeds the 10 MB upload limit.",
            status_code=413,
        )

    if not file_bytes.lstrip()[:5].startswith(b"%PDF-"):
        raise PDFExtractionError(
            code="CORRUPT_PDF",
            message="File does not have a valid PDF header (%PDF-). Please upload a real PDF.",
            status_code=422,
        )

    try:
        doc = fitz.open(stream=file_bytes, filetype="pdf")
    except Exception as exc:
        raise PDFExtractionError(
            code="CORRUPT_PDF",
            message=f"Could not parse PDF document: {exc}",
            status_code=422,
        ) from exc

    try:
        page_count = doc.page_count
        if page_count == 0:
            raise PDFExtractionError(
                code="SCANNED_OR_EMPTY_PDF",
                message="The PDF contains zero pages.",
                status_code=422,
            )

        pages_text: list[str] = []
        for page in doc:
            text = page.get_text("text") or ""
            if text.strip():
                pages_text.append(text.strip())

        combined = "\n\n".join(pages_text).strip()
        non_ws_count = len("".join(combined.split()))
        if non_ws_count < MIN_TEXT_CHARS:
            raise PDFExtractionError(
                code="SCANNED_OR_EMPTY_PDF",
                message=(
                    "No selectable text was found in this PDF (it appears blank or image-scanned). "
                    "Please upload a text-based PDF or enter/edit your profile manually."
                ),
                status_code=422,
            )

        return PDFExtractionResult(
            filename=filename,
            page_count=page_count,
            char_count=len(combined),
            raw_text=combined,
        )
    finally:
        doc.close()
