const axios = require("axios");
// Set via env so mock mode can be toggled without a code change.
// Falls back to real AI service calls unless explicitly enabled.
const USE_MOCK = process.env.USE_MOCK_AI === "true";
const AI_SERVICE_URL = process.env.AI_SERVICE_URL;
const MOCK_ANALYSIS_RESPONSE = {
  summary:
    "This is a residential rental agreement between a landlord and tenant for a 11-month lease term. It covers rent payment terms, security deposit conditions, maintenance responsibilities, and termination clauses.",
  documentType: "Rental Agreement",
  riskScore: {
    overall: 62,
    dimensions: [
      { label: "Financial Risk", score: 70 },
      { label: "Termination Risk", score: 55 },
      { label: "Privacy Risk", score: 40 },
      { label: "Liability Risk", score: 65 },
    ],
  },
  clauses: [
    {
      title: "Security Deposit",
      originalText:
        "The tenant shall pay a refundable security deposit equal to two months rent, to be returned within 30 days of vacating, subject to deductions for damages.",
      plainExplanation:
        "You need to pay 2 months' rent upfront as a deposit. You'll get it back within 30 days after moving out, minus any costs for damage.",
      category: "Financial",
      riskLevel: "Medium",
    },
    {
      title: "Early Termination",
      originalText:
        "In the event of early termination by the tenant, a penalty equivalent to one month's rent shall be payable to the landlord.",
      plainExplanation:
        "If you want to leave before the lease ends, you'll have to pay an extra month's rent as a penalty.",
      category: "Termination",
      riskLevel: "High",
    },
    {
      title: "Maintenance Responsibility",
      originalText:
        "Minor repairs up to INR 1000 shall be the responsibility of the tenant. Major structural repairs are the responsibility of the landlord.",
      plainExplanation:
        "Small repairs (under Rs 1000) are on you. Big structural issues are the landlord's problem to fix.",
      category: "Liability",
      riskLevel: "Low",
    },
  ],
};

const MOCK_FLASHCARDS_RESPONSE = {
  flashcards: [
    {
      question: "How much security deposit do I need to pay?",
      answer: "Two months' rent, refundable within 30 days of vacating minus damages.",
    },
    {
      question: "What happens if I leave before the lease ends?",
      answer: "You'll owe a penalty equal to one month's rent.",
    },
    {
      question: "Who pays for repairs?",
      answer: "You cover minor repairs under Rs 1000; the landlord covers major structural repairs.",
    },
  ],
};

const { extractTextFromBuffer, analyzeText, looksLikeRawPdfSyntax } = require("./nodeLegalParser");

const analyzeDocument = async (fileBuffer, fileType, fileName, documentId, persona, clientExtractedText = "") => {
  // If real AI service is configured and mock is not explicitly forced, attempt it
  if (!USE_MOCK && AI_SERVICE_URL) {
    try {
      const form = new FormData();
      form.append("file", new Blob([fileBuffer]), fileName);
      form.append("fileType", fileType);
      form.append("fileName", fileName);
      form.append("documentId", documentId);
      if (persona) form.append("persona", persona);

      const response = await axios.post(`${AI_SERVICE_URL}/analyze`, form, { timeout: 45000 });
      if (response.data && response.data.clauses?.length) {
        return response.data;
      }
    } catch (err) {
      console.warn("External AI service call failed, analyzing file buffer with built-in parser:", err.message);
    }
  }

  // Extract text from the actual fileBuffer and perform legal analysis
  let rawText = "";
  try {
    rawText = await extractTextFromBuffer(fileBuffer, fileType);
  } catch (parseErr) {
    console.warn("File buffer parsing error:", parseErr);
  }

  // Fallback to client-side extracted text only when buffer extraction yielded nothing and text is clean
  if ((!rawText || rawText.trim().length <= 30) && typeof clientExtractedText === "string") {
    const candidate = clientExtractedText.trim();
    if (candidate.length > 30 && !looksLikeRawPdfSyntax(candidate)) {
      rawText = candidate;
    }
  }

  if (rawText && rawText.trim().length > 30 && !looksLikeRawPdfSyntax(rawText)) {
    return { ...analyzeText(rawText, fileName), persona: persona || null };
  }

  const extractionError = new Error(
    "Could not extract readable text from this file. If it is a scanned PDF or image, please enable the AI OCR service or paste the contract text directly."
  );
  extractionError.statusCode = 422;
  throw extractionError;
};

