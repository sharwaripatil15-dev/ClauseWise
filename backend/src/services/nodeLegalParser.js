const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const DOC_TYPE_RULES = [
  {
    type: "Employment Agreement",
    keywords: ["employment", "employee", "employer", "salary", "compensation", "job title", "probation", "non-compete", "notice period", "at-will", "severance", "paid time off"],
  },
  {
    type: "Non-Disclosure Agreement (NDA)",
    keywords: ["confidential", "confidentiality", "non-disclosure", "disclosing party", "receiving party", "trade secrets", "proprietary information", "injunctive relief"],
  },
  {
    type: "Residential Rental Agreement",
    keywords: ["landlord", "tenant", "premises", "security deposit", "monthly rent", "lease term", "vacating", "subletting", "maintenance", "lessor", "lessee"],
  },
  {
    type: "Commercial Lease Agreement",
    keywords: ["commercial lease", "demised premises", "cam charges", "common area", "base rent", "permitted use", "business operations", "alterations"],
  },
  {
    type: "Independent Contractor Agreement",
    keywords: ["independent contractor", "consultant", "statement of work", "deliverables", "invoicing", "client", "work product", "hourly rate", "project fee"],
  },
  {
    type: "Software as a Service (SaaS) Agreement",
    keywords: ["software as a service", "subscription", "cloud service", "sla", "uptime", "api", "data processing", "end user", "user account", "acceptable use"],
  },
  {
    type: "Loan Agreement & Promissory Note",
    keywords: ["borrower", "lender", "principal amount", "interest rate", "promissory note", "maturity date", "collateral", "repayment schedule", "amortization", "default rate"],
  },
];

const CATEGORY_DEFINITIONS = {
  Termination: ["terminate", "termination", "cancel", "cancellation", "notice period", "vacate", "severance", "opt-out", "expiry"],
  Financial: ["payment", "fee", "rent", "deposit", "salary", "compensation", "penalty", "interest", "invoice", "refund", "deduction", "tax"],
  Liability: ["liability", "liable", "indemnify", "indemnification", "hold harmless", "damages", "warranty", "warranties", "breach", "loss"],
  Privacy: ["confidential", "confidentiality", "personal data", "personal information", "disclosure", "trade secret", "privacy", "gdpr"],
  "Intellectual Property": ["intellectual property", "inventions", "patent", "copyright", "trademark", "work made for hire", "assignment"],
  "Dispute Resolution": ["arbitration", "governing law", "jurisdiction", "court", "venue", "dispute", "class action waiver"],
};

const RISK_SIGNALS = [
  { pattern: /\b(?:at\s+(?:its\s+)?sole\s+discretion|without\s+(?:prior\s+)?notice|unilaterally\s+modify)\b/i, severity: 28, note: "Unilateral modification rights without notice." },
  { pattern: /\b(?:non[- ]refundable|forfeit(?:ed|ure)?|no\s+refunds?)\b/i, severity: 26, note: "Non-refundable terms or deposit forfeiture." },
  { pattern: /\b(?:liquidated\s+damages|penalty\s+fee|early\s+termination\s+fee)\b/i, severity: 24, note: "Liquidated damages or penalty fee obligations." },
  { pattern: /\b(?:indemnify(?:,\s*defend)?\s+and\s+hold\s+harmless|against\s+any\s+and\s+all\s+claims|unlimited\s+liability)\b/i, severity: 30, note: "Broad indemnification and third-party defense liability." },
  { pattern: /\b(?:non[- ]compete|shall\s+not\s+(?:engage\s+in|work\s+for)\s+(?:any\s+)?compet)\b/i, severity: 28, note: "Post-termination non-compete restriction." },
  { pattern: /\b(?:all\s+inventions|personal\s+time|assigns?\s+all\s+rights|work\s+made\s+for\s+hire)\b/i, severity: 26, note: "Broad intellectual property and invention assignment." },
  { pattern: /\b(?:auto[- ]?(?:matically)?\s*renew|renewed\s+automatically)\b/i, severity: 18, note: "Automatic recurring renewal." },
  { pattern: /\b(?:waives?\s+(?:all\s+)?right|class\s+action\s+waiver|binding\s+arbitration)\b/i, severity: 22, note: "Mandatory arbitration and class action waiver." },
];

async function extractTextFromBuffer(fileBuffer, fileType) {
  const ft = (fileType || "").toLowerCase();
  try {
    if (ft.includes("pdf")) {
      const data = await pdfParse(fileBuffer);
      if (data?.text && data.text.trim().length > 30) {
        return data.text.trim();
      }
    } else if (ft.includes("docx") || ft.includes("word")) {
      const result = await mammoth.extractRawText({ buffer: fileBuffer });
      if (result?.value && result.value.trim().length > 30) {
        return result.value.trim();
      }
    }
  } catch (err) {
    console.warn("Buffer extraction error:", err.message);
  }

  // Fallback to UTF-8
  try {
    const raw = fileBuffer.toString("utf-8");
    const clean = raw.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/g, " ").replace(/\s+/g, " ");
    return clean.trim();
  } catch {
    return "";
  }
}

