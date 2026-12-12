import { useState, useEffect, useRef } from "react";
import { getChatHistory, sendChatMessage } from "../api/chat.api";

function buildSuggestedQuestions(documentContext) {
  const docType = (documentContext?.documentType || "").toLowerCase();
  const clauses = documentContext?.clauses || [];

  const questions = [];
  const topClauses = [...clauses]
    .sort((a, b) => (b.severityScore || 0) - (a.severityScore || 0))
    .slice(0, 2);

  for (const clause of topClauses) {
    if (clause?.title) {
      questions.push(`What are my exact obligations and risks under "${clause.title}"?`);
    }
  }

  if (docType.includes("rental") || (docType.includes("lease") && !docType.includes("commercial"))) {
    questions.push(
      "What are the penalties if I terminate early?",
      "Who is responsible for repairs and maintenance?",
      "What conditions apply to getting my security deposit back?"
    );
  } else if (docType.includes("employment")) {
    questions.push(
      "Are there non-compete or post-exit restrictions after leaving?",
      "Does the employer claim ownership over personal side projects?",
      "What notice period or severance applies on termination?"
    );
  } else if (docType.includes("non-disclosure") || docType.includes("nda")) {
    questions.push(
      "How long do confidentiality obligations survive after termination?",
      "What information is excluded from confidentiality restrictions?",
      "What remedies or damages apply if a disclosure happens?"
    );
  } else if (docType.includes("contractor") || docType.includes("service")) {
    questions.push(
      "When does intellectual property transfer to the client?",
      "What happens if an invoice payment is delayed or a milestone is cancelled?",
      "What indemnification or liability limits apply?"
    );
  } else if (docType.includes("saas") || docType.includes("software") || docType.includes("terms") || docType.includes("privacy")) {
    questions.push(
      "Does this auto-renew and what is the cancellation deadline?",
      "Can the provider unilaterally change pricing or terms?",
      "How is liability capped for outages or data loss?"
    );
  } else if (docType.includes("loan") || docType.includes("promissory")) {
    questions.push(
      "Is there a grace period before late fees or default interest apply?",
      "Are there penalties for early repayment of the loan?",
      "What triggers default acceleration or collateral enforcement?"
    );
  } else {
    questions.push(
      "What notice period or penalties apply if either party terminates early?",
      "Where are liability caps, indemnities, or payment deadlines defined?",
      "How are disputes resolved and which governing law applies?"
    );
  }

  return [...new Set(questions)].slice(0, 4);
}

