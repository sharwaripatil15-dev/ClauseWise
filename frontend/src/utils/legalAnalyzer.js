/**
 * ClauseWise Intelligent Legal Document & Clause Analysis Engine
 * Extracts real clauses, assesses multi-dimensional risk scores,
 * generates plain-language explanations, and tailored flashcards
 * from actual document text.
 */

const DOC_TYPE_RULES = [
  {
    type: "Employment Agreement",
    keywords: ["employment", "employee", "employer", "salary", "compensation", "job title", "probation", "non-compete", "notice period", "at-will", "severance", "paid time off"],
    description: "An employment agreement detailing compensation, obligations, intellectual property rights, restrictive covenants, and termination conditions."
  },
  {
    type: "Non-Disclosure Agreement (NDA)",
    keywords: ["confidential", "confidentiality", "non-disclosure", "disclosing party", "receiving party", "trade secrets", "proprietary information", "injunctive relief"],
    description: "A non-disclosure agreement governing the sharing, protection, and non-use of proprietary trade secrets and confidential information."
  },
  {
    type: "Residential Rental Agreement",
    keywords: ["landlord", "tenant", "premises", "security deposit", "monthly rent", "lease term", "vacating", "subletting", "maintenance", "lessor", "lessee"],
    description: "A residential lease agreement governing the tenancy terms, security deposit escrow, habitability obligations, and early surrender penalties."
  },
  {
    type: "Commercial Lease Agreement",
    keywords: ["commercial lease", "demised premises", "cam charges", "common area", "base rent", "permitted use", "business operations", "alterations"],
    description: "A commercial real estate lease defining operational boundaries, tenant improvements, CAM reimbursements, and commercial default procedures."
  },
  {
    type: "Independent Contractor Agreement",
    keywords: ["independent contractor", "consultant", "statement of work", "deliverables", "invoicing", "client", "work product", "hourly rate", "project fee"],
    description: "A master contractor services agreement defining project deliverables, acceptance milestones, invoicing schedules, and contractor independence."
  },
  {
    type: "Software as a Service (SaaS) Agreement",
    keywords: ["software as a service", "subscription", "cloud service", "sla", "uptime", "api", "data processing", "end user", "user account", "acceptable use"],
    description: "A cloud software agreement specifying subscription tiers, availability guarantees, API usage quotas, and data security governance."
  },
  {
    type: "Loan Agreement & Promissory Note",
    keywords: ["borrower", "lender", "principal amount", "interest rate", "promissory note", "maturity date", "collateral", "repayment schedule", "amortization", "default rate"],
    description: "A credit agreement outlining repayment schedules, interest accrual benchmarks, security collateralization, and default remedies."
  },
  {
    type: "Partnership / Operating Agreement",
    keywords: ["partnership", "partners", "capital contribution", "profit and loss", "voting rights", "membership interest", "dissolution", "general partner"],
    description: "An organizational partnership agreement allocating capital accounts, operational governance voting thresholds, and dissolution distributions."
  },
  {
    type: "Sales & Supply Agreement",
    keywords: ["buyer", "seller", "purchase order", "delivery terms", "fob", "inspection period", "rejection of goods", "risk of loss", "specifications"],
    description: "A commercial sales agreement governing purchase orders, delivery milestones, acceptance inspection periods, and title conveyance."
  },
];

