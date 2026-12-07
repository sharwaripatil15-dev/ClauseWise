from typing import Optional, List

from ..graph import scenario_engine
from ..llm.client import llm_client


def answer_question(
    question: str,
    document_context: dict,
    persona: Optional[str] = None,
    history: Optional[List[dict]] = None,
) -> str:
    clauses = document_context.get("clauses", []) or []
    # normalize to the shape the graph/template layer expects
    normalized = [{**c, "flags": c.get("flags", {}), "entities": c.get("entities", {})} for c in clauses]

    doc_id = document_context.get("documentId")
    if doc_id:
        sim = scenario_engine.simulate(question, doc_id, normalized)
        if sim and sim["clauses"]:
            return llm_client.answer_scenario(sim["event"], sim["day_count"], sim["clauses"])

    return llm_client.answer_question(question, normalized, history=history or [], persona=persona)