const CATEGORY_FLASHCARD_QUESTION = {
  Termination: (title) => `How can this agreement be terminated or exited (${title})?`,
  Financial: (title) => `What payments, deposits, or fees apply under "${title}"?`,
  Liability: (title) => `Who bears liability or indemnification under "${title}"?`,
  Privacy: (title) => `What confidentiality or data restrictions apply under "${title}"?`,
  "Intellectual Property": (title) => `Who owns work product or what restrictions apply under "${title}"?`,
  "Dispute Resolution": (title) => `How and where are disputes resolved under "${title}"?`,
};

const generateFlashcards = async (analysisResult) => {
  if (!USE_MOCK && AI_SERVICE_URL) {
    try {
      const response = await axios.post(`${AI_SERVICE_URL}/flashcards`, analysisResult, { timeout: 10000 });
      if (response.data?.flashcards?.length) {
        return response.data;
      }
    } catch (err) {
      console.warn("External flashcard generation failed, building from clauses:", err.message);
    }
  }

  const clauses = analysisResult?.clauses || [];
  const riskRank = { High: 3, Medium: 2, Low: 1 };
  const ranked = [...clauses].sort((a, b) => (riskRank[b.riskLevel] || 0) - (riskRank[a.riskLevel] || 0));

  const seenAnswers = new Set();
  const seenTitles = new Set();
  const flashcards = [];

  for (const c of ranked) {
    const answer = (c.plainExplanation || "").trim();
    const title = (c.title || "this clause").trim();
    if (!answer || seenAnswers.has(answer.toLowerCase()) || seenTitles.has(title.toLowerCase())) {
      continue;
    }
    seenAnswers.add(answer.toLowerCase());
    seenTitles.add(title.toLowerCase());

    const questionFn = CATEGORY_FLASHCARD_QUESTION[c.category];
    const question = questionFn ? questionFn(title) : `What obligations apply under "${title}"?`;

    flashcards.push({ question, answer });
    if (flashcards.length >= 6) break;
  }

  return { flashcards: flashcards.length > 0 ? flashcards : MOCK_FLASHCARDS_RESPONSE.flashcards };
};

