import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  Users,
  FileText,
  CheckCircle2,
  Clock,
  Building2,
  PieChart,
  BarChart3,
  AlertTriangle,
  RefreshCw,
  ExternalLink,
  Settings,
  Tags,
  UserPlus,
  Edit3,
  Save,
  Plus,
  Power,
  AlertCircle,
} from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import StatusBadge from "../components/StatusBadge";
import Modal from "../components/Modal";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import { api } from "../services/api";
import type { Report, User, SystemSettings, CategoryItem } from "../types";
import "../App.css";

type AdminTab = "overview" | "users" | "reports" | "categories" | "settings";

export function AdminDashboard() {
  const { user: currentUser } = useAuth();
  const { refreshSettings } = useSettings();
  const [reports, setReports] = useState<Report[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [settings, setSettings] = useState<SystemSettings>({
    platform_name: "ECOVA Civic Response",
    support_email: "support@ecova.gov",
    helpline_number: "1533",
    auto_assign_authorities: true,
    allow_public_registration: true,
    require_photo_evidence: true,
    max_upload_mb: 6,
    default_sla_hours: 48,
    maintenance_mode: false,
  });

  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [refreshing, setRefreshing] = useState(false);
  const [bannerSuccess, setBannerSuccess] = useState("");
  const [bannerError, setBannerError] = useState("");

  // User filter & modals
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [createAuthModalOpen, setCreateAuthModalOpen] = useState(false);
  const [newAuth, setNewAuth] = useState({
    fullName: "",
    email: "",
    phone: "",
    department: "Sanitation & Solid Waste Wing",
    wardZone: "",
    password: "",
  });

  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    role: "citizen",
    department: "",
    wardZone: "",
    isActive: true,
  });

  // Category creation/editing
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [catForm, setCatForm] = useState({
    name: "",
    description: "",
    icon: "AlertTriangle",
  });

  // System settings saving state
  const [savingSettings, setSavingSettings] = useState(false);

  const showSuccess = (msg: string) => {
    setBannerError("");
    setBannerSuccess(msg);
    setTimeout(() => setBannerSuccess(""), 3500);
  };

  const showError = (msg: string) => {
    setBannerSuccess("");
    setBannerError(msg);
  };

  const loadData = async () => {
    setRefreshing(true);
    try {
      const [allReports, allUsers, allCats, adminSettings] = await Promise.all([
        api.getReports(),
        api.getAdminUsers(),
        api.getAdminCategories().catch(() => []),
        api.getAdminSettings().catch(() => null),
      ]);
      setReports(allReports);
      setUsers(allUsers);
      setCategories(allCats);
      if (adminSettings?.settings) {
        setSettings((prev) => ({ ...prev, ...adminSettings.settings }));
      }
    } catch (err: any) {
      console.error("Failed to load admin data:", err);
      showError(err.message || "Failed to load admin console data.");
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const totalUsers = users.length;
  const totalReports = reports.length;
  const openReports = reports.filter((r) => r.status !== "Resolved").length;
  const resolvedReports = reports.filter((r) => r.status === "Resolved").length;
  const authorities = users.filter((u) => u.role === "authority" && u.isActive !== false);
  const authoritiesCount = authorities.length;

  const filteredUsers = users.filter((u) => {
    const matchesRole =
      userRoleFilter === "ALL" || u.role.toUpperCase() === userRoleFilter;
    const matchesSearch =
      !userSearch.trim() ||
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.department && u.department.toLowerCase().includes(userSearch.toLowerCase()));
    return matchesRole && matchesSearch;
  });

  // Analytics breakdowns
  const categoryMap = reports.reduce<Record<string, number>>((acc, r) => {
    acc[r.category] = (acc[r.category] || 0) + 1;
    return acc;
  }, {});

  const severityMap = reports.reduce<Record<string, number>>((acc, r) => {
    acc[r.severity] = (acc[r.severity] || 0) + 1;
    return acc;
  }, {});

  const statusMap = reports.reduce<Record<string, number>>((acc, r) => {
    acc[r.status] = (acc[r.status] || 0) + 1;
    return acc;
  }, {});

  // Handlers
  const handleCreateAuthority = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.createAuthority(newAuth);
      setCreateAuthModalOpen(false);
      setNewAuth({
        fullName: "",
        email: "",
        phone: "",
        department: "Sanitation & Solid Waste Wing",
        wardZone: "",
        password: "",
      });
      await loadData();
      showSuccess("New Authority Officer account created successfully!");
    } catch (err: any) {
      showError(err.message || "Failed to create authority account.");
    }
  };

  const openEditUserModal = (u: User) => {
    setEditingUser(u);
    setEditUserForm({
      role: u.role,
      department: u.department || "",
      wardZone: u.wardZone || "",
      isActive: u.isActive !== false,
    });
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await api.updateAdminUser(editingUser.id, {
        role: editUserForm.role.toUpperCase(),
        department: editUserForm.department,
        wardZone: editUserForm.wardZone,
        isActive: editUserForm.isActive,
      });
      setEditingUser(null);
      await loadData();
      showSuccess(`Updated settings for ${editingUser.name}`);
    } catch (err: any) {
      showError(err.message || "Failed to update user account.");
    }
  };

  const handleToggleUserActive = async (u: User) => {
    try {
      await api.toggleUserStatus(u.id);
      await loadData();
      showSuccess(
        `Account ${u.name} ${u.isActive !== false ? "deactivated" : "activated"}`
      );
    } catch (err: any) {
      showError(err.message || "Failed to toggle user status.");
    }
  };

  const handleAssignAuthority = async (reportId: string, authorityId: string) => {
    if (!authorityId) return;
    try {
      await api.assignReportAuthority(reportId, authorityId);
      await loadData();
      showSuccess(`Report ${reportId} reassigned successfully!`);
    } catch (err: any) {
      showError(err.message || "Failed to assign authority officer.");
    }
  };

  const openNewCategoryModal = () => {
    setEditingCategory(null);
    setCatForm({ name: "", description: "", icon: "AlertTriangle" });
    setCategoryModalOpen(true);
  };

  const openEditCategoryModal = (cat: CategoryItem) => {
    setEditingCategory(cat);
    setCatForm({
      name: cat.name,
      description: cat.description || "",
      icon: cat.icon || "AlertTriangle",
    });
    setCategoryModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        await api.updateCategory(editingCategory.id, catForm);
        showSuccess(`Category "${catForm.name}" updated!`);
      } else {
        await api.createCategory(catForm);
        showSuccess(`Category "${catForm.name}" added!`);
      }
      setCategoryModalOpen(false);
      await loadData();
    } catch (err: any) {
      showError(err.message || "Failed to save category.");
    }
  };

  const handleToggleCategoryActive = async (cat: CategoryItem) => {
    try {
      await api.updateCategory(cat.id, { isActive: !cat.is_active });
      await loadData();
      showSuccess(
        `Category "${cat.name}" ${cat.is_active ? "disabled" : "enabled"}`
      );
    } catch (err: any) {
      showError(err.message || "Failed to update category status.");
    }
  };

  const handleSaveSystemSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await api.updateAdminSettings(settings);
      setSettings((prev) => ({ ...prev, ...updated }));
      await refreshSettings();
      showSuccess("Platform system settings saved to PostgreSQL!");
    } catch (err: any) {
      showError(err.message || "Failed to save system settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="report-page admin-page">
      <Navbar />

      <main className="report-container admin-container">
        {/* HEADER */}
        <div className="admin-header-card">
          <div className="admin-badge-pill">
            <ShieldCheck size={16} />
            <span>ECOVA SYSTEM ADMINISTRATION CONSOLE</span>
          </div>
          <div className="admin-title-row">
            <div>
              <h1>System Governance, Users & Platform Settings</h1>
              <p>
                Platform-wide analytics, authority provisioning, category configuration,
                and real-time system rules.
              </p>
            </div>
            <button
              type="button"
              className="admin-reseed-btn"
              onClick={loadData}
              disabled={refreshing}
              title="Refresh live data from PostgreSQL"
            >
              <RefreshCw size={15} className={refreshing ? "spinner-icon" : ""} />
              {refreshing ? "Syncing..." : "Refresh Live Data"}
            </button>
          </div>
        </div>

        {/* ALERTS */}
        {bannerSuccess && (
          <div className="modal-success-banner" style={{ marginBottom: 20 }}>
            <CheckCircle2 size={16} />
            <span>{bannerSuccess}</span>
          </div>
        )}
        {bannerError && (
          <div className="form-error-banner" style={{ marginBottom: 20 }} role="alert">
            <AlertCircle size={16} />
            <span>{bannerError}</span>
          </div>
        )}

        {/* METRICS ROW */}
        <div className="dashboard-stats-grid admin-stats-grid">
          <div className="dash-stat-card">
            <div className="dash-stat-icon total">
              <FileText size={22} />
            </div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Total Reports</span>
              <strong className="dash-stat-value">{totalReports}</strong>
            </div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-icon review">
              <Clock size={22} />
            </div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Open / Active</span>
              <strong className="dash-stat-value">{openReports}</strong>
            </div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-icon resolved">
              <CheckCircle2 size={22} />
            </div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Resolved</span>
              <strong className="dash-stat-value">{resolvedReports}</strong>
            </div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-icon high-sev">
              <Users size={22} />
            </div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Registered Accounts</span>
              <strong className="dash-stat-value">{totalUsers}</strong>
            </div>
          </div>

          <div className="dash-stat-card">
            <div className="dash-stat-icon action">
              <Building2 size={22} />
            </div>
            <div className="dash-stat-info">
              <span className="dash-stat-label">Active Authorities</span>
              <strong className="dash-stat-value">{authoritiesCount}</strong>
            </div>
          </div>
        </div>

        {/* ADMIN NAV TABS */}
        <div className="admin-tabs-row">
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "overview" ? "active" : ""}`}
            onClick={() => setActiveTab("overview")}
          >
            <BarChart3 size={16} />
            Analytics
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "users" ? "active" : ""}`}
            onClick={() => setActiveTab("users")}
          >
            <Users size={16} />
            Users & Authorities ({users.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "reports" ? "active" : ""}`}
            onClick={() => setActiveTab("reports")}
          >
            <FileText size={16} />
            Master Reports ({reports.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "categories" ? "active" : ""}`}
            onClick={() => setActiveTab("categories")}
          >
            <Tags size={16} />
            Categories ({categories.length})
          </button>
          <button
            type="button"
            className={`admin-tab-btn ${activeTab === "settings" ? "active" : ""}`}
            onClick={() => setActiveTab("settings")}
          >
            <Settings size={16} />
            System Settings
          </button>
        </div>

        {/* TAB 1: ANALYTICS OVERVIEW */}
        {activeTab === "overview" && (
          <div className="admin-analytics-grid">
            <div className="admin-chart-card">
              <div className="chart-title-row">
                <PieChart size={18} />
                <h3>Reports by Issue Category</h3>
              </div>
              <div className="analytics-bar-list">
                {Object.entries(categoryMap).map(([cat, count]) => {
                  const pct = totalReports > 0 ? Math.round((count / totalReports) * 100) : 0;
                  return (
                    <div key={cat} className="analytics-bar-item">
                      <div className="analytics-labels">
                        <span>{cat}</span>
                        <strong>{count} ({pct}%)</strong>
                      </div>
                      <div className="progress-bar-track">
                        <div
                          className="progress-bar-fill fill-action"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="admin-chart-card">
              <div className="chart-title-row">
                <AlertTriangle size={18} />
                <h3>Reports by Severity Risk</h3>
              </div>
              <div className="analytics-bar-list">
                {(["High", "Medium", "Low"] as const).map((sev) => {
                  const count = severityMap[sev] || 0;
                  const pct = totalReports > 0 ? Math.round((count / totalReports) * 100) : 0;
                  const fillClass =
                    sev === "High"
                      ? "fill-high"
                      : sev === "Medium"
                      ? "fill-review"
                      : "fill-resolved";

                  return (
                    <div key={sev} className="analytics-bar-item">
                      <div className="analytics-labels">
                        <span className={`severity-tag-${sev.toLowerCase()}`}>{sev} Priority</span>
                        <strong>{count} ({pct}%)</strong>
                      </div>
                      <div className="progress-bar-track">
                        <div
                          className={`progress-bar-fill ${fillClass}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="admin-chart-card">
              <div className="chart-title-row">
                <CheckCircle2 size={18} />
                <h3>Resolution Pipeline Status</h3>
              </div>
              <div className="analytics-bar-list">
                {(["Submitted", "Under Review", "Action Taken", "Resolved"] as const).map(
                  (st) => {
                    const count = statusMap[st] || 0;
                    const pct = totalReports > 0 ? Math.round((count / totalReports) * 100) : 0;
                    return (
                      <div key={st} className="analytics-bar-item">
                        <div className="analytics-labels">
                          <span>{st}</span>
                          <strong>{count} ({pct}%)</strong>
                        </div>
                        <div className="progress-bar-track">
                          <div
                            className="progress-bar-fill fill-resolved"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  }
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SYSTEM USERS & AUTHORITY PROVISIONING */}
        {activeTab === "users" && (
          <div>
            <div className="admin-toolbar-row">
              <div className="admin-toolbar-filters">
                <input
                  type="text"
                  className="admin-inline-input"
                  placeholder="Search users by name, email, department..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <select
                  className="admin-inline-select"
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  aria-label="Filter by role"
                >
                  <option value="ALL">All Roles</option>
                  <option value="CITIZEN">Citizens</option>
                  <option value="AUTHORITY">Authorities</option>
                  <option value="ADMIN">Admins</option>
                </select>
              </div>
              <button
                type="button"
                className="primary-button small-btn"
                onClick={() => setCreateAuthModalOpen(true)}
              >
                <UserPlus size={16} />
                Add Authority Account
              </button>
            </div>

            <div className="authority-table-wrapper">
              <table className="authority-table">
                <thead>
                  <tr>
                    <th>Full Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Department / Ward</th>
                    <th>Status</th>
                    <th>Settings Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong>
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`role-badge role-${u.role}`}>
                          {u.role.toUpperCase()}
                        </span>
                      </td>
                      <td>
                        {u.department || u.wardZone || u.phone || "Standard Citizen"}
                      </td>
                      <td>
                        <span
                          className={`status-account-pill ${
                            u.isActive !== false ? "active" : "inactive"
                          }`}
                        >
                          {u.isActive !== false ? "Active" : "Suspended"}
                        </span>
                      </td>
                      <td>
                        <div className="table-action-group">
                          <button
                            type="button"
                            className="table-update-btn"
                            onClick={() => openEditUserModal(u)}
                            title="Edit role & department"
                          >
                            <Edit3 size={14} /> Edit
                          </button>
                          {u.id !== currentUser?.id && (
                            <button
                              type="button"
                              className="table-view-btn"
                              onClick={() => handleToggleUserActive(u)}
                              title={
                                u.isActive !== false
                                  ? "Suspend user account"
                                  : "Activate user account"
                              }
                            >
                              <Power size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 3: MASTER REPORTS & AUTHORITY ASSIGNMENT */}
        {activeTab === "reports" && (
          <div className="authority-table-wrapper">
            <table className="authority-table">
              <thead>
                <tr>
                  <th>Report ID</th>
                  <th>Category</th>
                  <th>Citizen</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Assign Authority Officer</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.id}>
                    <td><strong>{r.id}</strong></td>
                    <td>{r.category}</td>
                    <td>{r.citizenName || "Citizen"}</td>
                    <td>
                      <span className={`severity-pill severity-${r.severity.toLowerCase()}`}>
                        {r.severity}
                      </span>
                    </td>
                    <td><StatusBadge status={r.status} size="sm" /></td>
                    <td>
                      <select
                        className="admin-assign-select"
                        value=""
                        onChange={(e) => handleAssignAuthority(r.id, e.target.value)}
                        aria-label={`Assign authority for ${r.id}`}
                      >
                        <option value="" disabled>
                          {r.assignedAuthority
                            ? `Assigned: ${r.assignedAuthority}`
                            : "Select Authority Officer..."}
                        </option>
                        {authorities.map((auth) => (
                          <option key={auth.id} value={auth.id}>
                            {auth.name} ({auth.department || "Civic Wing"})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <Link
                        to={`/tracking?id=${r.id}`}
                        className="table-view-btn"
                        title="View report tracking"
                      >
                        <ExternalLink size={14} /> View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 4: CATEGORY SETTINGS */}
        {activeTab === "categories" && (
          <div>
            <div className="admin-toolbar-row">
              <div>
                <h3 style={{ margin: 0, color: "#143724" }}>Issue Category Settings</h3>
                <p style={{ margin: "4px 0 0", fontSize: 13, color: "#607569" }}>
                  Configure civic categories displayed in report intake forms and filters.
                </p>
              </div>
              <button
                type="button"
                className="primary-button small-btn"
                onClick={openNewCategoryModal}
              >
                <Plus size={16} />
                Add Issue Category
              </button>
            </div>

            <div className="authority-table-wrapper">
              <table className="authority-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Category Name</th>
                    <th>Description</th>
                    <th>Reports</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((cat) => (
                    <tr key={cat.id}>
                      <td>#{cat.id}</td>
                      <td><strong>{cat.name}</strong></td>
                      <td>{cat.description || "—"}</td>
                      <td>{cat.report_count ?? 0}</td>
                      <td>
                        <span
                          className={`status-account-pill ${
                            cat.is_active !== false ? "active" : "inactive"
                          }`}
                        >
                          {cat.is_active !== false ? "Enabled" : "Disabled"}
                        </span>
                      </td>
                      <td>
                        <div className="table-action-group">
                          <button
                            type="button"
                            className="table-update-btn"
                            onClick={() => openEditCategoryModal(cat)}
                          >
                            <Edit3 size={14} /> Edit
                          </button>
                          <button
                            type="button"
                            className="table-view-btn"
                            onClick={() => handleToggleCategoryActive(cat)}
                            title={cat.is_active !== false ? "Disable category" : "Enable category"}
                          >
                            <Power size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 5: PLATFORM & SYSTEM SETTINGS */}
        {activeTab === "settings" && (
          <form onSubmit={handleSaveSystemSettings} className="admin-settings-card">
            <div className="admin-settings-grid">
              {/* SECTION 1: PLATFORM IDENTITY */}
              <div className="admin-settings-panel">
                <h3>General & Brand Settings</h3>
                <p>Control global labels, official helpline details, and support contacts.</p>

                <div className="profile-form-group">
                  <label htmlFor="sys-name">Platform Title</label>
                  <input
                    id="sys-name"
                    type="text"
                    value={settings.platform_name}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, platform_name: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="sys-email">Civic Support Email</label>
                  <input
                    id="sys-email"
                    type="email"
                    value={settings.support_email}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, support_email: e.target.value }))
                    }
                    required
                  />
                </div>

                <div className="profile-form-group">
                  <label htmlFor="sys-helpline">Primary 24/7 Helpline Number</label>
                  <input
                    id="sys-helpline"
                    type="text"
                    value={settings.helpline_number}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, helpline_number: e.target.value }))
                    }
                    required
                  />
                </div>
              </div>

              {/* SECTION 2: INTAKE & ROUTING SETTINGS */}
              <div className="admin-settings-panel">
                <h3>Reporting, SLA & Routing Rules</h3>
                <p>Configure photo evidence policies, upload caps, and automatic authority routing.</p>

                <div className="profile-form-row-2">
                  <div className="profile-form-group">
                    <label htmlFor="sys-upload">Max Upload Size (MB)</label>
                    <input
                      id="sys-upload"
                      type="number"
                      min={1}
                      max={25}
                      value={settings.max_upload_mb}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          max_upload_mb: Math.max(1, parseInt(e.target.value, 10) || 6),
                        }))
                      }
                    />
                  </div>

                  <div className="profile-form-group">
                    <label htmlFor="sys-sla">Response SLA Target (Hours)</label>
                    <input
                      id="sys-sla"
                      type="number"
                      min={1}
                      max={720}
                      value={settings.default_sla_hours}
                      onChange={(e) =>
                        setSettings((s) => ({
                          ...s,
                          default_sla_hours: Math.max(1, parseInt(e.target.value, 10) || 48),
                        }))
                      }
                    />
                  </div>
                </div>

                <label className="pref-toggle-row">
                  <div>
                    <strong>Auto-Assign Authorities on Submission</strong>
                    <span>Automatically route incoming reports to matching department officers.</span>
                  </div>
                  <input
                    type="checkbox"
                    className="ecova-switch"
                    checked={settings.auto_assign_authorities}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        auto_assign_authorities: e.target.checked,
                      }))
                    }
                  />
                </label>

                <label className="pref-toggle-row">
                  <div>
                    <strong>Require Photo Evidence</strong>
                    <span>Mandate at least one photographic upload on every civic report.</span>
                  </div>
                  <input
                    type="checkbox"
                    className="ecova-switch"
                    checked={settings.require_photo_evidence}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        require_photo_evidence: e.target.checked,
                      }))
                    }
                  />
                </label>

                <label className="pref-toggle-row">
                  <div>
                    <strong>Allow Public Citizen Registration</strong>
                    <span>Enable open signup on the public /register page.</span>
                  </div>
                  <input
                    type="checkbox"
                    className="ecova-switch"
                    checked={settings.allow_public_registration}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        allow_public_registration: e.target.checked,
                      }))
                    }
                  />
                </label>

                <label className="pref-toggle-row danger-toggle">
                  <div>
                    <strong>Maintenance Mode</strong>
                    <span>Temporarily pause new non-admin report submissions during upgrades.</span>
                  </div>
                  <input
                    type="checkbox"
                    className="ecova-switch"
                    checked={settings.maintenance_mode}
                    onChange={(e) =>
                      setSettings((s) => ({
                        ...s,
                        maintenance_mode: e.target.checked,
                      }))
                    }
                  />
                </label>
              </div>
            </div>

            <div className="admin-settings-footer">
              <button
                type="submit"
                className="primary-button"
                disabled={savingSettings}
              >
                <Save size={16} />
                {savingSettings ? "Saving Platform Settings..." : "Save All System Settings"}
              </button>
            </div>
          </form>
        )}

        {/* MODAL: CREATE AUTHORITY ACCOUNT */}
        <Modal
          isOpen={createAuthModalOpen}
          onClose={() => setCreateAuthModalOpen(false)}
          title="Provision New Authority Officer"
        >
          <form onSubmit={handleCreateAuthority} className="modal-form">
            <div className="modal-field">
              <label>Officer Full Name</label>
              <input
                type="text"
                required
                value={newAuth.fullName}
                onChange={(e) => setNewAuth({ ...newAuth, fullName: e.target.value })}
                placeholder="e.g. Inspector Kavita Nair"
              />
            </div>
            <div className="modal-field">
              <label>Official Email</label>
              <input
                type="email"
                required
                value={newAuth.email}
                onChange={(e) => setNewAuth({ ...newAuth, email: e.target.value })}
                placeholder="officer@ecova.org"
              />
            </div>
            <div className="modal-field">
              <label>Department / Wing</label>
              <input
                type="text"
                value={newAuth.department}
                onChange={(e) => setNewAuth({ ...newAuth, department: e.target.value })}
                placeholder="e.g. Sanitation & Solid Waste Wing"
              />
            </div>
            <div className="modal-field">
              <label>Assigned Ward / Zone</label>
              <input
                type="text"
                value={newAuth.wardZone}
                onChange={(e) => setNewAuth({ ...newAuth, wardZone: e.target.value })}
                placeholder="e.g. Ward 82 - Central Zone"
              />
            </div>
            <div className="modal-field">
              <label>Phone Number</label>
              <input
                type="tel"
                value={newAuth.phone}
                onChange={(e) => setNewAuth({ ...newAuth, phone: e.target.value })}
                placeholder="+91 98111 22334"
              />
            </div>
            <div className="modal-field">
              <label>Initial Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={newAuth.password}
                onChange={(e) => setNewAuth({ ...newAuth, password: e.target.value })}
                placeholder="Minimum 8 characters"
              />
            </div>
            <div className="modal-actions-row">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setCreateAuthModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button">
                <UserPlus size={16} />
                Create Authority Account
              </button>
            </div>
          </form>
        </Modal>

        {/* MODAL: EDIT USER ROLE & DEPARTMENT */}
        <Modal
          isOpen={!!editingUser}
          onClose={() => setEditingUser(null)}
          title={`User Settings: ${editingUser?.name}`}
        >
          {editingUser && (
            <form onSubmit={handleSaveUserEdit} className="modal-form">
              <div className="modal-field">
                <label>Assigned Role</label>
                <select
                  value={editUserForm.role}
                  onChange={(e) => setEditUserForm({ ...editUserForm, role: e.target.value })}
                >
                  <option value="citizen">Citizen</option>
                  <option value="authority">Authority Officer</option>
                  <option value="admin">System Admin</option>
                </select>
              </div>
              <div className="modal-field">
                <label>Department / Wing</label>
                <input
                  type="text"
                  value={editUserForm.department}
                  onChange={(e) =>
                    setEditUserForm({ ...editUserForm, department: e.target.value })
                  }
                  placeholder="Optional for citizens"
                />
              </div>
              <div className="modal-field">
                <label>Ward / Jurisdiction Zone</label>
                <input
                  type="text"
                  value={editUserForm.wardZone}
                  onChange={(e) =>
                    setEditUserForm({ ...editUserForm, wardZone: e.target.value })
                  }
                  placeholder="e.g. Ward 82"
                />
              </div>
              <label className="pref-toggle-row" style={{ marginTop: 8 }}>
                <div>
                  <strong>Account Active</strong>
                  <span>Allow this user to sign in and access their portal.</span>
                </div>
                <input
                  type="checkbox"
                  className="ecova-switch"
                  checked={editUserForm.isActive}
                  onChange={(e) =>
                    setEditUserForm({ ...editUserForm, isActive: e.target.checked })
                  }
                />
              </label>
              <div className="modal-actions-row">
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setEditingUser(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-button">
                  <Save size={16} />
                  Save User Settings
                </button>
              </div>
            </form>
          )}
        </Modal>

        {/* MODAL: ADD / EDIT CATEGORY */}
        <Modal
          isOpen={categoryModalOpen}
          onClose={() => setCategoryModalOpen(false)}
          title={editingCategory ? `Edit Category: ${editingCategory.name}` : "Add New Category"}
        >
          <form onSubmit={handleSaveCategory} className="modal-form">
            <div className="modal-field">
              <label>Category Name</label>
              <input
                type="text"
                required
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                placeholder="e.g. Street Lighting"
              />
            </div>
            <div className="modal-field">
              <label>Description</label>
              <textarea
                rows={3}
                value={catForm.description}
                onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
                placeholder="Describe issues covered by this category..."
              />
            </div>
            <div className="modal-field">
              <label>Icon Name (Lucide Icon)</label>
              <select
                value={catForm.icon}
                onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
              >
                <option value="Recycle">Recycle (Waste)</option>
                <option value="Droplets">Droplets (Water)</option>
                <option value="Leaf">Leaf (Pollution/Eco)</option>
                <option value="TreePine">TreePine (Nature)</option>
                <option value="Building">Building (Infrastructure)</option>
                <option value="AlertTriangle">AlertTriangle (General Hazard)</option>
              </select>
            </div>
            <div className="modal-actions-row">
              <button
                type="button"
                className="secondary-button"
                onClick={() => setCategoryModalOpen(false)}
              >
                Cancel
              </button>
              <button type="submit" className="primary-button">
                <Save size={16} />
                {editingCategory ? "Update Category" : "Create Category"}
              </button>
            </div>
          </form>
        </Modal>
      </main>

      <Footer />
    </div>
  );
}

export default AdminDashboard;