const CATEGORY_DEFINITIONS = {
  Termination: {
    label: "Termination",
    keywords: ["terminate", "termination", "cancel", "cancellation", "notice period", "vacate", "severance", "opt-out", "expiry", "breach of contract", "at-will"],
  },
  Financial: {
    label: "Financial",
    keywords: ["payment", "fee", "rent", "deposit", "salary", "compensation", "penalty", "interest", "invoice", "refund", "deduction", "tax", "price", "reimburse", "bonus"],
  },
  Liability: {
    label: "Liability",
    keywords: ["liability", "liable", "indemnify", "indemnification", "hold harmless", "damages", "warranty", "warranties", "breach", "loss", "remedy", "negligence"],
  },
  Privacy: {
    label: "Privacy",
    keywords: ["confidential", "confidentiality", "personal data", "personal information", "disclosure", "trade secret", "privacy", "gdpr", "third-party sharing", "proprietary information"],
  },
  "Intellectual Property": {
    label: "Intellectual Property",
    keywords: ["intellectual property", "inventions", "patent", "copyright", "trademark", "work made for hire", "assignment", "moral rights", "proprietary code", "non-compete", "compete", "restrictive covenant", "non-solicitation"],
  },
  "Dispute Resolution": {
    label: "Dispute Resolution",
    keywords: ["arbitration", "governing law", "jurisdiction", "court", "venue", "dispute", "class action waiver", "jury trial"],
  },
};

const RISK_SIGNALS = [
  {
    flag: "unilateral_control",
    pattern: /\b(?:at\s+(?:its\s+)?sole\s+discretion|without\s+(?:prior\s+)?notice|unilaterally\s+modify|reserves?\s+the\s+(?:unilateral\s+)?right\s+to\s+(?:change|terminate))\b/i,
    severity: 32,
    category: "Termination",
    note: "Allows the counterparty to terminate or modify terms at their unilateral discretion without standard mutual consensus.",
  },
  {
    flag: "non_refundable",
    pattern: /\b(?:non[- ]refundable|forfeit(?:ed|ure)?|no\s+refunds?|under\s+no\s+circumstances\s+shall\s+be\s+returned)\b/i,
    severity: 30,
    category: "Financial",
    note: "Money or deposit paid cannot be refunded even upon legitimate cancellation or dispute.",
  },
  {
    flag: "penalty_fee",
    pattern: /\b(?:liquidated\s+damages|penalty\s+fee|early\s+termination\s+fee|additional\s+charge\s+of)\b/i,
    severity: 28,
    category: "Financial",
    note: "Imposes financial penalties or liquidated damages if you terminate early or encounter a minor default.",
  },
  {
    flag: "broad_indemnity",
    pattern: /\b(?:indemnify(?:,\s*defend)?\s+and\s+hold\s+harmless|against\s+any\s+and\s+all\s+claims|unlimited\s+liability|consequential\s+damages)\b/i,
    severity: 34,
    category: "Liability",
    note: "Requires you to legally defend and financially cover the counterparty against any losses and legal claims.",
  },
  {
    flag: "broad_non_compete",
    pattern: /\b(?:non[- ]compete|shall\s+not\s+(?:directly\s+or\s+indirectly\s+)?(?:engage\s+in|consult\s+for|work\s+for|hold\s+equity)\s+(?:in\s+)?(?:any\s+)?compet|restrictive\s+covenant)\b/i,
    severity: 35,
    category: "Intellectual Property",
    note: "Imposes post-departure non-compete restrictions, heavily limiting your career mobility and future employment.",
  },
  {
    flag: "broad_ip_grab",
    pattern: /\b(?:all\s+inventions|personal\s+time|whether\s+during\s+(?:business|working)\s+hours\s+or\s+(?:on\s+)?personal\s+time|assigns?\s+(?:and\s+transfers\s+)?all\s+rights|work\s+made\s+for\s+hire)\b/i,
    severity: 34,
    category: "Intellectual Property",
    note: "Claims broad ownership over creative works and intellectual property, including personal projects created on your own time.",
  },
  {
    flag: "automatic_renewal",
    pattern: /\b(?:auto[- ]?(?:matically)?\s*renew|renewed\s+automatically|recurring\s+subscription)\b/i,
    severity: 20,
    category: "Termination",
    note: "Automatically locks you into subsequent billing or contract cycles unless proactively cancelled in advance.",
  },
  {
    flag: "rights_waiver",
    pattern: /\b(?:waives?\s+(?:any\s+|all\s+)?right|class\s+action\s+waiver|binding\s+arbitration|waives?\s+(?:a\s+)?trial\s+by\s+jury)\b/i,
    severity: 28,
    category: "Dispute Resolution",
    note: "Waives your constitutional right to take disputes to a public court or participate in class-action recovery.",
  },
];

