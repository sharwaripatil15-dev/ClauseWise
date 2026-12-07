import { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { updateProfile, getSystemHealth } from "../api/auth.api";
import AppLayout from "../components/AppLayout";

const PERSONAS = [
  { value: "", label: "General Consumer (Balanced)" },
  { value: "Tenant", label: "Tenant / Renter" },
  { value: "Employee", label: "Employee / Job Candidate" },
  { value: "Student", label: "Student" },
  { value: "Freelancer", label: "Freelancer / Contractor" },
  { value: "Small Business Owner", label: "Small Business Owner" },
  { value: "Investor", label: "Investor" },
  { value: "Parent", label: "Parent" },
  { value: "Senior Citizen", label: "Senior Citizen" },
];

const Settings = () => {
  const { profile, refreshProfile, user } = useAuth();
  const [name, setName] = useState("");
  const [persona, setPersona] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [aiStatus, setAiStatus] = useState(null);

  useEffect(() => {
    if (profile) {
      setName(profile.name || "");
      setPersona(profile.persona || "");
    }
  }, [profile]);

  useEffect(() => {
    getSystemHealth()
      .then((data) => setAiStatus(data?.aiStatus || null))
      .catch(() => setAiStatus(null));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await updateProfile({ name, persona });
      await refreshProfile();
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  };

  const initial = (name || profile?.email || user?.email || "U")[0].toUpperCase();

  return (
    <AppLayout>
      <div className="pb-6 border-b border-slate-800/80 mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">Account & System Settings</h1>
        <p className="text-slate-400 text-sm mt-1">
          Manage your personal workspace identity and view intelligence engine preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 max-w-5xl">
        {/* Profile Details Card */}
        <div className="lg:col-span-2 glass-panel rounded-3xl p-6 sm:p-8">
          <h2 className="text-white font-bold text-base mb-1">Personal Profile</h2>
          <p className="text-slate-400 text-xs mb-6">Update your display information seen across the workspace.</p>

          <form onSubmit={handleSave}>
            <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-800/80">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 p-[2px] shadow-lg shadow-amber-500/20">
                <div className="w-full h-full bg-slate-950 rounded-2xl flex items-center justify-center text-amber-400 text-2xl font-black">
                  {initial}
                </div>
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-white font-bold text-base">{name || "Workspace Member"}</h3>
                  <span className="text-[10px] bg-emerald-500/10 text-emerald-400 font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">
                    Verified
                  </span>
                </div>
                <p className="text-slate-500 text-xs mt-0.5">{profile?.email || user?.email}</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">
                  Account Email
                </label>
                <div className="relative">
                  <input
                    value={profile?.email || user?.email || ""}
                    disabled
                    className="w-full bg-slate-950/80 border border-slate-800 text-slate-500 text-xs sm:text-sm rounded-xl px-4 py-2.5 cursor-not-allowed"
                  />
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] uppercase font-bold text-slate-600">
                    Locked
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">
                  Full / Display Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Alex Mercer"
                  className="w-full bg-slate-900/90 border border-slate-800 text-white text-xs sm:text-sm rounded-xl px-4 py-2.5 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/40 transition placeholder-slate-600"
                />
                <p className="text-slate-500 text-[11px] mt-1.5">
                  Used for personalizing your risk reports and welcome dashboard.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wide">
                  Default Signing Persona (Risk Prioritization)
                </label>
                <select
                  value={persona}
                  onChange={(e) => setPersona(e.target.value)}
                  className="w-full bg-slate-900/90 border border-slate-800 text-white text-xs sm:text-sm rounded-xl px-4 py-2.5 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/40 transition"
                >
                  {PERSONAS.map((p) => (
                    <option key={p.value || "default"} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <p className="text-slate-500 text-[11px] mt-1.5">
                  Weights Neo4j impact dimensions (e.g., Financial, Legal, Privacy) to match your role when auditing contracts.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 mt-8 pt-5 border-t border-slate-800/80">
              <button
                type="submit"
                disabled={saving}
                className="bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow-lg shadow-amber-500/20 hover:shadow-amber-500/30 transition disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />}
                <span>{saving ? "Saving Changes..." : "Save Profile"}</span>
              </button>

              {saved && (
                <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1.5 animate-in fade-in">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  Profile updated successfully
                </span>
              )}
            </div>
          </form>
        </div>

        {/* Intelligence Engine Status Card */}
        <div className="glass-panel rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-bold text-sm tracking-tight">AI Engine Status</h3>
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800/80 mb-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Pipeline Mode</span>
                <span className="text-xs text-amber-400 font-bold">
                  {aiStatus?.mode || "Offline Client Engine"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Knowledge Graph</span>
                <span className={`text-xs font-bold ${aiStatus?.neo4jConfigured ? "text-emerald-400" : "text-slate-400"}`}>
                  {aiStatus?.neo4jConfigured ? "Neo4j Connected" : "In-Memory Fallback"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">LLM Provider</span>
                <span className="text-xs text-slate-300 font-semibold uppercase">
                  {aiStatus?.llmProvider || "stub"}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-xs text-slate-400">
              <p className="flex items-center gap-2">
                <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Clause Classifier & Risk Graph
              </p>
              <p className="flex items-center gap-2">
                <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Compound Risk Multiplier
              </p>
              <p className="flex items-center gap-2">
                <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Interactive Flashcards
              </p>
              <p className="flex items-center gap-2">
                <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                Persisted Context Chat
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 mt-6">
            <p className="text-[11px] text-slate-500 leading-normal">
              ClauseWise v1.0. All legal insights are strictly intended for guidance and risk awareness.
            </p>
          </div>
        </div>
      </div>
    </AppLayout>
  );
};

export default Settings;
