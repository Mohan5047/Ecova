import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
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
  Camera,
  History,
  Trash2,
  Accessibility,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import Modal from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import { api } from "../services/api";
import type { UserPreferences, ActivityLogItem } from "../types";
import "../App.css";

type SettingsTab = "profile" | "security" | "preferences";

export function Profile() {
  const navigate = useNavigate();
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const {
    user,
    updateProfile,
    updatePreferences,
    changePassword,
    uploadAvatar,
    deactivateAccount,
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
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  // Security / Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // Security activity logs & account deactivation
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [deactivateModalOpen, setDeactivateModalOpen] = useState(false);
  const [deactivatePassword, setDeactivatePassword] = useState("");
  const [deactivating, setDeactivating] = useState(false);

  // Preferences fields
  const [prefs, setPrefs] = useState<UserPreferences>({
    emailAlerts: user?.preferences?.emailAlerts ?? true,
    pushAlerts: user?.preferences?.pushAlerts ?? true,
    statusAlerts: user?.preferences?.statusAlerts ?? true,
    smsAlerts: user?.preferences?.smsAlerts ?? false,
    publicProfile: user?.preferences?.publicProfile ?? false,
    defaultMapView: user?.preferences?.defaultMapView ?? "grid",
    compactCards: user?.preferences?.compactCards ?? false,
    highContrast: user?.preferences?.highContrast ?? false,
    reducedMotion: user?.preferences?.reducedMotion ?? false,
    onDuty: user?.preferences?.onDuty ?? true,
    language: user?.preferences?.language ?? "en",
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
          smsAlerts: user.preferences.smsAlerts ?? false,
          publicProfile: user.preferences.publicProfile ?? false,
          defaultMapView: user.preferences.defaultMapView ?? "grid",
          compactCards: user.preferences.compactCards ?? false,
          highContrast: user.preferences.highContrast ?? false,
          reducedMotion: user.preferences.reducedMotion ?? false,
          onDuty: user.preferences.onDuty ?? true,
          language: user.preferences.language ?? "en",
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

  useEffect(() => {
    if (activeTab === "security" && user) {
      setLoadingActivity(true);
      api
        .getAccountActivity()
        .then((logs) => setActivityLogs(logs))
        .catch(() => {})
        .finally(() => setLoadingActivity(false));
    }
  }, [activeTab, user]);

  const clearBanners = () => {
    setSuccessMsg("");
    setErrorMsg("");
  };

  const handleTabChange = (tab: SettingsTab) => {
    clearBanners();
    setActiveTab(tab);
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    clearBanners();

    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setErrorMsg("Avatar must be a PNG, JPG, or WEBP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg("Avatar image must be smaller than 5MB.");
      return;
    }

    setUploadingAvatar(true);
    try {
      await uploadAvatar(file);
      setSuccessMsg("Profile avatar uploaded and saved!");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to upload profile avatar.");
    } finally {
      setUploadingAvatar(false);
    }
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
      if (user?.role === "authority") {
        await updatePreferences({ onDuty: prefs.onDuty });
      }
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
      const logs = await api.getAccountActivity().catch(() => []);
      setActivityLogs(logs);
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
      setSuccessMsg("Notification, accessibility & display preferences updated!");
      setTimeout(() => setSuccessMsg(""), 3500);
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleDeactivateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    clearBanners();
    if (!deactivatePassword) {
      setErrorMsg("Password confirmation is required.");
      return;
    }
    setDeactivating(true);
    try {
      await deactivateAccount(deactivatePassword);
      setDeactivateModalOpen(false);
      navigate("/");
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to deactivate account.");
    } finally {
      setDeactivating(false);
    }
  };

  const formatDate = (iso?: string) => {
    if (!iso) return "January 2026";
    return new Date(iso).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  };

  const formatActivityTime = (iso: string) => {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="report-page profile-page">
      <Navbar />

      <main className="report-container profile-container">
        <div className="profile-grid">
          {/* LEFT: PROFILE SUMMARY CARD */}
          <div className="profile-summary-card">
            <div className="profile-avatar-upload-wrap">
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
              <button
                type="button"
                className="avatar-camera-btn"
                onClick={() => avatarInputRef.current?.click()}
                disabled={uploadingAvatar}
                title="Upload profile photo"
                aria-label="Upload profile photo"
              >
                <Camera size={15} />
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                onChange={handleAvatarFileChange}
                style={{ display: "none" }}
              />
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
                Update personal details, ward info, security credentials,
                accessibility modes, and real-time notification preferences.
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
                Security & Activity
              </button>
              <button
                type="button"
                className={`settings-tab-btn ${activeTab === "preferences" ? "active" : ""}`}
                onClick={() => handleTabChange("preferences")}
              >
                <Sliders size={15} />
                Notifications & Accessibility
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
                  <>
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

                    {user?.role === "authority" && (
                      <label className="pref-toggle-row" style={{ marginBottom: 14 }}>
                        <div>
                          <strong>Active Field Duty Status</strong>
                          <span>Show as On-Duty for incoming ward report assignments.</span>
                        </div>
                        <input
                          type="checkbox"
                          className="ecova-switch"
                          checked={prefs.onDuty ?? true}
                          onChange={(e) =>
                            setPrefs((p) => ({ ...p, onDuty: e.target.checked }))
                          }
                        />
                      </label>
                    )}
                  </>
                )}

                <div className="profile-form-group">
                  <label htmlFor="p-avatar">Profile Photo URL (or use camera icon to upload)</label>
                  <input
                    id="p-avatar"
                    type="text"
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

            {/* TAB 2: SECURITY, PASSWORD & ACTIVITY LOG */}
            {activeTab === "security" && (
              <div>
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

                  <div className="profile-form-row-2">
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

                {/* RECENT SECURITY ACTIVITY LOG */}
                <div className="pref-section-block" style={{ marginTop: 26 }}>
                  <h4 className="pref-block-title">
                    <History size={16} /> Recent Security & Account Activity
                  </h4>
                  {loadingActivity ? (
                    <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                      Loading security audit log...
                    </p>
                  ) : activityLogs.length === 0 ? (
                    <p style={{ fontSize: 13, color: "#64748b", margin: 0 }}>
                      No recent security events recorded yet.
                    </p>
                  ) : (
                    <div className="security-activity-list">
                      {activityLogs.slice(0, 6).map((log) => (
                        <div key={log.id} className="security-activity-item">
                          <div>
                            <strong>{log.action.replace(/_/g, " ")}</strong>
                            <span>
                              {log.entity_type}
                              {log.entity_id ? ` • ${log.entity_id}` : ""}
                            </span>
                          </div>
                          <time>{formatActivityTime(log.created_at)}</time>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* ACCOUNT DEACTIVATION ZONE */}
                {user?.role !== "admin" && (
                  <div className="danger-zone-box">
                    <div>
                      <h4>Deactivate Account</h4>
                      <p>
                        Temporarily disable your ECOVA login while preserving submitted civic audit records.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="danger-outline-btn"
                      onClick={() => {
                        clearBanners();
                        setDeactivatePassword("");
                        setDeactivateModalOpen(true);
                      }}
                    >
                      <Trash2 size={15} />
                      Deactivate
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: NOTIFICATION & ACCESSIBILITY PREFERENCES */}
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
                      <strong>SMS Emergency & Urgent Dispatch Alerts</strong>
                      <span>Allow SMS notifications for High-Severity municipal updates.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.smsAlerts ?? false}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, smsAlerts: e.target.checked }))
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
                    <Accessibility size={16} /> Accessibility, Privacy & Display
                  </h4>

                  <label className="pref-toggle-row">
                    <div>
                      <strong>High Contrast Civic Mode</strong>
                      <span>Increase text & border contrast across buttons, cards, and forms.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.highContrast ?? false}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, highContrast: e.target.checked }))
                      }
                    />
                  </label>

                  <label className="pref-toggle-row">
                    <div>
                      <strong>Reduced Motion & Animations</strong>
                      <span>Minimize motion transitions for calmer visual navigation.</span>
                    </div>
                    <input
                      type="checkbox"
                      className="ecova-switch"
                      checked={prefs.reducedMotion ?? false}
                      onChange={(e) =>
                        setPrefs((p) => ({ ...p, reducedMotion: e.target.checked }))
                      }
                    />
                  </label>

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

                  <div className="profile-form-row-2" style={{ marginTop: 12 }}>
                    <div className="profile-form-group">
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

                    <div className="profile-form-group">
                      <label htmlFor="pref-lang">Preferred Interface Language</label>
                      <select
                        id="pref-lang"
                        className="pref-select"
                        value={prefs.language || "en"}
                        onChange={(e) =>
                          setPrefs((p) => ({ ...p, language: e.target.value }))
                        }
                      >
                        <option value="en">English (Default)</option>
                        <option value="hi">Hindi (हिन्दी)</option>
                        <option value="kn">Kannada (ಕನ್ನಡ)</option>
                        <option value="ta">Tamil (தமிழ்)</option>
                      </select>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="primary-button profile-save-btn"
                  disabled={savingPrefs}
                >
                  <Save size={16} />
                  {savingPrefs ? "Saving Preferences..." : "Save Notification & Accessibility Settings"}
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

      {/* DEACTIVATE ACCOUNT CONFIRMATION MODAL */}
      <Modal
        isOpen={deactivateModalOpen}
        onClose={() => setDeactivateModalOpen(false)}
        title="Confirm Account Deactivation"
      >
        <form onSubmit={handleDeactivateAccount} className="modal-form">
          <p style={{ fontSize: 13.5, color: "#4b5563", margin: "0 0 12px", lineHeight: 1.5 }}>
            Deactivating your account will sign you out and prevent future logins until an administrator reactivates it. Enter your password to confirm:
          </p>
          <div className="modal-field">
            <label htmlFor="deact-pwd">Your Current Password</label>
            <input
              id="deact-pwd"
              type="password"
              required
              value={deactivatePassword}
              onChange={(e) => setDeactivatePassword(e.target.value)}
              placeholder="Enter password to confirm"
            />
          </div>
          <div className="modal-actions-row">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setDeactivateModalOpen(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="primary-button danger-btn"
              disabled={deactivating}
            >
              {deactivating ? "Deactivating..." : "Confirm Deactivation"}
            </button>
          </div>
        </form>
      </Modal>

      <Footer />
    </div>
  );
}

export default Profile;