const askQuestion = async (documentContext, question, persona, history = []) => {
  if (!USE_MOCK && AI_SERVICE_URL) {
    try {
      const response = await axios.post(
        `${AI_SERVICE_URL}/chat`,
        { documentContext, question, persona, history },
        { timeout: 15000 }
      );
      if (response.data?.answer) {
        return response.data;
      }
    } catch (err) {
      console.warn("External chat call failed, falling back to local clause search:", err.message);
    }
  }

  const clauses = documentContext?.clauses || [];
  const q = (question || "").toLowerCase();
  const tokens = q.split(/\s+/).filter((w) => w.length > 3);
  let best = clauses[0];
  let bestScore = -1;
  for (const c of clauses) {
    const haystack = `${c.title || ""} ${c.originalText || ""} ${c.category || ""}`.toLowerCase();
    const score = tokens.reduce((acc, w) => acc + (haystack.includes(w) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }

  return {
    answer: best
      ? `Based on "${best.title}": ${best.plainExplanation}\n\nRelevant clause text: "${(best.originalText || "").slice(0, 350)}${(best.originalText || "").length > 350 ? "..." : ""}"`
      : "No clauses were found for this document. Please review the uploaded document text.",
  };
};

const simulateScenario = async (documentContext, scenarioQuery, documentId, persona) => {
  if (!USE_MOCK && AI_SERVICE_URL) {
    try {
      const response = await axios.post(
        `${AI_SERVICE_URL}/scenario`,
        { documentContext, eventQuery: scenarioQuery, documentId, persona },
        { timeout: 15000 }
      );
      if (response.data?.event) {
        return response.data;
      }
    } catch (err) {
      console.warn("External scenario call failed, falling back to built-in simulator:", err.message);
    }
  }

  const q = (scenarioQuery || "").toLowerCase();
  const docType = documentContext?.documentType || "Agreement";
  const docTypeLower = docType.toLowerCase();
  const isRental = docTypeLower.includes("rental") || (docTypeLower.includes("lease") && !docTypeLower.includes("commercial"));
  const clauses = documentContext?.clauses || [];

  const queryTokens = q.split(/\W+/).filter((w) => w.length > 2);
  const scored = clauses.map((c) => {
    const haystack = `${c.title || ""} ${c.originalText || ""} ${c.plainExplanation || ""} ${c.category || ""}`.toLowerCase();
    let score = queryTokens.reduce((acc, tok) => acc + (haystack.includes(tok) ? 2 : 0), 0);

    if (/(early|leave|move|break|vacate|quit|resign|terminat|cancel|exit)/.test(q) && (c.category === "Termination" || /terminat|notice|cancel|exit/.test(haystack))) score += 5;
    if (/(pay|late|delay|fee|deposit|refund|invoice|rent|installment|prepay)/.test(q) && (c.category === "Financial" || /payment|fee|deposit|refund|interest|invoice|rent/.test(haystack))) score += 5;
    if (/(damage|repair|pipe|breach|liab|indemn|outage|defective|claim|sue)/.test(q) && (c.category === "Liability" || /liab|indemn|damag|repair|warranty/.test(haystack))) score += 5;
    if (/(confidential|secret|disclos|subpoena|privacy|data)/.test(q) && (c.category === "Privacy" || /confidential|disclos|privacy|data|secret/.test(haystack))) score += 5;
    if (/(compet|ip|invention|side project|work product|ownership)/.test(q) && (c.category === "Intellectual Property" || /intellectual|invention|compete|assignment|work product/.test(haystack))) score += 5;
    if (/(dispute|arbitrat|court|deadlock|jurisdiction|law)/.test(q) && (c.category === "Dispute Resolution" || /arbitrat|jurisdiction|governing law|dispute/.test(haystack))) score += 5;

    return { clause: c, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matched = scored.filter((s) => s.score > 0).map((s) => s.clause);
  const triggeredClauses = matched.length > 0 ? matched.slice(0, 3) : clauses.slice(0, 2);
  const lead = triggeredClauses[0];

  const isExit = /(early|leave|move out|break|vacate|quit|resign|terminat|cancel|exit)/.test(q);
  const isFinancial = /(deposit|refund|late|delay|pay|fee|invoice|rent|installment|prepay)/.test(q);
  const isLiability = /(damage|repair|pipe|breach|liab|indemn|outage|defective|claim|sue)/.test(q);
  const isConfidentialOrIp = /(confidential|secret|disclos|subpoena|privacy|data|compet|ip|invention|side project|work product)/.test(q);
  const isDispute = /(dispute|arbitrat|court|deadlock|jurisdiction)/.test(q);

  let event = `Contract Scenario: ${lead?.title || docType}`;
  let severity = triggeredClauses.some((c) => c.riskLevel === "High") ? "High" : lead?.riskLevel || "Medium";
  let financialImpact = `Governed by ${lead ? `"${lead.title}"` : docType} obligations and remedies`;
  let compoundRisk = triggeredClauses.filter((c) => c.riskLevel === "High").length >= 2;
  let compoundDescription = compoundRisk
    ? `Multiple high-risk clauses (${triggeredClauses.map((c) => c.title).join(" + ")}) interact in this scenario, amplifying exposure.`
    : "";
  let summaryVerdict = lead
    ? `Under "${lead.title}" in this ${docType}: ${lead.plainExplanation}`
    : `Based on this ${docType}, evaluate notice requirements and mutual remedies before acting.`;
  let recommendedActions = [
    `Inspect the exact wording of "${lead?.title || "the relevant clause"}" before taking action.`,
    "Send any notice or cure request in writing to preserve an auditable paper trail.",
    "Request a written mutual amendment if standard terms create disproportionate risk.",
  ];

  if (isExit) {
    event = isRental ? "Early Lease Termination / Vacating Early" : `Early Termination / Exit (${docType})`;
    financialImpact = isRental
      ? "Potential early termination fee or deposit deduction depending on notice compliance"
      : "Notice window obligations, potential kill/cancellation fees, or post-exit restrictions";
    if (lead) {
      summaryVerdict = `Exiting this ${docType} early triggers "${lead.title}": ${lead.plainExplanation}`;
    }
    recommendedActions = [
      "Check the exact advance written notice window required in the termination clause.",
      "Confirm whether any early exit fee, forfeiture, or post-termination restriction applies.",
      "Request a written mutual release or transition agreement upon exit.",
    ];
  } else if (isFinancial) {
    event = isRental ? "Payment Delay or Security Deposit Dispute" : `Payment, Fee & Cure Scenario (${docType})`;
    financialImpact = "Potential late fee accrual, interest, withholding, or default cure notice";
    if (lead) {
      summaryVerdict = `Regarding payments or fees under "${lead.title}": ${lead.plainExplanation}`;
    }
    recommendedActions = [
      "Verify the payment deadline, grace/cure window, and itemized documentation rules in the clause.",
      "Notify the counterparty in writing before the due date if a delay is anticipated.",
      "Retain written receipts and settlement records for any contested deductions or fees.",
    ];
  } else if (isLiability) {
    event = isRental ? "Property Damage & Repair Responsibility" : `Liability, Damage & Indemnification (${docType})`;
    financialImpact = "Compensatory damages, defense costs, or repair allocation subject to liability caps";
    if (lead) {
      summaryVerdict = `Under "${lead.title}" in this ${docType}: ${lead.plainExplanation}`;
    }
    recommendedActions = [
      "Document the incident or defect immediately with timestamped records before remediation.",
      "Check whether an aggregate liability cap or exclusion of indirect damages applies.",
      "Provide prompt written notice per the contract's claim and cure procedure.",
    ];
  } else if (isConfidentialOrIp) {
    event = `Confidentiality, IP & Restrictive Covenants (${docType})`;
    financialImpact = "Potential injunctive relief, IP assignment claims, or breach damages";
    if (lead) {
      summaryVerdict = `Under "${lead.title}": ${lead.plainExplanation}`;
    }
    recommendedActions = [
      "Check stated carve-outs (prior inventions, public-domain info, or legally compelled disclosure).",
      "Document independent/pre-existing work and keep strict separation of resources.",
      "Confirm survival duration and geographic/scope limits of any restrictive covenant.",
    ];
  } else if (isDispute) {
    event = `Dispute Resolution & Governing Law (${docType})`;
    financialImpact = "Arbitration filing costs, venue travel, and fee-shifting exposure";
    if (lead) {
      summaryVerdict = `Disputes under "${lead.title}" follow this provision: ${lead.plainExplanation}`;
    }
    recommendedActions = [
      "Check whether mandatory binding arbitration or a class-action waiver applies.",
      "Verify the required pre-suit notice, mediation step, and governing venue.",
    ];
  }

  return {
    event,
    severity,
    financialImpact,
    compoundRisk,
    compoundDescription,
    summaryVerdict,
    recommendedActions,
    triggeredClauses,
  };
};

const generateCounterOffer = async (clause, tone = "collaborative", documentContext = {}) => {
  if (!USE_MOCK && AI_SERVICE_URL) {
    try {
      const response = await axios.post(
        `${AI_SERVICE_URL}/counter-offer`,
        { clause, tone, documentContext },
        { timeout: 15000 }
      );
      if (response.data?.counterClause) {
        return response.data;
      }
    } catch (err) {
      console.warn("External counter-offer call failed, using built-in drafter:", err.message);
    }
  }

  const title = (clause?.title || "").toLowerCase();
  const isFirm = tone === "firm";

  let flaw = "This term places disproportionate financial or legal burden entirely on one party without bilateral protections.";
  let counterClause = "Both parties agree to exercise reasonable diligence and provide mutual written notice of at least thirty (30) days prior to enforcing any default, penalty, or deduction.";
  let legalRationale = "Standard contract equity principles require reasonable opportunity to cure and bilateral reciprocity.";

  if (title.includes("termination") || title.includes("early")) {
    flaw = "Charging a flat penalty without notice offset or replacement provisions is commercially one-sided.";
    counterClause = "Either party may terminate upon thirty (30) days written notice. Provided reasonable assistance in transition is offered, punitive early termination penalties shall be waived or pro-rated.";
    legalRationale = "Most contract frameworks favor mitigation of damages and reciprocal notice.";
  } else if (title.includes("deposit") || title.includes("security")) {
    flaw = "Vague deduction terms without mandatory itemized invoices create high risk of improper withholding.";
    counterClause = "The security deposit shall be held in trust and refunded in full within twenty-one (21) days of surrender of possession. Any deductions for non-ordinary wear must be accompanied by itemized contractor receipts.";
    legalRationale = "Statutory deposit rules require itemized receipts and exclude normal wear and tear.";
  } else if (title.includes("maintenance") || title.includes("repair")) {
    flaw = "A low expenditure cap leaves one party liable for recurring defects originating from aging structural fixtures.";
    counterClause = "All mechanical, plumbing, electrical, and structural upkeep arising from ordinary wear and aging shall remain the sole financial obligation of the property owner, to be addressed within seven (7) business days of notice.";
    legalRationale = "Implied warranty of habitability holds property owners responsible for maintaining essential amenities.";
  }

  const emailSubject = isFirm
    ? `Proposed Clarification to ${clause?.title || "Contract Terms"}`
    : `Quick note regarding ${clause?.title || "the agreement"} — proposed slight adjustment`;

  const emailBody = isFirm
    ? `Dear Team,\n\nI have reviewed the agreement and would like to propose a standard revision to the "${clause?.title || "Terms"}" section prior to execution.\n\nCurrently, the clause specifies:\n"${clause?.originalText || clause?.plainExplanation || "Original text"}"\n\nTo ensure balanced risk allocation and standard market alignment, I propose the following revised wording:\n"${counterClause}"\n\n${legalRationale}\n\nPlease confirm if this language can be updated in the final execution copy.\n\nBest regards,`
    : `Hi there,\n\nThanks so much for sending over the agreement! Everything looks great overall. I just had one quick question/suggestion regarding the "${clause?.title || "Terms"}" clause.\n\nCurrently it mentions:\n"${clause?.originalText || clause?.plainExplanation || "Original text"}"\n\nWould you be open to adjusting this slightly to:\n"${counterClause}"\n\nThis would give both of us clarity and peace of mind while keeping things fair for everyone. Let me know if that works for you!\n\nThanks again,`;

  return {
    flaw,
    counterClause,
    legalRationale,
    emailDraft: {
      subject: emailSubject,
      body: emailBody,
      tone: isFirm ? "Firm & Legal Standard" : "Diplomatic & Collaborative",
    },
  };
};

const rescoreDocument = async (documentId, clauses, mitigatedIndices = [], persona) => {
  if (!USE_MOCK && AI_SERVICE_URL) {
    try {
      const response = await axios.post(
        `${AI_SERVICE_URL}/rescore`,
        { documentId, clauses, mitigatedIndices, persona },
        { timeout: 10000 }
      );
      if (response.data?.riskScore) {
        return response.data;
      }
    } catch (err) {
      console.warn("External rescore failed, computing in-memory rescore:", err.message);
    }
  }

  const mitigated = new Set(mitigatedIndices);
  const adjusted = clauses.map((c, idx) =>
    mitigated.has(idx) ? { ...c, riskLevel: "Low", severityScore: 20 } : c
  );
  const highCount = adjusted.filter((c) => c.riskLevel === "High").length;
  const medCount = adjusted.filter((c) => c.riskLevel === "Medium").length;
  const overall = Math.min(Math.max(22 + highCount * 16 + medCount * 7, 20), 92);

  return {
    riskScore: {
      overall,
      dimensions: [
        { label: "Financial Risk", score: Math.min(overall + 4, 95) },
        { label: "Termination Risk", score: Math.max(overall - 4, 20) },
        { label: "Privacy Risk", score: Math.max(overall - 12, 20) },
        { label: "Liability Risk", score: Math.min(overall + 6, 95) },
      ],
    },
    compoundRisks: [],
  };
};

const deleteDocumentGraph = async (documentId) => {
  if (USE_MOCK || !AI_SERVICE_URL) return;
  try {
    await axios.delete(`${AI_SERVICE_URL}/graph/${documentId}`, { timeout: 5000 });
  } catch (err) {
    console.warn("Neo4j graph cleanup skipped:", err.message);
  }
};

const getAiHealth = async () => {
  if (USE_MOCK || !AI_SERVICE_URL) {
    return {
      mode: USE_MOCK ? "Mock AI" : "Built-in Node Parser",
      aiServiceReachable: false,
      neo4jConfigured: false,
      llmProvider: "stub",
    };
  }
  try {
    const res = await axios.get(`${AI_SERVICE_URL}/health`, { timeout: 3000 });
    return {
      mode: "Python AI Service",
      aiServiceReachable: true,
      neo4jConfigured: !!res.data?.neo4jConfigured,
      llmProvider: res.data?.llmProvider || "stub",
    };
  } catch {
    return {
      mode: "Built-in Node Parser (AI Service Offline)",
      aiServiceReachable: false,
      neo4jConfigured: false,
      llmProvider: "stub",
    };
  }
};

module.exports = {
  analyzeDocument,
  generateFlashcards,
  askQuestion,
  simulateScenario,
  generateCounterOffer,
  rescoreDocument,
  deleteDocumentGraph,
  getAiHealth,
};