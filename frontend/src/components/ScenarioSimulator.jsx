import { useState } from "react";
import { simulateScenario } from "../api/documents.api";
import { riskBadgeClasses, riskDotColor } from "../utils/riskColors";

const PRESET_SCENARIOS = [
  {
    id: "early_exit",
    title: "Break Lease 3 Months Early",
    query: "What happens if I have to move out 3 months early due to a job relocation?",
    icon: (
      <svg className="w-5 h-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
      </svg>
    ),
    badge: "High Liability Risk",
    badgeColor: "rose",
  },
  {
    id: "damage",
    title: "Appliance & Pipe Damage",
    query: "What happens if the kitchen sink pipe bursts or walls need painting?",
    icon: (
      <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
      </svg>
    ),
    badge: "Repair Deductions",
    badgeColor: "amber",
  },
  {
    id: "late_rent",
    title: "Delayed Rent Payment",
    query: "What if my paycheck is delayed and I pay rent 7 days late?",
    icon: (
      <svg className="w-5 h-5 text-sky-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    badge: "Notice & Interest",
    badgeColor: "sky",
  },
  {
    id: "deposit_dispute",
    title: "Deposit Refund Delay",
    query: "What happens if the landlord delays returning my security deposit past 30 days?",
    icon: (
      <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    badge: "Statutory Rights",
    badgeColor: "emerald",
  },
];

const ScenarioSimulator = ({ documentId, documentContext, onSwitchToChat }) => {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [simulation, setSimulation] = useState(null);
  const [selectedPresetId, setSelectedPresetId] = useState(null);

  const handleSimulate = async (scenarioText) => {
    const text = scenarioText || query;
    if (!text.trim() || loading) return;

    setLoading(true);
    setSimulation(null);

    try {
      const res = await simulateScenario(documentId, text, documentContext);
      setSimulation(res);
    } catch (err) {
      console.error("Simulation error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handlePresetClick = (preset) => {
    setSelectedPresetId(preset.id);
    setQuery(preset.query);
    handleSimulate(preset.query);
  };

  return (
    <div className="space-y-6">
      {/* Intro Header */}
      <div className="glass-panel rounded-3xl p-6 sm:p-7 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-bl from-amber-500/10 via-amber-600/5 to-transparent rounded-bl-full pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-bold shadow-md shadow-amber-500/20">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <span className="text-xs uppercase font-bold tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20">
                Graph Scenario Engine
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              Interactive "What-If" Scenario Sandbox
            </h2>
            <p className="text-slate-400 text-xs sm:text-sm mt-1 max-w-xl leading-relaxed">
              Test hypothetical real-life situations before signing. The engine traverses the contract graph to reveal triggered clauses, compound penalties, and actionable remedies.
            </p>
          </div>

          <div className="shrink-0 p-3 rounded-2xl bg-slate-900/80 border border-slate-800 text-center sm:text-right">
            <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider block">
              Simulation Mode
            </span>
            <span className="text-xs text-amber-400 font-bold flex items-center gap-1.5 justify-center sm:justify-end mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Graph Active
            </span>
          </div>
        </div>

        {/* Preset Tiles Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800/80">
          {PRESET_SCENARIOS.map((preset) => {
            const isSelected = selectedPresetId === preset.id;
            return (
              <button
                key={preset.id}
                onClick={() => handlePresetClick(preset)}
                className={`text-left p-3.5 rounded-2xl border transition-all duration-200 flex flex-col justify-between group ${
                  isSelected
                    ? "bg-amber-500/15 border-amber-400/60 shadow-lg shadow-amber-500/10"
                    : "bg-slate-900/60 border-slate-800/80 hover:bg-slate-900 hover:border-slate-700"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-800/80 group-hover:scale-105 transition-transform">
                      {preset.icon}
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                      preset.badgeColor === "rose" ? "bg-rose-500/10 text-rose-400 border-rose-500/20" :
                      preset.badgeColor === "amber" ? "bg-amber-500/10 text-amber-400 border-amber-500/20" :
                      preset.badgeColor === "sky" ? "bg-sky-500/10 text-sky-400 border-sky-500/20" :
                      "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                    }`}>
                      {preset.badge}
                    </span>
                  </div>

                  <h4 className="text-white font-bold text-xs sm:text-sm group-hover:text-amber-400 transition-colors">
                    {preset.title}
                  </h4>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold mt-3 pt-2 border-t border-slate-800/60">
                  <span>Simulate Event</span>
                  <svg className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Freeform "What If" Prompt Bar */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-center gap-3 shadow-xl">
        <div className="relative flex-1 w-full">
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-amber-400 font-bold text-xs pointer-events-none">
            What if...
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSimulate()}
            placeholder="I lose my job and must move out? / landlord refuses to fix AC?"
            className="w-full bg-slate-950/80 border border-slate-800 rounded-xl py-3 pl-20 pr-4 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400/30 transition"
          />
        </div>

        <button
          onClick={() => handleSimulate()}
          disabled={loading || !query.trim()}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/20 hover:shadow-amber-500/35 transition disabled:opacity-40 disabled:cursor-not-allowed shrink-0 flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
              <span>Simulating...</span>
            </>
          ) : (
            <>
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              <span>Run Simulation</span>
            </>
          )}
        </button>
      </div>

      {/* Stepped Loading Animation */}
      {loading && (
        <div className="glass-panel rounded-3xl p-10 text-center animate-in fade-in duration-200">
          <div className="relative w-14 h-14 mx-auto mb-4">
            <div className="w-14 h-14 rounded-full border-4 border-slate-800 border-t-amber-400 animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center text-amber-400 font-extrabold text-xs">
              AI
            </div>
          </div>
          <h3 className="text-white font-bold text-base">Traversing Contract Graph...</h3>
          <p className="text-slate-400 text-xs mt-1">
            Evaluating (Event) &rarr; [:TRIGGERS] &rarr; (Clause) and calculating compound risk multipliers.
          </p>
        </div>
      )}

      {/* Simulation Results Display */}
      {simulation && !loading && (
        <div className="space-y-5 animate-in fade-in duration-300">
          {/* Header Banner */}
          <div className={`p-5 rounded-3xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            simulation.severity === "High"
              ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
              : simulation.severity === "Medium"
              ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
          }`}>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-slate-950/60 border border-current">
                  Triggered Event
                </span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${riskBadgeClasses(simulation.severity)}`}>
                  {simulation.severity} Impact Severity
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white">
                {simulation.event}
              </h3>
            </div>

            {/* Financial Liability Box */}
            <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 shrink-0">
              <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 block">
                Estimated Liability Exposure
              </span>
              <p className="text-xs sm:text-sm font-bold text-amber-400 mt-0.5 max-w-xs">
                {simulation.financialImpact}
              </p>
            </div>
          </div>

          {/* Compound Risk Multiplier Alert (if triggered) */}
          {simulation.compoundRisk && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-500/15 via-rose-500/10 to-transparent border border-rose-500/30 flex items-start gap-3">
              <div className="p-1.5 rounded-xl bg-rose-500/20 text-rose-400 shrink-0 mt-0.5">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
              </div>
              <div>
                <h4 className="text-sm font-bold text-rose-300">Compound Risk Multiplier Activated</h4>
                <p className="text-xs text-rose-200/80 mt-0.5 leading-relaxed">
                  {simulation.compoundDescription}
                </p>
              </div>
            </div>
          )}

          {/* Plain English Verdict Card */}
          <div className="glass-panel rounded-3xl p-6 sm:p-7">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Legal Outcome & Verdict
            </h4>
            <p className="text-white text-sm sm:text-base leading-relaxed font-medium">
              {simulation.summaryVerdict}
            </p>

            {/* Recommended Action Checklist */}
            <div className="mt-6 pt-5 border-t border-slate-800/80">
              <h5 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Immediate Recommended Actions</span>
              </h5>

              <div className="space-y-2.5">
                {simulation.recommendedActions?.map((action, i) => (
                  <div key={i} className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900/60 border border-slate-800/70 text-xs sm:text-sm text-slate-300">
                    <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Triggered Clauses List */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
              Triggered Contract Clauses ({simulation.triggeredClauses?.length || 0})
            </h4>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {simulation.triggeredClauses?.map((c, i) => (
                <div key={i} className="glass-panel rounded-2xl p-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-white font-bold text-sm">{c.title}</span>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${riskBadgeClasses(c.riskLevel)}`}>
                        {c.riskLevel}
                      </span>
                    </div>
                    <p className="text-slate-300 text-xs leading-relaxed mt-1">
                      {c.plainExplanation}
                    </p>
                  </div>

                  {c.originalText && (
                    <div className="mt-3 pt-2.5 border-t border-slate-800/60 font-mono text-[10px] text-slate-500 line-clamp-2">
                      "{c.originalText}"
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Action Footer: Jump to Chat */}
          <div className="p-4 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-xs text-slate-400 text-center sm:text-left">
              Need to ask follow-up questions about this scenario with the AI assistant?
            </span>
            <button
              onClick={() => onSwitchToChat?.(query)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold border border-slate-700 transition shrink-0"
            >
              <span>Ask Follow-up in Chat</span>
              <svg className="w-3.5 h-3.5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScenarioSimulator;
