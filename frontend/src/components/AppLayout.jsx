import { useState } from "react";
import Sidebar from "./Sidebar";

const AppLayout = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 relative overflow-x-hidden selection:bg-amber-500/30 selection:text-amber-200">
      {/* Ambient background lighting */}
      <div className="fixed top-[-120px] left-[18%] w-[650px] h-[650px] bg-gradient-to-br from-amber-500/10 via-amber-600/5 to-transparent rounded-full blur-[140px] pointer-events-none z-0" />
      <div className="fixed bottom-[-150px] right-[-100px] w-[600px] h-[600px] bg-gradient-to-tl from-amber-500/5 via-slate-800/10 to-transparent rounded-full blur-[160px] pointer-events-none z-0" />
      <div className="fixed inset-0 bg-[radial-gradient(#334155_1px,transparent_1px)] [background-size:24px_24px] opacity-[0.12] pointer-events-none z-0" />

      {/* Main Sidebar */}
      <Sidebar open={sidebarOpen} onToggle={() => setSidebarOpen(!sidebarOpen)} />

      {/* Page Content Area */}
      <div className={`transition-all duration-300 relative z-10 ${sidebarOpen ? "lg:ml-64" : "lg:ml-0"}`}>
        {/* Desktop Top Banner Bar for Expand button if sidebar is collapsed */}
        {!sidebarOpen && (
          <header className="hidden lg:flex items-center justify-between px-8 py-4 border-b border-slate-800/60 bg-slate-950/60 backdrop-blur-md sticky top-0 z-30">
            <button
              onClick={() => setSidebarOpen(true)}
              className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/60 border border-slate-800 transition text-xs font-medium"
            >
              <svg className="w-4 h-4 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              <span>Expand Navigation</span>
            </button>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 font-medium tracking-wide uppercase">AI Engine Active</span>
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>
          </header>
        )}

        <main className="px-5 py-6 sm:px-8 sm:py-8 lg:px-10 lg:py-10 max-w-7xl mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
