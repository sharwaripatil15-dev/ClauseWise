import re
from typing import List, Dict

from .rules import CATEGORY_KEYWORDS, FLAG_PATTERNS

try:
    import spacy
    SPACY_AVAILABLE = True
except ImportError:
    SPACY_AVAILABLE = False

_nlp = None


def get_nlp():
    """Lazy-load spaCy so the module import stays cheap for tests."""
    global _nlp
    if _nlp is None:
        try:
            _nlp = spacy.load("en_core_web_sm")
        except OSError:
            # model not downloaded yet -> blank pipeline with just a sentencizer
            _nlp = spacy.blank("en")
            _nlp.add_pipe("sentencizer")
    return _nlp


MONEY_RE = re.compile(r"(?:₹|Rs\.?|INR|\$|USD)\s?[\d,]+(?:\.\d+)?", re.I)
DURATION_RE = re.compile(r"\b\d+\s*(?:day|days|month|months|year|years)\b", re.I)


def split_into_clauses(raw_text: str) -> List[str]:
    """Group document text into clause-sized chunks.

    Legal docs are usually already segmented by numbered clauses / paragraph
    breaks, so we split on those first and fall back to spaCy sentence
    segmentation for chunks that are still long paragraphs.
    """
    raw_text = raw_text.replace("\r\n", "\n")
    # split on blank lines or numbered clause markers like "1.", "2)", "Section 3:"
    rough_chunks = re.split(r"\n\s*\n|\n(?=\s*(?:\d{1,2}[.)]|\bSection\b|\bClause\b))", raw_text)
    chunks = [c.strip() for c in rough_chunks if c.strip() and len(c.strip()) > 25]

    if not chunks:
        # fall back to sentence-level grouping (short docs / no paragraph breaks)
        nlp = get_nlp()
        doc = nlp(raw_text)
        sentences = [s.text.strip() for s in doc.sents if s.text.strip()]
        # group every 2 sentences into a pseudo-clause
        chunks = [" ".join(sentences[i:i + 2]) for i in range(0, len(sentences), 2)]

    return chunks[:60]  # sane upper bound for a demo pipeline


def classify_category(text: str) -> str:
    text_l = text.lower()
    best_cat, best_hits = "General", 0
    for category, keywords in CATEGORY_KEYWORDS.items():
        hits = sum(1 for kw in keywords if kw in text_l)
        if hits > best_hits:
            best_cat, best_hits = category, hits
    return best_cat


def detect_flags(text: str) -> Dict[str, bool]:
    return {name: bool(pattern.search(text)) for name, pattern in FLAG_PATTERNS.items()}


def title_for(category: str, index: int) -> str:
    return category if category != "General" else f"Clause {index + 1}"


def extract_entities(text: str) -> Dict[str, List[str]]:
    return {
        "amounts": MONEY_RE.findall(text),
        "durations": DURATION_RE.findall(text),
    }


def extract_clauses(raw_text: str) -> List[dict]:
    """Return a list of structured clause dicts: category, flags, entities,
    plus the original text. Explanation/risk are filled in downstream by the
    risk engine (which needs graph context) and the LLM/template layer."""
    chunks = split_into_clauses(raw_text)
    clauses = []
    for i, chunk in enumerate(chunks):
        category = classify_category(chunk)
        clauses.append({
            "id": f"c{i}",
            "title": title_for(category, i),
            "originalText": chunk[:800],  # cap length for storage/display
            "category": category,
            "flags": detect_flags(chunk),
            "entities": extract_entities(chunk),
        })
    return clauses
