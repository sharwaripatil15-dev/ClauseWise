const { PDFParse } = require("pdf-parse");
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

function isBinaryBuffer(fileBuffer) {
  if (!Buffer.isBuffer(fileBuffer) || fileBuffer.length === 0) return false;
  const head = fileBuffer.subarray(0, 8);
  const headAscii = head.toString("ascii");
  if (headAscii.startsWith("%PDF-")) return true;
  if (head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04) return true; // ZIP / DOCX
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) return true; // PNG
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return true; // JPEG
  if (headAscii.startsWith("GIF8")) return true;

  // Check for null bytes or high proportion of non-printable control characters
  const sampleLen = Math.min(fileBuffer.length, 512);
  let nonText = 0;
  for (let i = 0; i < sampleLen; i++) {
    const b = fileBuffer[i];
    if (b === 0) return true;
    if (b < 9 || (b > 13 && b < 32)) nonText++;
  }
  return nonText / sampleLen > 0.1;
}

function looksLikeRawPdfSyntax(text) {
  if (!text) return false;
  const head = text.slice(0, 400);
  if (/^\s*%PDF-\d+\.\d+/i.test(head)) return true;
  if (/\b\d+\s+\d+\s+obj\b/.test(head) && /\bendobj\b|\/Type\s*\/|\/Subtype\s*\//.test(head)) return true;
  return false;
}

async function extractTextFromBuffer(fileBuffer, fileType) {
  const ft = (fileType || "").toLowerCase();
  const isPdfHeader = Buffer.isBuffer(fileBuffer) && fileBuffer.subarray(0, 5).toString("ascii") === "%PDF-";

  try {
    if (ft.includes("pdf") || isPdfHeader) {
      const parser = new PDFParse({ data: fileBuffer });
      try {
        const data = await parser.getText({ pageJoiner: "" });
        const extracted = (data?.text || "").trim();
        if (extracted.length > 20 && !looksLikeRawPdfSyntax(extracted)) {
          return extracted;
        }
      } finally {
        await parser.destroy().catch(() => {});
      }
      return "";
    }

    if (ft.includes("docx") || ft.includes("word")) {
      const result = await mammoth.extractRawText({ buffer: fileBuffer });
      const extracted = (result?.value || "").trim();
      if (extracted.length > 20) {
        return extracted;
      }
      return "";
    }

    if (ft.includes("image")) {
      return "";
    }
  } catch (err) {
    console.warn("Buffer extraction error:", err.message);
    return "";
  }

  // Only decode as UTF-8 when the buffer is genuinely plain text (never binary PDF/DOCX/images)
  if (isBinaryBuffer(fileBuffer)) {
    return "";
  }

  try {
    const raw = fileBuffer.toString("utf-8").replace(/^\uFEFF/, "");
    const clean = raw.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    return looksLikeRawPdfSyntax(clean) ? "" : clean;
  } catch {
    return "";
  }
}

function segmentIntoClauses(text) {
  const normalized = text.replace(/\r\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  const parts = normalized.split(/(?:\n\s*\n|\n(?=(?:\d{1,2}(?:\.\d{1,2})*[\.\)]|\b(?:Section|Article|Clause|Paragraph|Part)\s+[0-9IVXLCDM]+[:\.]?|[A-Z][A-Z\s]{3,30}:))\b)/i);
  const cleanChunks = parts.map((p) => p.trim()).filter((p) => p.length > 35);

  if (cleanChunks.length >= 2) {
    return cleanChunks.slice(0, 20);
  }

  // Fallback for single-newline or continuous text PDFs: split on lines or group sentences cleanly
  const lineParts = normalized.split(/\n+/).map((p) => p.trim()).filter((p) => p.length > 35);
  if (lineParts.length >= 2) {
    return lineParts.slice(0, 20);
  }

  const sentences = normalized.match(/[^.!?]+[.!?]+/g) || [normalized];
  const grouped = [];
  for (let i = 0; i < sentences.length; i += 2) {
    const chunk = sentences.slice(i, i + 2).join(" ").trim();
    if (chunk.length > 30) grouped.push(chunk);
  }
  return (grouped.length > 0 ? grouped : [normalized]).slice(0, 20);
}

function extractClauseSummarySentence(chunk) {
  const cleaned = (chunk || "")
    .replace(/^(?:(?:\d{1,2}(?:\.\d{1,2})*[\.\)]|\b(?:Section|Article|Clause|Paragraph|Part)\s+[0-9IVXLCDM]+[:\.]?)\s*)/i, "")
    .replace(/\s+/g, " ")
    .trim();
  const sentences = cleaned.match(/[^.!?]+[.!?]+/g) || [cleaned];
  const obligationSentence = sentences.find((s) =>
    /\b(?:shall|must|agrees?|will|may not|prohibited|liable|payable|refund|terminate|notice|confidential|indemnify|warrant)\b/i.test(s)
  );
  const chosen = (obligationSentence || sentences[0] || cleaned).trim();
  if (chosen.length <= 240) return chosen;
  return chosen.slice(0, 237).replace(/\s+\S*$/, "") + "...";
}