const ChatBox = ({ documentId, documentContext }) => {
  const suggestedQuestions = buildSuggestedQuestions(documentContext);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    getChatHistory(documentId)
      .then(setMessages)
      .catch((err) => console.warn("Chat history unavailable:", err?.message));
  }, [documentId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const handleSend = async (messageText) => {
    const textToSend = typeof messageText === "string" ? messageText : input;
    if (!textToSend.trim() || sending) return;

    const userMsg = { role: "user", message: textToSend, _id: `local-${Date.now()}` };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setSending(true);

    try {
      const reply = await sendChatMessage(documentId, textToSend);
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      console.error(err);
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          message: "Sorry, I had trouble retrieving that clause. Please try asking again.",
          _id: `error-${Date.now()}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="glass-panel rounded-3xl border border-slate-800/80 p-5 sm:p-6 flex flex-col h-[560px] shadow-2xl relative overflow-hidden">
      {/* Chat Header */}
      <div className="flex items-center justify-between pb-3.5 mb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-amber-500/20">
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2a10 10 0 1010 10A10 10 0 0012 2zm1 14.93V17a1 1 0 01-2 0v-1a1 1 0 011-1 1 1 0 001-1v-1a1 1 0 00-1-1H9.5a1 1 0 010-2H11a3 3 0 013 3 3 3 0 01-1 2.93zM12 8a1.25 1.25 0 111.25-1.25A1.25 1.25 0 0112 8z" />
            </svg>
          </div>
          <div>
            <h3 className="text-sm font-bold text-white leading-none">Contract Q&A Assistant</h3>
            <p className="text-[11px] text-amber-400 font-medium mt-1">Grounding answers strictly in this contract</p>
          </div>
        </div>

        <span className="text-[10px] font-semibold text-slate-400 bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800">
          History Persisted
        </span>
      </div>

      {/* Messages Scroll View */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-4 pr-1.5 py-2">
        {messages.length === 0 && (
          <div className="my-auto text-center px-4 py-8">
            <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 mx-auto mb-3 shadow-lg shadow-amber-500/5">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <h4 className="text-white font-bold text-base">Ask anything about your contract</h4>
            <p className="text-slate-400 text-xs mt-1 max-w-sm mx-auto mb-6">
              ClauseWise will search all cross-references, calculate liability impact, and explain the terms in plain English.
            </p>

            {/* Suggested Starter Chips */}
            <div className="flex flex-wrap justify-center gap-2 max-w-md mx-auto">
              {suggestedQuestions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSend(q)}
                  className="text-left text-xs text-slate-300 hover:text-white bg-slate-900/90 hover:bg-slate-800/80 border border-slate-800 hover:border-amber-500/40 px-3 py-2 rounded-xl transition duration-200"
                >
                  "{q}"
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m) => (
          <Bubble key={m._id} role={m.role} text={m.message} />
        ))}

        {sending && (
          <div className="flex items-start gap-2.5 animate-in fade-in duration-200">
            <div className="w-7 h-7 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center text-xs font-bold shrink-0">
              AI
            </div>
            <div className="bg-slate-900 border border-slate-800 px-4 py-3 rounded-2xl rounded-tl-sm flex items-center gap-2">
              <span className="w-2 h-2 bg-amber-400 rounded-full animate-bounce [animation-delay:-0.3s]" />
              <span className="w-2 h-2 bg-amber-400 rounded-full animate-bounce [animation-delay:-0.15s]" />
              <span className="w-2 h-2 bg-amber-400 rounded-full animate-bounce" />
              <span className="text-xs text-slate-400 ml-1">Analyzing clauses...</span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Suggested Quick Prompt Chips when in active chat */}
      {messages.length > 0 && !sending && (
        <div className="flex items-center gap-2 overflow-x-auto py-2 border-t border-slate-800/60 no-scrollbar">
          <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider shrink-0">
            Quick Ask:
          </span>
          {suggestedQuestions.slice(0, 2).map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(q)}
              className="text-[11px] text-slate-400 hover:text-white bg-slate-900/70 hover:bg-slate-800 border border-slate-800 px-2.5 py-1 rounded-lg shrink-0 transition"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Input Form Bar */}
      <div className="pt-3 border-t border-slate-800/80 flex items-center gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Ask a question about clauses, liabilities, penalties..."
          className="flex-1 bg-slate-950/80 border border-slate-800 text-white text-xs sm:text-sm rounded-xl px-4 py-3 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/30 transition placeholder-slate-500"
        />
        <button
          onClick={() => handleSend()}
          disabled={sending || !input.trim()}
          className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold px-4 sm:px-5 py-3 rounded-xl transition shadow-lg shadow-amber-500/20 disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center justify-center"
          aria-label="Send message"
        >
          <svg className="w-4 h-4 transform rotate-90" fill="currentColor" viewBox="0 0 20 20">
            <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
          </svg>
        </button>
      </div>
    </div>
  );
};

const Bubble = ({ role, text }) => {
  const isUser = role === "user";

  return (
    <div className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}>
      <div
        className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
          isUser
            ? "bg-amber-500 text-slate-950 shadow-md shadow-amber-500/20"
            : "bg-slate-900 border border-slate-800 text-amber-400"
        }`}
      >
        {isUser ? "Y" : "AI"}
      </div>

      <div
        className={`text-xs sm:text-sm leading-relaxed px-4 py-3 rounded-2xl max-w-[82%] sm:max-w-[75%] shadow-sm ${
          isUser
            ? "bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-medium rounded-tr-xs"
            : "bg-slate-900/95 border border-slate-800 text-slate-200 rounded-tl-xs"
        }`}
      >
        {text}
      </div>
    </div>
  );
};

export default ChatBox;
