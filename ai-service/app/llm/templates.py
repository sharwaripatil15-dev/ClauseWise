"""Deterministic plain-language templates used when no LLM key is configured.
Swap-in point: llm/client.py calls these; a real LLM implementation replaces
the function bodies but keeps the same signatures."""

CATEGORY_PLAIN_INTRO = {
    "Refund": "This is about getting your money back",
    "Cancellation": "This covers how you can cancel",
    "Warranty": "This covers repairs or replacements if something breaks",
    "Privacy": "This is about how your personal data is handled",
    "Data Sharing": "This is about who else gets access to your data",
    "Liability": "This decides who's responsible if something goes wrong",
    "Arbitration": "This decides how disputes get resolved",
    "Subscription Renewal": "This is about automatic renewal and recurring charges",
    "Payment Terms": "This covers what you pay and when",
    "Termination": "This covers how the agreement can be ended",
    "General": "This is a general clause",
}

FLAG_NOTES = {
    "auto_renewal": "it renews automatically unless you act first",
    "no_reminder": "you won't necessarily get a reminder before it renews",
    "non_refundable": "money already paid won't be returned",
    "penalty_fee": "there's an extra fee if you exit early",
    "data_sale": "your data may be sold to other companies",
    "unilateral_change": "the terms can be changed without your agreement",
    "long_lockin": "you're committing to a minimum period",
    "waiver_of_rights": "you're giving up certain rights to dispute this",
}


def explain_clause(clause: dict) -> str:
    intro = CATEGORY_PLAIN_INTRO.get(clause["category"], "This clause covers the following")
    notes = [FLAG_NOTES[f] for f, present in clause["flags"].items() if present and f in FLAG_NOTES]
    amounts = clause.get("entities", {}).get("amounts") or []
    durations = clause.get("entities", {}).get("durations") or []

    parts = [f"{intro}."]
    if notes:
        parts.append("In short: " + "; ".join(notes) + ".")
    if amounts:
        parts.append(f"Amount mentioned: {', '.join(amounts[:2])}.")
    if durations:
        parts.append(f"Timeframe mentioned: {', '.join(durations[:2])}.")
    return " ".join(parts)


def document_summary(document_type: str, clauses: list, overall_score: int) -> str:
    risk_word = "low" if overall_score < 40 else "moderate" if overall_score < 65 else "significant"
    categories = sorted({c["category"] for c in clauses if c["category"] != "General"})
    cat_text = ", ".join(categories[:5]) if categories else "several standard clauses"
    return (
        f"This appears to be a {document_type.lower()} covering {cat_text}. "
        f"Overall, it carries {risk_word} risk for the person signing it based on the clauses identified. "
        f"Review the Clauses tab for a breakdown of what could specifically affect you."
    )


def flashcard_for(clause: dict) -> dict:
    question_map = {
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
        "General": f"What does '{clause['title']}' mean?",
    }
    return {
        "question": question_map.get(clause["category"], f"What does '{clause['title']}' mean?"),
        "answer": explain_clause(clause),
    }


def scenario_answer(event: str, day_count, matched_clauses: list) -> str:
    if not matched_clauses:
        return (
            f"The document doesn't contain a clause that clearly addresses '{event.lower()}', "
            "so the standard terms would likely apply. Worth confirming directly with the other party."
        )
    lead = f"If you {event.lower()}" + (f" after {day_count} days" if day_count else "") + ", here's what applies:"
    bullets = [f"- {c['title']}: {explain_clause(c)}" for c in matched_clauses[:4]]
    return lead + "\n" + "\n".join(bullets)


def chat_fallback_answer(question: str, clauses: list) -> str:
    q = question.lower()
    scored = []
    for c in clauses:
        text = (c["title"] + " " + c["originalText"]).lower()
        overlap = sum(1 for word in q.split() if len(word) > 3 and word in text)
        if overlap:
            scored.append((overlap, c))
    scored.sort(key=lambda x: x[0], reverse=True)
    if not scored:
        return (
            "I couldn't find a clause in this document that directly answers that. "
            "Try asking about a specific topic like renewal, refunds, cancellation, or privacy."
        )
    best = scored[0][1]
    return f"Based on the '{best['title']}' clause: {explain_clause(best)}"
