import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const Navbar = () => {
  const { user, logout } = useAuth();

  return (
    <nav className="bg-slate-950 border-b border-slate-800 text-white px-6 py-4 flex items-center justify-between">
      <Link to="/dashboard" className="font-bold text-lg tracking-tight">
        Clause<span className="text-amber-400">Wise</span>
      </Link>

      <div className="flex items-center gap-4 text-sm">
        <span className="text-slate-400 hidden sm:block">{user?.email}</span>
        <button
          onClick={logout}
          className="bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg transition"
        >
          Log Out
        </button>
      </div>
    </nav>
  );
};

export default Navbar;
