import logging
from typing import List

from ..nlp.rules import (
    CATEGORY_IMPACT_WEIGHTS, COMPOUND_RULES, PERSONA_WEIGHTS,
    EVENT_CATEGORY_MAP,
)
from . import neo4j_client as db

logger = logging.getLogger(__name__)


def score_clause(flags: dict) -> tuple:
    """Turn detected flags into a base risk score/level. Simple, explainable,
    and the piece most worth refining for the research writeup."""
    n_flags = sum(1 for v in flags.values() if v)
    if n_flags >= 2:
        return 80, "High"
    if n_flags == 1:
        return 55, "Medium"
    return 30, "Low"


def find_compound_matches(clauses: List[dict]):
    """Return (rule, clause_a_id, clause_b_id) for every compound rule whose
    required flags are all present somewhere in the document's clause set."""
    matches = []
    for rule in COMPOUND_RULES:
        needed = rule["flags"]
        holders = {}
        for flag in needed:
            for c in clauses:
                if c["flags"].get(flag):
                    holders[flag] = c["id"]
                    break
        if set(holders.keys()) == needed:
            flag_list = list(needed)
            matches.append((rule, holders[flag_list[0]], holders[flag_list[-1]]))
    return matches


def build_document_graph(doc_id: str, file_name: str, document_type: str, clauses: List[dict]):
    """Writes Document, Clause, Impact, Persona, Event nodes + relationships
    for one document. Idempotent (MERGE-based) so re-analysis just updates it.
    Also fills in baseScore/riskLevel on each clause dict in place."""

    for c in clauses:
        base_score, risk_level = score_clause(c["flags"])
        c["baseScore"] = base_score
        c["riskLevel"] = risk_level
        c["graphId"] = f"{doc_id}_{c['id']}"

    db.run_write(
        "MERGE (d:Document {id: $doc_id}) "
        "SET d.fileName = $file_name, d.documentType = $document_type",
        doc_id=doc_id, file_name=file_name, document_type=document_type,
    )

    for c in clauses:
        db.run_write(
            """
            MATCH (d:Document {id: $doc_id})
            MERGE (c:Clause {id: $graph_id})
            SET c.title = $title, c.category = $category, c.baseScore = $base_score,
                c.riskLevel = $risk_level
            MERGE (d)-[:HAS_CLAUSE]->(c)
            """,
            doc_id=doc_id, graph_id=c["graphId"], title=c["title"],
            category=c["category"], base_score=c["baseScore"], risk_level=c["riskLevel"],
        )
        for impact, weight in CATEGORY_IMPACT_WEIGHTS.get(c["category"], {}).items():
            db.run_write(
                """
                MERGE (i:Impact {name: $impact})
                WITH i
                MATCH (c:Clause {id: $graph_id})
                MERGE (c)-[r:AFFECTS]->(i)
                SET r.weight = $weight
                """,
                impact=impact, graph_id=c["graphId"], weight=weight,
            )

    # Compound risk edges
    compound_hits = find_compound_matches(clauses)
    id_map = {c["id"]: c["graphId"] for c in clauses}
    for rule, a_id, b_id in compound_hits:
        db.run_write(
            """
            MATCH (a:Clause {id: $a_gid}), (b:Clause {id: $b_gid})
            MERGE (a)-[r:COMPOUNDS_WITH]->(b)
            SET r.dimension = $dimension, r.boost = $boost, r.explanation = $explanation
            """,
            a_gid=id_map[a_id], b_gid=id_map[b_id], dimension=rule["dimension"],
            boost=rule["boost"], explanation=rule["explanation"],
        )

    # Persona priority edges (global reference graph, not per-document)
    for persona, weights in PERSONA_WEIGHTS.items():
        db.run_write("MERGE (p:Persona {name: $persona})", persona=persona)
        for impact, weight in weights.items():
            db.run_write(
                """
                MERGE (p:Persona {name: $persona})
                MERGE (i:Impact {name: $impact})
                MERGE (p)-[r:PRIORITIZES]->(i)
                SET r.weight = $weight
                """,
                persona=persona, impact=impact, weight=weight,
            )

    # Event -> Clause TRIGGERS edges, scoped to this document
    for event, categories in EVENT_CATEGORY_MAP.items():
        matching = [c for c in clauses if c["category"] in categories]
        if not matching:
            continue
        db.run_write("MERGE (e:Event {name: $event})", event=event)
        for c in matching:
            db.run_write(
                """
                MATCH (e:Event {name: $event}), (c:Clause {id: $graph_id})
                MERGE (e)-[:TRIGGERS]->(c)
                """,
                event=event, graph_id=c["graphId"],
            )

    return compound_hits


def delete_document_graph(doc_id: str) -> bool:
    """Remove a Document node and its owned Clause nodes from Neo4j."""
    try:
        db.run_write(
            """
            MATCH (d:Document {id: $doc_id})
            OPTIONAL MATCH (d)-[:HAS_CLAUSE]->(c:Clause)
            DETACH DELETE c, d
            """,
            doc_id=doc_id,
        )
        return True
    except Exception as e:
        logger.warning("Failed to delete Neo4j graph for doc %s: %s", doc_id, e)
        return False


def get_document_graph(doc_id: str) -> dict:
    """Fetch the Document->Clause->Impact + COMPOUNDS_WITH + Event subgraph from Neo4j."""
    clauses = db.run_read(
        """
        MATCH (d:Document {id: $doc_id})-[:HAS_CLAUSE]->(c:Clause)
        OPTIONAL MATCH (c)-[a:AFFECTS]->(i:Impact)
        RETURN c.id AS id, c.title AS title, c.category AS category,
               c.baseScore AS baseScore, c.riskLevel AS riskLevel,
               collect({impact: i.name, weight: a.weight}) AS impacts
        """,
        doc_id=doc_id,
    )
    compounds = db.run_read(
        """
        MATCH (d:Document {id: $doc_id})-[:HAS_CLAUSE]->(a:Clause)
              -[r:COMPOUNDS_WITH]->(b:Clause)
        RETURN a.id AS source, b.id AS target, r.dimension AS dimension,
               r.boost AS boost, r.explanation AS explanation
        """,
        doc_id=doc_id,
    )
    return {
        "documentId": doc_id,
        "clauses": [dict(r) for r in clauses],
        "compounds": [dict(r) for r in compounds],
    }
