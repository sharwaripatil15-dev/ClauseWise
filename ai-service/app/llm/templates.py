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


def chat_fallback_answer(question: str, clauses: list, history: list = None, persona: str = None) -> str:
    q = (question or "").lower()
    # Include brief context from recent user turn if user asks a short follow-up like "why?" or "what about that?"
    if history and len(q.split()) <= 5:
        recent_user_turns = [h.get("message", "") for h in history if h.get("role") == "user"]
        if recent_user_turns:
            q = f"{recent_user_turns[-1].lower()} {q}"

    scored = []
    for c in clauses:
        title = c.get("title", "")
        orig = c.get("originalText", "")
        plain = c.get("plainExplanation", "")
        cat = c.get("category", "")
        text = f"{title} {orig} {plain} {cat}".lower()
        overlap = sum(1 for word in q.split() if len(word) > 3 and word in text)
        if overlap:
            scored.append((overlap, c))
    scored.sort(key=lambda x: x[0], reverse=True)
    if not scored:
        return (
            "I couldn't find a clause in this document that directly answers that. "
            "Try asking about a specific topic like renewal, refunds, cancellation, liability, or privacy."
        )
    best = scored[0][1]
    explanation = best.get("plainExplanation") or explain_clause({
        "category": best.get("category", "General"),
        "flags": best.get("flags", {}),
        "entities": best.get("entities", {}),
    })
    persona_note = f" (Tailored for your {persona} profile)" if persona else ""
    return f"Based on the '{best.get('title', 'relevant')}' clause{persona_note}: {explanation}"


def counter_offer_for(clause: dict, tone: str = "collaborative") -> dict:
    category = (clause.get("category") or "").lower()
    title = (clause.get("title") or "Contract Terms")
    title_l = title.lower()
    text_l = (clause.get("originalText") or clause.get("plainExplanation") or "").lower()
    is_firm = tone == "firm"

    flaw = "This term places disproportionate obligations on one party without reasonable notice or cure protections."
    counter_clause = (
        "Both parties agree to act reasonably and provide at least thirty (30) days prior written notice "
        "and a fifteen (15) day opportunity to cure before enforcing any default, penalty, or deduction."
    )
    legal_rationale = "Standard contract equity principles favor reciprocal notice and a fair opportunity to cure."

    if "terminat" in category or "cancel" in category or "early" in title_l or "penalty" in text_l:
        flaw = "Imposing a flat early-exit penalty or unilateral termination without notice parity is commercially one-sided."
        counter_clause = (
            "Either party may terminate this agreement upon thirty (30) days prior written notice. "
            "In the event of an alleged default, the non-breaching party shall provide written notice and a "
            "fifteen (15) day cure period prior to termination or penalty assessment."
        )
        legal_rationale = "Balanced commercial agreements mandate mutual notice periods and a reasonable cure window before penalties apply."
    elif "refund" in category or "payment" in category or "subscription" in category or "deposit" in title_l or "deposit" in text_l:
        flaw = "Non-refundable terms, auto-renewals without reminder, or vague deduction clauses create high risk of unexpected charges."
        counter_clause = (
            "Any renewal requires written or email reminder at least fifteen (15) days prior to billing, with frictionless cancellation. "
            "Security deposits or refundable balances shall be returned within twenty-one (21) days of completion, "
            "with any deductions supported by itemized invoices."
        )
        legal_rationale = "Consumer protection and tenancy standards require transparent renewal notice and itemized receipts for deductions."
    elif "liab" in category or "warranty" in category or "indemn" in title_l:
        flaw = "Uncapped liability or one-sided indemnification exposes you to open-ended legal and financial claims."
        counter_clause = (
            "Each party shall indemnify the other solely for direct third-party damages caused by its proven gross negligence "
            "or willful misconduct, and aggregate liability shall be capped at total amounts paid under this agreement."
        )
        legal_rationale = "Standard risk allocation ties indemnification to fault and establishes a clear aggregate liability cap."
    elif "privacy" in category or "data" in category or "confidential" in text_l:
        flaw = "Broad data sharing or indefinite confidentiality lacks standard exemptions and deletion rights."
        counter_clause = (
            "Personal or confidential data shall not be sold to third parties and shall be used solely to perform this agreement, "
            "subject to deletion upon request after termination. Standard public-domain and legal-process carve-outs apply."
        )
        legal_rationale = "Modern data-protection norms require purpose limitation, no data sale, and clear retention limits."
    elif "arbitration" in category or "dispute" in title_l or "waiver" in text_l:
        flaw = "Mandatory binding arbitration or class-action waivers restrict access to local courts and small-claims remedies."
        counter_clause = (
            "Disputes shall first be addressed through good-faith negotiation for fifteen (15) days. "
            "Either party retains the right to bring individual claims in a local court of competent jurisdiction or small-claims court."
        )
        legal_rationale = "Preserving small-claims and local venue access prevents prohibitive dispute costs."

    email_subject = (
        f"Proposed Bilateral Revision to {title}"
        if is_firm
        else f"Quick note regarding {title} — proposed adjustment"
    )
    excerpt = clause.get("originalText") or clause.get("plainExplanation") or "the current wording"
    if is_firm:
        email_body = (
            f"Dear Team,\n\nI have reviewed the agreement and would like to propose a balanced revision to the "
            f"\"{title}\" section prior to execution.\n\nCurrently, the clause reads:\n\"{excerpt}\"\n\n"
            f"To align with standard market reciprocity, I propose replacing it with:\n\"{counter_clause}\"\n\n"
            f"Rationale: {legal_rationale}\n\nPlease confirm if this updated wording can be reflected in the final copy.\n\nBest regards,"
        )
    else:
        email_body = (
            f"Hi there,\n\nThanks for sharing the agreement! Everything looks solid overall — I just had one quick suggestion "
            f"regarding the \"{title}\" section before signing.\n\nRight now it states:\n\"{excerpt}\"\n\n"
            f"Would you be open to adjusting this slightly to:\n\"{counter_clause}\"\n\n"
            f"This keeps expectations clear and fair for both of us. Let me know if that works for you!\n\nThanks,"
        )

    return {
        "flaw": flaw,
        "counterClause": counter_clause,
        "legalRationale": legal_rationale,
        "emailDraft": {
            "subject": email_subject,
            "body": email_body,
            "tone": "Firm & Legal Standard" if is_firm else "Diplomatic & Collaborative",
        },
    }
