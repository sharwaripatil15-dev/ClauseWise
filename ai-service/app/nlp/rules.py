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
    "Student": {"Financial Risk": 1.4, "Consumer Flexibility": 1.3, "Transparency": 1.2},
    "Tenant": {"Financial Risk": 1.3, "Legal Restriction": 1.3, "Time Commitment": 1.1},
    "Employee": {"Legal Restriction": 1.3, "Time Commitment": 1.2, "Financial Risk": 1.1},
    "Parent": {"Privacy Risk": 1.5, "Security Risk": 1.3},
    "Investor": {"Consumer Flexibility": 1.4, "Transparency": 1.3, "Legal Restriction": 1.2},
    "Freelancer": {"Financial Risk": 1.3, "Legal Restriction": 1.2, "Consumer Flexibility": 1.2},
    "Small Business Owner": {"Legal Restriction": 1.3, "Financial Risk": 1.2},
    "Senior Citizen": {"Transparency": 1.4, "Privacy Risk": 1.2, "Financial Risk": 1.2},
}

# Event -> which clause categories it activates (TRIGGERS edge), for scenario simulation
EVENT_CATEGORY_MAP = {
    "Cancel Subscription": ["Subscription Renewal", "Cancellation", "Refund", "Termination"],
    "Request Refund": ["Refund", "Payment Terms"],
    "Miss Payment": ["Payment Terms", "Termination", "Liability"],
    "Return Product": ["Warranty", "Refund"],
    "Terminate Early": ["Termination", "Cancellation", "Payment Terms", "Liability"],
    "Claim Warranty": ["Warranty", "Liability"],
    "Dispute / Breach": ["Liability", "Arbitration", "Termination"],
}

EVENT_KEYWORDS = {
    "Cancel Subscription": ["cancel", "unsubscribe", "stop the subscription", "opt out"],
    "Request Refund": ["refund", "get my money back", "deposit back", "return deposit"],
    "Miss Payment": ["miss a payment", "late payment", "can't pay", "don't pay", "delayed", "rent 7 days late"],
    "Return Product": ["return the product", "return it", "send it back"],
    "Terminate Early": ["quit", "resign", "fired", "leave the job", "move out", "break lease", "early", "vacate"],
    "Claim Warranty": ["warranty claim", "claim the warranty", "it's broken", "defective", "repair", "pipe", "damage"],
    "Dispute / Breach": ["sue", "lawsuit", "breach", "court", "arbitration", "dispute"],
}

# Expected protective provisions by document type for Missing Clause / Gap Detection
EXPECTED_PROTECTIONS = {
    "Rental Agreement": [
        {
            "title": "Security Deposit Return Timeline",
            "keywords": ["return", "refund", "deposit", "days of vacating"],
            "importance": "High",
            "description": "No explicit deadline was detected for returning the security deposit after move-out.",
            "recommendation": "Add a fixed refund window (e.g., within 21-30 days of handover) with itemized receipts for any deductions.",
        },
        {
            "title": "Landlord Entry Notice Requirement",
            "keywords": ["prior notice", "hours notice", "entry", "inspect"],
            "importance": "Medium",
            "description": "No clear advance notice requirement was found for landlord property inspections.",
            "recommendation": "Require at least 24-48 hours written notice before non-emergency entry.",
        },
        {
            "title": "Cure Period Before Eviction / Default",
            "keywords": ["cure", "grace period", "written notice of default"],
            "importance": "High",
            "description": "No grace or cure period was found before late payment or minor breach triggers termination.",
            "recommendation": "Include a 7-15 day written notice and cure period before eviction or penalty escalation.",
        },
    ],
    "Employment Contract": [
        {
            "title": "Personal-Time IP Carve-Out",
            "keywords": ["personal time", "own time", "prior inventions", "unrelated"],
            "importance": "High",
            "description": "No explicit carve-out protecting side projects created off-duty without company resources.",
            "recommendation": "Exclude pre-existing inventions and off-duty work unrelated to company business.",
        },
        {
            "title": "Mutual Termination Notice / Severance",
            "keywords": ["severance", "notice period", "written notice"],
            "importance": "Medium",
            "description": "No clear reciprocal notice period or severance protection upon termination without cause.",
            "recommendation": "Ensure notice obligations are mutual and define severance on termination without cause.",
        },
    ],
    "Privacy Policy": [
        {
            "title": "Data Deletion & Retention Limit",
            "keywords": ["delete", "deletion", "retention", "erasure", "right to be forgotten"],
            "importance": "High",
            "description": "No clear commitment on how long personal data is kept or how users can request deletion.",
            "recommendation": "Verify explicit retention windows and a self-serve or email mechanism to delete your data.",
        },
        {
            "title": "Breach Notification Commitment",
            "keywords": ["data breach", "security incident", "notify you"],
            "importance": "Medium",
            "description": "No timeline specified for notifying users in the event of a security breach.",
            "recommendation": "Look for a commitment to notify affected users promptly (e.g., within 72 hours) after a breach.",
        },
    ],
    "Terms & Conditions": [
        {
            "title": "Advance Notice of Material Changes",
            "keywords": ["advance notice", "30 days", "notify users", "email notice"],
            "importance": "Medium",
            "description": "No clear advance notice window before unilateral terms updates take effect.",
            "recommendation": "Ensure at least 15-30 days advance notice before material changes apply.",
        },
        {
            "title": "Liability Cap / Refund Remedy",
            "keywords": ["pro-rata", "refund", "aggregate liability"],
            "importance": "Medium",
            "description": "No clear pro-rata refund or balanced remedy if service is terminated without cause.",
            "recommendation": "Request pro-rata refund for prepaid unused periods upon provider-initiated termination.",
        },
    ],
    "Loan Agreement": [
        {
            "title": "Prepayment / Foreclosure Without Penalty",
            "keywords": ["prepayment", "prepay", "early repayment"],
            "importance": "High",
            "description": "No explicit right to prepay principal early without hidden foreclosure fees.",
            "recommendation": "Confirm whether early repayment is allowed without penalty.",
        },
        {
            "title": "Default Grace Period",
            "keywords": ["grace period", "cure", "written notice"],
            "importance": "High",
            "description": "No explicit grace period before late payment triggers default interest acceleration.",
            "recommendation": "Add a written notice and 10-15 day cure window before acceleration.",
        },
    ],
}

DEFAULT_EXPECTED_PROTECTIONS = [
    {
        "title": "Written Notice & Cure Period",
        "keywords": ["cure", "written notice", "days notice"],
        "importance": "High",
        "description": "No clear cure period was detected allowing you to fix an alleged breach before penalties apply.",
        "recommendation": "Add a 15-day written notice and cure period prior to termination or penalty fees.",
    },
    {
        "title": "Mutual Liability Cap",
        "keywords": ["liability cap", "exceed the", "aggregate liability", "direct damages"],
        "importance": "Medium",
        "description": "No explicit cap on aggregate financial liability was detected.",
        "recommendation": "Cap liability to fees paid in the preceding 12 months and exclude indirect damages.",
    },
]
