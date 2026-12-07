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


def simulate(question: str, doc_id: str, clauses: List[dict]):
    event = detect_event(question)
    if not event:
        return None

    matched = relevant_clauses_for_event(doc_id, event, clauses)
    days_match = DAYS_RE.search(question)
    day_count = int(days_match.group(1)) if days_match else None

    return {
        "event": event,
        "day_count": day_count,
        "clauses": matched,
    }