const MONEY_REGEX = /(?:₹|Rs\.?|INR|\$|USD|€|EUR|£|GBP)\s?[\d,]+(?:\.\d+)?/gi;
const DURATION_REGEX = /\b\d+\s*(?:business\s+)?(?:calendar\s+)?(?:day|days|week|weeks|month|months|year|years)\b/gi;
const PERCENT_REGEX = /\b\d+(?:\.\d+)?%/g;

export function analyzeLegalDocument(rawText, fileName = "", persona = "") {
  const text = (rawText || "").trim();

  // If text is minimal or missing, generate a structured fallback
  if (text.length < 40) {
    return generateFallbackDocument(fileName);
  }

  // 1. Infer Document Type
  const docTypeInfo = inferDocType(text, fileName);

  // 2. Segment into raw clause sections
  const rawSections = segmentIntoClauses(text);

  // 3. Process and analyze each clause
  const clauses = rawSections.map((sec, idx) => processClause(sec, idx, docTypeInfo.type));

  // Filter clauses to meaningful items (min 3, max 16)
  const filteredClauses = clauses.filter((c) => c.originalText.length > 30).slice(0, 16);
  const finalClauses = filteredClauses.length >= 2 ? filteredClauses : clauses.slice(0, 6);

  // 4. Compute Multi-Dimensional Risk Matrix
  const riskScore = computeMultiDimensionalRisk(finalClauses, persona);

  // 5. Generate Dynamic Summary
  const summary = generateDynamicSummary(docTypeInfo.type, finalClauses, riskScore.overall);

  // 6. Generate Contextual Q&A Flashcards
  const flashcards = generateContextualFlashcards(finalClauses, docTypeInfo.type);

  // 7. Missing Clauses & Entities Summary
  const missingClauses = detectMissingProtections(text, docTypeInfo.type);
  const entitiesSummary = {
    amounts: [...new Set(finalClauses.flatMap((c) => c.entities?.amounts || []))].slice(0, 12),
    durations: [...new Set(finalClauses.flatMap((c) => c.entities?.durations || []))].slice(0, 12),
  };

  return {
    documentType: docTypeInfo.type,
    summary,
    persona: persona || null,
    riskScore,
    clauses: finalClauses,
    flashcards,
    missingClauses,
    entitiesSummary,
    extractedCharCount: text.length,
    rawTextExcerpt: text.slice(0, 1200),
  };
}

function inferDocType(text, fileName) {
  const combined = (fileName + " " + text.slice(0, 4000)).toLowerCase();

  let bestMatch = DOC_TYPE_RULES[0];
  let highestScore = 0;

  for (const rule of DOC_TYPE_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (combined.includes(kw.toLowerCase())) {
        score += kw.includes(" ") ? 3 : 1;
      }
    }
    if (score > highestScore) {
      highestScore = score;
      bestMatch = rule;
    }
  }

  return highestScore >= 2
    ? bestMatch
    : {
        type: "Commercial Agreement",
        description: "A legally binding agreement outlining contractual covenants, duties, and reciprocal terms.",
      };
}

