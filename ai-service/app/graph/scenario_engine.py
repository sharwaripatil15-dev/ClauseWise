import re
import logging
from typing import List, Optional

from ..nlp.rules import EVENT_KEYWORDS, EVENT_CATEGORY_MAP
from . import neo4j_client as db

logger = logging.getLogger(__name__)

DAYS_RE = re.compile(r"(\d+)\s*day", re.I)


def detect_event(question: str) -> Optional[str]:
    q = question.lower()
    for event, keywords in EVENT_KEYWORDS.items():
        if any(kw in q for kw in keywords):
            return event
    return None


def relevant_clauses_for_event(doc_id: str, event: str, clauses: List[dict]) -> List[dict]:
    """Prefer a real graph traversal (Document->Clause<-TRIGGERS-Event);
    fall back to the same category lookup in-memory if Neo4j is unavailable."""
    try:
        rows = db.run_read(
            """
            MATCH (d:Document {id: $doc_id})-[:HAS_CLAUSE]->(c:Clause)<-[:TRIGGERS]-(e:Event {name: $event})
            RETURN c.title AS title, c.category AS category, c.riskLevel AS riskLevel
            """,
            doc_id=doc_id, event=event,
        )
        if rows:
            titles = {r["title"] for r in rows}
            return [c for c in clauses if c["title"] in titles]
    except Exception as e:
        logger.warning("Graph scenario traversal failed (%s), using in-memory fallback", e)

    categories = EVENT_CATEGORY_MAP.get(event, [])
    return [c for c in clauses if c["category"] in categories]


def simulate(question: str, doc_id: str, clauses: List[dict], compound_risks: Optional[List[dict]] = None):
    event = detect_event(question)
    if not event:
        # Fallback: keyword overlap across clause text
        tokens = [w for w in re.findall(r"[a-z]{3,}", question.lower())]
        scored = []
        for c in clauses:
            blob = f"{c.get('title', '')} {c.get('originalText', '')} {c.get('category', '')}".lower()
            hits = sum(1 for t in tokens if t in blob)
            if hits:
                scored.append((hits, c))
        scored.sort(key=lambda x: x[0], reverse=True)
        matched = [c for _, c in scored[:3]] or clauses[:2]
        event = f"Custom Scenario: {question[:50]}"
    else:
        matched = relevant_clauses_for_event(doc_id, event, clauses)

    days_match = DAYS_RE.search(question)
    day_count = int(days_match.group(1)) if days_match else None

    # Compute rich scenario fields for the frontend ScenarioSimulator
    has_high = any(c.get("riskLevel") == "High" for c in matched)
    has_med = any(c.get("riskLevel") == "Medium" for c in matched)
    severity = "High" if has_high else "Medium" if has_med else "Low"

    amounts = []
    for c in matched:
        amounts.extend(c.get("entities", {}).get("amounts") or [])
    financial_impact = (
        f"Referenced monetary exposure: {', '.join(dict.fromkeys(amounts[:3]))}"
        if amounts
        else "Potential penalty fees, deposit withholding, or notice-period charges apply per matched clauses."
    )

    matched_titles = {c.get("title") for c in matched}
    triggered_compounds = [
        cr for cr in (compound_risks or [])
        if any(t in matched_titles for t in cr.get("clauses", []))
    ]
    compound_risk = len(triggered_compounds) > 0
    compound_description = (
        triggered_compounds[0].get("explanation", "")
        if triggered_compounds
        else "Multiple clauses may interact under this event; verify notice and cure obligations."
    )

    actions = [
        "Review the verbatim wording of the triggered clauses below before acting.",
        "Send formal written notice to establish an auditable timeline.",
    ]
    if day_count is not None:
        actions.insert(0, f"Confirm whether your {day_count}-day timeline satisfies the notice/grace window in the contract.")
    if has_high:
        actions.append("Consider negotiating a mutual revision or waiver using the Negotiation Drafter.")

    return {
        "event": event,
        "day_count": day_count,
        "clauses": matched,
        "severity": severity,
        "financialImpact": financial_impact,
        "compoundRisk": compound_risk,
        "compoundDescription": compound_description,
        "recommendedActions": actions,
    }
