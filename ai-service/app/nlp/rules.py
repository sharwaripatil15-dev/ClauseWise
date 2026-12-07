"""
Knowledge base for the Multi-Dimensional Consumer Impact Scoring Framework (MCISF).

This module is the part worth iterating on for the research/patent angle:
- CATEGORY_KEYWORDS      -> how raw text is classified into clause categories
- FLAG_PATTERNS          -> boolean signals used to detect compound risk
- CATEGORY_IMPACT_WEIGHTS-> Clause -> Impact edges (graph AFFECTS relationship)
- COMPOUND_RULES         -> Clause+Clause -> amplified Impact (graph COMPOUNDS_WITH)
- PERSONA_WEIGHTS        -> Persona -> Impact priority (graph PRIORITIZES)
"""
import re

IMPACT_DIMENSIONS = [
    "Financial Risk",
    "Privacy Risk",
    "Legal Restriction",
    "Consumer Flexibility",
    "Transparency",
    "Time Commitment",
    "Security Risk",
]

CLAUSE_CATEGORIES = [
    "Refund", "Cancellation", "Warranty", "Privacy", "Data Sharing",
    "Liability", "Arbitration", "Subscription Renewal", "Payment Terms",
    "Termination", "General",
]

# category -> keywords used for classification (simple, explainable, extendable)
CATEGORY_KEYWORDS = {
    "Refund": ["refund", "reimburse", "money back", "return of payment"],
    "Cancellation": ["cancel", "cancellation", "opt out", "opt-out"],
    "Warranty": ["warranty", "guarantee", "defect", "repair", "replace"],
    "Privacy": ["privacy", "personal data", "personal information", "consent", "data protection"],
    "Data Sharing": ["third party", "third-party", "share your data", "disclose", "partners", "advertisers"],
    "Liability": ["liability", "liable", "damages", "indemnify", "responsible for"],
    "Arbitration": ["arbitration", "dispute resolution", "governing law", "jurisdiction", "class action waiver"],
    "Subscription Renewal": ["auto-renew", "auto renew", "automatically renew", "recurring", "subscription"],
    "Payment Terms": ["payment", "fee", "invoice", "charge", "price", "billing"],
    "Termination": ["terminate", "termination", "suspend", "end this agreement"],
}

# boolean signals detected in clause text, used for compound-risk detection
FLAG_PATTERNS = {
    "auto_renewal": re.compile(r"auto[- ]?(?:matically)?\s*renew", re.I),
    "no_reminder": re.compile(r"without (?:prior )?notice|no reminder|not obligated to notify", re.I),
    "non_refundable": re.compile(r"non[- ]refundable|no refund|not eligible for (?:a )?refund", re.I),
    "penalty_fee": re.compile(r"penalty|early termination fee|cancellation fee", re.I),
    "data_sale": re.compile(r"sell (?:your )?(?:personal )?(?:data|information)|sold to third part", re.I),
    "unilateral_change": re.compile(r"reserves? the right to (?:change|modify|amend)", re.I),
    "long_lockin": re.compile(r"(\d+)\s*(?:month|year)s?\s*(?:minimum|lock[- ]?in|commitment)", re.I),
    "waiver_of_rights": re.compile(r"waive[s]? (?:the )?right|class action waiver", re.I),
}

# Clause category -> {Impact dimension: weight 0..1}. This is the AFFECTS edge.
CATEGORY_IMPACT_WEIGHTS = {
    "Refund": {"Financial Risk": 0.6, "Consumer Flexibility": 0.4, "Transparency": 0.2},
    "Cancellation": {"Consumer Flexibility": 0.6, "Time Commitment": 0.3},
    "Warranty": {"Consumer Flexibility": 0.3, "Transparency": 0.3, "Financial Risk": 0.2},
    "Privacy": {"Privacy Risk": 0.8, "Security Risk": 0.3, "Transparency": 0.2},
    "Data Sharing": {"Privacy Risk": 0.7, "Security Risk": 0.5},
    "Liability": {"Legal Restriction": 0.6, "Financial Risk": 0.3, "Security Risk": 0.2},
    "Arbitration": {"Legal Restriction": 0.7, "Consumer Flexibility": 0.3},
    "Subscription Renewal": {"Financial Risk": 0.6, "Consumer Flexibility": 0.4, "Transparency": 0.3},
    "Payment Terms": {"Financial Risk": 0.7, "Transparency": 0.2},
    "Termination": {"Legal Restriction": 0.5, "Financial Risk": 0.3, "Time Commitment": 0.2},
    "General": {"Transparency": 0.2},
}

