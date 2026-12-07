import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import AppLayout from "../components/AppLayout";
import { getDocuments, getDocumentById } from "../api/documents.api";
import { analyzeLegalDocument } from "../utils/legalAnalyzer";
import { riskBadgeClasses, riskDotColor, scoreBarColor, scoreTextColor } from "../utils/riskColors";

const DEMO_LEASE_V1 = `RESIDENTIAL LEASE AGREEMENT (INITIAL DRAFT)
1. Early Termination: In the event of early termination by the tenant, a non-refundable penalty equivalent to two months rent shall be payable immediately without prior notice.
2. Security Deposit: The tenant shall pay a security deposit of three months rent. Landlord reserves the right at its sole discretion to retain the deposit for any alleged wear or damages without itemized receipts.
3. Automatic Renewal: This lease shall automatically renew for an additional 12 months minimum lock-in period unless cancelled 90 days prior, and landlord is not obligated to notify or send any reminder.
4. Indemnification: Tenant agrees to indemnify, defend and hold harmless the landlord against any and all claims and unlimited liability arising on the premises.`;

const DEMO_LEASE_V2 = `RESIDENTIAL LEASE AGREEMENT (NEGOTIATED REVISION)
1. Mutual Termination & Notice: Either party may terminate this agreement upon thirty (30) days prior written notice, with a 15-day written cure period for any alleged default before penalties apply.
2. Security Deposit Return: The refundable security deposit of two months rent shall be returned within twenty-one (21) days of vacating, with any deductions strictly supported by itemized contractor invoices excluding normal wear and tear.
3. Renewal With Reminder: This lease converts to month-to-month after the initial term unless both parties agree in writing to renew. Landlord shall send written reminder 30 days prior to expiration.
4. Balanced Liability: Each party is responsible only for direct damages caused by its own proven negligence, capped at one month rent.`;

const RISK_RANK = { High: 3, Medium: 2, Low: 1 };

