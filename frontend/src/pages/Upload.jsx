import { useState, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createDocument } from "../api/documents.api";
import { useAuth } from "../context/AuthContext";
import AppLayout from "../components/AppLayout";

const PERSONA_OPTIONS = [
  "", "Tenant", "Employee", "Student", "Freelancer",
  "Small Business Owner", "Investor", "Parent", "Senior Citizen",
];

const Upload = () => {
  const { profile } = useAuth();
  const [file, setFile] = useState(null);
  const [personaOverride, setPersonaOverride] = useState(null);
  const persona = personaOverride !== null ? personaOverride : (profile?.persona || "");
  const [dragActive, setDragActive] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const navigate = useNavigate();

  const handleFile = (selected) => {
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
    setFile(selected);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setError("");

    try {
      setAnalyzing(true);
      const document = await createDocument(file, persona);
      navigate(`/documents/${document._id}`);
    } catch (err) {
      console.error(err);
      setError("Something went wrong while uploading. Please try again.");
      setAnalyzing(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto">
        <div className="pb-6 mb-6 border-b border-slate-800/80">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white transition mb-3"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Dashboard</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Upload & Audit Legal Contract
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Upload any contract, lease, policy, or NDA to decompose terms into plain language.
          </p>
        </div>

        {!analyzing ? (
          <div className="space-y-6">
            <div
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={`border-2 border-dashed rounded-3xl p-12 text-center cursor-pointer transition-all duration-300 relative overflow-hidden ${
                dragActive
                  ? "border-amber-400 bg-amber-500/10 shadow-2xl shadow-amber-500/15 scale-[1.01]"
                  : "border-slate-800 bg-slate-900/50 hover:bg-slate-900/80 hover:border-amber-500/40"
              }`}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".pdf,.docx,.png,.jpg,.jpeg"
                className="hidden"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />

              <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-amber-500/10">
                <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>

              {file ? (
                <div className="p-4 rounded-xl bg-slate-900 border border-amber-500/30 inline-flex items-center gap-3">
                  <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span className="text-white font-bold text-sm">{file.name}</span>
                  <span className="text-xs text-slate-500">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                </div>
              ) : (
                <>
                  <h3 className="text-white font-bold text-lg">Click to browse or drop your contract</h3>
                  <p className="text-slate-400 text-xs sm:text-sm mt-1">
                    Accepts PDF, Microsoft Word (.DOCX), and scanned images (PNG/JPG)
                  </p>
                  <div className="flex items-center justify-center gap-2 mt-4">
                    <span className="text-[11px] font-medium text-slate-400 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                      Standard Contracts
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                      Rental Leases
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-700">
                      NDAs & Policies
                    </span>
                  </div>
                </>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-red-300 text-xs font-medium">
                {error}
              </div>
            )}

            {/* Signing Persona Selector */}
            <div className="glass-panel rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-white block">Tailor Risk Scoring to Your Role</span>
                <span className="text-[11px] text-slate-400">Weights financial, legal, and privacy risks for your perspective.</span>
              </div>
              <select
                value={persona}
                onChange={(e) => setPersonaOverride(e.target.value)}
                className="bg-slate-900 border border-slate-700 text-white text-xs font-semibold rounded-xl px-3.5 py-2 outline-none focus:border-amber-400"
              >
                <option value="">General Consumer</option>
                {PERSONA_OPTIONS.filter(Boolean).map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            <button
              onClick={handleUpload}
              disabled={!file}
              className="w-full bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold py-3.5 rounded-xl shadow-lg shadow-amber-500/20 hover:shadow-amber-500/35 transition duration-200 disabled:opacity-40 disabled:cursor-not-allowed text-sm"
            >
              Analyze Contract with AI Engine
            </button>
          </div>
        ) : (
          <div className="glass-panel rounded-3xl p-14 text-center">
            <div className="w-14 h-14 border-4 border-slate-800 border-t-amber-400 rounded-full animate-spin mx-auto mb-4" />
            <h3 className="text-white font-bold text-lg">Extracting & Auditing Clauses...</h3>
            <p className="text-slate-400 text-xs mt-1">
              Building multi-dimensional risk matrix and generating plain-English interpretations.
            </p>
          </div>
        )}
      </div>
    </AppLayout>
  );
};

export default Upload;