# Compound risk rules: co-occurring flags across clauses -> amplified dimension.
# Each rule fires once per document when ALL its flags are present anywhere in the clause set.
COMPOUND_RULES = [
    {
        "flags": {"auto_renewal", "no_reminder"},
        "dimension": "Financial Risk",
        "boost": 20,
        "explanation": (
            "This document auto-renews and does not require the provider to remind you beforehand. "
            "On their own, both are common - together, they materially raise the chance of an unwanted charge."
        ),
    },
    {
        "flags": {"auto_renewal", "non_refundable"},
        "dimension": "Financial Risk",
        "boost": 25,
        "explanation": (
            "Charges renew automatically and are non-refundable once billed - if you miss the renewal window, "
            "there is no way to recover that payment."
        ),
    },
    {
        "flags": {"non_refundable", "penalty_fee"},
        "dimension": "Financial Risk",
        "boost": 15,
        "explanation": "Payments aren't refundable, and exiting early also carries a separate penalty fee - the two stack.",
    },
    {
        "flags": {"data_sale", "waiver_of_rights"},
        "dimension": "Privacy Risk",
        "boost": 20,
        "explanation": "Your data can be sold to third parties, and you've also waived rights that might otherwise let you contest that.",
    },
    {
        "flags": {"unilateral_change", "waiver_of_rights"},
        "dimension": "Legal Restriction",
        "boost": 15,
        "explanation": "The other party can change terms unilaterally while you've waived the right to dispute changes through normal channels.",
    },
    {
        "flags": {"long_lockin", "penalty_fee"},
        "dimension": "Consumer Flexibility",
        "boost": 15,
        "explanation": "A minimum commitment period combined with an early-exit penalty significantly limits your ability to leave.",
    },
]

# Persona -> which Impact dimensions they should weigh more heavily (PRIORITIZES edge)
PERSONA_WEIGHTS = {
    "Student": {"Financial Risk": 1.4, "Subscription": 1.3, "Consumer Flexibility": 1.2},
    "Tenant": {"Financial Risk": 1.3, "Legal Restriction": 1.3, "Time Commitment": 1.1},
    "Employee": {"Legal Restriction": 1.3, "Time Commitment": 1.2},
    "Parent": {"Privacy Risk": 1.5, "Security Risk": 1.3},
    "Investor": {"Consumer Flexibility": 1.4, "Transparency": 1.3, "Legal Restriction": 1.2},
    "Freelancer": {"Financial Risk": 1.3, "Legal Restriction": 1.2},
    "Small Business Owner": {"Legal Restriction": 1.3, "Financial Risk": 1.2},
    "Senior Citizen": {"Transparency": 1.4, "Privacy Risk": 1.2, "Financial Risk": 1.2},
}

# Event -> which clause categories it activates (TRIGGERS edge), for scenario simulation
EVENT_CATEGORY_MAP = {
    "Cancel Subscription": ["Subscription Renewal", "Cancellation", "Refund"],
    "Request Refund": ["Refund", "Payment Terms"],
    "Miss Payment": ["Payment Terms", "Termination", "Liability"],
    "Return Product": ["Warranty", "Refund"],
    "Terminate Employment": ["Termination", "Liability"],
    "Claim Warranty": ["Warranty"],
}

EVENT_KEYWORDS = {
    "Cancel Subscription": ["cancel", "unsubscribe", "stop the subscription"],
    "Request Refund": ["refund", "get my money back"],
    "Miss Payment": ["miss a payment", "late payment", "can't pay", "don't pay"],
    "Return Product": ["return the product", "return it", "send it back"],
    "Terminate Employment": ["quit", "resign", "fired", "leave the job"],
    "Claim Warranty": ["warranty claim", "claim the warranty", "it's broken", "defective"],
}
