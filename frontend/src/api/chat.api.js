import axiosInstance from "./axiosInstance";
import { getLocalDocs } from "./documents.api";

const getLocalChat = (docId) => {
  try {
    const raw = localStorage.getItem(`clausewise_chat_${docId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
};

const saveLocalChat = (docId, messages) => {
  try {
    localStorage.setItem(`clausewise_chat_${docId}`, JSON.stringify(messages));
  } catch (e) {
    console.warn("localStorage quota exceeded:", e);
  }
};

export const getChatHistory = async (documentId) => {
  try {
    const res = await axiosInstance.get(`/documents/${documentId}/chat`);
    if (res.data?.messages) {
      return res.data.messages;
    }
  } catch (err) {
    console.warn("Backend chat history offline, reading from local session:", err?.message);
  }

  return getLocalChat(documentId);
};

export const sendChatMessage = async (documentId, message) => {
  try {
    const res = await axiosInstance.post(`/documents/${documentId}/chat`, { message });
    if (res.data?.message) {
      return res.data.message;
    }
  } catch (err) {
    console.warn("Backend chat offline, generating intelligent client response from actual document clauses:", err?.message);
  }

  // Graceful client fallback using real document clauses and text
  const localDocs = getLocalDocs();
  const currentDoc = localDocs.find((d) => d._id === documentId);
  const clauses = currentDoc?.analysisResult?.clauses || [];
  const docType = currentDoc?.analysisResult?.documentType || "Contract";

  const q = (message || "").toLowerCase();
  const queryWords = q.split(/\s+/).filter((w) => w.length > 3);

  // Score each clause for relevance to user's question
  const scoredClauses = clauses.map((c) => {
    let score = 0;
    const textToSearch = `${c.title} ${c.plainExplanation} ${c.originalText} ${c.category}`.toLowerCase();
    for (const word of queryWords) {
      if (textToSearch.includes(word)) score += 3;
    }
    if (q.includes("terminate") || q.includes("leave") || q.includes("cancel") || q.includes("quit")) {
      if (c.category === "Termination") score += 6;
    }
    if (q.includes("pay") || q.includes("money") || q.includes("deposit") || q.includes("fee") || q.includes("salary")) {
      if (c.category === "Financial") score += 6;
    }
    if (q.includes("liab") || q.includes("sue") || q.includes("damag") || q.includes("indemn")) {
      if (c.category === "Liability") score += 6;
    }
    if (q.includes("secret") || q.includes("confidential") || q.includes("privacy")) {
      if (c.category === "Privacy") score += 6;
    }
    if (q.includes("compet") || q.includes("ip") || q.includes("code") || q.includes("work")) {
      if (c.category === "Intellectual Property") score += 6;
    }
    return { clause: c, score };
  });

  scoredClauses.sort((a, b) => b.score - a.score);
  const bestMatch = scoredClauses[0]?.score > 0 ? scoredClauses[0].clause : null;

  let replyText = "";
  if (bestMatch) {
    replyText = `Based on the "${bestMatch.title}" clause in your ${docType}:\n\n` +
      `📌 **Plain-English Explanation:** ${bestMatch.plainExplanation}\n\n` +
      `📜 **Verbatim Contract Language:** "${bestMatch.originalText.slice(0, 300)}${bestMatch.originalText.length > 300 ? "..." : ""}"\n\n` +
      `⚠️ **Risk Assessment:** Categorized as **${bestMatch.riskLevel} Risk** (${bestMatch.category}). ` +
      (bestMatch.riskLevel === "High" ? "We recommend proposing a mutual revision to balance this term." : "This is generally consistent with commercial standards.");
  } else {
    replyText = `Regarding your question on this ${docType}: the document governs standard duties, compliance periods, and contractual obligations. For specific issues like termination notice, financial liabilities, or dispute resolution, review the dedicated sections in the Clauses tab.`;
  }

  const replyMsg = {
    _id: `reply-${Date.now()}`,
    role: "assistant",
    message: replyText,
    createdAt: new Date().toISOString(),
  };

  const current = getLocalChat(documentId);
  saveLocalChat(documentId, [...current, { _id: `user-${Date.now()}`, role: "user", message, createdAt: new Date().toISOString() }, replyMsg]);

  return replyMsg;
};
