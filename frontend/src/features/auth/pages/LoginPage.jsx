import { useEffect, useEffectEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/state/AuthProvider.jsx";
import { AlertCircle, Eye, EyeOff } from "lucide-react";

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

  const hasSSO = ssoProviders.oidc_enabled || ssoProviders.saml_enabled;

  return (
    <div className="min-h-dvh grid place-items-center px-4 py-8 bg-[linear-gradient(180deg,#fff1e6_0%,#f2f2f0_55%)]">
      <div className="w-full max-w-sm rounded-overlay border border-line bg-surface p-6 sm:p-8 shadow-raised">
        {/* Brand + heading */}
        <div className="mb-6">
          <p className="text-label font-medium text-accent-strong">BOPP ERP</p>
          <h1 className="mt-1 text-display font-semibold text-ink tracking-tight">CRM Login</h1>
          <p className="mt-1 text-body text-ink-muted">Sign in to access your dashboard</p>
        </div>

        {/* Error banner */}
        {error && (
          <div
            role="alert"
            className="mb-5 flex items-center gap-2.5 rounded-card bg-danger-soft px-4 py-3 text-body text-danger animate-shake"
          >
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Email */}
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-label font-medium text-ink-secondary"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              placeholder="admin@test.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              className="h-11 w-full rounded-control border border-control bg-surface px-3 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent"
            />
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-label font-medium text-ink-secondary"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPwd ? "text" : "password"}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-11 w-full rounded-control border border-control bg-surface px-3 pr-11 text-body text-ink placeholder:text-ink-muted focus:border-accent-strong focus:outline-2 focus:outline-accent"
              />
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                aria-label={showPwd ? "Hide password" : "Show password"}
                className="absolute right-1 top-1/2 -translate-y-1/2 inline-flex size-9 items-center justify-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink cursor-pointer"
              >
                {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink px-4 text-body font-medium text-surface hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
          >
            {loading ? (
              <>
                <span className="size-4 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
                Signing in…
              </>
            ) : "Login"}
          </button>

          {hasSSO && (
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-line" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-surface px-3 text-label text-ink-muted">or</span>
              </div>
            </div>
          )}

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
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-body font-medium text-ink-secondary hover:bg-sunken active:scale-[0.98] cursor-pointer"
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
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-body font-medium text-ink-secondary hover:bg-sunken active:scale-[0.98] cursor-pointer"
            >
              Continue with SAML SSO
            </button>
          )}
        </form>

        <p className="mt-6 text-center text-label text-ink-muted">
          Default admin:{" "}
          <br />
          <strong className="font-medium text-ink-secondary">admin@test.com / admin123</strong>
        </p>
      </div>
    </div>
  );
}
