import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";

const Login = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await login(email, password);
      navigate("/dashboard");
    } catch (err) {
      setError("Invalid email or password");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to keep reviewing your documents">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <p className="bg-red-500/10 text-red-400 text-sm px-3 py-2 rounded-lg">{error}</p>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Email</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-lg px-3.5 py-2.5 outline-none focus:ring-1 focus:ring-amber-400 focus:border-amber-400 transition"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-400 mb-1.5">Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full bg-slate-900 border border-slate-800 text-white text-sm rounded-lg px-3.5 py-2.5 outline-none focus:ring-1 focus:ring-amber-400 focus:border-amber-400 transition"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-amber-500 text-slate-950 text-sm py-2.5 rounded-lg font-semibold hover:bg-amber-400 transition disabled:opacity-50 mt-2"
        >
          {loading ? "Logging in..." : "Log In"}
        </button>

        <p className="text-sm text-center text-slate-400 pt-1">
          Don't have an account?{" "}
          <Link to="/signup" className="text-amber-400 font-medium hover:underline">
            Sign up
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
};

export default Login;
