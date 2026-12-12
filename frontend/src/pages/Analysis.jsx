import { useEffect, useState } from "react";
import { useParams, Link, useSearchParams } from "react-router-dom";
import { getDocumentById, rescoreDocument } from "../api/documents.api";
import AppLayout from "../components/AppLayout";
import ChatBox from "../components/ChatBox";
import PageLoader from "../components/PageLoader";
import ScenarioSimulator from "../components/ScenarioSimulator";
import NegotiationModal from "../components/NegotiationModal";
import KnowledgeGraph from "../components/KnowledgeGraph";
import AuditReportModal from "../components/AuditReportModal";
import RiskRadarChart from "../components/RiskRadarChart";
import { riskBadgeClasses, riskDotColor, scoreBarColor, scoreTextColor } from "../utils/riskColors";

const dimensionMeaning = {
  "Financial Risk": "Hidden costs beyond the base agreement: security deductions, late fees, escalating charges.",
  "Termination Risk": "Penalties, notice restrictions, or lock-in requirements if you exit before maturity.",
  "Privacy Risk": "Collection, processing, background verification, or sharing of your personal & financial records.",
  "Liability Risk": "Indemnification clauses determining who pays legal damages or repairs when disputes arise.",
  "Legal Restriction": "Waivers of court/class-action rights, mandatory arbitration, or restrictive covenants.",
  "Consumer Flexibility": "Auto-renewals, cancellation friction, lock-in periods, and opt-out barriers.",
  "Transparency": "Clarity of pricing, renewal reminders, and advance notice of unilateral modifications.",
  "Time Commitment": "Minimum lock-in durations, notice windows, and fixed-term obligations.",
  "Security Risk": "Exposure of sensitive data, third-party disclosures, and breach liability.",
};

const dimensionIcons = {
  "Financial Risk": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  "Termination Risk": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  ),
  "Privacy Risk": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
    </svg>
  ),
  "Liability Risk": (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  ),
};

