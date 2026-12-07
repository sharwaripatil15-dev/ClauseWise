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

const { extractTextFromBuffer, analyzeText } = require("./nodeLegalParser");

const analyzeDocument = async (fileBuffer, fileType, fileName, documentId, persona) => {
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
  try {
    const rawText = await extractTextFromBuffer(fileBuffer, fileType);
    if (rawText && rawText.length > 30) {
      return { ...analyzeText(rawText, fileName), persona: persona || null };
    }
  } catch (parseErr) {
    console.warn("File buffer parsing error:", parseErr);
  }

  return MOCK_ANALYSIS_RESPONSE;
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
  const flashcards = clauses.slice(0, 4).map((c) => ({
    question: `What are my key obligations regarding ${c.title}?`,
    answer: c.plainExplanation,
  }));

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

  const clauses = documentContext?.clauses || MOCK_ANALYSIS_RESPONSE.clauses;
  const q = (question || "").toLowerCase();
  const best = clauses.find((c) =>
    q.split(/\s+/).some((w) => w.length > 3 && `${c.title} ${c.originalText} ${c.category}`.toLowerCase().includes(w))
  ) || clauses[0];

  return {
    answer: best
      ? `Based on "${best.title}": ${best.plainExplanation}`
      : "Based on this document, please review the flagged clauses in the Clauses tab for exact terms.",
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
  const clauses = documentContext?.clauses || MOCK_ANALYSIS_RESPONSE.clauses;

  let event = "Custom Contract Scenario";
  let severity = "Medium";
  let financialImpact = "Standard liability terms apply";
  let compoundRisk = false;
  let compoundDescription = "";
  let summaryVerdict = "Based on the agreement clauses, this scenario triggers specific obligations that require careful notice and compliance.";
  let recommendedActions = [
    "Review the relevant clauses carefully before taking action.",
    "Provide written communication to create a traceable paper trail.",
    "Seek mutual written consent if deviating from standard terms.",
  ];

  if (q.includes("early") || q.includes("leave") || q.includes("move out") || q.includes("break") || q.includes("vacate") || q.includes("quit")) {
    event = "Early Lease Termination / Vacating Early";
    severity = "High";
    financialImpact = "1 Month Penalty Rent + Forfeiture of Security Deposit if proper notice is withheld";
    compoundRisk = true;
    compoundDescription = "Early Termination Clause compounds with Security Deposit retention terms, escalating total financial exposure.";
    summaryVerdict = "Vacating before maturity triggers the Early Termination penalty clause unless a negotiated replacement or written waiver is agreed.";
    recommendedActions = [
      "Serve formal written notice at least 30 days prior to your intended move-out date.",
      "Request a joint pre-move inspection to agree in writing on property condition.",
      "Propose finding a qualified replacement tenant to negotiate waiver of the early termination penalty.",
    ];
  } else if (q.includes("deposit") || q.includes("damage") || q.includes("repair") || q.includes("paint") || q.includes("broken") || q.includes("fix")) {
    event = "Property Damage & Security Deposit Deduction";
    severity = "Medium";
    financialImpact = "Minor repairs capped per agreement; major structural repairs remain counterparty liability";
    compoundRisk = false;
    compoundDescription = "Maintenance obligations are divided between minor wear and major structural upkeep.";
    summaryVerdict = "Normal wear and tear cannot be deducted from your deposit; itemized receipts are required for any damage deductions.";
    recommendedActions = [
      "Document all damage with high-resolution timestamped photos before conducting repairs.",
      "Obtain original tax invoices for any repairs to prevent duplicate deductions.",
      "Track the statutory deposit return deadline after handover.",
    ];
  } else if (q.includes("late") || q.includes("delay") || q.includes("pay") || q.includes("due")) {
    event = "Delayed Payment & Rent Default";
    severity = "Medium";
    financialImpact = "Late fee interest accrual; default notice triggered after grace window";
    compoundRisk = true;
    compoundDescription = "Payment delay triggers Default Clause which can compound into expedited termination rights.";
    summaryVerdict = "Failing to pay on the designated due date gives the counterparty the right to issue a default cure notice.";
    recommendedActions = [
      "Notify the counterparty in writing in advance of the due date detailing the expected payment date.",
      "Pay partial amount if possible to demonstrate good faith and avert default declaration.",
    ];
  }

  const matchedClauses = clauses.filter((c) => {
    const text = (c.title + " " + c.plainExplanation + " " + c.category).toLowerCase();
    if (event.includes("Early") && (text.includes("termination") || text.includes("deposit"))) return true;
    if (event.includes("Damage") && (text.includes("maintenance") || text.includes("deposit") || text.includes("repair"))) return true;
    if (event.includes("Delayed") && (text.includes("payment") || text.includes("termination"))) return true;
    return false;
  });

  return {
    event,
    severity,
    financialImpact,
    compoundRisk,
    compoundDescription,
    summaryVerdict,
    recommendedActions,
    triggeredClauses: matchedClauses.length > 0 ? matchedClauses : clauses.slice(0, 2),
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