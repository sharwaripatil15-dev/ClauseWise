import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";

const Signup = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const { signup } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);
    try {
      await signup(email, password);
      navigate("/dashboard");
    } catch (err) {
      if (err.code === "auth/email-already-in-use") {
        setError("An account with this email already exists");
      } else {
        setError("Something went wrong. Please try again");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Understand what you're signing, in seconds">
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
          <p className="text-xs text-slate-600 mt-1.5">At least 6 characters</p>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-amber-500 text-slate-950 text-sm py-2.5 rounded-lg font-semibold hover:bg-amber-400 transition disabled:opacity-50 mt-2"
        >
          {loading ? "Creating account..." : "Sign Up"}
        </button>

        <p className="text-sm text-center text-slate-400 pt-1">
          Already have an account?{" "}
          <Link to="/login" className="text-amber-400 font-medium hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
};

export default Signup;
