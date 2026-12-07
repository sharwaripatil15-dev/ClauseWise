"""
Swap point for a real LLM. Everything upstream (analysis_service, chat_service)
calls the functions below, not a specific provider - so wiring in a key later
is a one-file change.

To enable a real provider once you have a key:
1. Set LLM_PROVIDER=openai (or anthropic) in .env and add the API key.
2. Uncomment the provider branch in each function below.
The stub path (current default) uses the deterministic templates in
templates.py, so the whole pipeline is demoable without any key.
"""
from ..config import settings
from . import templates


class LLMClient:
    def __init__(self):
        self.provider = settings.LLM_PROVIDER

    def explain_clause(self, clause: dict) -> str:
        if self.provider == "stub":
            return templates.explain_clause(clause)
        # if self.provider == "openai": ... call OpenAI here with a prompt built
        # from clause["originalText"], return the completion text.
        return templates.explain_clause(clause)

    def summarize_document(self, document_type: str, clauses: list, overall_score: int) -> str:
        if self.provider == "stub":
            return templates.document_summary(document_type, clauses, overall_score)
        return templates.document_summary(document_type, clauses, overall_score)

    def make_flashcard(self, clause: dict) -> dict:
        if self.provider == "stub":
            return templates.flashcard_for(clause)
        return templates.flashcard_for(clause)

    def answer_scenario(self, event: str, day_count, matched_clauses: list) -> str:
        if self.provider == "stub":
            return templates.scenario_answer(event, day_count, matched_clauses)
        return templates.scenario_answer(event, day_count, matched_clauses)

    def answer_question(self, question: str, clauses: list, history: list = None, persona: str = None) -> str:
        if self.provider == "stub":
            return templates.chat_fallback_answer(question, clauses, history=history, persona=persona)
        return templates.chat_fallback_answer(question, clauses, history=history, persona=persona)

    def generate_counter_offer(self, clause: dict, tone: str = "collaborative", document_context: dict = None) -> dict:
        if self.provider == "stub":
            return templates.counter_offer_for(clause, tone)
        return templates.counter_offer_for(clause, tone)


llm_client = LLMClient()
