import { Link } from "react-router-dom";

const Landing = () => {
  return (
    <div className="min-h-screen bg-slate-950 text-white overflow-hidden relative">
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/20 rounded-full blur-3xl" />
      <div className="absolute top-40 right-1/4 w-96 h-96 bg-amber-400/10 rounded-full blur-3xl" />

      <nav className="relative flex items-center justify-between px-8 py-6 max-w-6xl mx-auto">
        <span className="font-bold text-lg tracking-tight">
          Clause<span className="text-amber-400">Wise</span>
        </span>
        <div className="flex items-center gap-3">
          <Link to="/login" className="text-sm text-slate-300 hover:text-white px-4 py-2">
            Log in
          </Link>
          <Link
            to="/signup"
            className="text-sm bg-amber-500 text-slate-950 font-medium px-4 py-2 rounded-full hover:bg-amber-400 transition"
          >
            Get started
          </Link>
        </div>
      </nav>

      <div className="relative max-w-3xl mx-auto text-center px-6 pt-24 pb-32">
        <h1 className="text-5xl sm:text-6xl font-bold leading-tight">
          Understand any legal
          <br />
          document <span className="text-amber-400">in plain English.</span>
        </h1>
        <p className="text-slate-400 mt-6 text-lg max-w-xl mx-auto">
          Upload a rental agreement, loan contract, or T&C. ClauseWise breaks down every
          clause, flags the risky parts, and answers your questions.
        </p>
        <div className="mt-10 flex items-center justify-center gap-4">
          <Link
            to="/signup"
            className="bg-amber-500 text-slate-950 font-medium px-6 py-3 rounded-full hover:bg-amber-400 transition"
          >
            Analyze a document
          </Link>
          <Link
            to="/login"
            className="border border-slate-700 px-6 py-3 rounded-full hover:border-slate-500 transition"
          >
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Landing;
