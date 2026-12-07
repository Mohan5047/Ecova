import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  User as UserIcon,
  ShieldCheck,
  Building2,
  Calendar,
  CheckCircle2,
  FileText,
  Save,
  LogOut,
  Sparkles,
  Lock,
  Bell,
  Sliders,
  AlertCircle,
  Eye,
  EyeOff,
  MapPin,
  Settings,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import type { UserPreferences } from "../types";
import "../App.css";

type SettingsTab = "profile" | "security" | "preferences";

export function Profile() {
  const {
    user,
    updateProfile,
    updatePreferences,
    changePassword,
    logout,
    switchDemoRole,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<SettingsTab>("profile");

  // Profile fields
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [department, setDepartment] = useState(user?.department || "");
  const [wardZone, setWardZone] = useState(user?.wardZone || "");
  const [profileImage, setProfileImage] = useState(user?.profileImage || "");
  const [savingProfile, setSavingProfile] = useState(false);

  // Security / Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Preferences fields
  const [prefs, setPrefs] = useState<UserPreferences>({
    emailAlerts: user?.preferences?.emailAlerts ?? true,
    pushAlerts: user?.preferences?.pushAlerts ?? true,
    statusAlerts: user?.preferences?.statusAlerts ?? true,
    publicProfile: user?.preferences?.publicProfile ?? false,
    defaultMapView: user?.preferences?.defaultMapView ?? "grid",
    compactCards: user?.preferences?.compactCards ?? false,
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Feedback banners
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Stats
  const [submittedCount, setSubmittedCount] = useState(user?.reportsSubmitted || 0);
  const [resolvedCount, setResolvedCount] = useState(user?.reportsResolved || 0);

  useEffect(() => {
    let mounted = true;
    if (user) {
      setName(user.name || "");
      setPhone(user.phone || "");
      setDepartment(user.department || "");
      setWardZone(user.wardZone || "");
      setProfileImage(user.profileImage || "");
      if (user.preferences) {
        setPrefs({
          emailAlerts: user.preferences.emailAlerts ?? true,
          pushAlerts: user.preferences.pushAlerts ?? true,
          statusAlerts: user.preferences.statusAlerts ?? true,
          publicProfile: user.preferences.publicProfile ?? false,
          defaultMapView: user.preferences.defaultMapView ?? "grid",
          compactCards: user.preferences.compactCards ?? false,
        });
      }

      if (typeof user.reportsSubmitted === "number") {
        setSubmittedCount(user.reportsSubmitted);
        setResolvedCount(user.reportsResolved || 0);
      } else {
        api
          .getMyReports()
          .then((reports) => {
            if (!mounted) return;
            setSubmittedCount(reports.length);
            setResolvedCount(reports.filter((r) => r.status === "Resolved").length);
          })
          .catch(() => {});
      }
    }
    return () => {
      mounted = false;
    };
  }, [user]);

  const clearBanners = () => {
    setSuccessMsg("");
    setErrorMsg("");
  };

  const handleTabChange = (tab: SettingsTab) => {
    clearBanners();
    setActiveTab(tab);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    if (!name.trim()) {
      setErrorMsg("Full name cannot be empty.");
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim(),
        department: department.trim(),
        wardZone: wardZone.trim(),
        profileImage: profileImage.trim(),
      });
      setSuccessMsg("Profile & account settings saved to database!");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update profile settings.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMsg("Please fill out all password fields.");
      return;
    }
    if (newPassword.length < 8) {
      setErrorMsg("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccessMsg("Password updated securely!");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to update password.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    setSavingPrefs(true);
    try {
      await updatePreferences(prefs);
      setSuccessMsg("Notification & display preferences updated!");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "January 2026";
    return new Date(iso).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  };

  return (
    <div className="report-page profile-page">
      <Navbar />

      <main className="report-container profile-container">
        <div className="profile-grid">
          {/* LEFT: PROFILE SUMMARY CARD */}
          <div className="profile-summary-card">
            <div className="profile-avatar-large">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt={user?.name || "Avatar"}
                  className="profile-avatar-img"
                />
              ) : user?.role === "authority" ? (
                <Building2 size={40} />
              ) : user?.role === "admin" ? (
                <ShieldCheck size={40} />
              ) : (
                <UserIcon size={40} />
              )}
            </div>

            <h2>{user?.name || "Civic Citizen"}</h2>
            <p className="profile-email-tag">{user?.email}</p>

            <div className="profile-role-pill">
              <ShieldCheck size={14} />
              <span>{user?.role ? user.role.toUpperCase() : "CITIZEN"} ACCOUNT</span>
            </div>

            {user?.wardZone && (
              <div className="profile-ward-chip">
                <MapPin size={13} />
                <span>{user.wardZone}</span>
              </div>
            )}

            <div className="profile-stats-mini">
              <div className="mini-stat">
                <FileText size={18} className="mini-icon-reports" />
                <div>
                  <strong>{submittedCount}</strong>
                  <span>Reports Filed</span>
                </div>
              </div>

              <div className="mini-stat">
                <CheckCircle2 size={18} className="mini-icon-resolved" />
                <div>
                  <strong>{resolvedCount}</strong>
                  <span>Issues Resolved</span>
                </div>
              </div>
            </div>

            <div className="profile-member-date">
              <Calendar size={14} />
              <span>Joined ECOVA in {formatDate(user?.createdAt)}</span>
            </div>

            {user?.role === "admin" && (
              <Link to="/admin" className="profile-shortcut-btn">
                <Settings size={15} />
                Open Admin System Settings
              </Link>
            )}

            <button
              type="button"
              className="profile-logout-button"
              onClick={logout}
            >
              <LogOut size={16} />
              Sign Out of Account
            </button>
          </div>

          {/* RIGHT: TABBED ACCOUNT & SETTINGS HUB */}
          <div className="profile-edit-card">
            <div className="profile-edit-header">
              <span className="section-label">ACCOUNT & SYSTEM SETTINGS</span>
              <h3>Manage Your ECOVA Settings</h3>
              <p>
                Update personal details, ward info, security credentials, and
                real-time notification preferences.
              </p>
            </div>

            {/* SETTINGS TABS */}
            <div className="settings-tabs-bar">
              <button
                type="button"
                className={`settings-tab-btn ${activeTab === "profile" ? "active" : ""}`}
                onClick={() => handleTabChange("profile")}
              >
                <UserIcon size={15} />
                Profile & Ward
              </button>
              <button
                type="button"
                className={`settings-tab-btn ${activeTab === "security" ? "active" : ""}`}
                onClick={() => handleTabChange("security")}
              >
                <Lock size={15} />
                Security & Password
              </button>
              <button
                type="button"
                className={`settings-tab-btn ${activeTab === "preferences" ? "active" : ""}`}
                onClick={() => handleTabChange("preferences")}
              >
                <Sliders size={15} />
                Notifications & UI
              </button>
            </div>

            {successMsg && (
              <div className="modal-success-banner" style={{ marginBottom: 20 }}>
                <CheckCircle2 size={16} />
                <span>{successMsg}</span>
              </div>
            )}

            {errorMsg && (
              <div className="form-error-banner" style={{ marginBottom: 20 }} role="alert">
                <AlertCircle size={16} />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* TAB 1: PROFILE & WARD SETTINGS */}
            {activeTab === "profile" && (
              <form onSubmit={handleSaveProfile} className="profile-form">
                <div className="profile-form-group">
                  <label htmlFor="p-name">Full Name</label>
                  <input
                    id="p-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="p-email">Email Address</label>
                  <input
                    id="p-email"
                    type="email"
                    value={user?.email || ""}
                    disabled
                    title="Email cannot be changed directly"
                    className="input-disabled"
                  />
                  <span className="field-hint">
                    Your email is linked to verification logs and cannot be edited.
                  </span>
                </div>

                <div className="profile-form-row-2">
                  <div className="profile-form-group">
                    <label htmlFor="p-phone">Phone Number</label>
                    <input
                      id="p-phone"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="profile-form-group">
                    <label htmlFor="p-ward">Municipal Ward / Neighborhood Zone</label>
                    <input
                      id="p-ward"
                      type="text"
                      placeholder="e.g. Ward 82 - Indiranagar"
                      value={wardZone}
                      onChange={(e) => setWardZone(e.target.value)}
                    />
                  </div>
                </div>

                {(user?.role === "authority" || user?.role === "admin") && (
                  <div className="profile-form-group">
                    <label htmlFor="p-dept">Assigned Municipal Department / Wing</label>
                    <input
                      id="p-dept"
                      type="text"
                      placeholder="e.g. Sanitation & Solid Waste Wing"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                    />
                  </div>
                )}

                <div className="profile-form-group">
                  <label htmlFor="p-avatar">Profile Image URL (Optional)</label>
                  <input
                    id="p-avatar"
                    type="url"
                    placeholder="https://example.com/avatar.jpg"
                    value={profileImage}
                    onChange={(e) => setProfileImage(e.target.value)}
                  />
                </div>

                <button
                  type="submit"
                  className="primary-button profile-save-btn"
                  disabled={savingProfile}
                >
                  <Save size={16} />
                  {savingProfile ? "Saving Profile..." : "Save Profile Settings"}
                </button>
              </form>
            )}

            {/* TAB 2: SECURITY & PASSWORD SETTINGS */}
            {activeTab === "security" && (
              <form onSubmit={handleSavePassword} className="profile-form">
                <div className="profile-form-group">
                  <label htmlFor="s-current">Current Password</label>
                  <div className="password-input-wrap">
                    <input
                      id="s-current"
                      type={showPasswords ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your current password"
                      required
                    />
                    <button
                      type="button"
                      className="password-eye-btn"
                      onClick={() => setShowPasswords(!showPasswords)}
                      aria-label="Toggle password visibility"
                    >
                      {showPasswords ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className="profile-form-group">
                  <label htmlFor="s-new">New Password</label>
                  <input
                    id="s-new"
                    type={showPasswords ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    minLength={8}
                    required
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="s-confirm">Confirm New Password</label>
                  <input
                    id="s-confirm"
                    type={showPasswords ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    minLength={8}
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="primary-button profile-save-btn"
                  disabled={savingPassword}
                >
                  <Lock size={16} />
                  {savingPassword ? "Updating Password..." : "Update Password"}
                </button>
              </form>
            )}

            {/* TAB 3: NOTIFICATION & DISPLAY PREFERENCES */}
            {activeTab === "preferences" && (
              <form onSubmit={handleSavePreferences} className="profile-form">
                <div className="pref-section-block">
                  <h4 className="pref-block-title">
                    <Bell size={16} /> Notification Channels
                  </h4>

                  <label className="pref-toggle-row">
                    <div>
                      <strong>Real-Time In-App Push Alerts</strong>
                      <span>Receive live Socket.IO alerts when authorities update your reports.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.pushAlerts}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, pushAlerts: e.target.checked }))
                      }
                    />
                  </label>

                  <label className="pref-toggle-row">
                    <div>
                      <strong>Email Digest & Resolution Alerts</strong>
                      <span>Receive official summary emails for submitted and resolved tickets.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.emailAlerts}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, emailAlerts: e.target.checked }))
                      }
                    />
                  </label>

                  <label className="pref-toggle-row">
                    <div>
                      <strong>Status & Field Action Milestones</strong>
                      <span>Notify on every step from Under Review to Action Taken.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.statusAlerts}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, statusAlerts: e.target.checked }))
                      }
                    />
                  </label>
                </div>

                <div className="pref-section-block">
                  <h4 className="pref-block-title">
                    <Sliders size={16} /> Interface & Privacy Settings
                  </h4>

                  <label className="pref-toggle-row">
                    <div>
                      <strong>Public Contributor Attribution</strong>
                      <span>Display your first name alongside community reports you file.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.publicProfile}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, publicProfile: e.target.checked }))
                      }
                    />
                  </label>

                  <label className="pref-toggle-row">
                    <div>
                      <strong>Compact Dashboard Cards</strong>
                      <span>Use tighter card spacing when browsing large report lists.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.compactCards}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, compactCards: e.target.checked }))
                      }
                    />
                  </label>

                  <div className="profile-form-group" style={{ marginTop: 10 }}>
                    <label htmlFor="pref-map-view">Default Community Explorer View</label>
                    <select
                      id="pref-map-view"
                      className="pref-select"
                      value={prefs.defaultMapView}
                      onChange={(e) =>
                        setPrefs((p) => ({
                          ...p,
                          defaultMapView: e.target.value as "grid" | "map",
                        }))
                      }
                    >
                      <option value="grid">Grid Card Feed</option>
                      <option value="map">Interactive Map View</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="primary-button profile-save-btn"
                  disabled={savingPrefs}
                >
                  <Save size={16} />
                  {savingPrefs ? "Saving Preferences..." : "Save Notification & UI Preferences"}
                </button>
              </form>
            )}

            {/* Quick Demo Switcher Section */}
            <div className="profile-demo-switcher">
              <div className="demo-switch-header">
                <Sparkles size={16} />
                <h4>Quick Role Switcher (Development Testing)</h4>
              </div>
              <p>
                Switch between personas instantly to test Citizen, Authority, and
                Admin settings & dashboards:
              </p>
              <div className="demo-switch-buttons">
                <button
                  type="button"
                  className={`demo-pill ${user?.role === "citizen" ? "active" : ""}`}
                  onClick={() => switchDemoRole("citizen")}
                >
                  Citizen
                </button>
                <button
                  type="button"
                  className={`demo-pill ${user?.role === "authority" ? "active" : ""}`}
                  onClick={() => switchDemoRole("authority")}
                >
                  Authority
                </button>
                <button
                  type="button"
                  className={`demo-pill ${user?.role === "admin" ? "active" : ""}`}
                  onClick={() => switchDemoRole("admin")}
                >
                  Admin
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default Profile;
