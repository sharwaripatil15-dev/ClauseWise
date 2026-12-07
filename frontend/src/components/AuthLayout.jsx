const AuthLayout = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-slate-950 flex relative overflow-hidden">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-[700px] h-[700px] bg-amber-500/10 rounded-full blur-[120px] pointer-events-none" />

      <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-between p-14">
        <span className="font-bold text-xl text-white tracking-tight">
          Clause<span className="text-amber-400">Wise</span>
        </span>

        <div className="relative">
          <h2 className="text-4xl font-semibold text-white leading-[1.15]">
            Nobody reads the
            <br />
            fine print. <span className="text-amber-400">We do.</span>
          </h2>
          <p className="text-slate-400 mt-5 max-w-sm leading-relaxed">
            Renters, borrowers, and new hires sign contracts full of clauses
            written to protect the other side. ClauseWise scans yours, flags
            what's risky, and explains it before you sign — not after.
          </p>

          <div className="mt-9 bg-slate-900/80 backdrop-blur border border-slate-800 rounded-xl p-4 max-w-xs shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-slate-300">Rental_Agreement.pdf</span>
              <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">
                Analyzed
              </span>
            </div>
            <div className="text-xs text-slate-500 mb-1.5">Overall risk score · 62/100</div>
            <div className="w-full bg-slate-800 rounded-full h-1.5">
              <div className="bg-amber-500 h-1.5 rounded-full" style={{ width: "62%" }} />
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-600">ClauseWise MVP</p>
      </div>

      <div className="w-full lg:w-1/2 flex items-center justify-center px-6 py-12 relative">
        <div className="w-full max-w-[360px]">
          <div className="mb-8 lg:hidden text-center">
            <span className="font-bold text-xl text-white">
              Clause<span className="text-amber-400">Wise</span>
            </span>
          </div>

          <h1 className="text-2xl font-bold text-white">{title}</h1>
          <p className="text-slate-400 text-sm mt-1 mb-7">{subtitle}</p>

          {children}
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