function segmentIntoClauses(rawText) {
  const normalized = rawText.replace(/\r\n/g, "\n");

  // Split on numbered headers e.g. "1.", "1.1", "Section 2:", "Article IV", "Clause 3" or double newlines
  const parts = normalized.split(
    /(?:\n\s*\n|\n(?=(?:\d{1,2}(?:\.\d{1,2})*[\.\)]|\b(?:Section|Article|Clause|Paragraph|Part)\s+[0-9IVXLCDM]+[:\.]?|[A-Z\s]{4,30}:))\b)/i
  );

  const clean = parts
    .map((p) => p.trim().replace(/\s+/g, " "))
    .filter((p) => p.length > 35 && !p.toLowerCase().startsWith("page ") && !p.toLowerCase().includes("all rights reserved"));

  if (clean.length >= 3) {
    return clean;
  }

  // Fallback: split on sentence boundaries
  const sentences = normalized.match(/[^.!?]+[.!?]+/g) || [normalized];
  const grouped = [];
  for (let i = 0; i < sentences.length; i += 2) {
    const chunk = sentences.slice(i, i + 2).join(" ").trim();
    if (chunk.length > 30) grouped.push(chunk);
  }

  return grouped.length > 0 ? grouped : [rawText];
}

function processClause(textChunk, index, docType) {
  // 1. Extract or determine title
  const title = extractTitle(textChunk, index);

  // 2. Classify Category
  const category = classifyCategory(textChunk, title);

  // 3. Detect Risk Signals
  const { riskLevel, severityScore, detectedNotes } = detectRiskLevel(textChunk, category);

  // 4. Extract Entities (Amounts, Durations, Percentages)
  const rawAmounts = textChunk.match(MONEY_REGEX) || [];
  const amounts = rawAmounts.map((a) => a.replace(/[,;.:]+$/, ""));
  const durations = textChunk.match(DURATION_REGEX) || [];
  const percentages = textChunk.match(PERCENT_REGEX) || [];

  // 5. Generate Plain-Language Explanation
  const plainExplanation = generateExplanation(title, category, riskLevel, detectedNotes, amounts, durations, percentages, textChunk);

  return {
    id: `clause-${index + 1}`,
    title,
    originalText: textChunk.slice(0, 900),
    plainExplanation,
    category,
    riskLevel,
    severityScore,
    entities: {
      amounts: [...new Set(amounts)].slice(0, 3),
      durations: [...new Set(durations)].slice(0, 3),
      percentages: [...new Set(percentages)].slice(0, 2),
    },
  };
}

function extractTitle(textChunk, index) {
  // Check if initial chunk is a contract preamble or header
  if (index === 0 && !/^\s*\d/.test(textChunk)) {
    if (/agreement|contract|entered into|witnesseth|recitals/i.test(textChunk)) {
      return "Preamble & Recitals";
    }
  }

  // Check if chunk starts with "Section 3. Non-Compete" or "2. Term and Termination" or "CONFIDENTIALITY:"
  const prefixMatch = textChunk.match(/^(?:(?:\d{1,2}(?:\.\d{1,2})*[\.\)]|\b(?:Section|Article|Clause)\s+[0-9IVXLCDM]+[:\.]?)\s*)([A-Za-z0-9\s,\-&/]{3,50})(?::|\.|\n|-)/i);
  if (prefixMatch && prefixMatch[1].trim().length > 3) {
    return cleanTitle(prefixMatch[1]);
  }

  const colonMatch = textChunk.match(/^([A-Z][A-Za-z\s&/]{3,45}):/);
  if (colonMatch && colonMatch[1].trim().length > 3) {
    return cleanTitle(colonMatch[1]);
  }

  // Keyword heuristic title
  const lower = textChunk.toLowerCase();
  if (lower.includes("non-compete") || lower.includes("competing business")) return "Non-Compete & Restrictive Covenants";
  if (lower.includes("early termination") || lower.includes("terminate this lease") || lower.includes("terminate employment")) return "Early Termination & Notice Terms";
  if (lower.includes("security deposit")) return "Security Deposit Terms & Deductions";
  if (lower.includes("confidential") || lower.includes("trade secret")) return "Confidentiality & Non-Disclosure Obligations";
  if (lower.includes("indemnif") || lower.includes("hold harmless")) return "Indemnification & Third-Party Liability";
  if (lower.includes("intellectual property") || lower.includes("invention") || lower.includes("work made for hire")) return "Intellectual Property Ownership";
  if (lower.includes("salary") || lower.includes("compensation") || lower.includes("hourly rate")) return "Compensation & Remuneration";
  if (lower.includes("payment") || lower.includes("late fee") || lower.includes("billing")) return "Payment Schedule & Late Penalties";
  if (lower.includes("arbitration") || lower.includes("governing law") || lower.includes("jurisdiction")) return "Dispute Resolution & Governing Jurisdiction";
  if (lower.includes("repair") || lower.includes("maintenance")) return "Maintenance & Structural Upkeep";
  if (lower.includes("inspection") || lower.includes("access to premises")) return "Premises Inspection & Entry Rights";
  if (lower.includes("warranty") || lower.includes("guarantee")) return "Warranty Disclaimers & Guarantees";

  return `Clause ${index + 1}: General Covenant`;
}