function analyzeText(rawText, fileName) {
  const text = (rawText || "").trim();
  const combined = (fileName + " " + text.slice(0, 4000)).toLowerCase();

  // 1. Doc Type
  let docType = "Commercial Agreement";
  let maxScore = 0;
  for (const rule of DOC_TYPE_RULES) {
    let score = 0;
    for (const kw of rule.keywords) {
      if (combined.includes(kw.toLowerCase())) score++;
    }
    if (score > maxScore) {
      maxScore = score;
      docType = rule.type;
    }
  }

  // 2. Chunks
  const normalized = text.replace(/\r\n/g, "\n");
  const parts = normalized.split(/(?:\n\s*\n|\n(?=(?:\d{1,2}(?:\.\d{1,2})*[\.\)]|\b(?:Section|Article|Clause)\s+[0-9IVXLCDM]+[:\.]?))\b)/i);
  const cleanChunks = parts.map((p) => p.trim().replace(/\s+/g, " ")).filter((p) => p.length > 35);
  const chunks = cleanChunks.length >= 2 ? cleanChunks.slice(0, 16) : [text.slice(0, 1000)];

  // 3. Process clauses
  const clauses = chunks.map((chunk, idx) => {
    let category = "General";
    const cl = chunk.toLowerCase();
    for (const [cat, kws] of Object.entries(CATEGORY_DEFINITIONS)) {
      if (kws.some((kw) => cl.includes(kw))) {
        category = cat;
        break;
      }
    }

    let severityScore = 20;
    const notes = [];
    for (const sig of RISK_SIGNALS) {
      if (sig.pattern.test(chunk)) {
        severityScore += sig.severity;
        notes.push(sig.note);
      }
    }
    severityScore = Math.min(severityScore, 95);
    const riskLevel = severityScore >= 68 ? "High" : severityScore >= 42 ? "Medium" : "Low";

    let title = `${category} Terms`;
    const headingMatch = chunk.match(/^(?:(?:\d{1,2}[\.\)]|\b(?:Section|Article|Clause)\s+\d+[:\.]?)\s*)([A-Za-z\s,\-]{3,45})/i);
    if (headingMatch && headingMatch[1].trim().length > 3) {
      title = headingMatch[1].trim();
    }

    const plainExplanation = notes.length > 0
      ? notes[0] + " Review whether bilateral notice and reasonable mitigation terms apply."
      : `This clause governs ${category.toLowerCase()} covenants and operational compliance standards.`;

    return {
      title,
      originalText: chunk.slice(0, 800),
      plainExplanation,
      category,
      riskLevel,
      severityScore,
    };
  });

  // 4. Multi-dimensional risk score
  const highRisks = clauses.filter((c) => c.riskLevel === "High").length;
  let overall = 45 + (highRisks * 14);
  overall = Math.min(Math.max(overall, 25), 90);

  const riskScore = {
    overall,
    dimensions: [
      { label: "Financial Risk", score: Math.min(overall + 5, 95) },
      { label: "Termination Risk", score: Math.min(overall - 5, 90) },
      { label: "Privacy Risk", score: Math.max(overall - 15, 30) },
      { label: "Liability Risk", score: Math.min(overall + 10, 95) },
    ],
  };

  const summary = `This document is classified as a ${docType} comprising ${clauses.length} evaluated clauses. It presents ${overall >= 70 ? "high" : overall >= 45 ? "moderate" : "low"} contractual risk (Overall Score: ${overall}/100). Scrutinize all high-risk items prior to formal execution.`;

  // 5. Missing protections / gaps
  const lowerFull = text.toLowerCase();
  const protectionChecks = [
    {
      title: "Written Notice & Cure Period",
      keywords: ["cure", "written notice", "days notice"],
      importance: "High",
      description: "No clear cure period was detected allowing you to fix an alleged breach before penalties apply.",
      recommendation: "Add a 15-day written notice and cure period prior to termination or penalty fees.",
    },
    {
      title: "Mutual Liability Cap",
      keywords: ["liability cap", "exceed the", "aggregate liability", "direct damages"],
      importance: "Medium",
      description: "No explicit cap on aggregate financial liability was detected.",
      recommendation: "Cap liability to fees paid in the preceding 12 months and exclude indirect damages.",
    },
  ];
  if (docType.includes("Rental")) {
    protectionChecks.unshift({
      title: "Security Deposit Return Timeline",
      keywords: ["return", "refund", "deposit", "days of vacating"],
      importance: "High",
      description: "No explicit deadline was detected for returning the security deposit after move-out.",
      recommendation: "Add a fixed refund window (e.g., 21-30 days) with itemized contractor receipts.",
    });
  }
  const missingClauses = protectionChecks.filter(
    (p) => !p.keywords.some((kw) => lowerFull.includes(kw))
  );

  // 6. Entities summary (amounts & durations)
  const moneyRe = /(?:₹|Rs\.?|INR|\$|USD)\s?[\d,]+(?:\.\d+)?/gi;
  const durRe = /\b\d+\s*(?:day|days|month|months|year|years)\b/gi;
  const amounts = [...new Set(text.match(moneyRe) || [])].slice(0, 12);
  const durations = [...new Set(text.match(durRe) || [])].slice(0, 12);

  return {
    documentType: docType,
    summary,
    riskScore,
    clauses,
    missingClauses,
    entitiesSummary: { amounts, durations },
  };
}

module.exports = {
  extractTextFromBuffer,
  analyzeText,
};
