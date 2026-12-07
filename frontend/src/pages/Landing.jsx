import { Link } from "react-router-dom";

const FEATURES = [
  {
    badge: "MCISF Scoring",
    title: "Multi-Dimensional Risk Radar",
    desc: "Deconstructs contracts across Financial, Termination, Privacy, Liability, and Legal Restriction dimensions tailored to your signing persona.",
  },
  {
    badge: "Neo4j Graph",
    title: "Compound Trap Detection",
    desc: "Maps hidden interactions where two ordinary clauses—like auto-renewal + no-refund—combine to create high financial exposure.",
  },
  {
    badge: "Protection Gaps",
    title: "Missing Clause Detector",
    desc: "Flags critical safeguards that are missing from your document, such as deposit return deadlines, cure windows, or IP carve-outs.",
  },
  {
    badge: "Simulation",
    title: "What-If Scenario Sandbox",
    desc: "Ask 'What if I break this lease 30 days early?' and trace triggered clauses, compound penalties, and immediate legal remedies.",
  },
  {
    badge: "Negotiation",
    title: "Counter-Offer & Email Drafter",
    desc: "Generates balanced replacement clauses and ready-to-send negotiation emails in Collaborative or Firm tones.",
  },
  {
    badge: "Redline Delta",
    title: "Side-by-Side Comparison",
    desc: "Compare v1 vs. v2 revisions or competing offers to visualize exact score improvements and clause-by-clause risk shifts.",
  },
];

const Landing = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-white overflow-hidden relative">
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-40 right-1/4 w-96 h-96 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />

      <nav className="relative flex items-center justify-between px-8 py-6 max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-slate-950 font-black text-base shadow-lg shadow-amber-500/20">
            C
          </div>
          <span className="font-bold text-lg tracking-tight">
            Clause<span className="text-amber-400">Wise</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm text-slate-300 hover:text-white px-4 py-2">
            Log in
          </Link>
          <Link
            to="/signup"
            className="text-sm bg-amber-500 text-slate-950 font-semibold px-4 py-2 rounded-full hover:bg-amber-400 transition"
          >
            Get started
          </Link>
        </div>
      </nav>

      <main className="relative max-w-6xl mx-auto px-6 pt-16 pb-24">
        <div className="max-w-3xl mx-auto text-center">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/20 mb-6">
            Graph-Powered Contract Intelligence (MCISF)
          </span>

          <h1 className="text-5xl sm:text-6xl font-extrabold leading-tight tracking-tight">
            Understand any legal
            <br />
            document <span className="text-amber-400">in plain English.</span>
          </h1>

          <p className="text-slate-400 mt-6 text-lg max-w-2xl mx-auto leading-relaxed">
            Upload a rental lease, employment offer, NDA, or SaaS terms. ClauseWise maps clause relationships in a Knowledge Graph, uncovers compound traps, simulates what-if scenarios, and drafts balanced counter-offers.
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/signup"
              className="bg-gradient-to-r from-amber-500 to-amber-600 text-slate-950 font-bold px-7 py-3.5 rounded-full hover:from-amber-400 hover:to-amber-500 shadow-lg shadow-amber-500/25 transition"
            >
              Analyze a Contract Free
            </Link>
            <Link
              to="/login"
              className="border border-slate-700 text-slate-200 font-semibold px-7 py-3.5 rounded-full hover:border-slate-500 hover:text-white transition"
            >
              Log in to Workspace
            </Link>
          </div>
        </div>

        {/* Presentation Feature Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 mt-20">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="rounded-3xl p-6 bg-slate-900/60 border border-slate-800/80 hover:border-amber-500/40 transition-all duration-200 backdrop-blur-md"
            >
              <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-full border border-amber-500/20 mb-3">
                {f.badge}
              </span>
              <h3 className="text-white font-bold text-base mb-1.5">{f.title}</h3>
              <p className="text-slate-400 text-xs sm:text-sm leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Landing;
