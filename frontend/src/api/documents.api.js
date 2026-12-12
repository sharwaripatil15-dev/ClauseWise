import axiosInstance from "./axiosInstance";
import { extractTextFromFile } from "../utils/textExtractor";
import { analyzeLegalDocument } from "../utils/legalAnalyzer";

const LOCAL_DOCS_KEY = "clausewise_local_documents";

export const getLocalDocs = () => {
  try {
    const raw = localStorage.getItem(LOCAL_DOCS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

export const saveLocalDocs = (docs) => {
  try {
    localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(docs));
  } catch (e) {
    console.warn("localStorage quota exceeded:", e);
  }
};

export const createDocument = async (file, persona = "") => {
  // 1. Extract real text from the uploaded file (.pdf, .docx, .txt, etc.)
  let extractedText = "";
  let extractionMethod = "none";
  try {
    const extraction = await extractTextFromFile(file);
    extractedText = extraction.text || "";
    extractionMethod = extraction.extractionMethod || "unknown";
    console.log(`[ClauseWise] Extracted ${extractedText.length} characters from "${file.name}" via ${extractionMethod}`);
  } catch (extErr) {
    console.warn("[ClauseWise] Text extraction warning:", extErr);
  }

  // 2. Attempt backend upload if server is active
  try {
    const formData = new FormData();
    formData.append("file", file);
    if (extractedText) formData.append("extractedText", extractedText);
    if (persona) formData.append("persona", persona);
    const res = await axiosInstance.post("/documents", formData);
    if (res.data?.document) {
      const serverDoc = res.data.document;
      if (!serverDoc.analysisResult || !serverDoc.analysisResult.clauses?.length) {
        if (!extractedText || extractedText.trim().length <= 30) {
          throw new Error("Could not extract readable text from this file.");
        }
        serverDoc.analysisResult = analyzeLegalDocument(extractedText, file.name, persona);
      }
      serverDoc.rawTextExcerpt = extractedText.slice(0, 3000);
      const local = getLocalDocs();
      saveLocalDocs([serverDoc, ...local.filter((d) => d._id !== serverDoc._id)]);
      return serverDoc;
    }
  } catch (err) {
    // Propagate explicit client/extraction validation errors rather than replacing with fallback text
    if (err?.response?.status === 400 || err?.response?.status === 422) {
      throw err;
    }
    console.warn("[ClauseWise] Backend upload offline or failed; storing real parsed document client-side:", err?.message);
  }

  // 3. Client-side fallback only if real text was extracted from the file
  if (!extractedText || extractedText.trim().length <= 30) {
    throw new Error(
      "Could not extract readable text from this file. If it is a scanned PDF or image, please enable the AI OCR service or paste the contract text directly."
    );
  }

  const analysisResult = analyzeLegalDocument(extractedText, file.name, persona);

  // 4. Client-side storage of the real analyzed document
  const fileType = file.name.endsWith(".pdf")
    ? "pdf"
    : file.name.includes("doc")
    ? "docx"
    : file.name.endsWith(".txt")
    ? "txt"
    : "image";

  const newDoc = {
    _id: `doc-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    fileName: file.name,
    fileType,
    status: "analyzed",
    createdAt: new Date().toISOString(),
    analysisResult,
    rawTextExcerpt: extractedText.slice(0, 3000),
    extractionMethod,
  };

  const existing = getLocalDocs();
  saveLocalDocs([newDoc, ...existing]);
  return newDoc;
};

export const createDocumentFromText = async (fileName, rawText, persona = "") => {
  const safeName = fileName?.trim() || `Pasted_Contract_${Date.now()}.txt`;
  const textBlob = new Blob([rawText], { type: "text/plain" });
  const file = new File([textBlob], safeName, { type: "text/plain" });
  return createDocument(file, persona);
};

export const getDocuments = async () => {
  try {
    const res = await axiosInstance.get("/documents");
    if (res.data?.documents && res.data.documents.length > 0) {
      return res.data.documents;
    }
  } catch (err) {
    console.warn("Backend documents offline, loading from local repository:", err?.message);
  }

  const local = getLocalDocs();
  if (local.length > 0) return local;

  // Initial sample document if repository is totally empty
  const sampleText = `RESIDENTIAL LEASE AGREEMENT
1. Term and Early Termination: In the event of early termination by the tenant, a penalty equivalent to one month's rent shall be payable to the landlord.
2. Security Deposit: The tenant shall pay a refundable security deposit equal to two months rent, to be returned within 30 days of vacating, subject to itemized deductions for damages.
3. Maintenance Responsibility: Minor repairs up to INR 1000 shall be the responsibility of the tenant. Major structural repairs are the responsibility of the landlord.
4. Inspection & Entry: The landlord reserves the right to enter and inspect the premises with 24 hours prior oral or written notice.`;

  const initialSample = {
    _id: "sample-rental-agreement",
    fileName: "Residential_Lease_Agreement.pdf",
    fileType: "pdf",
    status: "analyzed",
    createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    analysisResult: analyzeLegalDocument(sampleText, "Residential_Lease_Agreement.pdf"),
    rawTextExcerpt: sampleText,
  };
  saveLocalDocs([initialSample]);
  return [initialSample];
};

export const getDocumentById = async (id) => {
  try {
    const res = await axiosInstance.get(`/documents/${id}`);
    if (res.data?.document) {
      return res.data.document;
    }
  } catch (err) {
    console.warn(`Backend document ${id} offline, checking local repository:`, err?.message);
  }

  const local = getLocalDocs();
  const found = local.find((d) => d._id === id);
  if (found) return found;

  // Return fallback demo doc
  const sampleText = `COMMERCIAL SERVICES AGREEMENT
1. Scope of Work: Contractor agrees to perform software development deliverables in accordance with approved milestone specifications.
2. Intellectual Property: All custom code and work product created specifically for client shall vest with client upon full settlement of invoices.
3. Termination for Convenience: Either party may terminate this agreement upon thirty (30) days prior written notice.
4. Indemnification: Each party agrees to indemnify the other against direct third-party damages arising from gross negligence or willful breach.`;

  return {
    _id: id,
    fileName: "Commercial_Agreement.pdf",
    fileType: "pdf",
    status: "analyzed",
    createdAt: new Date().toISOString(),
    analysisResult: analyzeLegalDocument(sampleText, "Commercial_Agreement.pdf"),
    rawTextExcerpt: sampleText,
  };
};

export const deleteDocument = async (id) => {
  try {
    await axiosInstance.delete(`/documents/${id}`);
  } catch (err) {
    console.warn(`Backend delete document ${id} offline:`, err?.message);
  }
  const local = getLocalDocs();
  saveLocalDocs(local.filter((d) => d._id !== id));
};

export const simulateScenario = async (id, question, clientContext = null) => {
  try {
    const res = await axiosInstance.post(`/documents/${id}/scenario`, { question });
    if (res.data?.simulation) {
      return res.data.simulation;
    }
  } catch (err) {
    console.warn("Backend scenario API offline, utilizing client-side simulation engine:", err?.message);
  }

  return runClientSimulation(question, clientContext, id);
};

export const generateCounterOffer = async (id, clause, tone = "collaborative") => {
  try {
    const res = await axiosInstance.post(`/documents/${id}/counter-offer`, { clause, tone });
    if (res.data?.counterOffer) {
      return res.data.counterOffer;
    }
  } catch (err) {
    console.warn("Backend counter-offer API offline, utilizing client-side drafter engine:", err?.message);
  }

  return runClientCounterOffer(clause, tone);
};

export const rescoreDocument = async (id, clauses = [], mitigatedIndices = [], persona = "") => {
  try {
    const res = await axiosInstance.post(`/documents/${id}/rescore`, { mitigatedIndices, persona });
    if (res.data?.riskScore) {
      return res.data;
    }
  } catch (err) {
    console.warn("Backend rescore offline, computing client-side rescore:", err?.message);
  }

  const mitigated = new Set(mitigatedIndices);
  const adjusted = clauses.map((c, idx) =>
    mitigated.has(idx) ? { ...c, riskLevel: "Low", severityScore: 20 } : c
  );
  const highCount = adjusted.filter((c) => c.riskLevel === "High").length;
  const medCount = adjusted.filter((c) => c.riskLevel === "Medium").length;
  let personaOffset = 0;
  if (persona === "Student" || persona === "Tenant") personaOffset = 4;
  else if (persona === "Parent" || persona === "Senior Citizen") personaOffset = 3;
  else if (persona === "Investor") personaOffset = -3;

  const baseOverall = 22 + highCount * 16 + medCount * 7 + personaOffset;
  const overall = Math.min(Math.max(baseOverall, 20), 94);

  return {
    riskScore: {
      overall,
      dimensions: [
        { label: "Financial Risk", score: Math.min(Math.max(overall + (persona === "Student" || persona === "Tenant" ? 8 : 4), 20), 95) },
        { label: "Termination Risk", score: Math.min(Math.max(overall - 4, 20), 95) },
        { label: "Privacy Risk", score: Math.min(Math.max(overall + (persona === "Parent" ? 10 : -10), 20), 95) },
        { label: "Liability Risk", score: Math.min(Math.max(overall + (persona === "Employee" || persona === "Small Business Owner" ? 9 : 5), 20), 95) },
      ],
    },
    compoundRisks: [],
  };
};

const runClientSimulation = (query, docContext, docId = null) => {
  const q = (query || "").toLowerCase();

  // Try to find the document's real clauses
  let clauses = docContext?.clauses || [];
  if ((!clauses || clauses.length === 0) && docId) {
    const local = getLocalDocs();
    const doc = local.find((d) => d._id === docId);
    clauses = doc?.analysisResult?.clauses || [];
  }

  if (!clauses || clauses.length === 0) {
    clauses = [
      {
        id: "c1",
        title: "Contractual Obligations & Default",
        originalText: "All obligations must be discharged in accordance with the timeline. Failure constitutes default.",
        plainExplanation: "Failure to comply triggers the default provisions and potential contract remedies.",
        category: "General",
        riskLevel: "Medium",
      },
    ];
  }

  // Score relevance of each clause to the query
  const scoredClauses = clauses.map((c) => {
    let score = 0;
    const combined = (c.title + " " + c.plainExplanation + " " + c.originalText + " " + c.category).toLowerCase();
    const queryTokens = q.split(/\s+/).filter((w) => w.length > 2);
    for (const token of queryTokens) {
      if (combined.includes(token)) score += 2;
    }

    if (q.includes("terminate") || q.includes("leave") || q.includes("quit") || q.includes("exit") || q.includes("cancel")) {
      if (c.category === "Termination" || combined.includes("terminate") || combined.includes("notice")) score += 5;
    }
    if (q.includes("pay") || q.includes("fee") || q.includes("deposit") || q.includes("refund") || q.includes("money")) {
      if (c.category === "Financial" || combined.includes("payment") || combined.includes("deposit")) score += 5;
    }
    if (q.includes("sue") || q.includes("liab") || q.includes("damag") || q.includes("breach") || q.includes("indemn")) {
      if (c.category === "Liability" || combined.includes("indemn") || combined.includes("damag")) score += 5;
    }
    if (q.includes("secret") || q.includes("confidential") || q.includes("data") || q.includes("privacy")) {
      if (c.category === "Privacy" || combined.includes("confidential")) score += 5;
    }
    if (q.includes("compet") || q.includes("work for") || q.includes("ip") || q.includes("code") || q.includes("invention")) {
      if (c.category === "Intellectual Property" || combined.includes("compete") || combined.includes("invention")) score += 5;
    }

    return { clause: c, score };
  });

  scoredClauses.sort((a, b) => b.score - a.score);
  const matched = scoredClauses.filter((sc) => sc.score > 0).map((sc) => sc.clause);
  const triggeredClauses = matched.length > 0 ? matched.slice(0, 3) : clauses.slice(0, 2);

  // Detect query theme
  const hasTermination = q.includes("leave") || q.includes("early") || q.includes("terminate") || q.includes("quit") || q.includes("cancel") || q.includes("fire");
  const hasFinancial = q.includes("late") || q.includes("pay") || q.includes("money") || q.includes("fee") || q.includes("deposit") || q.includes("cost");
  const hasLiability = q.includes("damage") || q.includes("sue") || q.includes("breach") || q.includes("fault") || q.includes("broken") || q.includes("liab");
  const hasPrivacyOrIP = q.includes("confidential") || q.includes("compet") || q.includes("patent") || q.includes("secret") || q.includes("ip") || q.includes("side project");

  let event = "Custom Scenario: Contract Event Analysis";
  let severity = "Medium";
  let financialImpact = "Governed by statutory notice and agreement remedies";
  let compoundRisk = false;
  let compoundDescription = "";
  let summaryVerdict = "";
  let recommendedActions = [];

  if (hasTermination) {
    event = "Early Contract Exit / Termination Scenario";
    severity = triggeredClauses.some((c) => c.riskLevel === "High") ? "High" : "Medium";
    financialImpact = "Potential forfeiture of deposits, payment of liquidated penalty fees, or acceleration of remaining contract sum";
    compoundRisk = triggeredClauses.some((c) => c.category === "Financial");
    compoundDescription = compoundRisk
      ? "Exit notice provisions compound with financial penalty clauses, creating stacked liabilities."
      : "Standard notice period applies before termination is formalized.";
    summaryVerdict = `Under "${triggeredClauses[0]?.title || "Termination Terms"}", ending this agreement prematurely triggers formal notice requirements. Review the clause to ensure written notice is tendered before the deadline to prevent default penalties.`;
    recommendedActions = [
      "Review the verbatim notice window stipulated in the contract.",
      "Serve formal written notice via tracked email or registered letter.",
      "Request a written mutual release of liabilities upon departure.",
    ];
  } else if (hasFinancial) {
    event = "Payment Delay & Billing Dispute Scenario";
    severity = triggeredClauses.some((c) => c.riskLevel === "High") ? "High" : "Medium";
    financialImpact = "Accrual of statutory late interest, forfeiture of escrow/deposits, or invocation of default cure notices";
    compoundRisk = true;
    compoundDescription = "Unsettled payments can compound into an event of contractual breach and unilateral suspension of services.";
    summaryVerdict = `Pursuant to "${triggeredClauses[0]?.title || "Payment Terms"}", financial obligations must be cleared within the agreed window. Uncured delays give the counterparty the right to invoke default remedies.`;
    recommendedActions = [
      "Communicate promptly in writing before the due date to request a cure extension.",
      "Obtain an itemized receipt or breakdown for any contested charges.",
      "Keep verifiable banking proofs for all remittances.",
    ];
  } else if (hasLiability) {
    event = "Breach & Third-Party Indemnification Scenario";
    severity = "High";
    financialImpact = "Defense costs, attorney fees, and direct compensatory damages";
    compoundRisk = true;
    compoundDescription = "Indemnification covenants can obligate you to pay for third-party claims regardless of dispute resolution timelines.";
    summaryVerdict = `The liability and indemnification terms in "${triggeredClauses[0]?.title || "Liability Section"}" govern damages and defense costs. Cross-check whether liability is capped or mutual.`;
    recommendedActions = [
      "Check whether the contract contains a mutual liability cap.",
      "Immediately notify your professional indemnity insurer or legal counsel.",
      "Do not admit formal fault in writing without prior legal review.",
    ];
  } else if (hasPrivacyOrIP) {
    event = "Confidentiality & Restrictive Covenants Scenario";
    severity = "Medium";
    financialImpact = "Injunctive relief and potential claims for lost profits or trade secret damages";
    compoundRisk = false;
    compoundDescription = "Covenants are directly enforceable in equity via court injunctions.";
    summaryVerdict = `Based on "${triggeredClauses[0]?.title || "Confidentiality / IP Terms"}", sensitive proprietary information and restrictive covenants remain active. Ensure all disclosures fall under statutory safe harbors.`;
    recommendedActions = [
      "Ensure confidential information is only disclosed pursuant to valid legal process.",
      "Document pre-existing independent works to protect personal IP.",
      "Confirm the explicit expiration date of non-compete and confidentiality terms.",
    ];
  } else {
    event = `Contract Scenario: "${query.slice(0, 50)}"`;
    severity = triggeredClauses[0]?.riskLevel || "Medium";
    financialImpact = "Determined by relevant covenant terms and applicable commercial law";
    compoundRisk = false;
    compoundDescription = "Single-clause activation without severe compounding multipliers.";
    summaryVerdict = `Based on the evaluated terms in "${triggeredClauses[0]?.title || "Agreement Terms"}", this situation requires bilateral compliance with standard contract covenants.`;
    recommendedActions = [
      "Inspect the verbatim language of the relevant clause.",
      "Communicate in writing to maintain an auditable paper trail.",
      "Seek mutual written amendment if standard terms cannot be met.",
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

const runClientCounterOffer = (clause, tone = "collaborative") => {
  const category = (clause?.category || "").toLowerCase();
  const title = (clause?.title || "").toLowerCase();
  const text = (clause?.originalText || clause?.plainExplanation || "").toLowerCase();
  const isFirm = tone === "firm";

  let flaw = "This term imposes unilateral burden on one party without reasonable notice offset or mitigation obligations.";
  let counterClause = "Both parties agree to provide at least thirty (30) days prior written notice before enforcing any default, penalty, or forfeiture.";
  let legalRationale = "Established contract equity principles require reasonable opportunity to cure and bilateral fairness.";

  if (category.includes("terminat") || title.includes("terminat") || title.includes("early") || title.includes("notice") || text.includes("penalty")) {
    flaw = "Charging a flat penalty or allowing unilateral termination without reciprocal notice and cure opportunities is commercially asymmetric.";
    counterClause = "Either party may terminate this agreement upon thirty (30) days prior written notice. In the event of an alleged default, the non-breaching party shall provide written notice and a fifteen (15) day period to cure prior to declaring termination or assessing penalties.";
    legalRationale = "Commercial law standards mandate reasonable notice and a formal opportunity to cure before punitive remedies are invoked.";
  } else if (category.includes("financ") || title.includes("deposit") || title.includes("payment") || title.includes("fee") || text.includes("deposit")) {
    flaw = "Vague deduction terms without mandatory itemized invoices create high risk of improper withholding or unilateral fees.";
    counterClause = "All deposits and fees shall be held in escrow and refunded within twenty-one (21) calendar days of contract completion. Any deductions must be accompanied by verified itemized invoices and objective photographic or contractor proof.";
    legalRationale = "Statutory deposit and payment regulations require verifiable documentation and exclude ordinary wear and operational depreciation.";
  } else if (category.includes("liab") || title.includes("indemn") || title.includes("damag") || text.includes("hold harmless")) {
    flaw = "Broad, uncapped indemnification shifts open-ended third-party liabilities and indirect legal fees onto one party.";
    counterClause = "Each party shall indemnify and hold harmless the other party only against direct third-party damages directly resulting from proven gross negligence or willful misconduct. In no event shall either party's aggregate liability exceed the total sums paid under this agreement.";
    legalRationale = "Standard commercial liability practice requires fault-based indemnity and a definitive aggregate liability cap to prevent catastrophic exposure.";
  } else if (category.includes("privac") || category.includes("confidential") || title.includes("trade secret") || text.includes("confidential")) {
    flaw = "Indefinite confidentiality without standard legal carve-outs creates permanent liability for ordinary business operations.";
    counterClause = "Confidentiality obligations shall persist for a period of three (3) years from disclosure. Obligations shall not apply to information that is publicly known, independently developed without access, or disclosed pursuant to valid judicial order.";
    legalRationale = "Standard commercial non-disclosure agreements limit general business secrecy to 2-3 years with recognized public domain exemptions.";
  } else if (category.includes("intellectual") || title.includes("ip") || title.includes("compete") || text.includes("invention") || text.includes("non-compete")) {
    flaw = "Broad restrictive covenants and blanket IP assignment restrict future livelihood and overreach into independent personal works.";
    counterClause = "The counterparty retains ownership solely of works created specifically within the contracted scope of duties using counterparty facilities. The individual retains sole ownership of pre-existing IP and independent projects. Non-solicitation shall be limited to active clients for six (6) months.";
    legalRationale = "Modern labor statutes and antitrust doctrine protect personal off-duty inventions and disfavor broad geographic non-compete bans.";
  }

  const emailSubject = isFirm
    ? `Proposed Bilateral Revision to ${clause?.title || "Contract Terms"}`
    : `Quick note regarding ${clause?.title || "the agreement"} — proposed slight adjustment`;

  const emailBody = isFirm
    ? `Dear Team,\n\nI have completed a thorough legal audit of the agreement and would like to propose a balanced revision to "${clause?.title || "Section Terms"}" prior to execution.\n\nCurrently, the clause specifies:\n"${clause?.originalText || clause?.plainExplanation || "Original text"}"\n\nTo ensure balanced risk allocation, statutory alignment, and standard market parity, I propose replacing it with the following language:\n"${counterClause}"\n\nLegal Rationale:\n${legalRationale}\n\nPlease confirm if this language can be updated in the final execution copy.\n\nBest regards,`
    : `Hi there,\n\nThanks so much for sending over the agreement! Everything looks solid overall. I just had one quick question and suggestion regarding "${clause?.title || "the terms"}" before signing.\n\nCurrently it reads:\n"${clause?.originalText || clause?.plainExplanation || "Original text"}"\n\nWould you be open to adjusting this slightly to:\n"${counterClause}"\n\nThis gives both of us peace of mind, sets clear reciprocal expectations, and keeps things standard for both parties. Let me know if that works for you!\n\nThanks again,`;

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
