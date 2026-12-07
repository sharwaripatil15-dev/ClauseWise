// full-screen translucent loading state - used anywhere we're waiting on
// auth or a fetch before we can show real content, instead of a blank
// white flash or bare "Loading..." text
const PageLoader = () => {
  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-slate-800/80 border border-slate-700 rounded-2xl px-8 py-6 flex flex-col items-center">
        <div className="w-8 h-8 border-2 border-slate-600 border-t-amber-400 rounded-full animate-spin mb-3" />
        <p className="text-slate-300 text-sm">Loading...</p>
      </div>
    </div>
  );
};

export default PageLoader;