const Compare = () => {
  const [searchParams] = useSearchParams();
  const initialDocA = searchParams.get("docA") || "";

  const [docs, setDocs] = useState([]);
  const [docAId, setDocAId] = useState(initialDocA);
  const [docBId, setDocBId] = useState("");
  const [docA, setDocA] = useState(null);
  const [docB, setDocB] = useState(null);
  const [demoMode, setDemoMode] = useState(false);

  useEffect(() => {
    getDocuments()
      .then((list) => {
        setDocs(list);
        if (!initialDocA && list.length >= 1) {
          setDocAId(list[0]._id);
        }
        if (list.length >= 2) {
          const second = list.find((d) => d._id !== (initialDocA || list[0]._id));
          if (second) setDocBId(second._id);
        }
      })
      .catch((err) => console.warn("Could not load docs for comparison:", err));
  }, [initialDocA]);

  useEffect(() => {
    if (demoMode || !docAId) return;
    getDocumentById(docAId).then(setDocA).catch(console.error);
  }, [docAId, demoMode]);

  useEffect(() => {
    if (demoMode || !docBId) return;
    getDocumentById(docBId).then(setDocB).catch(console.error);
  }, [docBId, demoMode]);

  const loadDemoComparison = () => {
    setDemoMode(true);
    setDocA({
      _id: "demo-v1",
      fileName: "Apartment_Lease_v1_Original.pdf",
      analysisResult: analyzeLegalDocument(DEMO_LEASE_V1, "Apartment_Lease_v1_Original.pdf", "Tenant"),
    });
    setDocB({
      _id: "demo-v2",
      fileName: "Apartment_Lease_v2_Negotiated.pdf",
      analysisResult: analyzeLegalDocument(DEMO_LEASE_V2, "Apartment_Lease_v2_Negotiated.pdf", "Tenant"),
    });
  };

  const diff = useMemo(() => {
    const resA = docA?.analysisResult;
    const resB = docB?.analysisResult;
    if (!resA || !resB) return null;

    const scoreA = resA.riskScore?.overall ?? 50;
    const scoreB = resB.riskScore?.overall ?? 50;
    const delta = scoreB - scoreA;

    const dimsA = resA.riskScore?.dimensions || [];
    const dimsB = resB.riskScore?.dimensions || [];
    const dimLabels = [...new Set([...dimsA.map((d) => d.label), ...dimsB.map((d) => d.label)])];
    const dimensionDiffs = dimLabels.map((label) => {
      const a = dimsA.find((d) => d.label === label)?.score ?? 0;
      const b = dimsB.find((d) => d.label === label)?.score ?? 0;
      return { label, a, b, delta: b - a };
    });

    const clausesA = resA.clauses || [];
    const clausesB = resB.clauses || [];
    const maxLen = Math.max(clausesA.length, clausesB.length);
    const clausePairs = [];

    for (let i = 0; i < maxLen; i++) {
      const ca = clausesA[i] || null;
      const cb = clausesB[i] || null;
      let status = "Unchanged";
      if (!ca && cb) status = "Added";
      else if (ca && !cb) status = "Removed";
      else if (ca && cb) {
        const ra = RISK_RANK[ca.riskLevel] || 1;
        const rb = RISK_RANK[cb.riskLevel] || 1;
        if (rb < ra) status = "Risk Reduced";
        else if (rb > ra) status = "Risk Escalated";
        else if (ca.originalText !== cb.originalText) status = "Modified";
      }
      clausePairs.push({ ca, cb, status });
    }

    return { scoreA, scoreB, delta, dimensionDiffs, clausePairs };
  }, [docA, docB]);

  return (
    <AppLayout>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800/80 mb-6">
        <div>
          <span className="text-[11px] uppercase tracking-wider font-bold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
            Redline & Risk Delta
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-2">
            Side-by-Side Contract Comparison
          </h1>
          <p className="text-slate-400 text-xs sm:text-sm mt-1">
            Compare two versions of an agreement or two competing offers to see exactly how risk shifts.
          </p>
        </div>

        <button
          onClick={loadDemoComparison}
          className="self-start sm:self-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs shadow-lg shadow-amber-500/20 transition cursor-pointer shrink-0"
        >
          ⚡ Load Demo: Lease v1 vs. Negotiated v2
        </button>
      </div>

      {/* Selector Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 grid md:grid-cols-2 gap-4 mb-6">
        <div>
          <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 block mb-1.5">
            Baseline Contract (Document A)
          </label>
          <select
            value={demoMode ? "" : docAId}
            onChange={(e) => {
              setDemoMode(false);
              setDocAId(e.target.value);
            }}
            className="w-full bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm rounded-xl px-3.5 py-2.5 outline-none focus:border-amber-400"
          >
            <option value="">Select Contract A...</option>
            {docs.map((d) => (
              <option key={d._id} value={d._id}>
                {d.fileName} ({d.analysisResult?.riskScore?.overall ?? "—"}/100)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-[11px] uppercase font-bold tracking-wider text-slate-400 block mb-1.5">
            Revised / Competing Contract (Document B)
          </label>
          <select
            value={demoMode ? "" : docBId}
            onChange={(e) => {
              setDemoMode(false);
              setDocBId(e.target.value);
            }}
            className="w-full bg-slate-900 border border-slate-700 text-white text-xs sm:text-sm rounded-xl px-3.5 py-2.5 outline-none focus:border-amber-400"
          >
            <option value="">Select Contract B...</option>
            {docs.map((d) => (
              <option key={d._id} value={d._id}>
                {d.fileName} ({d.analysisResult?.riskScore?.overall ?? "—"}/100)
              </option>
            ))}
          </select>
        </div>
      </div>

      {!diff ? (
        <div className="glass-panel rounded-3xl p-12 text-center max-w-lg mx-auto">
          <h3 className="text-white font-bold text-base">Select two contracts to compare</h3>
          <p className="text-slate-400 text-xs mt-1.5 mb-5">
            Pick any two documents above, upload another contract, or load our instant Lease v1 vs. Negotiated v2 demo.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={loadDemoComparison}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs hover:bg-amber-400 transition"
            >
              Load Demo Comparison
            </button>
            <Link
              to="/upload"
              className="px-4 py-2 rounded-xl bg-slate-800 text-white font-semibold text-xs hover:bg-slate-700 transition"
            >
              Upload Contract
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Score Comparison Hero */}
          <div className="grid md:grid-cols-3 gap-4">
            <div className="glass-panel rounded-2xl p-5">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Document A</span>
              <h3 className="text-white font-bold text-sm truncate mt-1" title={docA.fileName}>
                {docA.fileName}
              </h3>
              <div className="flex items-baseline gap-1 mt-3">
                <span className={`text-4xl font-black ${scoreTextColor(diff.scoreA)}`}>{diff.scoreA}</span>
                <span className="text-slate-500 text-xs">/100</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{docA.analysisResult?.documentType}</p>
            </div>

            <div className={`glass-panel rounded-2xl p-5 flex flex-col items-center justify-center text-center border ${
              diff.delta < 0
                ? "border-emerald-500/40 bg-emerald-500/5"
                : diff.delta > 0
                ? "border-rose-500/40 bg-rose-500/5"
                : "border-slate-700"
            }`}>
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">Net Risk Shift</span>
              <div className={`text-3xl sm:text-4xl font-black mt-2 ${
                diff.delta < 0 ? "text-emerald-400" : diff.delta > 0 ? "text-rose-400" : "text-amber-400"
              }`}>
                {diff.delta > 0 ? `+${diff.delta}` : diff.delta} pts
              </div>
              <p className="text-xs text-slate-300 mt-1.5 font-medium">
                {diff.delta < 0
                  ? "Document B is meaningfully safer"
                  : diff.delta > 0
                  ? "Document B introduces higher exposure"
                  : "Comparable overall risk posture"}
              </p>
            </div>

            <div className="glass-panel rounded-2xl p-5">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Document B</span>
              <h3 className="text-white font-bold text-sm truncate mt-1" title={docB.fileName}>
                {docB.fileName}
              </h3>
              <div className="flex items-baseline gap-1 mt-3">
                <span className={`text-4xl font-black ${scoreTextColor(diff.scoreB)}`}>{diff.scoreB}</span>
                <span className="text-slate-500 text-xs">/100</span>
              </div>
              <p className="text-xs text-slate-400 mt-1">{docB.analysisResult?.documentType}</p>
            </div>
          </div>

          {/* Dimension Deltas */}
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h3 className="text-white font-bold text-base">Dimension-by-Dimension Comparison</h3>
            <div className="grid sm:grid-cols-2 gap-4">
              {diff.dimensionDiffs.map((d) => (
                <div key={d.label} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{d.label}</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                      d.delta < 0
                        ? "bg-emerald-500/15 text-emerald-300"
                        : d.delta > 0
                        ? "bg-rose-500/15 text-rose-300"
                        : "bg-slate-800 text-slate-400"
                    }`}>
                      {d.delta > 0 ? `+${d.delta}` : d.delta} pts
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="w-6 text-slate-400 font-semibold">A</span>
                      <div className="flex-1 bg-slate-950 rounded-full h-2 overflow-hidden">
                        <div className={`${scoreBarColor(d.a)} h-2 rounded-full`} style={{ width: `${d.a}%` }} />
                      </div>
                      <span className="w-8 text-right font-bold text-slate-300">{d.a}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="w-6 text-amber-400 font-semibold">B</span>
                      <div className="flex-1 bg-slate-950 rounded-full h-2 overflow-hidden">
                        <div className={`${scoreBarColor(d.b)} h-2 rounded-full`} style={{ width: `${d.b}%` }} />
                      </div>
                      <span className="w-8 text-right font-bold text-white">{d.b}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Clause-by-Clause Comparison */}
          <div className="space-y-3">
            <h3 className="text-white font-bold text-base">Clause-by-Clause Risk Diff</h3>
            {diff.clausePairs.map((pair, idx) => {
              const badgeStyle =
                pair.status === "Risk Reduced"
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                  : pair.status === "Risk Escalated"
                  ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                  : pair.status === "Added"
                  ? "bg-sky-500/15 text-sky-300 border-sky-500/30"
                  : "bg-slate-800 text-slate-300 border-slate-700";

              return (
                <div key={idx} className="glass-panel rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                      Clause #{idx + 1}
                    </span>
                    <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badgeStyle}`}>
                      {pair.status}
                    </span>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80">
                      {pair.ca ? (
                        <>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-sm font-bold text-white">{pair.ca.title}</span>
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${riskBadgeClasses(pair.ca.riskLevel)}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${riskDotColor(pair.ca.riskLevel)}`} />
                              {pair.ca.riskLevel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{pair.ca.plainExplanation}</p>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Not present in Document A</p>
                      )}
                    </div>

                    <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80">
                      {pair.cb ? (
                        <>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span className="text-sm font-bold text-white">{pair.cb.title}</span>
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${riskBadgeClasses(pair.cb.riskLevel)}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${riskDotColor(pair.cb.riskLevel)}`} />
                              {pair.cb.riskLevel}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{pair.cb.plainExplanation}</p>
                        </>
                      ) : (
                        <p className="text-xs text-slate-500 italic">Removed in Document B</p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </AppLayout>
  );
};

export default Compare;