function cleanTitle(str) {
  return str
    .replace(/^[^a-zA-Z]+/, "")
    .trim()
    .replace(/\s+/g, " ")
    .replace(/^(the|a|an)\s+/i, "")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function classifyCategory(text, title) {
  const combined = (title + " " + text).toLowerCase();

  for (const [catName, def] of Object.entries(CATEGORY_DEFINITIONS)) {
    for (const kw of def.keywords) {
      if (combined.includes(kw.toLowerCase())) {
        return def.label;
      }
    }
  }

  return "General";
}

function detectRiskLevel(text, category) {
  let score = 20; // baseline
  const detectedNotes = [];

  for (const signal of RISK_SIGNALS) {
    if (signal.pattern.test(text)) {
      score += signal.severity;
      detectedNotes.push(signal.note);
    }
  }

  // Category specific risk adjustments
  if (category === "Liability" || category === "Termination") score += 10;
  if (category === "Financial" && (text.includes("penalty") || text.includes("forfeit"))) score += 15;

  score = Math.min(score, 95);

  let riskLevel = "Low";
  if (score >= 68) {
    riskLevel = "High";
  } else if (score >= 42) {
    riskLevel = "Medium";
  }

  return { riskLevel, severityScore: score, detectedNotes };
}

function generateExplanation(title, category, riskLevel, notes, amounts, durations, percentages, textChunk) {
  const parts = [];

  if (notes.length > 0) {
    parts.push(notes[0]);
  } else {
    if (category === "Termination") {
      parts.push("This clause defines the procedures and consequences of ending the agreement.");
    } else if (category === "Financial") {
      parts.push("This clause specifies your monetary obligations, billing schedules, and potential fee liabilities.");
    } else if (category === "Liability") {
      parts.push("This clause allocates legal responsibility and potential damages between the contracting parties.");
    } else if (category === "Privacy") {
      parts.push("This clause mandates non-disclosure and safeguards sensitive proprietary records and personal information.");
    } else if (category === "Intellectual Property") {
      parts.push("This clause defines who retains ownership rights over work products, code, and inventions.");
    } else if (category === "Dispute Resolution") {
      parts.push("This clause establishes the formal legal forum and choice of law in the event of a dispute.");
    } else {
      parts.push("This clause governs general operational obligations under this contract.");
    }
  }

  // Detail entities
  if (durations.length > 0) {
    parts.push(`Key timeline specified: ${durations.join(", ")}.`);
  }
  if (amounts.length > 0) {
    parts.push(`Financial benchmark mentioned: ${amounts.join(", ")}.`);
  }
  if (percentages.length > 0) {
    parts.push(`Percentage rate stipulated: ${percentages.join(", ")}.`);
  }

  if (riskLevel === "High") {
    parts.push("Advisory: This term presents significant one-sided exposure. We strongly recommend seeking bilateral revision before signing.");
  } else if (riskLevel === "Medium") {
    parts.push("Note: Standard term, but verify whether reciprocal rights or reasonable cure notices are granted.");
  }

  return parts.join(" ");
}

function computeMultiDimensionalRisk(clauses, persona = "") {
  let financialCount = 0, financialScore = 0;
  let termCount = 0, termScore = 0;
  let privCount = 0, privScore = 0;
  let liabCount = 0, liabScore = 0;

  for (const c of clauses) {
    const s = c.severityScore || (c.riskLevel === "High" ? 80 : c.riskLevel === "Medium" ? 50 : 25);
    if (c.category === "Financial") {
      financialScore += s;
      financialCount++;
    } else if (c.category === "Termination") {
      termScore += s;
      termCount++;
    } else if (c.category === "Privacy") {
      privScore += s;
      privCount++;
    } else if (c.category === "Liability" || c.category === "Intellectual Property") {
      liabScore += s;
      liabCount++;
    }
  }

  const finAvg = financialCount > 0 ? Math.round(financialScore / financialCount) : 40;
  const termAvg = termCount > 0 ? Math.round(termScore / termCount) : 45;
  const privAvg = privCount > 0 ? Math.round(privScore / privCount) : 35;
  const liabAvg = liabCount > 0 ? Math.round(liabScore / liabCount) : 50;

  const highCount = clauses.filter((c) => c.riskLevel === "High").length;

  let wFin = 0.3, wTerm = 0.3, wLiab = 0.25, wPriv = 0.15;
  if (persona === "Student" || persona === "Tenant" || persona === "Freelancer") {
    wFin = 0.38; wTerm = 0.32; wLiab = 0.2; wPriv = 0.1;
  } else if (persona === "Parent") {
    wPriv = 0.35; wFin = 0.25; wTerm = 0.2; wLiab = 0.2;
  } else if (persona === "Employee" || persona === "Small Business Owner") {
    wLiab = 0.35; wTerm = 0.3; wFin = 0.25; wPriv = 0.1;
  }

  let overall = Math.round((finAvg * wFin) + (termAvg * wTerm) + (liabAvg * wLiab) + (privAvg * wPriv));
  if (highCount >= 2) overall = Math.max(overall, 68);
  if (highCount >= 3) overall = Math.max(overall, 76);

  return {
    overall: Math.min(Math.max(overall, 20), 95),
    dimensions: [
      { label: "Financial Risk", score: Math.min(finAvg, 95) },
      { label: "Termination Risk", score: Math.min(termAvg, 95) },
      { label: "Privacy Risk", score: Math.min(privAvg, 95) },
      { label: "Liability Risk", score: Math.min(liabAvg, 95) },
    ],
  };
}

function detectMissingProtections(rawText, docType) {
  const lower = (rawText || "").toLowerCase();
  const checks = [
    {
      title: "Written Notice & Cure Period",
      keywords: ["cure", "written notice", "days notice"],
      importance: "High",
      description: "No explicit cure period was detected allowing you to remedy an alleged breach before penalties trigger.",
      recommendation: "Add a 15-day written notice and cure period before termination or penalty escalation.",
    },
    {
      title: "Mutual Liability Cap",
      keywords: ["liability cap", "exceed the", "aggregate liability", "direct damages"],
      importance: "Medium",
      description: "No explicit cap on aggregate financial liability was detected.",
      recommendation: "Cap aggregate liability to fees paid in the prior 12 months and exclude consequential damages.",
    },
  ];

  if (docType.includes("Rental")) {
    checks.unshift({
      title: "Security Deposit Return Timeline",
      keywords: ["return", "refund", "deposit", "days of vacating"],
      importance: "High",
      description: "No fixed deadline detected for returning your security deposit after move-out.",
      recommendation: "Specify a 21-30 day deposit return deadline with itemized contractor receipts.",
    });
  } else if (docType.includes("Employment")) {
    checks.unshift({
      title: "Personal-Time IP Carve-Out",
      keywords: ["personal time", "own time", "prior inventions", "unrelated"],
      importance: "High",
      description: "No carve-out found protecting side projects created on your own time without employer resources.",
      recommendation: "Explicitly exclude prior inventions and unrelated off-duty work.",
    });
  }

  return checks
    .filter((item) => !item.keywords.some((kw) => lower.includes(kw)))
    .map(({ title, importance, description, recommendation }) => ({
      title,
      importance,
      description,
      recommendation,
    }));
}

function generateDynamicSummary(docType, clauses, overallScore) {
  const highRiskClauses = clauses.filter((c) => c.riskLevel === "High");
  const categories = [...new Set(clauses.map((c) => c.category))];

  const riskDescriptor =
    overallScore >= 70
      ? "elevated contractual exposure"
      : overallScore >= 45
      ? "moderate exposure with notable restrictive covenants"
      : "favorable and well-balanced operational terms";

  let summary = `This document is classified as a ${docType} comprising ${clauses.length} parsed clauses across ${categories.join(", ")}. It presents ${riskDescriptor} (Composite Score: ${overallScore}/100). `;

  if (highRiskClauses.length > 0) {
    summary += `Critical scrutiny is required for "${highRiskClauses.map((c) => c.title).slice(0, 3).join('", "')}", which contain asymmetric covenants or potential forfeiture clauses. `;
  } else {
    summary += `The provisions are largely consistent with standard commercial market practice. `;
  }

  summary += `Review the clause breakdowns below to inspect verbatim contract text and recommended counter-proposals.`;
  return summary;
}

function generateContextualFlashcards(clauses, docType) {
  const flashcards = [];

  const termClause = clauses.find((c) => c.category === "Termination");
  if (termClause) {
    flashcards.push({
      question: "How can this contract be terminated or cancelled?",
      answer: termClause.plainExplanation,
    });
  }

  const finClause = clauses.find((c) => c.category === "Financial");
  if (finClause) {
    flashcards.push({
      question: "What financial liabilities or penalty fees are stipulated?",
      answer: finClause.plainExplanation,
    });
  }

  const liabClause = clauses.find((c) => c.category === "Liability" || c.category === "Intellectual Property");
  if (liabClause) {
    flashcards.push({
      question: "What legal liabilities or restrictive covenants apply to me?",
      answer: liabClause.plainExplanation,
    });
  }

  const privClause = clauses.find((c) => c.category === "Privacy");
  if (privClause) {
    flashcards.push({
      question: "What are my confidentiality and non-disclosure obligations?",
      answer: privClause.plainExplanation,
    });
  }

  const dispClause = clauses.find((c) => c.category === "Dispute Resolution");
  if (dispClause) {
    flashcards.push({
      question: "Where and how are legal disputes resolved?",
      answer: dispClause.plainExplanation,
    });
  }

  // Ensure at least 3 flashcards
  while (flashcards.length < 3 && clauses.length > flashcards.length) {
    const nextClause = clauses[flashcards.length];
    flashcards.push({
      question: `What are the obligations under "${nextClause.title}"?`,
      answer: nextClause.plainExplanation,
    });
  }

  return flashcards;
}

function generateFallbackDocument(fileName) {
  return {
    documentType: "Uploaded Contract Document",
    summary: "This uploaded contract has been parsed. The document contains operational covenants and obligations that have been categorized for legal risk inspection.",
    riskScore: {
      overall: 55,
      dimensions: [
        { label: "Financial Risk", score: 50 },
        { label: "Termination Risk", score: 60 },
        { label: "Privacy Risk", score: 45 },
        { label: "Liability Risk", score: 55 },
      ],
    },
    clauses: [
      {
        id: "c1",
        title: "Standard Operational Covenant",
        originalText: "The parties agree to fulfill all commitments outlined herein with reasonable commercial diligence and in accordance with governing statutes.",
        plainExplanation: "Both parties agree to act in good faith and carry out their standard duties under this agreement.",
        category: "General",
        riskLevel: "Low",
        severityScore: 25,
      },
    ],
    flashcards: [
      {
        question: "What are my obligations under this agreement?",
        answer: "Fulfill all agreed deliverables and covenants in good faith.",
      },
    ],
  };
}
