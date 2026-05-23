import { useEffect, useEffectEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/state/AuthProvider.jsx";
import { Eye, EyeOff } from "lucide-react";

export default function Login() {
  const [email,    setEmail]    = useState("");
  const [password, setPassword] = useState("");
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");

  const { login, startOidcLogin, startSamlLogin, getSSOProviders }  = useAuth();
  const navigate   = useNavigate();
  const [ssoProviders, setSsoProviders] = useState({ oidc_enabled: false, saml_enabled: false });

  const loadProviders = useEffectEvent(async () => {
    try {
      const providers = await getSSOProviders();
      setSsoProviders(providers || { oidc_enabled: false, saml_enabled: false });
    } catch {
      setSsoProviders({ oidc_enabled: false, saml_enabled: false });
    }
  });

  useEffect(() => {
    loadProviders();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const result = await login(email, password);
      if (result?.requiresPasswordChange) {
        navigate('/first-login-password');
        return;
      }
      if (result?.success) {
        navigate("/");
        return;
      }
      setError("Invalid email or password.");
    } catch (err) {
      setError(
        err.response?.status === 401
          ? "Invalid email or password."
          : "Could not connect to server. Is FastAPI running?"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center px-4">

      <div className="w-full max-w-md relative">

        {/* Logo + heading */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">CRM Login</h1>
          <p className="text-slate-500 text-sm mt-1.5">Sign in to access your dashboard</p>
        </div>

        {/* White card */}
        <div className="bg-white rounded-lg shadow-md border border-slate-200 p-8">

          {/* Error banner */}
          {error && (
            <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" className="shrink-0">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">

            {/* Email */}
            <div>
              <label htmlFor="email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Email
              </label>
              <input
                id="email" type="email"
                placeholder="admin@test.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required autoFocus
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm
                           text-slate-900 placeholder-slate-400 transition-all
                           focus:bg-white focus:outline-none focus:ring-2
                           focus:ring-indigo-500 focus:border-transparent"
              />
            </div>

            {/* Password */}
            <div>
              <label htmlFor="password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                Password
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={showPwd ? "text" : "password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 pr-11
                             text-sm text-slate-900 placeholder-slate-400 transition-all
                             focus:bg-white focus:outline-none focus:ring-2
                             focus:ring-indigo-500 focus:border-transparent"
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit" disabled={loading}
              className="mt-2 w-full rounded-xl bg-linear-to-r from-indigo-600 to-blue-600 py-3
                         text-sm font-semibold text-white hover:from-indigo-700 hover:to-blue-700
                         transition-colors duration-150 disabled:opacity-60 disabled:cursor-not-allowed
                         flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  Signing in…
                </>
              ) : "Login"}
            </button>

            {ssoProviders.oidc_enabled && (
              <button
                type="button"
                onClick={async () => {
                  setError("");
                  try {
                    await startOidcLogin();
                  } catch {
                    setError("OIDC SSO is unavailable.");
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Continue with OIDC SSO
              </button>
            )}

            {ssoProviders.saml_enabled && (
              <button
                type="button"
                onClick={async () => {
                  setError("");
                  try {
                    await startSamlLogin();
                  } catch {
                    setError("SAML SSO is unavailable.");
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Continue with SAML SSO
              </button>
            )}
          </form>

          <p className="mt-5 text-center text-sm text-gray-500">
            Default admin:{" "}
            <br />
            <strong>admin@test.com / admin123</strong>
          </p>
        </div>
      </div>
    </div>
  );
}
