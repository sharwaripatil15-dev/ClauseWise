CATEGORY_QUESTION = {
    "Refund": "How do refunds work here?",
    "Cancellation": "How can this be cancelled?",
    "Warranty": "What does the warranty cover?",
    "Privacy": "What happens to your personal data?",
    "Data Sharing": "Who else gets access to your data?",
    "Liability": "Who's liable if something goes wrong?",
    "Arbitration": "How are disputes resolved?",
    "Subscription Renewal": "Does this renew automatically?",
    "Payment Terms": "What are the payment terms?",
    "Termination": "How can this agreement end?",
}


def generate_flashcards(analysis_result: dict, max_cards: int = 6) -> dict:
    clauses = analysis_result.get("clauses", [])
    # prioritize higher-risk / non-general clauses
    risk_rank = {"High": 2, "Medium": 1, "Low": 0}
    ranked = sorted(clauses, key=lambda c: risk_rank.get(c.get("riskLevel"), 0), reverse=True)

    seen_categories = set()
    cards = []
    for c in ranked:
        cat = c.get("category")
        if cat in seen_categories or cat == "General":
            continue
        seen_categories.add(cat)
        cards.append({
            "question": CATEGORY_QUESTION.get(cat, f"What does '{c['title']}' mean?"),
            "answer": c.get("plainExplanation", ""),
        })
        if len(cards) >= max_cards:
            break

    if not cards and clauses:
        cards = [{
            "question": f"What does '{c['title']}' mean?",
            "answer": c.get("plainExplanation", ""),
        } for c in clauses[:max_cards]]

    return {"flashcards": cards}
