import re
import io
import pdfplumber
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


def extract_pdf_text(pdf_bytes: bytes) -> str:
    text_parts = []
    with pdfplumber.open(io.BytesIO(pdf_bytes)) as pdf:
        for page in pdf.pages:
            page_text = page.extract_text()
            if page_text:
                text_parts.append(page_text)
    return "\n".join(text_parts)


def _clean(text: str) -> str:
    text = text.lower()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def compare_jd_resume(job_description: str, resume_bytes: bytes) -> float:
    resume_text = extract_pdf_text(resume_bytes)

    if not resume_text.strip():
        raise ValueError("Could not extract text from the PDF. The file may be scanned or image-based.")

    jd_clean = _clean(job_description)
    resume_clean = _clean(resume_text)

    if not jd_clean:
        raise ValueError("Job description must not be empty")

    vectorizer = TfidfVectorizer(stop_words="english")
    vectors = vectorizer.fit_transform([jd_clean, resume_clean])
    similarity = cosine_similarity(vectors[0], vectors[1])[0][0]
    score = round(float(similarity) * 100, 1)
    return score