function buildClauseTitle(chunk, category, idx) {
  const headingMatch = chunk.match(/^(?:(?:\d{1,2}(?:\.\d{1,2})*[\.\)]|\b(?:Section|Article|Clause)\s+[0-9IVXLCDM]+[:\.]?)\s*)([A-Za-z0-9\s,&/\-]{3,50})(?::|\.|\n|-)/i);
  if (headingMatch && headingMatch[1].trim().length > 3) {
    return headingMatch[1].trim();
  }
  const colonMatch = chunk.match(/^([A-Z][A-Za-z0-9\s,&/\-]{3,45}):/);
  if (colonMatch && colonMatch[1].trim().length > 3) {
    return colonMatch[1].trim();
  }
  const lower = chunk.toLowerCase();
  if (lower.includes("non-compete") || lower.includes("competing")) return "Non-Compete Restrictions";
  if (lower.includes("security deposit")) return "Security Deposit Terms";
  if (lower.includes("early termination") || lower.includes("terminate")) return "Termination & Notice";
  if (lower.includes("confidential") || lower.includes("trade secret")) return "Confidentiality Obligations";
  if (lower.includes("indemnif") || lower.includes("hold harmless")) return "Indemnification & Liability";
  if (lower.includes("intellectual property") || lower.includes("invention") || lower.includes("work made for hire")) return "Intellectual Property Rights";
  if (lower.includes("arbitration") || lower.includes("governing law") || lower.includes("jurisdiction")) return "Dispute & Governing Law";
  if (lower.includes("payment") || lower.includes("invoice") || lower.includes("fee") || lower.includes("salary")) return "Payment & Fee Terms";
  return category !== "General" ? `${category} Provision` : `Clause ${idx + 1}`;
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
  const chunks = segmentIntoClauses(text);
  const moneyRe = /(?:₹|Rs\.?|INR|\$|USD|€|EUR|£|GBP)\s?[\d,]+(?:\.\d+)?/gi;
  const durRe = /\b\d+\s*(?:business\s+)?(?:calendar\s+)?(?:day|days|week|weeks|month|months|year|years)\b/gi;
  const pctRe = /\b\d+(?:\.\d+)?%/g;

  // 3. Process clauses
  const clauses = chunks.map((chunk, idx) => {
    let category = "General";
    let bestCatScore = 0;
    const cl = chunk.toLowerCase();
    for (const [cat, kws] of Object.entries(CATEGORY_DEFINITIONS)) {
      const score = kws.reduce((acc, kw) => acc + (cl.includes(kw) ? 1 : 0), 0);
      if (score > bestCatScore) {
        bestCatScore = score;
        category = cat;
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

    const title = buildClauseTitle(chunk, category, idx);
    const clauseAmounts = [...new Set(chunk.match(moneyRe) || [])].slice(0, 3);
    const clauseDurations = [...new Set(chunk.match(durRe) || [])].slice(0, 3);
    const clausePcts = [...new Set(chunk.match(pctRe) || [])].slice(0, 2);

    const explanationParts = [];
    if (notes.length > 0) {
      explanationParts.push(notes[0]);
    }
    const summarySentence = extractClauseSummarySentence(chunk);
    if (summarySentence) {
      explanationParts.push(notes.length > 0 ? `Clause states: "${summarySentence}"` : summarySentence);
    }
    if (clauseDurations.length > 0) {
      explanationParts.push(`Timeline: ${clauseDurations.join(", ")}.`);
    }
    if (clauseAmounts.length > 0) {
      explanationParts.push(`Amounts: ${clauseAmounts.join(", ")}.`);
    }
    if (clausePcts.length > 0) {
      explanationParts.push(`Rates: ${clausePcts.join(", ")}.`);
    }

    const plainExplanation = explanationParts.join(" ").trim() || `Review "${title}" carefully in the original clause text.`;

    return {
      title,
      originalText: chunk.slice(0, 3000),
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
  looksLikeRawPdfSyntax,
};
