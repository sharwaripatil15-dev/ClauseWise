import logging
from typing import Optional

from ..extraction.extract_text import extract_text
from ..nlp.clause_extractor import extract_clauses
from ..nlp.rules import EXPECTED_PROTECTIONS, DEFAULT_EXPECTED_PROTECTIONS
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


def detect_missing_clauses(raw_text: str, document_type: str) -> list:
    text_l = (raw_text or "").lower()
    protections = EXPECTED_PROTECTIONS.get(document_type, DEFAULT_EXPECTED_PROTECTIONS)
    missing = []
    for item in protections:
        found = any(kw in text_l for kw in item["keywords"])
        if not found:
            missing.append({
                "title": item["title"],
                "importance": item["importance"],
                "description": item["description"],
                "recommendation": item["recommendation"],
            })
    return missing


def aggregate_entities(clauses: list) -> dict:
    amounts, durations = [], []
    for c in clauses:
        ents = c.get("entities") or {}
        for a in ents.get("amounts") or []:
            if a not in amounts:
                amounts.append(a)
        for d in ents.get("durations") or []:
            if d not in durations:
                durations.append(d)
    return {
        "amounts": amounts[:12],
        "durations": durations[:12],
    }


def analyze_document(file_bytes: bytes, file_type: str, file_name: str,
                      document_id: str, persona: Optional[str] = None) -> dict:
    raw_text = extract_text(file_bytes, file_type)
    clauses = extract_clauses(raw_text)
    document_type = infer_document_type(raw_text)

    use_graph = settings.neo4j_configured
    if use_graph:
        try:
            build_document_graph(document_id, file_name, document_type, clauses)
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
            "id": c.get("id"),
            "title": c["title"],
            "originalText": c["originalText"],
            "plainExplanation": llm_client.explain_clause(c),
            "category": c["category"],
            "riskLevel": c["riskLevel"],
            "baseScore": c.get("baseScore"),
            "flags": c.get("flags", {}),
            "entities": c.get("entities", {}),
        })

    summary = llm_client.summarize_document(document_type, clauses, risk_score["overall"])
    missing_clauses = detect_missing_clauses(raw_text, document_type)
    entities_summary = aggregate_entities(clauses)

    return {
        "documentType": document_type,
        "summary": summary,
        "persona": persona,
        "riskScore": risk_score,
        "clauses": clauses_out,
        "compoundRisks": compound_boosts,
        "missingClauses": missing_clauses,
        "entitiesSummary": entities_summary,
    }


def rescore_clauses(document_id: str, clauses: list, mitigated_indices: list, persona: Optional[str] = None) -> dict:
    """Recompute MCISF risk scores & compound boosts assuming mitigated_indices are neutralized."""
    mitigated_set = set(mitigated_indices or [])
    adjusted = []
    for idx, c in enumerate(clauses):
        copy_c = dict(c)
        if not copy_c.get("id"):
            copy_c["id"] = f"c{idx}"
        if idx in mitigated_set:
            copy_c["flags"] = {}
            copy_c["baseScore"] = 20
            copy_c["riskLevel"] = "Low"
        else:
            copy_c["flags"] = copy_c.get("flags") or {}
            if copy_c.get("baseScore") is None:
                lvl = copy_c.get("riskLevel", "Low")
                copy_c["baseScore"] = 80 if lvl == "High" else 55 if lvl == "Medium" else 30
        adjusted.append(copy_c)

    risk_score, compound = compute_risk_score(document_id or "rescore", adjusted, persona, use_graph=False)
    return {
        "riskScore": risk_score,
        "compoundRisks": compound,
    }