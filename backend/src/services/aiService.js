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

      const response = await axios.post(`${AI_SERVICE_URL}/analyze`, form, { timeout: 8000 });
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
      return analyzeText(rawText, fileName);
    }
  } catch (parseErr) {
    console.warn("File buffer parsing error:", parseErr);
  }

  return MOCK_ANALYSIS_RESPONSE;
};

const generateFlashcards = async (analysisResult) => {
  if (!USE_MOCK && AI_SERVICE_URL) {
    try {
      const response = await axios.post(`${AI_SERVICE_URL}/flashcards`, { analysisResult }, { timeout: 5000 });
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

const askQuestion = async (documentContext, question) => {
  if (USE_MOCK) {
    return {
      answer:
        "Based on this document, early termination requires a penalty of one month's rent. This is a fairly standard clause, but worth negotiating if you expect to move before the lease ends.",
    };
  }

  const response = await axios.post(`${AI_SERVICE_URL}/chat`, {
    documentContext,
    question,
  });
  return response.data;
};

const simulateScenario = async (documentContext, scenarioQuery, documentId) => {
  if (USE_MOCK) {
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
      financialImpact = "1 Month Penalty Rent + Forfeiture of 2 Months Security Deposit if proper notice is withheld";
      compoundRisk = true;
      compoundDescription = "Early Termination Clause compounds with Security Deposit retention terms, escalating total financial exposure to 3 months worth of rent.";
      summaryVerdict = "Vacating before lease maturity triggers the Early Termination penalty clause. The landlord is contractually permitted to deduct a penalty equivalent to 1 month's rent unless a negotiated replacement tenant is provided.";
      recommendedActions = [
        "Serve formal written notice at least 30 days prior to your intended move-out date.",
        "Request a joint pre-move inspection to agree in writing on property condition.",
        "Propose finding a qualified replacement tenant to negotiate waiver of the early termination penalty.",
      ];
    } else if (q.includes("deposit") || q.includes("damage") || q.includes("repair") || q.includes("paint") || q.includes("broken") || q.includes("fix")) {
      event = "Property Damage & Security Deposit Deduction";
      severity = "Medium";
      financialImpact = "Minor repairs capped under INR 1,000; major structural repairs are 100% landlord liability";
      compoundRisk = false;
      compoundDescription = "Maintenance obligations are clearly divided between tenant (minor) and landlord (structural).";
      summaryVerdict = "Under the Maintenance Responsibility clause, minor tenant repairs are capped at INR 1,000. Major structural fixtures, plumbing mains, and electrical wiring remain the landlord's financial responsibility. The landlord cannot withhold your full deposit for normal wear and tear.";
      recommendedActions = [
        "Document all damage with high-resolution timestamped photos before conducting repairs.",
        "Obtain original tax invoices for any repairs under INR 1,000 to prevent duplicate deductions.",
        "Remind landlord that the security deposit must be returned within 30 days of vacating.",
      ];
    } else if (q.includes("late") || q.includes("delay") || q.includes("pay") || q.includes("due")) {
      event = "Delayed Payment & Rent Default";
      severity = "Medium";
      financialImpact = "Late fee interest accrual; default notice triggered after 15 days";
      compoundRisk = true;
      compoundDescription = "Payment delay triggers Default Clause which can compound into expedited termination rights.";
      summaryVerdict = "Failing to pay on the designated due date gives the counterparty the right to issue a default cure notice. Continued failure across consecutive cycles can trigger unilateral termination.";
      recommendedActions = [
        "Notify the landlord in writing in advance of the due date detailing the expected payment date.",
        "Pay partial amount if possible to demonstrate good faith and avert default declaration.",
      ];
    }

    // Match relevant clauses from document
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
  }

  const response = await axios.post(`${AI_SERVICE_URL}/scenario`, {
    documentContext,
    eventQuery: scenarioQuery,
    documentId,
  });
  return response.data;
};

const generateCounterOffer = async (clause, tone = "collaborative", documentContext = {}) => {
  if (USE_MOCK) {
    const title = (clause?.title || "").toLowerCase();
    const isFirm = tone === "firm";

    let flaw = "This term places disproportionate financial or legal burden entirely on one party without bilateral protections.";
    let counterClause = "Both parties agree to exercise reasonable diligence and provide mutual written notice of at least thirty (30) days prior to enforcing any default, penalty, or deduction.";
    let legalRationale = "Standard contract equity principles require reasonable opportunity to cure and bilateral reciprocity.";

    if (title.includes("termination") || title.includes("early")) {
      flaw = "Charging a flat 1-month penalty without notice offset or replacement tenant provisions is commercially one-sided.";
      counterClause = "In the event of early termination by the tenant, tenant shall provide thirty (30) days written notice. Provided tenant assists in procuring a suitable replacement occupant or compensates landlord for verified unmitigated vacancy days (capped at 15 days rent), no punitive penalty shall apply.";
      legalRationale = "Most residential tenancy frameworks mandate landlords mitigate damages by making reasonable efforts to re-let the premises.";
    } else if (title.includes("deposit") || title.includes("security")) {
      flaw = "Vague deduction terms without mandatory itemized invoices create high risk of improper deposit withholding.";
      counterClause = "The security deposit shall be held in trust and refunded in full within twenty-one (21) days of surrender of possession. Any deductions for non-ordinary wear must be accompanied by itemized contractor receipts and third-party photographic evidence.";
      legalRationale = "Statutory deposit holding rules require itemized receipts and exclude normal wear and tear from allowable deductions.";
    } else if (title.includes("maintenance") || title.includes("repair")) {
      flaw = "A low tenant expenditure cap leaves the tenant liable for recurring minor defects that may originate from aging structural fixtures.";
      counterClause = "Tenant shall bear day-to-day minor consumables (e.g. light bulbs). All mechanical, plumbing, electrical, and structural upkeep exceeding INR 1,000 or arising from ordinary wear and aging shall remain the sole financial obligation of the landlord, to be addressed within seven (7) business days of notice.";
      legalRationale = "Implied warranty of habitability holds property owners responsible for maintaining essential amenities in working order.";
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
  }

  const response = await axios.post(`${AI_SERVICE_URL}/counter-offer`, {
    clause,
    tone,
    documentContext,
  });
  return response.data;
};

module.exports = {
  analyzeDocument,
  generateFlashcards,
  askQuestion,
  simulateScenario,
  generateCounterOffer,
};