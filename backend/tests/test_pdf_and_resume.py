"""Tests for PDF extraction (PyMuPDF) and Resume Analysis Agent."""

from pathlib import Path
import fitz

from agents.resume_agent import analyze_resume_text, compute_resume_strength
from services.pdf_service import PDFExtractionError, extract_text_from_pdf

SAMPLE_PDF = Path(__file__).resolve().parent.parent / "data" / "sample_resume_arun.pdf"


def test_sample_arun_pdf_extraction_and_parsing():
    pdf_bytes = SAMPLE_PDF.read_bytes()
    extracted = extract_text_from_pdf(pdf_bytes, "sample_resume_arun.pdf")

    assert extracted.page_count >= 1
    assert "Artificial Intelligence and Data Science" in extracted.raw_text

    profile, used_fallback = analyze_resume_text(
        extracted.raw_text,
        filename=extracted.filename,
        preferred_role="Python Developer",
    )
    assert used_fallback is False
    assert profile.name == "Arun"
    assert profile.degree == "BE"
    assert profile.branch == "Artificial Intelligence and Data Science"
    assert profile.cgpa == 7.65
    assert profile.backlogs == 0
    for expected_skill in ("Python", "C++", "Java", "SQL", "Flask"):
        assert expected_skill in profile.skills
    assert any("InsightRural" in p for p in profile.projects)

    strength = compute_resume_strength(profile)
    assert 0 <= strength.score <= 100
    assert len(strength.tips) >= 1


def test_corrupt_pdf_raises_structured_error():
    try:
        extract_text_from_pdf(b"not a real pdf binary", "broken.pdf")
        assert False, "Expected PDFExtractionError for corrupt PDF"
    except PDFExtractionError as exc:
        assert exc.code == "CORRUPT_PDF"
        assert exc.status_code == 422


def test_wrong_extension_rejected():
    try:
        extract_text_from_pdf(b"plain text", "resume.txt")
        assert False, "Expected PDFExtractionError for non-PDF"
    except PDFExtractionError as exc:
        assert exc.code == "INVALID_FILE_TYPE"
        assert exc.status_code == 400


def test_blank_or_scanned_pdf_raises_error():
    doc = fitz.open()
    doc.new_page()
    blank_bytes = doc.tobytes()
    doc.close()

    try:
        extract_text_from_pdf(blank_bytes, "scanned.pdf")
        assert False, "Expected PDFExtractionError for blank/scanned PDF"
    except PDFExtractionError as exc:
        assert exc.code == "SCANNED_OR_EMPTY_PDF"
        assert exc.status_code == 422


def test_missing_fields_never_invented():
    sparse_text = "Rahul Verma\nSkills: Python, SQL\nProjects: Portfolio Website"
    profile, _ = analyze_resume_text(sparse_text, filename="sparse.pdf")

    assert profile.name == "Rahul Verma"
    assert profile.degree is None
    assert profile.branch is None
    assert profile.cgpa is None
    assert profile.backlogs is None
    assert profile.confidence_scores.cgpa == 0.0
    assert profile.confidence_scores.branch == 0.0
    assert "Python" in profile.skills
    assert "SQL" in profile.skills