const Analysis = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [doc, setDoc] = useState(null);
  const [loading, setLoading] = useState(true);

  const initialTab = searchParams.get("tab") || "Overview";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [clauseFilter, setClauseFilter] = useState("all");
  const [expandedClauses, setExpandedClauses] = useState({});
  const [isNegotiationOpen, setIsNegotiationOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);
  const [selectedClauseToNegotiate, setSelectedClauseToNegotiate] = useState(null);
  const [mitigatedIndices, setMitigatedIndices] = useState([]);
  const [simulatedScore, setSimulatedScore] = useState(null);
  const [rescoring, setRescoring] = useState(false);
  const [activePersona, setActivePersona] = useState(null);

  const openNegotiation = (clause) => {
    setSelectedClauseToNegotiate(clause);
    setIsNegotiationOpen(true);
  };

  useEffect(() => {
    getDocumentById(id)
      .then((loadedDoc) => {
        setDoc(loadedDoc);
        setMitigatedIndices([]);
        setSimulatedScore(null);
        setActivePersona(null);
      })
      .catch((err) => console.error("Error loading document:", err))
      .finally(() => setLoading(false));
  }, [id]);

  const runRescore = async (nextMitigated, nextPersona) => {
    const effectivePersona = nextPersona !== undefined ? nextPersona : (activePersona ?? (doc?.analysisResult?.persona || ""));
    if (nextMitigated.length === 0 && !effectivePersona && nextPersona === undefined) {
      setSimulatedScore(null);
      return;
    }
    setRescoring(true);
    try {
      const clausesList = doc?.analysisResult?.clauses || [];
      const res = await rescoreDocument(id, clausesList, nextMitigated, effectivePersona);
      setSimulatedScore(res?.riskScore || null);
    } catch (err) {
      console.error("Rescore error:", err);
    } finally {
      setRescoring(false);
    }
  };

  const toggleClauseMitigation = async (clauseIdx) => {
    const next = mitigatedIndices.includes(clauseIdx)
      ? mitigatedIndices.filter((i) => i !== clauseIdx)
      : [...mitigatedIndices, clauseIdx];
    setMitigatedIndices(next);
    if (next.length === 0 && activePersona === null) {
      setSimulatedScore(null);
      return;
    }
    await runRescore(next, activePersona ?? undefined);
  };

  const handleLivePersonaChange = async (newPersona) => {
    setActivePersona(newPersona);
    await runRescore(mitigatedIndices, newPersona);
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  const toggleClauseExpand = (index) => {
    setExpandedClauses((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  if (loading && !doc) {
    return (
      <AppLayout>
        <PageLoader />
      </AppLayout>
    );
  }

  if (!doc) {
    return (
      <AppLayout>
        <div className="glass-panel rounded-2xl p-12 text-center max-w-md mx-auto my-12">
          <p className="text-white font-bold text-lg">Document Not Found</p>
          <p className="text-slate-400 text-sm mt-1 mb-5">
            This document may have been deleted or moved.
          </p>
          <Link
            to="/dashboard"
            className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-semibold text-xs hover:bg-amber-400 transition"
          >
            Back to Dashboard
          </Link>
        </div>
      </AppLayout>
    );
  }

  const result = doc.analysisResult || {};
  const activeRiskScore = simulatedScore || result.riskScore || {};
  const originalOverall = result.riskScore?.overall ?? 62;
  const overall = activeRiskScore.overall ?? originalOverall;
  const overallLabel = overall >= 65 ? "High" : overall >= 40 ? "Moderate" : "Low";
  const clauses = result.clauses || [];
  const flashcards = result.flashcards || [];
  const compoundRisks = result.compoundRisks || [];
  const missingClauses = result.missingClauses || [];
  const extractedAmounts = result.entitiesSummary?.amounts?.length
    ? result.entitiesSummary.amounts
    : [...new Set(clauses.flatMap((c) => c.entities?.amounts || []))].slice(0, 10);
  const extractedDurations = result.entitiesSummary?.durations?.length
    ? result.entitiesSummary.durations
    : [...new Set(clauses.flatMap((c) => c.entities?.durations || []))].slice(0, 10);

  const filteredClauses = clauses.filter((c) => {
    if (clauseFilter === "all") return true;
    return c.riskLevel?.toLowerCase() === clauseFilter.toLowerCase();
  });

  return (
    <AppLayout>
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-800/80">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-white transition group"
        >
          <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          <span>Back to Contracts</span>
        </Link>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Live Persona Switcher for Presentation Demo */}
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">View as:</span>
            <select
              value={activePersona !== null ? activePersona : (result.persona || "")}
              onChange={(e) => handleLivePersonaChange(e.target.value)}
              className="bg-transparent text-amber-400 text-xs font-bold outline-none cursor-pointer"
            >
              <option value="" className="bg-slate-900 text-white">Balanced</option>
              <option value="Tenant" className="bg-slate-900 text-white">Tenant</option>
              <option value="Employee" className="bg-slate-900 text-white">Employee</option>
              <option value="Student" className="bg-slate-900 text-white">Student</option>
              <option value="Freelancer" className="bg-slate-900 text-white">Freelancer</option>
              <option value="Small Business Owner" className="bg-slate-900 text-white">SMB Owner</option>
              <option value="Investor" className="bg-slate-900 text-white">Investor</option>
              <option value="Parent" className="bg-slate-900 text-white">Parent</option>
              <option value="Senior Citizen" className="bg-slate-900 text-white">Senior Citizen</option>
            </select>
          </div>

          <Link
            to={`/compare?docA=${id}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-amber-500/40 text-slate-300 hover:text-amber-300 text-xs font-medium transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            <span>Compare</span>
          </Link>

          <button
            onClick={() => window.print()}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white text-xs font-medium transition"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {/* Hero Document Header with Overall Risk Meter */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8 relative overflow-hidden mb-6">
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-amber-500/10 via-amber-600/5 to-transparent rounded-bl-full pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div className="min-w-0 flex-1 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20 uppercase tracking-wide">
                {result.documentType || "Legal Contract"}
              </span>
              {result.persona && (
                <span className="text-[11px] font-bold text-sky-300 bg-sky-500/10 px-2.5 py-0.5 rounded-full border border-sky-500/20">
                  Persona: {result.persona}
                </span>
              )}
              <span className="text-slate-500 text-xs">•</span>
              <span className="text-slate-400 text-xs">
                Audited on {new Date(doc.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight break-words break-all">
              {doc.fileName}
            </h1>
            <p className="text-slate-400 text-xs sm:text-sm mt-2 leading-relaxed">
              AI-driven multi-dimensional risk audit. Review obligations, compound liabilities, and suggested revisions.
            </p>
          </div>

          {/* Action CTAs & Radial Risk Score Gauge Widget */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 shrink-0">
            <button
              onClick={() => setIsAuditModalOpen(true)}
              className="px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-extrabold text-xs sm:text-sm flex items-center gap-2.5 shadow-lg shadow-amber-500/20 hover:shadow-amber-500/35 transition cursor-pointer whitespace-nowrap"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span>Export Audit Report (PDF)</span>
            </button>

            {/* Radial Risk Score Gauge Widget */}
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-slate-900/80 border border-slate-800 shadow-xl">
              {/* Circular Gauge */}
              <div className="relative w-16 h-16 flex items-center justify-center">
                <svg className="w-16 h-16 transform -rotate-90" viewBox="0 0 36 36">
                  <path
                    className="text-slate-800"
                    strokeWidth="3.5"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                  <path
                    className={overall >= 60 ? "text-rose-500" : overall >= 40 ? "text-amber-400" : "text-emerald-400"}
                    strokeDasharray={`${overall}, 100`}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="none"
                    d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
                  <span className="text-base font-extrabold text-white">{overall}</span>
                  <span className="text-[9px] text-slate-400">/100</span>
                </div>
              </div>

              <div>
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${riskBadgeClasses(overallLabel)}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${riskDotColor(overallLabel)}`} />
                  <span>{overallLabel} Risk</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-1 max-w-[140px] leading-tight">
                  {overall >= 60
                    ? "Requires targeted negotiation"
                    : overall >= 40
                    ? "Standard with minor caveats"
                    : "Fair & balanced terms"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Segmented Tab Navigation Controls */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-slate-800/80 mb-6">
        {[
          {
            id: "Overview",
            label: "Overview",
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            ),
          },
          {
            id: "Clauses",
            label: "Clauses",
            badge: clauses.length,
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            ),
          },
          {
            id: "Knowledge Graph",
            label: "Knowledge Graph",
            badge: "2D Force",
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            ),
          },
          {
            id: "Scenario Simulator",
            label: "Scenario Sandbox",
            badge: "Interactive",
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            ),
          },
          {
            id: "Flashcards",
            label: "Flashcards",
            badge: flashcards.length,
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            ),
          },
          {
            id: "Chat",
            label: "AI Legal Assistant",
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
              </svg>
            ),
          },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 shrink-0 ${
                isActive
                  ? "bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20"
                  : "text-slate-400 hover:text-white hover:bg-slate-900/60"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.badge === "number" && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isActive ? "bg-slate-950/20 text-slate-950" : "bg-slate-800 text-slate-300"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div>
        {/* OVERVIEW TAB */}
        {activeTab === "Overview" && (
          <div className="space-y-6">
            {/* Executive AI Summary Card */}
            <div className="glass-panel rounded-3xl p-6 sm:p-7 relative overflow-hidden border-l-4 border-l-amber-400">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <h2 className="text-white font-bold text-base">Executive Plain-Language Summary</h2>
                </div>
                <span className="text-[11px] text-amber-400/90 font-semibold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                  AI Generated
                </span>
              </div>

              <p className="text-slate-300 text-sm sm:text-base leading-relaxed mt-2">
                {result.summary || "No executive summary available for this contract."}
              </p>

              {/* Quick Negotiation Advice Callout */}
              <div className="mt-5 p-4 rounded-2xl bg-slate-900/80 border border-slate-800/80 flex items-start gap-3">
                <div className="p-1 rounded-lg bg-amber-500/20 text-amber-400 shrink-0 mt-0.5">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="flex-1 text-xs text-slate-300 leading-relaxed">
                  <span className="text-white font-semibold">Recommended Negotiation Action:</span>{" "}
                  {clauses.length > 0
                    ? `Review "${(clauses.find((c) => c.riskLevel?.toLowerCase() === "high") || clauses[0]).title}" and other flagged clauses in this ${result.documentType || "agreement"} before signing.`
                    : `Review the key obligations and termination terms in this ${result.documentType || "agreement"} before signing.`}
                </div>
                <button
                  onClick={() => {
                    const target = clauses.find((c) => c.riskLevel?.toLowerCase() === "high") || clauses[0];
                    if (target) openNegotiation(target);
                  }}
                  className="self-start sm:self-center px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md shadow-amber-500/20 transition flex items-center gap-1.5 shrink-0"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  <span>Draft Counter-Offer</span>
                </button>
              </div>
            </div>

            {/* Multi-Dimensional Risk Matrix + Radar Chart */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-white font-bold text-base tracking-tight">Multi-Dimensional Risk Matrix</h3>
                  <p className="text-slate-400 text-xs mt-0.5">
                    Deconstructed across critical MCISF legal vulnerability categories.
                  </p>
                </div>
              </div>

              <div className="grid lg:grid-cols-3 gap-5 items-stretch">
                <RiskRadarChart
                  dimensions={activeRiskScore.dimensions || []}
                  baselineDimensions={mitigatedIndices.length > 0 ? result.riskScore?.dimensions : null}
                />

                <div className="lg:col-span-2 grid sm:grid-cols-2 gap-4">
                  {activeRiskScore.dimensions?.map((d, i) => {
                  const score = d.score || 0;
                  const severity = score >= 65 ? "High" : score >= 40 ? "Moderate" : "Low";

                  return (
                    <div
                      key={i}
                      className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between group"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <span className="p-1.5 rounded-lg bg-slate-900 text-amber-400 border border-slate-800">
                              {dimensionIcons[d.label] || (
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                                </svg>
                              )}
                            </span>
                            <span className="text-slate-300 text-xs font-semibold">{d.label}</span>
                          </div>

                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${riskBadgeClasses(severity)}`}>
                            {severity}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-1 mt-3">
                          <span className={`text-3xl font-extrabold ${scoreTextColor(score)}`}>
                            {score}
                          </span>
                          <span className="text-slate-500 text-xs">/100</span>
                        </div>

                        {/* Animated Progress Bar */}
                        <div className="w-full bg-slate-900 rounded-full h-1.5 mt-2.5 mb-3 overflow-hidden">
                          <div
                            className={`${scoreBarColor(score)} h-1.5 rounded-full transition-all duration-700`}
                            style={{ width: `${score}%` }}
                          />
                        </div>
                      </div>

                      <p className="text-slate-400 text-xs leading-snug pt-2 border-t border-slate-800/60">
                        {dimensionMeaning[d.label] || "Risk dimension calculated from contract clauses."}
                      </p>
                    </div>
                  );
                })}
                </div>
              </div>
            </div>

            {/* Compound Risk Multipliers (MCISF / Neo4j) */}
            {compoundRisks.length > 0 && (
              <div className="glass-panel rounded-3xl p-6 border border-rose-500/30 bg-rose-500/5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold uppercase">
                      Compound Traps ({compoundRisks.length})
                    </span>
                    <h3 className="text-white font-bold text-base">Escalating Clause Interactions</h3>
                  </div>
                </div>
                <div className="grid md:grid-cols-2 gap-3">
                  {compoundRisks.map((cr, i) => (
                    <div key={i} className="p-4 rounded-2xl bg-slate-950/70 border border-rose-500/20 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-rose-300">
                          {(cr.clauses || []).join(" + ")}
                        </span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                          {cr.dimension} +{cr.boost}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">{cr.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Missing Protections / Gap Detector & Extracted Entities */}
            {(missingClauses.length > 0 || extractedAmounts.length > 0 || extractedDurations.length > 0) && (
              <div className="grid lg:grid-cols-3 gap-5">
                {missingClauses.length > 0 && (
                  <div className="lg:col-span-2 glass-panel rounded-3xl p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-white font-bold text-base">Missing Safeguards & Protection Gaps</h3>
                        <p className="text-slate-400 text-xs mt-0.5">
                          Protective terms expected for a {result.documentType || "contract"} that were not found.
                        </p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
                        {missingClauses.length} Gaps
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {missingClauses.map((gap, idx) => (
                        <div key={idx} className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">{gap.title}</span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${riskBadgeClasses(gap.importance)}`}>
                              {gap.importance} Priority
                            </span>
                          </div>
                          <p className="text-xs text-slate-400">{gap.description}</p>
                          <p className="text-xs text-emerald-300 font-medium">
                            Suggested Fix: {gap.recommendation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(extractedAmounts.length > 0 || extractedDurations.length > 0) && (
                  <div className="glass-panel rounded-3xl p-6 space-y-4">
                    <div>
                      <h3 className="text-white font-bold text-base">Key Figures & Timelines</h3>
                      <p className="text-slate-400 text-xs mt-0.5">
                        Monetary benchmarks and notice/lock-in windows extracted from verbatim clauses.
                      </p>
                    </div>
                    {extractedAmounts.length > 0 && (
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-amber-400 block mb-2">
                          Monetary Amounts
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {extractedAmounts.map((amt, i) => (
                            <span key={i} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-amber-300">
                              {amt}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {extractedDurations.length > 0 && (
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-sky-400 block mb-2">
                          Timeframes & Deadlines
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {extractedDurations.map((dur, i) => (
                            <span key={i} className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-sky-300">
                              {dur}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* CLAUSES TAB */}
        {activeTab === "Clauses" && (
          <div className="space-y-4">
            {/* Interactive What-If Risk Mitigation Banner */}
            {mitigatedIndices.length > 0 && (
              <div className="glass-panel rounded-2xl p-4 border border-emerald-500/30 bg-emerald-500/5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-500/30">
                    What-If Simulation Active
                  </span>
                  <span className="text-xs sm:text-sm text-slate-200">
                    Mitigating <strong>{mitigatedIndices.length}</strong> clause{mitigatedIndices.length > 1 ? "s" : ""} shifts risk score from{" "}
                    <strong className="text-rose-300">{originalOverall}</strong> to{" "}
                    <strong className="text-emerald-400">{rescoring ? "..." : overall}</strong>
                    {!rescoring && overall < originalOverall && (
                      <span className="text-emerald-400 font-bold ml-1">(-{originalOverall - overall} pts)</span>
                    )}
                  </span>
                </div>
                <button
                  onClick={() => {
                    setMitigatedIndices([]);
                    setSimulatedScore(null);
                  }}
                  className="text-xs font-semibold text-slate-300 hover:text-white bg-slate-900 border border-slate-700 px-3 py-1.5 rounded-lg transition"
                >
                  Reset Simulation
                </button>
              </div>
            )}

            {/* Filter Pills Bar */}
            <div className="flex items-center justify-between flex-wrap gap-3 pb-2">
              <div className="flex items-center gap-1.5 bg-slate-900/80 border border-slate-800 rounded-xl p-1">
                {["all", "high", "medium", "low"].map((risk) => (
                  <button
                    key={risk}
                    onClick={() => setClauseFilter(risk)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg capitalize transition ${
                      clauseFilter === risk
                        ? "bg-amber-500 text-slate-950 font-bold shadow-md shadow-amber-500/20"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {risk === "all" ? `All (${clauses.length})` : risk}
                  </button>
                ))}
              </div>

              <span className="text-xs text-slate-500">
                Click any clause card to inspect original contract language
              </span>
            </div>

            {/* Clauses List */}
            {filteredClauses.length === 0 ? (
              <div className="glass-panel rounded-2xl p-10 text-center text-slate-400 text-sm">
                No clauses found matching the "{clauseFilter}" risk filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredClauses.map((clause, idx) => {
                  const originalIdx = clauses.indexOf(clause);
                  const isMitigated = mitigatedIndices.includes(originalIdx);
                  const isExpanded = !!expandedClauses[idx];
                  return (
                    <div
                      key={idx}
                      className={`glass-panel rounded-2xl p-5 transition-all duration-200 ${
                        isMitigated ? "border-emerald-500/40 bg-emerald-500/5" : "hover:border-slate-700"
                      }`}
                    >
                      <div
                        onClick={() => toggleClauseExpand(idx)}
                        className="flex items-start justify-between gap-4 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span className="text-white font-bold text-sm sm:text-base">
                              {clause.title}
                            </span>
                            {clause.category && (
                              <span className="text-[10px] font-semibold text-slate-400 bg-slate-800/80 px-2 py-0.5 rounded-md border border-slate-700">
                                {clause.category}
                              </span>
                            )}
                            {isMitigated && (
                              <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-500/30">
                                Simulated Mitigated
                              </span>
                            )}
                          </div>
                          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                            {clause.plainExplanation}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
                          {clause.riskLevel !== "Low" && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleClauseMitigation(originalIdx);
                              }}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold transition ${
                                isMitigated
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                  : "bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700"
                              }`}
                              title="Simulate negotiating/mitigating this clause to preview risk score impact"
                            >
                              <span>{isMitigated ? "✓ Mitigated" : "Simulate Fix"}</span>
                            </button>
                          )}

                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openNegotiation(clause);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 hover:text-amber-300 border border-amber-500/30 text-xs font-semibold transition shadow-sm"
                            title="Draft counter-clause & negotiation email"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                            </svg>
                            <span className="hidden sm:inline">Negotiate</span>
                          </button>

                          <span className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border font-semibold ${riskBadgeClasses(isMitigated ? "Low" : clause.riskLevel)}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${riskDotColor(isMitigated ? "Low" : clause.riskLevel)}`} />
                            <span>{isMitigated ? "Low" : clause.riskLevel}</span>
                          </span>

                          <button
                            type="button"
                            className="p-1 rounded-lg text-slate-400 hover:text-white transition"
                            aria-label="Expand clause details"
                          >
                            <svg
                              className={`w-4 h-4 transform transition-transform duration-200 ${isExpanded ? "rotate-180" : ""}`}
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      {/* Expandable Original Legal Text Drawer */}
                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t border-slate-800/80 animate-in fade-in duration-200">
                          <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800/90 font-mono text-xs text-slate-400 leading-relaxed whitespace-pre-wrap">
                            <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider block mb-1">
                              Original Legal Verbatim:
                            </span>
                            {clause.originalText || "Verbatim text extracted from scan."}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* FLASHCARDS TAB */}
        {activeTab === "Flashcards" && (
          <div>
            <div className="mb-4">
              <h3 className="text-white font-bold text-base">Key Clause Flashcards</h3>
              <p className="text-slate-400 text-xs mt-0.5">
                Click any flashcard to flip between the practical question and the AI plain-English answer.
              </p>
            </div>

            {flashcards.length === 0 ? (
              <div className="glass-panel rounded-2xl p-10 text-center text-slate-400 text-sm">
                No flashcards generated for this document.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {flashcards.map((card, i) => (
                  <InteractiveFlashcard
                    key={i}
                    index={i + 1}
                    total={flashcards.length}
                    question={card.question}
                    answer={card.answer}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* KNOWLEDGE GRAPH TAB */}
        {activeTab === "Knowledge Graph" && (
          <KnowledgeGraph
            document={doc}
            onNegotiateClause={openNegotiation}
          />
        )}

        {/* SCENARIO SIMULATOR TAB */}
        {activeTab === "Scenario Simulator" && (
          <ScenarioSimulator
            documentId={id}
            documentContext={result}
            onSwitchToChat={() => handleTabChange("Chat")}
          />
        )}

        {/* CHAT TAB */}
        {activeTab === "Chat" && (
          <div className="max-w-3xl mx-auto">
            <ChatBox documentId={id} documentContext={result} />
          </div>
        )}
      </div>

      {/* Negotiation Modal */}
      <NegotiationModal
        isOpen={isNegotiationOpen}
        onClose={() => setIsNegotiationOpen(false)}
        clause={selectedClauseToNegotiate}
        documentId={id}
      />

      {/* Executive Audit Report Modal */}
      <AuditReportModal
        isOpen={isAuditModalOpen}
        onClose={() => setIsAuditModalOpen(false)}
        document={doc}
      />
    </AppLayout>
  );
};

// Interactive 3D Flip Flashcard Component
const InteractiveFlashcard = ({ index, total, question, answer }) => {
  const [flipped, setFlipped] = useState(false);

  return (
    <div
      onClick={() => setFlipped(!flipped)}
      className="perspective-1000 h-[250px] cursor-pointer group select-none"
    >
      <div
        className={`relative w-full h-full rounded-2xl transition-transform duration-500 preserve-3d ${
          flipped ? "rotate-y-180" : ""
        }`}
      >
        {/* FRONT FACE (Question) */}
        <div className="absolute inset-0 w-full h-full rounded-2xl p-6 flex flex-col justify-between backface-hidden border border-slate-800 bg-slate-900/80 hover:border-amber-500/40 shadow-lg transition-colors">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                Card {index} of {total}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">Click to flip</span>
            </div>

            <h4 className="text-white font-bold text-sm sm:text-base leading-snug mt-2">
              {question}
            </h4>
          </div>

          <div className="pt-4 border-t border-slate-800/60 flex items-center justify-between text-xs text-amber-400 font-semibold group-hover:translate-x-0.5 transition-transform">
            <span>Reveal Plain Answer</span>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </div>
        </div>

        {/* BACK FACE (Answer) - oriented 180deg so when container flips 180deg it displays forward & un-mirrored */}
        <div className="absolute inset-0 w-full h-full rounded-2xl p-6 flex flex-col justify-between backface-hidden rotate-y-180 border border-emerald-500/40 bg-slate-900/95 shadow-xl shadow-emerald-500/10">
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                Clause Answer
              </span>
              <span className="text-[11px] text-slate-500 font-medium">Click to return</span>
            </div>

            <p className="text-slate-200 font-medium text-xs sm:text-sm leading-relaxed mt-2 max-h-[120px] overflow-y-auto">
              {answer}
            </p>
          </div>

          <div className="pt-4 border-t border-slate-800/60 flex items-center justify-between text-xs text-slate-400 font-medium">
            <span>Flip back to question</span>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Analysis;
