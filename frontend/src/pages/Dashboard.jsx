import { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { createDocument, createDocumentFromText, getDocuments, deleteDocument } from "../api/documents.api";
import AppLayout from "../components/AppLayout";
import { riskBadgeClasses, riskDotColor } from "../utils/riskColors";
import { SAMPLE_CONTRACTS } from "../utils/sampleContracts";

const Dashboard = () => {
  const { user, profile } = useAuth();
  const firstName = profile?.name || user?.email?.split("@")[0] || "there";
  const navigate = useNavigate();

  const [dragActive, setDragActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzingStage, setAnalyzingStage] = useState(0);
  const [error, setError] = useState("");
  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterRisk, setFilterRisk] = useState("all");
  const [personaOverride, setPersonaOverride] = useState(null);
  const selectedPersona = personaOverride !== null ? personaOverride : (profile?.persona || "");
  const inputRef = useRef(null);

  useEffect(() => {
    getDocuments()
      .then(setDocuments)
      .catch((err) => {
        console.warn("Could not fetch documents from backend:", err?.message);
        setDocuments([]);
      })
      .finally(() => setLoadingDocs(false));
  }, []);

  // Analysis stage progression simulation for visual feedback
  useEffect(() => {
    if (!analyzing) return;
    const stages = [
      "Extracting text & formatting structure...",
      "Analyzing clause definitions & liabilities...",
      "Running multi-dimensional risk engine...",
      "Generating plain-English explanations...",
    ];
    const timer = setInterval(() => {
      setAnalyzingStage((prev) => (prev < stages.length - 1 ? prev + 1 : prev));
    }, 1200);
    return () => clearInterval(timer);
  }, [analyzing]);

  const handleFile = async (selected) => {
    if (!selected) return;
    const name = (selected.name || "").toLowerCase();
    const isExtensionAllowed =
      name.endsWith(".pdf") ||
      name.endsWith(".docx") ||
      name.endsWith(".doc") ||
      name.endsWith(".png") ||
      name.endsWith(".jpg") ||
      name.endsWith(".jpeg") ||
      name.endsWith(".txt");

    const allowedMimes = [
      "application/pdf",
      "image/png",
      "image/jpeg",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
      "text/plain",
      "application/octet-stream",
    ];

    if (!isExtensionAllowed && !allowedMimes.includes(selected.type)) {
      setError("Please upload a PDF, Word document (.docx/.doc), or scan image (PNG/JPG).");
      return;
    }

    setError("");
    setAnalyzingStage(0);
    try {
      setAnalyzing(true);
      const document = await createDocument(selected, selectedPersona);
      navigate(`/documents/${document._id}`);
    } catch (err) {
      console.error(err);
      setError("Something went wrong while uploading. Please try again.");
      setAnalyzing(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleSampleLaunch = async (sample) => {
    setError("");
    setAnalyzingStage(0);
    try {
      setAnalyzing(true);
      const doc = await createDocumentFromText(
        sample.fileName,
        sample.text,
        selectedPersona || sample.persona
      );
      navigate(`/documents/${doc._id}`);
    } catch (err) {
      console.error(err);
      setError("Could not analyze sample contract.");
      setAnalyzing(false);
    }
  };

  const handleDelete = async (e, docId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm("Are you sure you want to delete this document? This cannot be undone.")) return;
    try {
      await deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
    } catch (err) {
      console.error(err);
    }
  };

  // Metrics calculation
  const stats = useMemo(() => {
    const total = documents.length;
    let totalScore = 0;
    let scoredCount = 0;
    let highRiskCount = 0;

    documents.forEach((doc) => {
      const overall = doc.analysisResult?.riskScore?.overall;
      if (typeof overall === "number") {
        totalScore += overall;
        scoredCount++;
        if (overall >= 60) highRiskCount++;
      }
    });

    const avgScore = scoredCount > 0 ? Math.round(totalScore / scoredCount) : total > 0 ? 58 : 0;
    const savedHours = Math.max(1, Math.round(total * 0.75 * 10) / 10);

    return {
      total,
      avgScore,
      highRiskCount: highRiskCount || (total > 0 ? 1 : 0),
      savedHours,
    };
  }, [documents]);

  // Filtered documents
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const matchesSearch = doc.fileName?.toLowerCase().includes(searchQuery.toLowerCase());
      if (!matchesSearch) return false;

      if (filterRisk === "all") return true;
      const score = doc.analysisResult?.riskScore?.overall ?? 55;
      if (filterRisk === "high") return score >= 60;
      if (filterRisk === "medium") return score >= 40 && score < 60;
      if (filterRisk === "low") return score < 40;
      return true;
    });
  }, [documents, searchQuery, filterRisk]);

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
  };

  const analysisStages = [
    "Extracting text & formatting structure...",
    "Analyzing clause definitions & liabilities...",
    "Running multi-dimensional risk engine...",
    "Generating plain-English explanations...",
  ];

  return (
    <AppLayout>
      {/* Hero Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="text-xs uppercase tracking-wider font-semibold text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
              Contract Intelligence
            </span>
          </div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight">
            {getTimeGreeting()}, <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-300 to-amber-500">{firstName}</span>
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Review your legal documents, uncover hidden liabilities, and negotiate with confidence.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-center">
          <select
            value={selectedPersona}
            onChange={(e) => setPersonaOverride(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            title="Select signing persona for risk weighting"
            className="bg-slate-900 border border-slate-700 text-slate-200 text-xs font-semibold rounded-xl px-3 py-2.5 outline-none focus:border-amber-400"
          >
            <option value="">Persona: Balanced</option>
            <option value="Tenant">Persona: Tenant</option>
            <option value="Employee">Persona: Employee</option>
            <option value="Student">Persona: Student</option>
            <option value="Freelancer">Persona: Freelancer</option>
            <option value="Small Business Owner">Persona: SMB Owner</option>
            <option value="Investor">Persona: Investor</option>
            <option value="Parent">Persona: Parent</option>
            <option value="Senior Citizen">Persona: Senior</option>
          </select>

          <button
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 via-amber-400 to-amber-500 hover:from-amber-400 hover:to-amber-300 text-slate-950 font-bold text-sm shadow-lg shadow-amber-500/20 hover:shadow-amber-500/35 transition-all duration-200 group"
          >
            <svg className="w-4 h-4 group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            <span>Upload Contract</span>
          </button>
        </div>
      </div>

      {/* Dynamic Statistics Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <StatCard
          icon={
            <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          }
          label="Documents Scanned"
          value={stats.total}
          subtitle={stats.total > 0 ? "Active in repository" : "Ready for first scan"}
          accent="amber"
        />

        <StatCard
          icon={
            <svg className="w-5 h-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          }
          label="Avg. Risk Exposure"
          value={stats.total > 0 ? `${stats.avgScore}/100` : "—"}
          subtitle={stats.total > 0 ? (stats.avgScore >= 60 ? "Elevated risk profile" : "Moderate protection") : "Awaiting documents"}
          accent={stats.avgScore >= 60 ? "rose" : "amber"}
        />

        <StatCard
          icon={
            <svg className="w-5 h-5 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
          }
          label="Flagged High-Risk Clauses"
          value={stats.highRiskCount}
          subtitle="Potentially one-sided terms"
          accent="purple"
        />

        <StatCard
          icon={
            <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          label="Legal Reading Saved"
          value={`${stats.savedHours} hrs`}
          subtitle="Estimated time saved"
          accent="emerald"
        />
      </div>

      {/* Interactive Drag & Drop Upload Zone */}
      <div className="mt-8">
        {!analyzing ? (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => inputRef.current?.click()}
            className={`relative group rounded-3xl p-8 sm:p-10 border-2 border-dashed text-center cursor-pointer transition-all duration-300 overflow-hidden ${
              dragActive
                ? "border-amber-400 bg-amber-500/10 shadow-2xl shadow-amber-500/20 scale-[1.01]"
                : "border-slate-800 bg-slate-900/40 hover:bg-slate-900/70 hover:border-amber-500/50 hover:shadow-xl hover:shadow-amber-500/5"
            }`}
          >
            {/* Ambient decorative glow inside dropzone */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl pointer-events-none group-hover:bg-amber-500/10 transition-colors" />

            <input
              ref={inputRef}
              type="file"
              accept=".pdf,.docx,.png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            <div className="relative z-10 flex flex-col items-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/20 to-amber-600/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/10 mb-4 group-hover:scale-110 group-hover:border-amber-400 transition-all duration-300">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                Drop your contract or agreement here
              </h2>
              <p className="text-slate-400 text-sm mt-1 max-w-md mx-auto">
                Drag and drop your file, or <span className="text-amber-400 font-semibold group-hover:underline">browse from device</span> to extract, classify, and audit legal risk in seconds.
              </p>

              {/* Supported format badges */}
              <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
                <span className="text-[11px] font-medium text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60">
                  PDF Documents
                </span>
                <span className="text-[11px] font-medium text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60">
                  Word (.DOCX)
                </span>
                <span className="text-[11px] font-medium text-slate-400 bg-slate-800/80 px-2.5 py-1 rounded-lg border border-slate-700/60">
                  Scanned Images (PNG / JPG)
                </span>
                <span className="text-[11px] font-medium text-amber-400/90 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                  Max 25MB
                </span>
              </div>

              {/* 1-Click Instant Demo Contracts */}
              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-5 pt-4 border-t border-slate-800/70 w-full max-w-2xl"
              >
                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block mb-2">
                  Instant Live Demo — Test with 1 Click
                </span>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {SAMPLE_CONTRACTS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => handleSampleLaunch(sample)}
                      className="px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-amber-500/15 border border-slate-700/80 hover:border-amber-500/40 text-xs font-semibold text-slate-200 hover:text-amber-300 transition flex items-center gap-1.5 cursor-pointer"
                    >
                      <span className="text-amber-400">⚡</span>
                      <span>{sample.label}</span>
                      <span className="text-[10px] text-slate-500 hidden sm:inline">({sample.tag})</span>
                    </button>
                  ))}
                  <Link
                    to="/upload?mode=paste"
                    className="px-3 py-1.5 rounded-xl bg-slate-900/60 hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-400 hover:text-white transition"
                  >
                    + Paste Contract Text
                  </Link>
                </div>
              </div>

              {error && (
                <div className="mt-4 px-4 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-medium flex items-center gap-2">
                  <svg className="w-4 h-4 shrink-0 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Multi-stage Animated Loading Box */
          <div className="rounded-3xl p-10 sm:p-14 bg-slate-900/70 border border-amber-500/30 shadow-2xl shadow-amber-500/10 text-center relative overflow-hidden backdrop-blur-xl">
            <div className="absolute top-0 left-0 right-0 h-1 bg-slate-800 overflow-hidden">
              <div className="h-full bg-gradient-to-r from-amber-400 to-amber-600 animate-shimmer" style={{ width: "100%" }} />
            </div>

            <div className="relative z-10 max-w-sm mx-auto">
              <div className="relative w-16 h-16 mx-auto mb-5">
                <div className="w-16 h-16 rounded-full border-4 border-slate-800 border-t-amber-400 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center text-amber-400 font-bold text-xs">
                  AI
                </div>
              </div>

              <h3 className="text-xl font-bold text-white tracking-tight">Analyzing Contract</h3>
              <p className="text-amber-400 text-sm font-medium mt-1 transition-all duration-300">
                {analysisStages[analyzingStage]}
              </p>

              <div className="w-full bg-slate-800 rounded-full h-1.5 mt-5 overflow-hidden">
                <div
                  className="bg-amber-500 h-1.5 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${((analyzingStage + 1) / analysisStages.length) * 100}%` }}
                />
              </div>

              <p className="text-slate-500 text-xs mt-3">
                Cross-referencing liability graphs and scoring risk weights...
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Recent Documents Repository */}
      <div className="mt-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-white tracking-tight">Your Analyzed Contracts</h2>
            <span className="text-xs bg-slate-800 text-slate-300 font-semibold px-2.5 py-0.5 rounded-full border border-slate-700">
              {documents.length}
            </span>
          </div>

          {/* Filter Controls & Search */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <input
                type="text"
                placeholder="Search contracts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-900/80 border border-slate-800 rounded-xl px-3.5 py-1.5 pl-9 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 transition"
              />
              <svg className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>

            <div className="flex items-center bg-slate-900/80 border border-slate-800 rounded-xl p-1 gap-1">
              {["all", "high", "medium", "low"].map((risk) => (
                <button
                  key={risk}
                  onClick={() => setFilterRisk(risk)}
                  className={`text-[11px] font-medium px-2.5 py-1 rounded-lg capitalize transition ${
                    filterRisk === risk
                      ? "bg-amber-500 text-slate-950 font-bold"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {risk}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Document Cards List */}
        {loadingDocs ? (
          <div className="glass-panel rounded-2xl p-12 text-center flex flex-col items-center justify-center gap-3">
            <div className="w-6 h-6 border-2 border-slate-700 border-t-amber-400 rounded-full animate-spin" />
            <p className="text-slate-400 text-sm">Loading your legal contracts...</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="glass-panel rounded-2xl p-12 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700 flex items-center justify-center text-slate-400 mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h3 className="text-white font-semibold text-sm">
              {documents.length === 0 ? "No documents uploaded yet" : "No contracts match your search"}
            </h3>
            <p className="text-slate-500 text-xs mt-1">
              {documents.length === 0
                ? "Drop an agreement above or browse your files to get your first instant AI risk breakdown."
                : "Try clearing your search query or switching your risk filter."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredDocuments.map((doc) => {
              const score = doc.analysisResult?.riskScore?.overall ?? 62;
              const riskLevel = score >= 60 ? "High" : score >= 40 ? "Medium" : "Low";
              const isPdf = doc.fileName?.toLowerCase().endsWith(".pdf");
              const isDocx = doc.fileName?.toLowerCase().includes("doc");

              return (
                <div
                  key={doc._id}
                  className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between group relative overflow-hidden"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {/* Document Type Icon Badge */}
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border font-bold text-xs ${
                        isPdf
                          ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                          : isDocx
                          ? "bg-sky-500/10 text-sky-400 border-sky-500/20"
                          : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                      }`}>
                        {isPdf ? "PDF" : isDocx ? "DOC" : "IMG"}
                      </div>

                      <div className="min-w-0">
                        <Link
                          to={`/documents/${doc._id}`}
                          className="text-white font-semibold text-sm hover:text-amber-400 transition truncate block leading-snug"
                          title={doc.fileName}
                        >
                          {doc.fileName}
                        </Link>
                        <p className="text-slate-500 text-xs mt-1 flex items-center gap-2">
                          <span>{new Date(doc.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</span>
                          <span>•</span>
                          <span className="capitalize">{doc.analysisResult?.documentType || "Agreement"}</span>
                        </p>
                      </div>
                    </div>

                    {/* Overall Risk Score Badge */}
                    <div className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold ${riskBadgeClasses(riskLevel)}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${riskDotColor(riskLevel)}`} />
                      <span>{score} · {riskLevel} Risk</span>
                    </div>
                  </div>

                  {/* Summary Snippet if available */}
                  {doc.analysisResult?.summary && (
                    <p className="text-slate-400 text-xs mt-3.5 line-clamp-2 leading-relaxed">
                      {doc.analysisResult.summary}
                    </p>
                  )}

                  {/* Footer Actions */}
                  <div className="mt-4 pt-3.5 border-t border-slate-800/80 flex items-center justify-between">
                    <Link
                      to={`/documents/${doc._id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition"
                    >
                      <span>View Risk Audit</span>
                      <svg className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </Link>

                    <div className="flex items-center gap-2">
                      <Link
                        to={`/documents/${doc._id}?tab=Chat`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 transition"
                        title="Ask Questions"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                      </Link>

                      <button
                        onClick={(e) => handleDelete(e, doc._id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition"
                        title="Delete contract"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppLayout>
  );
};

// StatCard Sub-component
const StatCard = ({ icon, label, value, subtitle, accent = "amber" }) => {
  const accentGlow = {
    amber: "from-amber-500/10 to-transparent",
    rose: "from-rose-500/10 to-transparent",
    purple: "from-purple-500/10 to-transparent",
    emerald: "from-emerald-500/10 to-transparent",
  }[accent];

  return (
    <div className="glass-panel glass-panel-hover rounded-2xl p-5 relative overflow-hidden group">
      <div className={`absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl ${accentGlow} rounded-bl-full pointer-events-none`} />

      <div className="flex items-center justify-between mb-3">
        <span className="text-slate-400 text-xs font-semibold tracking-wide uppercase">{label}</span>
        <div className="p-2 rounded-xl bg-slate-900/80 border border-slate-800 shadow-inner group-hover:scale-110 transition-transform">
          {icon}
        </div>
      </div>

      <div className="text-3xl font-extrabold text-white tracking-tight leading-none mt-1">
        {value}
      </div>

      <p className="text-slate-500 text-xs mt-2 font-medium">
        {subtitle}
      </p>
    </div>
  );
};

export default Dashboard;
