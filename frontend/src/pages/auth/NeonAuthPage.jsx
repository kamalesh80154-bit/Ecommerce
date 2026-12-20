import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, LogOut, RefreshCw, ShieldCheck, UserPlus } from "lucide-react";
import { Link } from "react-router-dom";
import { isNeonAuthConfigured, neonAuthClient } from "../../services/neonAuth";

export function NeonAuthPage() {
  const [mode, setMode] = useState("signup");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sessionUser, setSessionUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSession = useCallback(async () => {
    if (!neonAuthClient) {
      setCheckingSession(false);
      return;
    }
    setCheckingSession(true);
    try {
      const result = await neonAuthClient.getSession();
      if (result?.data?.user) {
        setSessionUser(result.data.user);
      } else {
        setSessionUser(null);
      }
    } catch {
      setSessionUser(null);
    } finally {
      setCheckingSession(false);
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!neonAuthClient) return;
    setError("");
    setNotice("");
    setSubmitting(true);
    try {
      const cleanEmail = email.trim();
      const res =
        mode === "signup"
          ? await neonAuthClient.signUp.email({
              name: name.trim() || cleanEmail.split("@")[0] || "User",
              email: cleanEmail,
              password,
            })
          : await neonAuthClient.signIn.email({
              email: cleanEmail,
              password,
            });

      if (res?.error) {
        setError(res.error.message || "Authentication failed");
        return;
      }

      const sessionRes = await neonAuthClient.getSession();
      if (sessionRes?.data?.user) {
        setSessionUser(sessionRes.data.user);
        setNotice(mode === "signup" ? "Account created and verified via Neon Auth." : "Signed in via Neon Auth.");
      } else if (res?.data?.user) {
        setSessionUser(res.data.user);
        setNotice("Account created via Neon Auth.");
      }
    } catch (err) {
      setError(err?.message || "Unexpected error during Neon Auth request");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (!neonAuthClient) return;
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      await neonAuthClient.signOut();
      setSessionUser(null);
      setNotice("Signed out cleanly.");
    } catch (err) {
      setError(err?.message || "Failed to sign out");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5 ss-fade-in">
      <div className="mx-auto" style={{ maxWidth: 520 }}>
        <div className="ss-card p-4 p-md-5">
          <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
            <span className="badge ss-badge-info d-inline-flex align-items-center gap-1">
              <ShieldCheck size={13} /> Neon Managed Better Auth
            </span>
            <Link to="/register" className="small text-decoration-none fw-semibold">
              Store Customer Signup →
            </Link>
          </div>

          <h1 className="h4 fw-extrabold font-display mb-1">
            {sessionUser ? "Signed In (Neon Auth)" : mode === "signup" ? "Email Sign-Up" : "Email Sign-In"}
          </h1>
          <p className="small text-secondary mb-4">
            Powered by <code>@neon/auth</code> and synced directly to <code>neon_auth.user</code> in Lakebase Postgres.
          </p>

          {!isNeonAuthConfigured ? (
            <div className="alert alert-warning small mb-0">
              <code>VITE_NEON_AUTH_URL</code> is not configured in this environment.
            </div>
          ) : checkingSession ? (
            <div className="py-4 text-center small text-secondary">Checking active Neon Auth session…</div>
          ) : sessionUser ? (
            <div className="d-flex flex-column gap-3">
              {notice && <div className="alert alert-success small py-2 mb-0">{notice}</div>}
              {error && <div className="alert alert-danger small py-2 mb-0">{error}</div>}
              <div className="border rounded-3 bg-light p-3 small">
                <div className="d-flex align-items-center gap-2 text-success fw-bold mb-2">
                  <CheckCircle2 size={16} /> Active Neon Auth Session
                </div>
                <div><strong>Name:</strong> {sessionUser.name || "—"}</div>
                <div><strong>Email:</strong> {sessionUser.email}</div>
                <div className="text-secondary mt-1 font-mono-code" style={{ fontSize: "0.72rem" }}>
                  ID: {sessionUser.id}
                </div>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => void loadSession()}
                  disabled={submitting}
                >
                  <RefreshCw size={14} /> Refresh Session
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm d-inline-flex align-items-center gap-1"
                  onClick={() => void handleSignOut()}
                  disabled={submitting}
                >
                  <LogOut size={14} /> Sign Out
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
              {notice && <div className="alert alert-success small py-2 mb-0">{notice}</div>}
              {error && <div className="alert alert-danger small py-2 mb-0">{error}</div>}
              {mode === "signup" && (
                <div>
                  <label className="form-label small fw-semibold">Full Name *</label>
                  <input
                    className="form-control"
                    required
                    placeholder="Alex Morgan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              )}
              <div>
                <label className="form-label small fw-semibold">Email *</label>
                <input
                  type="email"
                  className="form-control"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">Password *</label>
                <input
                  type="password"
                  className="form-control"
                  required
                  minLength={8}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <button
                type="submit"
                className="btn btn-ss-navy btn-lg d-inline-flex align-items-center justify-content-center gap-2"
                disabled={submitting}
              >
                <UserPlus size={16} />
                {submitting
                  ? mode === "signup"
                    ? "Signing up..."
                    : "Signing in..."
                  : mode === "signup"
                    ? "Sign Up with Email"
                    : "Sign In with Email"}
              </button>
              <div className="text-center small text-secondary pt-2 border-top">
                {mode === "signup" ? (
                  <>
                    Already signed up?{" "}
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 fw-bold align-baseline"
                      onClick={() => {
                        setError("");
                        setMode("signin");
                      }}
                    >
                      Sign in
                    </button>
                  </>
                ) : (
                  <>
                    Need a new account?{" "}
                    <button
                      type="button"
                      className="btn btn-link btn-sm p-0 fw-bold align-baseline"
                      onClick={() => {
                        setError("");
                        setMode("signup");
                      }}
                    >
                      Sign up
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
