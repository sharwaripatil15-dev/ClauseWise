import logging
from typing import Optional

from ..extraction.extract_text import extract_text
from ..nlp.clause_extractor import extract_clauses
from ..graph.graph_builder import build_document_graph
from ..graph.risk_engine import compute_risk_score
from ..llm.client import llm_client
from ..config import settings

logger = logging.getLogger(__name__)

DOC_TYPE_KEYWORDS = {
    "Rental Agreement": ["landlord", "tenant", "lease", "rent"],
    "Hostel Agreement": ["hostel", "warden", "mess fee"],
    "Privacy Policy": ["privacy policy", "personal data", "cookies"],
    "Terms & Conditions": ["terms and conditions", "terms of service", "terms of use"],
    "Employment Contract": ["employee", "employer", "salary", "notice period"],
    "Loan Agreement": ["loan", "borrower", "lender", "principal amount", "interest rate"],
    "Insurance Policy": ["insurer", "policyholder", "premium", "claim"],
    "Medical Consent Form": ["patient", "consent to treatment", "procedure", "physician"],
    "Warranty Document": ["warranty period", "manufacturer defect"],
    "Investment Agreement": ["investor", "equity", "shares", "valuation"],
}


def infer_document_type(raw_text: str) -> str:
    text_l = raw_text.lower()
    best_type, best_hits = "Legal Document", 0
    for doc_type, keywords in DOC_TYPE_KEYWORDS.items():
        hits = sum(1 for kw in keywords if kw in text_l)
        if hits > best_hits:
            best_type, best_hits = doc_type, hits
    return best_type


def analyze_document(file_bytes: bytes, file_type: str, file_name: str,
                      document_id: str, persona: Optional[str] = None) -> dict:
    raw_text = extract_text(file_bytes, file_type)
    clauses = extract_clauses(raw_text)
    document_type = infer_document_type(raw_text)

    use_graph = settings.neo4j_configured
    compound_hits = []
    if use_graph:
        try:
            compound_hits = build_document_graph(document_id, file_name, document_type, clauses)
        except Exception as e:
            logger.warning("Neo4j graph build failed (%s) - continuing with in-memory scoring", e)
            use_graph = False
            for c in clauses:
                from ..graph.graph_builder import score_clause
                c["baseScore"], c["riskLevel"] = score_clause(c["flags"])
    else:
        from ..graph.graph_builder import score_clause
        for c in clauses:
            c["baseScore"], c["riskLevel"] = score_clause(c["flags"])

    risk_score, compound_boosts = compute_risk_score(document_id, clauses, persona, use_graph=use_graph)

    clauses_out = []
    for c in clauses:
        clauses_out.append({
            "title": c["title"],
            "originalText": c["originalText"],
            "plainExplanation": llm_client.explain_clause(c),
            "category": c["category"],
            "riskLevel": c["riskLevel"],
        })

    summary = llm_client.summarize_document(document_type, clauses, risk_score["overall"])

    return {
        "documentType": document_type,
        "summary": summary,
        "riskScore": risk_score,
        "clauses": clauses_out,
        "compoundRisks": compound_boosts,
    }