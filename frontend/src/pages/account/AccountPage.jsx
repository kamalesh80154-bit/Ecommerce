import { useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, Mail, Shield } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Modal } from "../../components/common/UI";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { authApi, customerApi } from "../../services/api";
import { getErrorMessage } from "../../services/apiClient";

export function AccountPage() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const [prefs, setPrefs] = useState({
    email_orders: user?.notificationPreferences?.email_orders ?? true,
    email_promotions: user?.notificationPreferences?.email_promotions ?? true,
    in_app: user?.notificationPreferences?.in_app ?? true,
  });

  const [deactivateOpen, setDeactivateOpen] = useState(false);
  const [deactivatePwd, setDeactivatePwd] = useState("");
  const [deactivating, setDeactivating] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await authApi.updateMe({ fullName: fullName.trim(), phone: phone.trim() || null });
      setUser(res.data);
      toast.success("Profile updated successfully");
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePassword = async (e) => {
    e.preventDefault();
    setSavingPassword(true);
    try {
      const res = await authApi.changePassword({ currentPassword, newPassword });
      setUser(res.data.user);
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Password updated");
    } catch (err) {
      toast.error("Password change failed", getErrorMessage(err));
    } finally {
      setSavingPassword(false);
    }
  };

  const handlePref = async (key, checked) => {
    const next = { ...prefs, [key]: checked };
    setPrefs(next);
    try {
      const res = await customerApi.updateNotificationPreferences(next);
      if (user) setUser({ ...user, notificationPreferences: res.data });
      toast.success("Preferences saved");
    } catch (err) {
      toast.error("Failed to save preferences", getErrorMessage(err));
    }
  };

  return (
    <div className="d-flex flex-column gap-4 ss-fade-in">
      <section className="ss-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div>
            <h1 className="h5 fw-extrabold font-display mb-0">Profile Information</h1>
            <div className="small text-secondary text-capitalize">Role: {user?.role}</div>
          </div>
          {user?.isEmailVerified ? (
            <span className="badge rounded-pill ss-badge-success d-inline-flex align-items-center gap-1">
              <CheckCircle2 size={12} /> Email Verified
            </span>
          ) : (
            <button
              type="button"
              className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1"
              onClick={async () => {
                try {
                  await authApi.resendVerification();
                  toast.success("Verification email sent");
                } catch (err) {
                  toast.error("Error", getErrorMessage(err));
                }
              }}
            >
              <Mail size={13} /> Resend Verification
            </button>
          )}
        </div>

        <form onSubmit={handleSaveProfile} className="row g-3">
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Full Name</label>
            <input className="form-control" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Email</label>
            <input className="form-control" value={user?.email || ""} disabled />
          </div>
          <div className="col-12">
            <label className="form-label small fw-semibold">Phone Number</label>
            <input className="form-control" placeholder="Add your phone number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="col-12 text-end">
            <button type="submit" className="btn btn-ss-navy btn-sm px-4" disabled={savingProfile}>
              {savingProfile ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </section>

      <section className="ss-card p-4">
        <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
          <Bell size={16} className="text-primary" /> Notification Preferences
        </h2>
        <div className="d-flex flex-column gap-2">
          {[
            { key: "email_orders", title: "Order & Shipment Emails", desc: "Order confirmations, tracking updates, and refund alerts." },
            { key: "email_promotions", title: "Promotional Updates", desc: "Store deals and seasonal releases." },
            { key: "in_app", title: "In-App Notifications", desc: "Alerts inside your notification center." },
          ].map((item) => (
            <label key={item.key} className="border rounded-3 px-3 py-2 d-flex justify-content-between align-items-center" style={{ cursor: "pointer" }}>
              <div>
                <div className="small fw-semibold">{item.title}</div>
                <div className="text-secondary" style={{ fontSize: "0.72rem" }}>{item.desc}</div>
              </div>
              <input
                type="checkbox"
                className="form-check-input"
                checked={prefs[item.key]}
                onChange={(e) => handlePref(item.key, e.target.checked)}
              />
            </label>
          ))}
        </div>
      </section>

      <section className="ss-card p-4">
        <h2 className="h6 fw-bold mb-3 d-flex align-items-center gap-2">
          <Shield size={16} className="text-primary" /> Change Password
        </h2>
        <form onSubmit={handlePassword} className="row g-3">
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">Current Password</label>
            <input type="password" className="form-control" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
          </div>
          <div className="col-sm-6">
            <label className="form-label small fw-semibold">New Password</label>
            <input type="password" className="form-control" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          <div className="col-12 text-end">
            <button type="submit" className="btn btn-outline-primary btn-sm px-4" disabled={savingPassword}>
              {savingPassword ? "Updating..." : "Update Password"}
            </button>
          </div>
        </form>
      </section>

      <section className="ss-card p-4 border-danger-subtle bg-danger bg-opacity-10 d-flex flex-wrap justify-content-between align-items-center gap-3">
        <div>
          <h2 className="h6 fw-bold text-danger mb-1 d-flex align-items-center gap-1">
            <AlertTriangle size={16} /> Deactivate Account
          </h2>
          <p className="small text-secondary mb-0">Disables sign-in and revokes all active sessions.</p>
        </div>
        <button type="button" className="btn btn-danger btn-sm" onClick={() => setDeactivateOpen(true)}>
          Deactivate
        </button>
      </section>

      <Modal open={deactivateOpen} onClose={() => setDeactivateOpen(false)} title="Confirm Deactivation" size="sm">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setDeactivating(true);
            try {
              await authApi.deactivate({ password: deactivatePwd });
              await logout();
              toast.info("Account deactivated");
              navigate("/");
            } catch (err) {
              toast.error("Deactivation failed", getErrorMessage(err));
            } finally {
              setDeactivating(false);
            }
          }}
        >
          <p className="small text-secondary">Enter your password to confirm deactivation.</p>
          <input type="password" className="form-control mb-3" required value={deactivatePwd} onChange={(e) => setDeactivatePwd(e.target.value)} />
          <div className="d-flex justify-content-end gap-2">
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setDeactivateOpen(false)}>Cancel</button>
            <button type="submit" className="btn btn-danger btn-sm" disabled={deactivating}>
              {deactivating ? "Deactivating..." : "Deactivate"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
