import { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, MailCheck, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { authApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="container py-5 ss-fade-in">
      <div className="row g-4 align-items-center justify-content-center mx-auto" style={{ maxWidth: 920 }}>
        <div className="col-lg-5 d-none d-lg-block">
          <div className="bg-ss-navy text-white rounded-4 p-5 shadow-sm">
            <span
              className="rounded-3 d-inline-flex align-items-center justify-content-center fw-extrabold mb-4"
              style={{ width: 42, height: 42, backgroundColor: "#f59e0b", color: "#0e223d", fontSize: "1.2rem" }}
            >
              S
            </span>
            <h2 className="h3 fw-extrabold font-display mb-3">ShopSphere Store</h2>
            <p className="small text-white-50 mb-4">
              Manage your orders, delivery addresses, saved wishlist, and GST invoices securely in one place.
            </p>
            <div className="border-top border-white border-opacity-10 pt-3 small text-white-50 d-flex align-items-center gap-2">
              <ShieldCheck size={16} style={{ color: "#fbbf24" }} />
              HTTP-only cookie &amp; CSRF protected sessions
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="ss-card p-4 p-md-5">
            <h1 className="h3 fw-extrabold font-display mb-1">{title}</h1>
            <p className="small text-secondary mb-4">{subtitle}</p>
            {children}
            {footer && <div className="border-top mt-4 pt-3 text-center small text-secondary">{footer}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email.trim(), password);
      toast.success(`Welcome back, ${user.fullName.split(" ")[0]}`);
      navigate(from || (user.role === "admin" ? "/admin" : "/account"), { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Sign In"
      subtitle="Enter your account credentials to continue."
      footer={
        <>
          New customer? <Link to="/register" className="fw-bold">Create an account</Link>
          <span className="mx-2 text-secondary">·</span>
          <Link to="/neon-signup" className="fw-semibold">Neon Auth</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        {error && <div className="alert alert-danger small py-2 mb-0">{error}</div>}
        <div>
          <label className="form-label small fw-semibold">Email *</label>
          <input type="email" className="form-control" required autoComplete="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="form-label small fw-semibold">Password *</label>
          <input type="password" className="form-control" required autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div className="text-end">
          <Link to="/forgot-password" className="small fw-semibold text-decoration-none">Forgot password?</Link>
        </div>
        <button type="submit" className="btn btn-ss-navy btn-lg" disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await register({
        fullName: form.fullName.trim(),
        email: form.email.trim(),
        password: form.password,
        phone: form.phone.trim() || undefined,
      });
      toast.success("Account created successfully");
      navigate("/account", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create Account"
      subtitle="Register as a customer to place orders, track shipments, and save addresses."
      footer={
        <>
          Already have an account? <Link to="/login" className="fw-bold">Sign in</Link>
          <span className="mx-2 text-secondary">·</span>
          <Link to="/neon-signup" className="fw-semibold">Quick Neon Email Sign-Up</Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        {error && <div className="alert alert-danger small py-2 mb-0">{error}</div>}
        <div>
          <label className="form-label small fw-semibold">Full Name *</label>
          <input className="form-control" required value={form.fullName} onChange={(e) => setForm((f) => ({ ...f, fullName: e.target.value }))} />
        </div>
        <div className="row g-3">
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Email *</label>
            <input type="email" className="form-control" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Phone (Optional)</label>
            <input type="tel" className="form-control" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </div>
        </div>
        <div>
          <label className="form-label small fw-semibold">Password *</label>
          <input type="password" className="form-control" required placeholder="Min 8 chars, upper, lower & number" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} />
        </div>
        <div>
          <label className="form-label small fw-semibold">Confirm Password *</label>
          <input type="password" className="form-control" required value={form.confirmPassword} onChange={(e) => setForm((f) => ({ ...f, confirmPassword: e.target.value }))} />
        </div>
        <button type="submit" className="btn btn-ss-navy btn-lg" disabled={loading}>
          {loading ? "Creating..." : "Create Account"}
        </button>
      </form>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await authApi.forgotPassword({ email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Forgot Password"
      subtitle="Enter your registered email to receive a password reset token."
      footer={<Link to="/login" className="fw-bold">← Back to Sign In</Link>}
    >
      {sent ? (
        <div className="alert alert-success text-center py-4">
          <MailCheck size={36} className="mb-2" />
          <div className="fw-bold">Check your inbox</div>
          <p className="small mb-2">If an account exists for that email, a reset token valid for 60 minutes has been sent.</p>
          <Link to="/reset-password" className="small fw-bold">Already have a token? Reset password →</Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
          {error && <div className="alert alert-danger small py-2 mb-0">{error}</div>}
          <div>
            <label className="form-label small fw-semibold">Email Address *</label>
            <input type="email" className="form-control" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-ss-navy btn-lg" disabled={loading}>
            {loading ? "Sending..." : "Send Reset Instructions"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [token, setToken] = useState(params.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (newPassword !== confirm) {
      setError("Passwords do not match");
      return;
    }
    setLoading(true);
    try {
      await authApi.resetPassword({ token: token.trim(), newPassword });
      toast.success("Password reset successfully");
      navigate("/login");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Reset Password" subtitle="Provide your reset token and choose a new password.">
      <form onSubmit={handleSubmit} className="d-flex flex-column gap-3">
        {error && <div className="alert alert-danger small py-2 mb-0">{error}</div>}
        <div>
          <label className="form-label small fw-semibold">Reset Token *</label>
          <input className="form-control" required value={token} onChange={(e) => setToken(e.target.value)} />
        </div>
        <div>
          <label className="form-label small fw-semibold">New Password *</label>
          <input type="password" className="form-control" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
        </div>
        <div>
          <label className="form-label small fw-semibold">Confirm New Password *</label>
          <input type="password" className="form-control" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </div>
        <button type="submit" className="btn btn-ss-navy btn-lg d-inline-flex align-items-center justify-content-center gap-2" disabled={loading}>
          <KeyRound size={16} /> {loading ? "Updating..." : "Update Password"}
        </button>
      </form>
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const tokenParam = params.get("token") || "";
  const [token, setToken] = useState(tokenParam);
  const [status, setStatus] = useState("idle");
  const [msg, setMsg] = useState("");
  const { refreshUser } = useAuth();

  const verify = async (tok) => {
    setStatus("loading");
    try {
      await authApi.verifyEmail({ token: tok.trim() });
      await refreshUser();
      setStatus("success");
      setMsg("Your email address has been verified.");
    } catch (err) {
      setStatus("error");
      setMsg(getErrorMessage(err));
    }
  };

  useEffect(() => {
    if (tokenParam.length >= 16) void verify(tokenParam);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokenParam]);

  return (
    <AuthShell title="Verify Email" subtitle="Confirm your ShopSphere email address.">
      {status === "success" ? (
        <div className="alert alert-success text-center py-4">
          <CheckCircle2 size={36} className="mb-2" />
          <div className="fw-bold mb-2">{msg}</div>
          <Link to="/account" className="btn btn-ss-navy btn-sm">Go to Account</Link>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void verify(token); }} className="d-flex flex-column gap-3">
          {status === "error" && <div className="alert alert-danger small py-2 mb-0">{msg}</div>}
          <input className="form-control" required placeholder="Verification token" value={token} onChange={(e) => setToken(e.target.value)} />
          <button type="submit" className="btn btn-ss-navy" disabled={status === "loading"}>
            {status === "loading" ? "Verifying..." : "Verify Email"}
          </button>
        </form>
      )}
    </AuthShell>
  );
}
