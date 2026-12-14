import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  DoorOpen,
  Eye,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Images,
  KeyRound,
  Pencil,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import ImageManager from "./ImageManager.jsx";
import apartmentDiningRoom from "./assets/DINING.jpeg";
import { formatTenantDate } from "./tenantUtils.js";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const PAGE_SIZE = 6;

const emptyForm = {
  apartment_id: "",
  apartment_name: "",
  apartment_rooms: "",
  type: "Furnished",
  floor: "",
};

function formatFloor(floor) {
  if (floor === 0) return "Ground floor";
  if (floor === 1) return "1st floor";
  if (floor === 2) return "2nd floor";
  if (floor === 3) return "3rd floor";
  return `${floor}th floor`;
}

function OwnerDashboard({ user, onNavigate, onSignOut }) {
  const [apartments, setApartments] = useState([]);
  const [tenants, setTenants] = useState([]);
  const [tenantsLoading, setTenantsLoading] = useState(true);
  const [tenantsError, setTenantsError] = useState("");
  const [contactMessages, setContactMessages] = useState([]);
  const [contactMessagesLoading, setContactMessagesLoading] = useState(true);
  const [contactMessagesError, setContactMessagesError] = useState("");
  const [contactMessagesNotice, setContactMessagesNotice] = useState("");
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(true);
  const [usersError, setUsersError] = useState("");
  const [usersNotice, setUsersNotice] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [userActionId, setUserActionId] = useState("");
  const [recoveryCodeDialog, setRecoveryCodeDialog] = useState(null);
  const [recoveryCodeCopied, setRecoveryCodeCopied] = useState(false);
  const [recoveryCodeCopyError, setRecoveryCodeCopyError] = useState("");
  const [replyDrafts, setReplyDrafts] = useState({});
  const [savingReplyId, setSavingReplyId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All apartments");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingApartment, setEditingApartment] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [imageManagerOpen, setImageManagerOpen] = useState(false);

  async function loadApartments() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/apartments`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load apartments.");
      setApartments(data);
    } catch (loadError) {
      setError(loadError.message || "Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  async function loadContactMessages() {
    setContactMessagesLoading(true);
    setContactMessagesError("");
    try {
      const response = await fetch(`${API_URL}/contact-messages`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load contact messages.");
      setContactMessages(data);
    } catch (loadError) {
      setContactMessagesError(loadError.message || "Could not connect to the server.");
    } finally {
      setContactMessagesLoading(false);
    }
  }

  async function loadTenants() {
    setTenantsLoading(true);
    setTenantsError("");
    try {
      const response = await fetch(`${API_URL}/tenants`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load tenants.");
      setTenants(data);
    } catch (loadError) {
      setTenantsError(loadError.message || "Could not load tenants.");
    } finally {
      setTenantsLoading(false);
    }
  }

  useEffect(() => {
    loadApartments();
    loadContactMessages();
    loadUsers();
    loadTenants();
  }, []);

  async function loadUsers() {
    setUsersLoading(true);
    setUsersError("");
    try {
      const response = await fetch(`${API_URL}/users`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load users.");
      setUsers(data);
    } catch (loadError) {
      setUsersError(loadError.message || "Could not load users.");
    } finally {
      setUsersLoading(false);
    }
  }

  const filteredApartments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return apartments.filter((apartment) => {
      const matchesQuery =
        !normalizedQuery ||
        apartment.apartment_name.toLowerCase().includes(normalizedQuery) ||
        String(apartment.apartment_id).includes(normalizedQuery) ||
        String(apartment.floor).includes(normalizedQuery);
      const matchesType =
        filter === "All apartments" ||
        apartment.type.toLowerCase() === filter.toLowerCase();
      return matchesQuery && matchesType;
    });
  }, [apartments, filter, query]);

  const totalRooms = apartments.reduce(
    (total, apartment) => total + apartment.apartment_rooms,
    0,
  );
  const furnishedCount = apartments.filter(
    (apartment) => apartment.type === "Furnished",
  ).length;
  const totalPages = Math.max(1, Math.ceil(filteredApartments.length / PAGE_SIZE));
  const visibleApartments = filteredApartments.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  const filteredUsers = users.filter((account) => {
    const searchTerm = userSearch.trim().toLowerCase();
    return !searchTerm ||
      account.full_name.toLowerCase().includes(searchTerm) ||
      account.email.toLowerCase().includes(searchTerm) ||
      String(account.user_id).includes(searchTerm);
  });

  async function changeUserRole(account, role) {
    setUserActionId(String(account.user_id));
    setUsersError("");
    setUsersNotice("");
    try {
      const response = await fetch(`${API_URL}/users/${account.user_id}/role`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update user role.");
      setUsers((current) => current.map((item) =>
        item.user_id === data.user_id ? data : item,
      ));
      setUsersNotice(`Updated ${data.full_name}'s role to ${data.role}.`);
    } catch (changeError) {
      const message = changeError.message || "Could not update user role.";
      await loadUsers();
      setUsersError(message);
    } finally {
      setUserActionId("");
    }
  }

  async function deleteUser(account) {
    if (!window.confirm(`Delete the account for ${account.full_name} (${account.email})? This cannot be undone.`)) {
      return;
    }
    setUserActionId(String(account.user_id));
    setUsersError("");
    setUsersNotice("");
    try {
      const response = await fetch(`${API_URL}/users/${account.user_id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete user.");
      setUsers((current) => current.filter((item) => item.user_id !== account.user_id));
      setUsersNotice(`Deleted the account for ${account.full_name}.`);
    } catch (deleteError) {
      const message = deleteError.message || "Could not delete user.";
      await loadUsers();
      setUsersError(message);
    } finally {
      setUserActionId("");
    }
  }

  async function issueUserRecoveryCode(account) {
    if (!window.confirm(`Verify ${account.full_name}'s identity before issuing a recovery code. Continue?`)) {
      return;
    }

    setUserActionId(String(account.user_id));
    setUsersError("");
    setUsersNotice("");
    setRecoveryCodeCopied(false);
    setRecoveryCodeCopyError("");
    try {
      const response = await fetch(
        `${API_URL}/users/${account.user_id}/password-recovery-code`,
        { method: "POST", credentials: "include" },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not issue a recovery code.");
      setRecoveryCodeDialog(data);
    } catch (issueError) {
      setUsersError(issueError.message || "Could not issue a recovery code.");
    } finally {
      setUserActionId("");
    }
  }

  async function copyRecoveryCode() {
    if (!recoveryCodeDialog) return;
    setRecoveryCodeCopyError("");
    try {
      await navigator.clipboard.writeText(recoveryCodeDialog.recovery_code);
      setRecoveryCodeCopied(true);
    } catch {
      setRecoveryCodeCopyError("Could not copy automatically. Select and copy the code above.");
    }
  }

  function closeRecoveryCodeDialog() {
    setRecoveryCodeDialog(null);
    setRecoveryCodeCopied(false);
    setRecoveryCodeCopyError("");
  }

  function openCreateModal() {
    setEditingApartment(null);
    setForm(emptyForm);
    setError("");
    setModalOpen(true);
  }

  function openEditModal(apartment) {
    setEditingApartment(apartment);
    setForm({
      apartment_id: String(apartment.apartment_id),
      apartment_name: apartment.apartment_name,
      apartment_rooms: String(apartment.apartment_rooms),
      type: apartment.type,
      floor: String(apartment.floor),
    });
    setError("");
    setModalOpen(true);
  }

  async function saveApartment(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      apartment_id: Number(form.apartment_id),
      apartment_name: form.apartment_name.trim(),
      apartment_rooms: Number(form.apartment_rooms),
      type: form.type,
      floor: Number(form.floor),
    };

    try {
      const response = await fetch(
        editingApartment
          ? `${API_URL}/apartments/${editingApartment.apartment_id}`
          : `${API_URL}/apartments`,
        {
          method: editingApartment ? "PUT" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save apartment.");
      setModalOpen(false);
      await loadApartments();
    } catch (saveError) {
      setError(saveError.message || "Could not save apartment.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteApartment(apartment) {
    if (!window.confirm(`Delete "${apartment.apartment_name}"? This cannot be undone.`)) {
      return;
    }
    setError("");
    try {
      const response = await fetch(
        `${API_URL}/apartments/${apartment.apartment_id}`,
        { method: "DELETE", credentials: "include" },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete apartment.");
      await loadApartments();
    } catch (deleteError) {
      setError(deleteError.message || "Could not delete apartment.");
    }
  }

  async function saveContactReply(event, messageId) {
    event.preventDefault();
    const reply = (
      replyDrafts[messageId] ??
      contactMessages.find((item) => item.message_id === messageId)?.owner_reply ??
      ""
    ).trim();
    setSavingReplyId(messageId);
    setContactMessagesError("");
    setContactMessagesNotice("");
    try {
      const response = await fetch(`${API_URL}/contact-messages/${messageId}/reply`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save your reply.");
      setContactMessages((current) =>
        current.map((item) => item.message_id === data.message_id ? data : item),
      );
      setReplyDrafts((current) => {
        const next = { ...current };
        delete next[messageId];
        return next;
      });
      setContactMessagesNotice("Reply saved in the message inbox.");
    } catch (saveError) {
      setContactMessagesError(saveError.message || "Could not save your reply.");
    } finally {
      setSavingReplyId("");
    }
  }

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <a className="brand" href="#" aria-label="WEST WIND APARTMENT home">
          <span className="brand-mark">
            <Building2 size={21} strokeWidth={1.8} />
          </span>
          <span className="brand-copy">
            <strong>WEST WIND APARTMENT</strong>
          </span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <a className="nav-link" href="#overview" onClick={() => setMobileNavOpen(false)}>
            <LayoutDashboard size={18} /> <span>Overview</span>
          </a>
          <a className="nav-link active" href="#apartments" onClick={() => setMobileNavOpen(false)}>
            <Building2 size={18} /> <span>Apartments</span><span className="nav-count">{apartments.length}</span>
          </a>
          <a className="nav-link" href="#tenants" onClick={() => setMobileNavOpen(false)}>
            <Users size={18} /> <span>Tenants</span><span className="nav-count">{tenants.length}</span>
          </a>
          <a className="nav-link" href="#messages" onClick={() => setMobileNavOpen(false)}>
            <MessageSquare size={18} /> <span>Messages</span><span className="nav-count">{contactMessages.length}</span>
          </a>
          <a className="nav-link" href="#users" onClick={() => setMobileNavOpen(false)}>
            <Users size={18} /> <span>Users</span><span className="nav-count">{users.length}</span>
          </a>
          <button
            className="nav-link media-nav"
            type="button"
            onClick={() => {
              setImageManagerOpen(true);
              setMobileNavOpen(false);
            }}
          >
            <Images size={18} /> <span>Media library</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <span className="help-icon"><CircleHelp size={17} /></span>
            <div><strong>Need a hand?</strong><span>We're here to help.</span></div>
            <ChevronRight size={16} className="help-arrow" />
          </div>
          <div className="profile">
            <div className="avatar">LG</div>
            <div className="profile-copy"><strong>{user.full_name}</strong><span>Property owner</span></div>
            <button className="icon-button profile-menu" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button>
          </div>
        </div>
      </aside>

      {mobileNavOpen && <button className="nav-scrim" onClick={() => setMobileNavOpen(false)} aria-label="Close navigation" />}

      <main className="main-content" id="overview">
        <header className="topbar">
          <button className="icon-button mobile-menu" onClick={() => setMobileNavOpen(true)} aria-label="Open navigation"><Menu size={21} /></button>
          <div className="breadcrumb">Workspace <ChevronRight size={14} /> <strong>Apartments</strong></div>
          <div className="topbar-right">
            <span className="today-label"><span className="status-dot" /> Property management</span>
            <div className="top-avatar">LG</div>
          </div>
        </header>

        <div className="page-wrap" id="apartments">
          <section className="welcome-row dashboard-welcome">
            <img src={apartmentDiningRoom} alt="" aria-hidden="true" />
            <div>
              <div className="eyebrow"><Sparkles size={14} /> YOUR PROPERTY, AT A GLANCE</div>
              <h1>Good morning<span className="title-period">.</span></h1>
              <p className="page-subtitle">A little more organized, one apartment at a time.</p>
            </div>
            <button className="primary-button" onClick={openCreateModal}><Plus size={18} /> Add apartment</button>
          </section>

          <section className="stats-grid" aria-label="Apartment summary">
            <article className="stat-card stat-card-primary">
              <div className="stat-top"><span className="stat-icon"><Building2 size={18} /></span><span className="stat-label">TOTAL APARTMENTS</span></div>
              <div className="stat-value">{loading ? "—" : apartments.length.toString().padStart(2, "0")}</div>
              <div className="stat-note">In your property portfolio</div>
              <div className="stat-decoration decoration-building"><Building2 size={98} strokeWidth={0.75} /></div>
            </article>
            <article className="stat-card">
              <div className="stat-top"><span className="stat-icon stat-icon-sand"><DoorOpen size={18} /></span><span className="stat-label">TOTAL ROOMS</span></div>
              <div className="stat-value">{loading ? "—" : totalRooms.toString().padStart(2, "0")}</div>
              <div className="stat-note">Across all apartments</div>
              <span className="stat-accent accent-room" />
            </article>
            <article className="stat-card">
              <div className="stat-top"><span className="stat-icon stat-icon-sage"><Sparkles size={17} /></span><span className="stat-label">FURNISHED</span></div>
              <div className="stat-value">{loading ? "—" : furnishedCount.toString().padStart(2, "0")}</div>
              <div className="stat-note">{apartments.length ? `${Math.round((furnishedCount / apartments.length) * 100)}% of listed apartments` : "Ready to welcome residents"}</div>
              <span className="stat-accent accent-furnished" />
            </article>
          </section>

          <section className="listing-section">
            <div className="section-heading">
              <div>
                <div className="section-kicker">PROPERTY DIRECTORY</div>
                <h2>Your apartments <span className="heading-count">{apartments.length}</span></h2>
                <p>Keep every detail of your property in one place.</p>
              </div>
              <button className="secondary-button" onClick={openCreateModal}><Plus size={16} /> New apartment</button>
            </div>

            <div className="toolbar">
              <label className="search-box">
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Search by name, ID, or floor..."
                  value={query}
                  onChange={(event) => { setQuery(event.target.value); setPage(1); }}
                />
                <kbd>/</kbd>
              </label>
              <label className="filter-select">
                <SlidersHorizontal size={16} />
                <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(1); }} aria-label="Filter by furnishing">
                  <option>All apartments</option>
                  <option>Furnished</option>
                  <option>Unfurnished</option>
                </select>
                <ChevronDown size={15} />
              </label>
              <span className="results-count">{filteredApartments.length} {filteredApartments.length === 1 ? "apartment" : "apartments"}</span>
            </div>

            {error && !modalOpen && (
              <div className="alert error-alert" role="alert">
                <span>{error}</span><button onClick={loadApartments}>Try again</button>
              </div>
            )}

            <div className="table-card">
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>APARTMENT</th><th>ROOMS</th><th>FURNISHING</th><th>FLOOR</th><th className="actions-heading">ACTIONS</th></tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="5"><div className="empty-state"><div className="spinner" />Loading your apartments...</div></td></tr>
                    ) : visibleApartments.length ? visibleApartments.map((apartment) => (
                      <tr key={apartment.apartment_id}>
                        <td>
                          <div className="apartment-cell">
                            <span className={`apartment-icon ${apartment.type === "Furnished" ? "icon-furnished" : "icon-unfurnished"}`}><Building2 size={19} strokeWidth={1.7} /></span>
                            <span className="apartment-name"><strong>{apartment.apartment_name}</strong><small>Apartment #{apartment.apartment_id}</small></span>
                          </div>
                        </td>
                        <td><span className="room-count">{apartment.apartment_rooms}</span><span className="room-label">{apartment.apartment_rooms === 1 ? " room" : " rooms"}</span></td>
                        <td><span className={`type-badge ${apartment.type === "Furnished" ? "badge-furnished" : "badge-unfurnished"}`}><span />{apartment.type}</span></td>
                        <td className="floor-cell">{formatFloor(apartment.floor)}</td>
                        <td>
                          <div className="row-actions">
                            <button className="row-action" aria-label={`Edit ${apartment.apartment_name}`} title="Edit apartment" onClick={() => openEditModal(apartment)}><Pencil size={15} /></button>
                            <button className="row-action delete-action" aria-label={`Delete ${apartment.apartment_name}`} title="Delete apartment" onClick={() => deleteApartment(apartment)}><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan="5">
                        <div className="empty-state">
                          <span className="empty-icon"><Building2 size={22} /></span>
                          <strong>{apartments.length ? "No apartments match your search" : "Your property story starts here"}</strong>
                          <span>{apartments.length ? "Try another name, ID, or filter." : "Add your first apartment to get your directory started."}</span>
                          {!apartments.length && <button className="text-button" onClick={openCreateModal}><Plus size={15} /> Add your first apartment</button>}
                        </div>
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="table-footer">
                <span>Showing <strong>{filteredApartments.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filteredApartments.length)}</strong> of <strong>{filteredApartments.length}</strong></span>
                <div className="pagination">
                  <button className="page-button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
                  <span className="page-current">{page}</span><span className="page-divider">/</span><span>{totalPages}</span>
                  <button className="page-button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
                </div>
              </div>
            </div>
            <div className="privacy-note"><Check size={14} /> Apartment details are stored in your PostgreSQL database.</div>
          </section>

          <section className="listing-section" id="tenants">
            <div className="section-heading">
              <div>
                <div className="section-kicker">RESIDENT DIRECTORY</div>
                <h2>Tenants <span className="heading-count">{tenants.length}</span></h2>
                <p>Tenant names, stay dates, and rent and deposit amounts.</p>
              </div>
              <div className="tenant-directory-actions">
                <button className="secondary-button" type="button" onClick={loadTenants} disabled={tenantsLoading}>
                  {tenantsLoading ? "Refreshing..." : "Refresh"}
                </button>
                <button className="primary-button" type="button" onClick={() => onNavigate("/tenant-registration")}>
                  <Plus size={16} /> Register tenant
                </button>
              </div>
            </div>

            {tenantsError && (
              <div className="alert error-alert" role="alert">
                <span>{tenantsError}</span><button onClick={loadTenants}>Try again</button>
              </div>
            )}
            {tenantsLoading ? (
              <div className="empty-state"><div className="spinner" />Loading tenants...</div>
            ) : tenants.length ? (
              <div className="table-card">
                <div className="table-scroll">
                  <table className="tenant-table">
                    <thead>
                      <tr>
                        <th>TENANT</th><th>ARRIVAL DATE</th><th>DEPARTURE DATE</th>
                        <th>RENT</th><th>SECURITY DEPOSIT</th><th>TOTAL</th><th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tenants.map((tenant) => (
                        <tr key={tenant.tenant_id}>
                          <td data-label="Tenant">
                            <div className="user-name-cell">
                              <strong>{tenant.full_name}</strong>
                            </div>
                          </td>
                          <td data-label="Arrival date">{formatTenantDate(tenant.arrival_date)}</td>
                          <td data-label="Departure date">{formatTenantDate(tenant.departure_date)}</td>
                          <td data-label="Rent">{Number(tenant.rent_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td data-label="Security deposit">{Number(tenant.security_deposit).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td data-label="Total"><strong>{Number(tenant.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                          <td data-label="Actions">
                            <button
                              className="secondary-button tenant-view-button"
                              type="button"
                              onClick={() => onNavigate(`/tenant-details/${tenant.tenant_id}`)}
                            >
                              <Eye size={14} /> View details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <span className="empty-icon"><Users size={22} /></span>
                <strong>No tenants registered</strong>
                <span>Register a tenant account to connect it with an apartment unit.</span>
                <button className="text-button" type="button" onClick={() => onNavigate("/tenant-registration")}>
                  <Plus size={15} /> Register your first tenant
                </button>
              </div>
            )}
          </section>

          <section className="listing-section" id="users">
            <div className="section-heading">
              <div>
                <div className="section-kicker">ACCOUNT ACCESS</div>
                <h2>Users <span className="heading-count">{users.length}</span></h2>
                <p>Review accounts, manage roles, and remove access when needed.</p>
              </div>
              <button className="secondary-button" type="button" onClick={loadUsers} disabled={usersLoading}>
                {usersLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            <div className="toolbar user-toolbar">
              <label className="search-box">
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Search by name, email, or ID..."
                  value={userSearch}
                  onChange={(event) => setUserSearch(event.target.value)}
                />
              </label>
              <span className="results-count">{filteredUsers.length} {filteredUsers.length === 1 ? "user" : "users"}</span>
            </div>

            {usersError && (
              <div className="alert error-alert" role="alert">
                <span>{usersError}</span><button onClick={loadUsers}>Try again</button>
              </div>
            )}
            {usersNotice && <div className="message-notice" role="status">{usersNotice}</div>}

            {usersLoading ? (
              <div className="empty-state"><div className="spinner" />Loading users...</div>
            ) : filteredUsers.length ? (
              <div className="table-card">
                <div className="table-scroll">
                  <table className="user-table">
                    <thead>
                      <tr><th>USER</th><th>EMAIL</th><th>ROLE</th><th>JOINED</th><th className="actions-heading">ACTIONS</th></tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((account) => {
                        const isCurrentUser = String(account.user_id) === String(user.user_id);
                        const isBusy = userActionId === String(account.user_id);
                        return (
                          <tr key={account.user_id}>
                            <td><div className="user-name-cell"><strong>{account.full_name}</strong><small>Account #{account.user_id}{isCurrentUser ? " · You" : ""}</small></div></td>
                            <td>{account.email}</td>
                            <td>
                              <label className="sr-only" htmlFor={`user-role-${account.user_id}`}>Role for {account.full_name}</label>
                              <select
                                id={`user-role-${account.user_id}`}
                                className="user-role-select"
                                value={account.role}
                                disabled={isCurrentUser || Boolean(userActionId)}
                                onChange={(event) => changeUserRole(account, event.target.value)}
                              >
                                <option value="owner">Owner</option>
                                <option value="resident">Resident</option>
                              </select>
                            </td>
                            <td>{new Date(account.created_at).toLocaleDateString()}</td>
                            <td className="user-actions-cell">
                              <div className="user-table-actions">
                                {account.role === "resident" && (
                                  <button
                                    className="secondary-button user-recovery-button"
                                    type="button"
                                    disabled={Boolean(userActionId)}
                                    onClick={() => issueUserRecoveryCode(account)}
                                    aria-label={`Issue a recovery code for ${account.full_name}`}
                                  >
                                    <KeyRound size={14} /> {isBusy ? "Generating..." : "Recovery code"}
                                  </button>
                                )}
                              <button
                                className="user-delete-button"
                                type="button"
                                disabled={isCurrentUser || Boolean(userActionId)}
                                onClick={() => deleteUser(account)}
                                aria-label={`Delete ${account.full_name}'s account`}
                              >
                                <Trash2 size={15} /> {isBusy ? "Working..." : "Delete"}
                              </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <span className="empty-icon"><Users size={22} /></span>
                <strong>{users.length ? "No users match your search" : "No user accounts found"}</strong>
                <span>{users.length ? "Try another name, email, or ID." : "User accounts will appear here."}</span>
              </div>
            )}
          </section>

          <section className="listing-section" id="messages">
            <div className="section-heading">
              <div>
                <div className="section-kicker">CONTACT INBOX</div>
                <h2>Messages <span className="heading-count">{contactMessages.length}</span></h2>
                <p>Review visitor messages and save your replies.</p>
              </div>
              <button className="secondary-button" type="button" onClick={loadContactMessages} disabled={contactMessagesLoading}>
                {contactMessagesLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {contactMessagesError && (
              <div className="alert error-alert" role="alert">
                <span>{contactMessagesError}</span>
                <button onClick={loadContactMessages}>Try again</button>
              </div>
            )}
            {contactMessagesNotice && <div className="message-notice" role="status">{contactMessagesNotice}</div>}
            {contactMessagesLoading ? (
              <div className="empty-state"><div className="spinner" />Loading contact messages...</div>
            ) : contactMessages.length ? (
              <div className="table-card owner-message-table-card">
                <div className="table-scroll owner-message-table-scroll">
                  <table className="owner-message-table">
                    <caption className="sr-only">Contact messages and owner replies</caption>
                    <thead>
                      <tr><th>FROM</th><th>MESSAGE</th><th>RECEIVED</th><th>STATUS</th><th>YOUR REPLY</th></tr>
                    </thead>
                    <tbody>
                      {contactMessages.map((contactMessage) => {
                        const replyText = replyDrafts[contactMessage.message_id] ?? contactMessage.owner_reply ?? "";
                        return (
                          <tr key={contactMessage.message_id}>
                            <td>
                              <div className="owner-message-sender">
                                <span className="owner-message-avatar"><MessageSquare size={15} /></span>
                                <strong>{contactMessage.sender_name}</strong>
                              </div>
                            </td>
                            <td><p className="owner-message-body">{contactMessage.message_body}</p></td>
                            <td>
                              <time className="owner-message-date" dateTime={contactMessage.created_at}>
                                {new Date(contactMessage.created_at).toLocaleString()}
                              </time>
                            </td>
                            <td>
                              <span className={`owner-message-status${contactMessage.owner_reply ? " is-replied" : ""}`}>
                                <span />{contactMessage.owner_reply ? "Replied" : "Needs reply"}
                              </span>
                              {contactMessage.replied_at && (
                                <small className="owner-message-replied-at">
                                  Saved {new Date(contactMessage.replied_at).toLocaleDateString()}
                                </small>
                              )}
                            </td>
                            <td>
                              <form className="owner-reply-form" onSubmit={(event) => saveContactReply(event, contactMessage.message_id)}>
                                <label className="sr-only" htmlFor={`reply-${contactMessage.message_id}`}>Reply to {contactMessage.sender_name}</label>
                                <textarea
                                  id={`reply-${contactMessage.message_id}`}
                                  rows={3}
                                  maxLength={5000}
                                  required
                                  value={replyText}
                                  onChange={(event) => setReplyDrafts((current) => ({
                                    ...current,
                                    [contactMessage.message_id]: event.target.value,
                                  }))}
                                  placeholder="Write a reply"
                                />
                                <button
                                  className="primary-button"
                                  type="submit"
                                  disabled={Boolean(savingReplyId) || !replyText.trim()}
                                >
                                  <Send size={14} /> {savingReplyId === contactMessage.message_id ? "Saving..." : "Save"}
                                </button>
                              </form>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="owner-message-table-note">Replies are saved in this dashboard and are not emailed to the sender.</div>
              </div>
            ) : (
              <div className="empty-state owner-messages-empty">
                <span className="empty-icon"><MessageSquare size={22} /></span>
                <strong>No contact messages yet</strong>
                <span>Messages submitted from the Contact page will appear here.</span>
              </div>
            )}
          </section>

          <footer className="page-footer"><span>© {new Date().getFullYear()} WEST WIND APARTMENT</span><span>Made for a better place to call home <span className="footer-heart">♥</span></span></footer>
        </div>
      </main>

      {modalOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-header">
              <div><span className="modal-kicker">{editingApartment ? "UPDATE YOUR DIRECTORY" : "GROW YOUR DIRECTORY"}</span><h2 id="modal-title">{editingApartment ? "Edit apartment" : "Add an apartment"}</h2><p>{editingApartment ? "Keep your apartment details up to date." : "Add the details for a new apartment."}</p></div>
              <button className="icon-button close-modal" onClick={() => setModalOpen(false)} aria-label="Close dialog"><X size={19} /></button>
            </div>
            <form onSubmit={saveApartment}>
              <div className="form-grid">
                <label className="form-field"><span>Apartment ID <i>*</i></span><input name="apartment_id" type="number" min="1" step="1" required value={form.apartment_id} onChange={updateField} disabled={Boolean(editingApartment)} placeholder="e.g. 101" /><small>A unique number for this apartment.</small></label>
                <label className="form-field"><span>Apartment name <i>*</i></span><input name="apartment_name" type="text" maxLength="120" required value={form.apartment_name} onChange={updateField} placeholder="e.g. Garden Suite" /></label>
                <label className="form-field"><span>Number of rooms <i>*</i></span><input name="apartment_rooms" type="number" min="1" step="1" required value={form.apartment_rooms} onChange={updateField} placeholder="e.g. 3" /></label>
                <label className="form-field"><span>Floor <i>*</i></span><input name="floor" type="number" min="0" step="1" required value={form.floor} onChange={updateField} placeholder="0 for ground floor" /></label>
                <label className="form-field form-field-wide"><span>Furnishing type <i>*</i></span>
                  <div className="type-options">
                    {["Furnished", "Unfurnished"].map((type) => (
                      <button key={type} type="button" className={`type-option ${form.type === type ? "type-option-selected" : ""}`} onClick={() => setForm((current) => ({ ...current, type }))}>
                        <span className={`type-option-icon ${type === "Furnished" ? "option-furnished-icon" : "option-empty-icon"}`}><Building2 size={17} /></span>
                        <span><strong>{type}</strong><small>{type === "Furnished" ? "Ready to move in" : "Make it your own"}</small></span>
                        <span className="radio-dot">{form.type === type && <span />}</span>
                      </button>
                    ))}
                  </div>
                </label>
              </div>
              {error && modalOpen && <div className="alert modal-error" role="alert">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="cancel-button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : <><Check size={17} /> {editingApartment ? "Save changes" : "Add apartment"}</>}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {recoveryCodeDialog && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeRecoveryCodeDialog();
          }}
        >
          <section
            className="modal recovery-code-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="recovery-code-title"
          >
            <div className="modal-header">
              <div>
                <span className="modal-kicker">RESIDENT ACCOUNT RECOVERY</span>
                <h2 id="recovery-code-title">Recovery code</h2>
                <p>{recoveryCodeDialog.full_name} · {recoveryCodeDialog.email}</p>
              </div>
              <button
                className="icon-button close-modal"
                type="button"
                onClick={closeRecoveryCodeDialog}
                aria-label="Close recovery code"
              >
                <X size={19} />
              </button>
            </div>
            <p className="recovery-code-instructions">
              Give this code directly to the resident after verifying their identity. It expires in 30 minutes and can only be used once.
            </p>
            <code className="recovery-code-value">{recoveryCodeDialog.recovery_code}</code>
            {recoveryCodeCopyError && (
              <div className="alert modal-error" role="alert">{recoveryCodeCopyError}</div>
            )}
            {recoveryCodeCopied && (
              <div className="password-recovery-success" role="status">Recovery code copied.</div>
            )}
            <div className="modal-actions">
              <button className="cancel-button" type="button" onClick={closeRecoveryCodeDialog}>Close</button>
              <button className="primary-button" type="button" onClick={copyRecoveryCode}>
                <Copy size={15} /> Copy code
              </button>
            </div>
          </section>
        </div>
      )}
      {imageManagerOpen && (
        <ImageManager
          onClose={() => setImageManagerOpen(false)}
        />
      )}
    </div>
  );
}

export default OwnerDashboard;
