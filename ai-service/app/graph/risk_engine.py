import logging
from typing import List, Optional

from ..nlp.rules import IMPACT_DIMENSIONS, CATEGORY_IMPACT_WEIGHTS, PERSONA_WEIGHTS
from . import neo4j_client as db

logger = logging.getLogger(__name__)


def _clamp(x, lo=0, hi=100):
    return max(lo, min(hi, x))


def _graph_dimension_scores(doc_id: str) -> dict:
    """Traverse (Document)-[:HAS_CLAUSE]->(Clause)-[:AFFECTS]->(Impact) and
    sum weighted contributions per dimension."""
    rows = db.run_read(
        """
        MATCH (d:Document {id: $doc_id})-[:HAS_CLAUSE]->(c:Clause)-[r:AFFECTS]->(i:Impact)
        RETURN i.name AS impact, sum(r.weight * c.baseScore) AS raw, count(c) AS n
        """,
        doc_id=doc_id,
    )
    scores = {dim: 0.0 for dim in IMPACT_DIMENSIONS}
    for row in rows:
        n = max(row["n"], 1)
        # normalize so a handful of strongly-weighted clauses can reach high scores,
        # without unboundedly growing on very long documents
        scores[row["impact"]] = _clamp(row["raw"] / max(n * 0.6, 1))
    return scores


def _graph_compound_boosts(doc_id: str) -> List[dict]:
    rows = db.run_read(
        """
        MATCH (d:Document {id: $doc_id})-[:HAS_CLAUSE]->(a:Clause)
              -[r:COMPOUNDS_WITH]->(b:Clause)
        RETURN a.title AS a_title, b.title AS b_title, r.dimension AS dimension,
               r.boost AS boost, r.explanation AS explanation
        """,
        doc_id=doc_id,
    )
    return [
        {
            "clauses": [row["a_title"], row["b_title"]],
            "dimension": row["dimension"],
            "boost": row["boost"],
            "explanation": row["explanation"],
        }
        for row in rows
    ]


def _fallback_dimension_scores(clauses: List[dict]) -> dict:
    """Pure-python equivalent of the graph traversal, used if Neo4j is
    unreachable so the pipeline never hard-fails during a demo."""
    scores = {dim: 0.0 for dim in IMPACT_DIMENSIONS}
    counts = {dim: 0 for dim in IMPACT_DIMENSIONS}
    for c in clauses:
        for impact, weight in CATEGORY_IMPACT_WEIGHTS.get(c["category"], {}).items():
            scores[impact] += weight * c["baseScore"]
            counts[impact] += 1
    for dim in scores:
        n = max(counts[dim], 1)
        scores[dim] = _clamp(scores[dim] / max(n * 0.6, 1))
    return scores


def _fallback_compound_boosts(clauses: List[dict]) -> List[dict]:
    from .graph_builder import find_compound_matches
    matches = find_compound_matches(clauses)
    by_id = {c["id"]: c for c in clauses}
    return [
        {
            "clauses": [by_id[a]["title"], by_id[b]["title"]],
            "dimension": rule["dimension"],
            "boost": rule["boost"],
            "explanation": rule["explanation"],
        }
        for rule, a, b in matches
    ]


def compute_risk_score(doc_id: str, clauses: List[dict], persona: Optional[str] = None,
                        use_graph: bool = True):
    compound = []
    if use_graph:
        try:
            scores = _graph_dimension_scores(doc_id)
            compound = _graph_compound_boosts(doc_id)
        except Exception as e:
            logger.warning("Graph scoring failed (%s), falling back to in-memory scoring", e)
            scores = _fallback_dimension_scores(clauses)
            compound = _fallback_compound_boosts(clauses)
    else:
        scores = _fallback_dimension_scores(clauses)
        compound = _fallback_compound_boosts(clauses)

    # apply compound-risk boosts
    for boost in compound:
        dim = boost["dimension"]
        if dim in scores:
            scores[dim] = _clamp(scores[dim] + boost["boost"])

    # persona-weighted overall score
    persona_weights = PERSONA_WEIGHTS.get(persona, {}) if persona else {}
    weighted_sum, weight_total = 0.0, 0.0
    for dim, score in scores.items():
        w = persona_weights.get(dim, 1.0)
        weighted_sum += score * w
        weight_total += w
    overall = round(_clamp(weighted_sum / weight_total)) if weight_total else 0

    dimensions = [{"label": dim, "score": round(score)} for dim, score in scores.items() if score > 0]
    # keep the 4 most relevant dimensions for the frontend's 4-column layout,
    # sorted highest risk first
    dimensions.sort(key=lambda d: d["score"], reverse=True)
    dimensions = dimensions[:4] or [{"label": "Transparency", "score": 20}]

    return {
        "overall": overall,
        "dimensions": dimensions,
    }, compound
