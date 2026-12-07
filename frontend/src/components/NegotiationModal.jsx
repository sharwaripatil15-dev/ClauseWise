import { useState, useEffect } from "react";
import { generateCounterOffer } from "../api/documents.api";

const NegotiationModal = ({ isOpen, onClose, clause, documentId }) => {
  const [tone, setTone] = useState("collaborative"); // "collaborative" | "firm"
  const [loading, setLoading] = useState(false);
  const [counterData, setCounterData] = useState(null);
  const [activeView, setActiveView] = useState("comparison"); // "comparison" | "email"
  const [copiedClause, setCopiedClause] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  useEffect(() => {
    if (isOpen && clause) {
      loadCounterOffer(tone);
    }
  }, [isOpen, clause, tone]);

  const loadCounterOffer = async (selectedTone) => {
    setLoading(true);
    try {
      const res = await generateCounterOffer(documentId, clause, selectedTone);
      setCounterData(res);
    } catch (err) {
      console.error("Counter-offer generation error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyClause = () => {
    if (!counterData?.counterClause) return;
    navigator.clipboard.writeText(counterData.counterClause);
    setCopiedClause(true);
    setTimeout(() => setCopiedClause(false), 2500);
  };

  const handleCopyEmail = () => {
    if (!counterData?.emailDraft) return;
    const fullText = `Subject: ${counterData.emailDraft.subject}\n\n${counterData.emailDraft.body}`;
    navigator.clipboard.writeText(fullText);
    setCopiedEmail(true);
    setTimeout(() => setCopiedEmail(false), 2500);
  };

  if (!isOpen || !clause) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200">
      <div className="glass-panel border border-slate-700/80 rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl relative overflow-hidden">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-slate-800/80 flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs uppercase font-bold tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                Negotiation Drafter
              </span>
              {clause.category && (
                <span className="text-xs text-slate-400 bg-slate-900 px-2 py-0.5 rounded-full border border-slate-800">
                  {clause.category}
                </span>
              )}
            </div>
            <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
              Counter-Offer: {clause.title}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            aria-label="Close modal"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* View Segmented Tabs & Tone Selector */}
        <div className="px-6 py-3 bg-slate-950/60 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-1 gap-1">
            <button
              onClick={() => setActiveView("comparison")}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition ${
                activeView === "comparison"
                  ? "bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Clause Comparison
            </button>
            <button
              onClick={() => setActiveView("email")}
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg transition ${
                activeView === "email"
                  ? "bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Negotiation Email Draft
            </button>
          </div>

          {/* Tone Toggle */}
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-500 font-semibold uppercase tracking-wider">
              Tone:
            </span>
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5">
              <button
                onClick={() => setTone("collaborative")}
                className={`text-[11px] font-medium px-2.5 py-1 rounded-lg transition ${
                  tone === "collaborative"
                    ? "bg-slate-800 text-amber-400 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Collaborative
              </button>
              <button
                onClick={() => setTone("firm")}
                className={`text-[11px] font-medium px-2.5 py-1 rounded-lg transition ${
                  tone === "firm"
                    ? "bg-slate-800 text-amber-400 font-bold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Firm & Standard
              </button>
            </div>
          </div>
        </div>

        {/* Modal Scroll Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-5">
          {loading ? (
            <div className="py-12 text-center">
              <div className="w-10 h-10 border-3 border-slate-800 border-t-amber-400 rounded-full animate-spin mx-auto mb-3" />
              <p className="text-white font-bold text-sm">Drafting balanced legal counter-clause...</p>
              <p className="text-slate-500 text-xs mt-1">Applying industry standard reciprocity and statutory caps</p>
            </div>
          ) : counterData ? (
            activeView === "comparison" ? (
              /* VIEW 1: SIDE-BY-SIDE CLAUSE COMPARISON */
              <div className="space-y-4">
                {/* Flaw Highlight */}
                <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-start gap-2.5 text-xs text-rose-300">
                  <svg className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <div>
                    <span className="font-bold block text-rose-200">Current Clause Vulnerability:</span>
                    <span className="leading-relaxed">{counterData.flaw}</span>
                  </div>
                </div>

                {/* Original Clause */}
                <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                      Current Wording in Contract
                    </span>
                    <span className="text-[10px] text-rose-400 font-bold bg-rose-500/10 px-2 py-0.5 rounded-full border border-rose-500/20">
                      Asymmetric
                    </span>
                  </div>
                  <p className="font-mono text-xs text-slate-400 leading-relaxed">
                    "{clause.originalText || clause.plainExplanation}"
                  </p>
                </div>

                {/* Proposed Counter-Clause */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-slate-900 to-slate-950 border border-emerald-500/30">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider">
                      Proposed Balanced Revision
                    </span>
                    <button
                      onClick={handleCopyClause}
                      className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 rounded-lg border border-emerald-500/30 transition flex items-center gap-1.5"
                    >
                      {copiedClause ? (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                          <span>Copy Clause</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="font-mono text-xs text-emerald-200 leading-relaxed">
                    "{counterData.counterClause}"
                  </p>
                </div>

                {/* Legal Justification */}
                <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 text-xs text-slate-400 leading-relaxed">
                  <span className="text-white font-semibold block mb-0.5">Commercial & Legal Precedent:</span>
                  {counterData.legalRationale}
                </div>
              </div>
            ) : (
              /* VIEW 2: NEGOTIATION EMAIL DRAFT */
              <div className="space-y-4">
                {/* Subject Line */}
                <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block">
                      Email Subject
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-white truncate mt-0.5">
                      {counterData.emailDraft?.subject}
                    </p>
                  </div>

                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(counterData.emailDraft?.subject || "");
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition text-[11px]"
                    title="Copy Subject"
                  >
                    Copy
                  </button>
                </div>

                {/* Email Body */}
                <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 relative">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">
                      Message Body ({counterData.emailDraft?.tone})
                    </span>
                    <button
                      onClick={handleCopyEmail}
                      className="text-[11px] font-bold text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 px-2.5 py-1 rounded-lg border border-amber-500/30 transition flex items-center gap-1.5"
                    >
                      {copiedEmail ? (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                          <span>Copied Email!</span>
                        </>
                      ) : (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                          </svg>
                          <span>Copy Entire Email</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-300 leading-relaxed bg-slate-950/70 p-3.5 rounded-xl border border-slate-800/80">
                    {counterData.emailDraft?.body}
                  </pre>
                </div>
              </div>
            )
          ) : null}
        </div>

        {/* Footer Actions */}
        <div className="p-4 sm:p-5 bg-slate-950 border-t border-slate-800/80 flex items-center justify-between gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-400 hover:text-white transition"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            {activeView === "comparison" ? (
              <button
                onClick={() => setActiveView("email")}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition flex items-center gap-1.5"
              >
                <span>Generate Negotiation Email</span>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                </svg>
              </button>
            ) : (
              <a
                href={`mailto:?subject=${encodeURIComponent(counterData?.emailDraft?.subject || "")}&body=${encodeURIComponent(counterData?.emailDraft?.body || "")}`}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition flex items-center gap-1.5"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <span>Open in Email Client</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default NegotiationModal;
