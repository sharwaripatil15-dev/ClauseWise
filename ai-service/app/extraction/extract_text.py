import io
import logging

import pdfplumber
import pytesseract
from PIL import Image
from pdf2image import convert_from_bytes
from docx import Document as DocxDocument

from ..config import settings

logger = logging.getLogger(__name__)
pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD

MIN_CHARS_PER_PAGE = 40  # below this, assume the PDF page is a scanned image


def _extract_pdf_text(file_bytes: bytes) -> str:
    text_parts = []
    needs_ocr_pages = []

    with pdfplumber.open(io.BytesIO(file_bytes)) as pdf:
        for i, page in enumerate(pdf.pages):
            page_text = page.extract_text() or ""
            if len(page_text.strip()) < MIN_CHARS_PER_PAGE:
                needs_ocr_pages.append(i)
            text_parts.append(page_text)

    if needs_ocr_pages:
        try:
            images = convert_from_bytes(file_bytes)
            for i in needs_ocr_pages:
                if i < len(images):
                    ocr_text = pytesseract.image_to_string(images[i])
                    text_parts[i] = ocr_text
        except Exception as e:  # poppler not installed, etc.
            logger.warning("OCR fallback for scanned PDF pages failed: %s", e)

    return "\n\n".join(text_parts)


def _extract_docx_text(file_bytes: bytes) -> str:
    doc = DocxDocument(io.BytesIO(file_bytes))
    paragraphs = [p.text for p in doc.paragraphs if p.text.strip()]
    for table in doc.tables:
        for row in table.rows:
            paragraphs.append(" | ".join(c.text for c in row.cells))
    return "\n\n".join(paragraphs)


def _extract_image_text(file_bytes: bytes) -> str:
    image = Image.open(io.BytesIO(file_bytes))
    return pytesseract.image_to_string(image)


def extract_text(file_bytes: bytes, file_type: str) -> str:
    """file_type is one of: pdf, docx, image (matches the Node backend's classification)."""
    file_type = (file_type or "").lower()
    try:
        if file_type == "pdf":
            text = _extract_pdf_text(file_bytes)
        elif file_type == "docx":
            text = _extract_docx_text(file_bytes)
        elif file_type == "image":
            text = _extract_image_text(file_bytes)
        else:
            raise ValueError(f"Unsupported file_type: {file_type}")
    except Exception as e:
        logger.error("Text extraction failed for file_type=%s: %s", file_type, e)
        raise

    if not text or not text.strip():
        raise ValueError("No extractable text found in the document (OCR may have failed).")

    return text.strip()
