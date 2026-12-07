import { useState, useRef } from "react";
import { riskBadgeClasses } from "../utils/riskColors";

const AuditReportModal = ({ isOpen, onClose, document: docData }) => {
  const reportRef = useRef(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [reportTheme, setReportTheme] = useState("light"); // 'light' | 'dark'

  if (!isOpen || !docData) return null;

  const analysis = docData.analysisResult || {};
  const clauses = analysis.clauses || [];
  const dimensions = analysis.riskScore?.dimensions || [];
  const overall = analysis.riskScore?.overall || 50;
  const overallLabel = overall >= 70 ? "High" : overall >= 45 ? "Medium" : "Low";
  const docType = analysis.documentType || "Contract Document";
  const auditDate = new Date(docData.createdAt || Date.now()).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const highAndMedClauses = clauses.filter((c) => c.riskLevel !== "Low");
  const displayClauses = highAndMedClauses.length > 0 ? highAndMedClauses : clauses.slice(0, 6);
  const missingClauses = analysis.missingClauses || [];
  const compoundRisks = analysis.compoundRisks || [];

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const html2pdfModule = await import("html2pdf.js");
      const html2pdf = html2pdfModule.default || html2pdfModule;
      const element = reportRef.current;

      const safeFileName = (docData.fileName || "Contract").replace(/[^a-zA-Z0-9_\-]/g, "_");
      const opt = {
        margin: [8, 8, 8, 8],
        filename: `${safeFileName}_ClauseWise_Audit.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          logging: false,
          letterRendering: true,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"], avoid: [".avoid-break", "tr", ".risk-card"] },
      };

      await html2pdf().set(opt).from(element).save();
    } catch (err) {
      console.warn("Direct PDF download failed, falling back to window.print():", err);
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const isLight = reportTheme === "light";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl max-h-[94vh] flex flex-col rounded-3xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden">
        {/* Top Control Bar */}
        <div className="p-4 sm:px-6 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/80 backdrop-blur-md no-print">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-white font-extrabold text-sm sm:text-base">Executive Legal Audit Report</h3>
              <p className="text-[11px] text-slate-400">Export high-resolution PDF or print physical copy</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Theme Toggle */}
            <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-0.5 text-xs font-semibold">
              <button
                onClick={() => setReportTheme("light")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  isLight ? "bg-amber-500 text-slate-950 shadow-sm" : "text-slate-400 hover:text-white"
                }`}
              >
                Paper Light (Clean)
              </button>
              <button
                onClick={() => setReportTheme("dark")}
                className={`px-3 py-1.5 rounded-lg transition ${
                  !isLight ? "bg-amber-500 text-slate-950 shadow-sm" : "text-slate-400 hover:text-white"
                }`}
              >
                Dark Lux
              </button>
            </div>

            {/* Direct Download Button */}
            <button
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-lg shadow-amber-500/20 transition disabled:opacity-50 cursor-pointer"
            >
              {isGeneratingPdf ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                  <span>Generating PDF...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  <span>Download PDF</span>
                </>
              )}
            </button>

            {/* Native Print Button */}
            <button
              onClick={handlePrint}
              title="Print via Browser"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
              </svg>
            </button>

            {/* Close Button */}
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center font-bold text-xs transition cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Scrollable Document Container */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-950/60">
          <div
            ref={reportRef}
            id="clausewise-printable-report"
            style={{
              backgroundColor: isLight ? "#ffffff" : "#0b0f19",
              color: isLight ? "#0f172a" : "#f8fafc",
              borderColor: isLight ? "#e2e8f0" : "#1e293b",
            }}
            className="w-full max-w-3xl mx-auto p-8 sm:p-12 rounded-2xl shadow-xl space-y-7 border text-left font-sans transition-colors duration-200"
          >
            {/* Header: Branding & Metadata */}
            <div
              style={{ borderColor: isLight ? "#e2e8f0" : "#1e293b" }}
              className="flex items-start justify-between gap-4 pb-6 border-b"
            >
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-6 h-6 rounded-md bg-amber-500 flex items-center justify-center text-slate-950 font-black text-xs">
                    C
                  </span>
                  <span
                    style={{ color: isLight ? "#475569" : "#cbd5e1" }}
                    className="font-extrabold text-xs uppercase tracking-wider"
                  >
                    ClauseWise • Legal Audit Report
                  </span>
                </div>
                <h1
                  style={{ color: isLight ? "#0f172a" : "#ffffff" }}
                  className="text-2xl sm:text-3xl font-black tracking-tight"
                >
                  Contract Risk Assessment
                </h1>
                <p
                  style={{ color: isLight ? "#64748b" : "#94a3b8" }}
                  className="text-xs mt-1"
                >
                  Audited Document: <strong style={{ color: isLight ? "#0f172a" : "#ffffff" }}>{docData.fileName}</strong>
                </p>
              </div>

              <div className="text-right space-y-1">
                <span
                  style={{
                    backgroundColor: isLight ? "#f1f5f9" : "#1e293b",
                    color: isLight ? "#0f172a" : "#ffffff",
                    borderColor: isLight ? "#cbd5e1" : "#334155",
                  }}
                  className="inline-block px-3 py-1 rounded-full text-xs font-bold border"
                >
                  {docType}
                </span>
                <div style={{ color: isLight ? "#64748b" : "#94a3b8" }} className="text-[11px]">
                  Date: {auditDate}
                </div>
                <div style={{ color: isLight ? "#94a3b8" : "#64748b" }} className="text-[10px] font-mono">
                  REF: {docData._id}
                </div>
              </div>
            </div>

            {/* Section 1: Executive Verdict & Risk Score Dial */}
            <div
              style={{
                backgroundColor: isLight ? "#f8fafc" : "#131b2e",
                borderColor: isLight ? "#e2e8f0" : "#1e293b",
              }}
              className="p-5 rounded-xl border flex flex-col sm:flex-row items-center gap-6 avoid-break"
            >
              {/* Circular Gauge */}
              <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  <path
                    stroke={isLight ? "#e2e8f0" : "#1e293b"}
                    strokeWidth="3.8"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    stroke={overall >= 70 ? "#ef4444" : overall >= 45 ? "#f59e0b" : "#10b981"}
                    strokeDasharray={`${overall}, 100`}
                    strokeWidth="3.8"
                    strokeLinecap="round"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span
                    style={{ color: isLight ? "#0f172a" : "#ffffff" }}
                    className="text-2xl font-black leading-none"
                  >
                    {overall}
                  </span>
                  <span style={{ color: isLight ? "#64748b" : "#94a3b8" }} className="text-[9px] font-semibold">
                    /100
                  </span>
                </div>
              </div>

              {/* Summary Description */}
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    style={{
                      backgroundColor:
                        overall >= 70 ? "#fee2e2" : overall >= 45 ? "#fef3c7" : "#d1fae5",
                      color:
                        overall >= 70 ? "#991b1b" : overall >= 45 ? "#92400e" : "#065f46",
                      borderColor:
                        overall >= 70 ? "#fca5a5" : overall >= 45 ? "#fcd34d" : "#6ee7b7",
                    }}
                    className="px-2.5 py-0.5 rounded-full text-xs font-bold border"
                  >
                    {overallLabel} Risk Posture
                  </span>
                  <span style={{ color: isLight ? "#64748b" : "#94a3b8" }} className="text-xs">
                    • {clauses.length} Clauses Evaluated
                  </span>
                </div>
                <h4
                  style={{ color: isLight ? "#0f172a" : "#ffffff" }}
                  className="text-sm font-bold"
                >
                  Executive Contract Diagnosis
                </h4>
                <p
                  style={{ color: isLight ? "#334155" : "#cbd5e1" }}
                  className="text-xs leading-relaxed"
                >
                  {analysis.summary ||
                    "This document has been audited across multi-dimensional risk parameters. Key exposure points are identified below."}
                </p>
              </div>
            </div>

            {/* Section 2: Multi-Dimensional Risk Matrix */}
            <div className="space-y-2.5 avoid-break">
              <h3
                style={{ color: isLight ? "#0f172a" : "#ffffff" }}
                className="text-xs font-bold uppercase tracking-wider"
              >
                Multi-Dimensional Risk Matrix
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {dimensions.map((dim, idx) => {
                  const score = dim.score;
                  const scoreColor = score >= 70 ? "#ef4444" : score >= 45 ? "#f59e0b" : "#10b981";
                  return (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: isLight ? "#f8fafc" : "#131b2e",
                        borderColor: isLight ? "#e2e8f0" : "#1e293b",
                      }}
                      className="p-3 rounded-xl border risk-card"
                    >
                      <div
                        style={{ color: isLight ? "#64748b" : "#94a3b8" }}
                        className="text-[11px] font-medium truncate"
                      >
                        {dim.label}
                      </div>
                      <div style={{ color: scoreColor }} className="text-lg font-black mt-0.5">
                        {score}{" "}
                        <span style={{ color: isLight ? "#94a3b8" : "#64748b" }} className="text-[10px] font-normal">
                          /100
                        </span>
                      </div>
                      <div
                        style={{ backgroundColor: isLight ? "#e2e8f0" : "#1e293b" }}
                        className="w-full h-1.5 rounded-full mt-2 overflow-hidden"
                      >
                        <div
                          style={{ width: `${score}%`, backgroundColor: scoreColor }}
                          className="h-full rounded-full"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Critical Red Flags Table */}
            <div className="space-y-2.5 avoid-break">
              <h3
                style={{ color: isLight ? "#0f172a" : "#ffffff" }}
                className="text-xs font-bold uppercase tracking-wider"
              >
                Key Provisions & Red Flags Identified
              </h3>
              <div
                style={{ borderColor: isLight ? "#e2e8f0" : "#1e293b" }}
                className="overflow-hidden rounded-xl border"
              >
                <table className="w-full text-left text-xs border-collapse">
                  <thead
                    style={{
                      backgroundColor: isLight ? "#f1f5f9" : "#1e293b",
                      color: isLight ? "#475569" : "#94a3b8",
                      borderColor: isLight ? "#e2e8f0" : "#334155",
                    }}
                    className="border-b font-bold"
                  >
                    <tr>
                      <th className="py-2.5 px-3">Clause Title</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Risk Level</th>
                      <th className="py-2.5 px-3">Plain-English Impact & Caveat</th>
                    </tr>
                  </thead>
                  <tbody
                    style={{ borderColor: isLight ? "#e2e8f0" : "#1e293b" }}
                    className="divide-y"
                  >
                    {displayClauses.map((c, i) => {
                      const isHigh = c.riskLevel === "High";
                      const isMed = c.riskLevel === "Medium";
                      return (
                        <tr
                          key={i}
                          style={{
                            backgroundColor: i % 2 === 0 ? "transparent" : isLight ? "#f8fafc" : "#111827",
                          }}
                        >
                          <td
                            style={{ color: isLight ? "#0f172a" : "#ffffff" }}
                            className="py-2.5 px-3 font-semibold"
                          >
                            {c.title}
                          </td>
                          <td style={{ color: isLight ? "#64748b" : "#94a3b8" }} className="py-2.5 px-3">
                            {c.category}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              style={{
                                backgroundColor: isHigh ? "#fee2e2" : isMed ? "#fef3c7" : "#d1fae5",
                                color: isHigh ? "#991b1b" : isMed ? "#92400e" : "#065f46",
                                borderColor: isHigh ? "#fca5a5" : isMed ? "#fcd34d" : "#6ee7b7",
                              }}
                              className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border"
                            >
                              {c.riskLevel}
                            </span>
                          </td>
                          <td
                            style={{ color: isLight ? "#334155" : "#cbd5e1" }}
                            className="py-2.5 px-3 leading-relaxed"
                          >
                            {c.plainExplanation}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 4: Missing Safeguards & Compound Risks (when detected) */}
            {(missingClauses.length > 0 || compoundRisks.length > 0) && (
              <div className="space-y-3 avoid-break">
                {compoundRisks.length > 0 && (
                  <div
                    style={{
                      backgroundColor: isLight ? "#fef2f2" : "#2a1215",
                      borderColor: isLight ? "#fecaca" : "#7f1d1d",
                    }}
                    className="p-4 rounded-xl border space-y-1.5"
                  >
                    <h4
                      style={{ color: isLight ? "#991b1b" : "#fca5a5" }}
                      className="text-xs font-bold uppercase tracking-wider"
                    >
                      Compound Risk Multipliers Detected ({compoundRisks.length})
                    </h4>
                    {compoundRisks.map((cr, idx) => (
                      <p key={idx} style={{ color: isLight ? "#7f1d1d" : "#fecaca" }} className="text-xs leading-relaxed">
                        <strong>{(cr.clauses || []).join(" + ")}</strong> ({cr.dimension} +{cr.boost}): {cr.explanation}
                      </p>
                    ))}
                  </div>
                )}

                {missingClauses.length > 0 && (
                  <div
                    style={{
                      backgroundColor: isLight ? "#f8fafc" : "#131b2e",
                      borderColor: isLight ? "#e2e8f0" : "#1e293b",
                    }}
                    className="p-4 rounded-xl border space-y-2"
                  >
                    <h4
                      style={{ color: isLight ? "#0f172a" : "#ffffff" }}
                      className="text-xs font-bold uppercase tracking-wider"
                    >
                      Missing Protective Clauses ({missingClauses.length})
                    </h4>
                    <div className="space-y-1.5">
                      {missingClauses.map((mc, idx) => (
                        <div key={idx} className="text-xs leading-relaxed" style={{ color: isLight ? "#334155" : "#cbd5e1" }}>
                          <strong>{mc.title}</strong> ({mc.importance}): {mc.recommendation}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Section 5: Pre-Signing Checklist */}
            <div
              style={{
                backgroundColor: isLight ? "#fefce8" : "#1e2017",
                borderColor: isLight ? "#fef08a" : "#423c13",
              }}
              className="p-4 rounded-xl border space-y-2 avoid-break"
            >
              <h4
                style={{ color: isLight ? "#854d0e" : "#fef08a" }}
                className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Mandatory Pre-Execution Checklist
              </h4>
              <div
                style={{ color: isLight ? "#713f12" : "#fef9c3" }}
                className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs"
              >
                <div className="flex items-start gap-1.5">
                  <span className="font-bold">✓</span>
                  <span>Ensure at least 15-30 days written cure notice before declaring default.</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="font-bold">✓</span>
                  <span>Require itemized receipts and contractor bills for any deposit deductions.</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="font-bold">✓</span>
                  <span>Limit non-compete clauses to a reasonable duration and direct active competitors.</span>
                </div>
                <div className="flex items-start gap-1.5">
                  <span className="font-bold">✓</span>
                  <span>Explicitly carve out personal off-duty projects from invention assignment.</span>
                </div>
              </div>
            </div>

            {/* Footer Disclaimer */}
            <div
              style={{ borderColor: isLight ? "#e2e8f0" : "#1e293b", color: isLight ? "#94a3b8" : "#64748b" }}
              className="pt-4 border-t text-[10px] flex items-center justify-between gap-4"
            >
              <span>ClauseWise AI Contract Intelligence Engine</span>
              <span>Informational Risk Summary • Not Formal Legal Advice</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuditReportModal;
