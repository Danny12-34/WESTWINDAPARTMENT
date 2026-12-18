import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CalendarDays,
  Clock3,
  LogOut,
  MapPin,
  Pencil,
  Users,
  Wallet,
} from "lucide-react";
import { formatTenantDate, getTenantDuration, toTenantDateInput } from "./tenantUtils.js";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const genderOptions = ["Male", "Female", "Other", "Prefer not to say"];

function createEditForm(tenant) {
  return {
    full_name: tenant.full_name || "",
    email: tenant.email || "",
    apartment_id: String(tenant.apartment_id || ""),
    number_of_adults: String(tenant.number_of_adults ?? ""),
    number_of_children: String(tenant.number_of_children ?? ""),
    rent_amount: String(tenant.rent_amount ?? ""),
    security_deposit: String(tenant.security_deposit ?? ""),
    nationality: tenant.nationality || "",
    gender: tenant.gender || "",
    date_of_birth: toTenantDateInput(tenant.date_of_birth),
    arrival_date: toTenantDateInput(tenant.arrival_date),
    departure_date: toTenantDateInput(tenant.departure_date),
  };
}

function formatAmount(value) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function TenantDetailsPage({ tenantId, startEditing = false, user, onNavigate, onSignOut }) {
  const [tenant, setTenant] = useState(null);
  const [apartments, setApartments] = useState([]);
  const [dates, setDates] = useState({ arrival_date: "", departure_date: "" });
  const [editForm, setEditForm] = useState(null);
  const [editing, setEditing] = useState(startEditing);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadTenant() {
      setLoading(true);
      setError("");
      try {
        const responses = await Promise.all([
          fetch(`${API_URL}/tenants/${tenantId}`, { credentials: "include" }),
          fetch(`${API_URL}/apartments`, { credentials: "include" }),
        ]);
        const data = await Promise.all(responses.map((response) => response.json()));
        for (let index = 0; index < responses.length; index += 1) {
          if (!responses[index].ok) {
            throw new Error(data[index].error || "Could not load tenant details.");
          }
        }
        if (!active) return;
        setTenant(data[0].tenant);
        setApartments(data[1]);
        setEditForm(createEditForm(data[0].tenant));
        setDates({
          arrival_date: toTenantDateInput(data[0].tenant.arrival_date),
          departure_date: toTenantDateInput(data[0].tenant.departure_date),
        });
      } catch (loadError) {
        if (active) setError(loadError.message || "Could not load tenant details.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadTenant();
    return () => {
      active = false;
    };
  }, [tenantId]);

  function updateDate(event) {
    setDates((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function updateEditField(event) {
    setEditForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function saveTenant(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...editForm,
        apartment_id: Number(editForm.apartment_id),
        number_of_adults: Number(editForm.number_of_adults),
        number_of_children: Number(editForm.number_of_children),
      };
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 15000);
      const response = await fetch(`${API_URL}/tenants/${tenantId}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update tenant.");
      setTenant(data.tenant);
      setEditForm(createEditForm(data.tenant));
      setDates({
        arrival_date: toTenantDateInput(data.tenant.arrival_date),
        departure_date: toTenantDateInput(data.tenant.departure_date),
      });
      setEditing(false);
    } catch (saveError) {
      setError(
        saveError.name === "AbortError"
          ? "The update took too long. Please try again."
          : saveError.message || "Could not update tenant.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function saveDates(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 15000);
      const response = await fetch(`${API_URL}/tenants/${tenantId}/dates`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dates),
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update stay dates.");
      setTenant(data.tenant);
      setEditForm((current) => ({
        ...current,
        arrival_date: toTenantDateInput(data.tenant.arrival_date),
        departure_date: toTenantDateInput(data.tenant.departure_date),
      }));
      setDates({
        arrival_date: toTenantDateInput(data.tenant.arrival_date),
        departure_date: toTenantDateInput(data.tenant.departure_date),
      });
    } catch (saveError) {
      setError(
        saveError.name === "AbortError"
          ? "The stay-date update took too long. Please try again."
          : saveError.message || "Could not update stay dates.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="tenant-profile-page">
      <header className="tenant-profile-topbar">
        <button className="tenant-profile-back" type="button" onClick={() => onNavigate("/dashboard")}>
          <ArrowLeft size={17} /> Back to dashboard
        </button>
        <a className="tenant-profile-brand" href="/" onClick={(event) => {
          event.preventDefault();
          onNavigate("/dashboard");
        }}>
          <span><Building2 size={20} /></span>
          <strong>WEST WIND APARTMENT</strong>
        </a>
        <div className="tenant-profile-account">
          <span>{user.full_name}</span>
          <button type="button" onClick={onSignOut} aria-label="Sign out" title="Sign out">
            <LogOut size={16} />
          </button>
        </div>
      </header>

      <div className="tenant-profile-content">
        {loading ? (
          <div className="tenant-profile-loading"><span className="spinner" /> Loading tenant details...</div>
        ) : error && !tenant ? (
          <div className="alert error-alert" role="alert">
            <span>{error}</span>
            <button type="button" onClick={() => window.location.reload()}>Try again</button>
          </div>
        ) : tenant ? (
          <>
            <section className="tenant-profile-hero">
              <div className="tenant-profile-hero-copy">
                <span className="tenant-profile-eyebrow">RESIDENT RECORD · #{tenant.tenant_id}</span>
                <h1>{tenant.full_name}</h1>
                <p>{tenant.email}</p>
                <div className="tenant-profile-location">
                  <MapPin size={15} /> {tenant.apartment_name} · Unit #{tenant.apartment_id}
                </div>
              </div>
              <div className="tenant-profile-hero-mark"><Building2 size={86} strokeWidth={1} /></div>
            </section>

            {error && <div className="alert error-alert tenant-profile-error" role="alert">{error}</div>}

            <section className="tenant-profile-summary" aria-label="Tenant financial and stay summary">
              <article className="tenant-summary-card summary-rent">
                <span className="tenant-summary-icon"><Wallet size={18} /></span>
                <span className="tenant-summary-label">MONTHLY RENT</span>
                <strong>{formatAmount(tenant.rent_amount)}</strong>
              </article>
              <article className="tenant-summary-card summary-deposit">
                <span className="tenant-summary-icon"><Building2 size={18} /></span>
                <span className="tenant-summary-label">SECURITY DEPOSIT</span>
                <strong>{formatAmount(tenant.security_deposit)}</strong>
              </article>
              <article className="tenant-summary-card summary-total">
                <span className="tenant-summary-icon"><Wallet size={18} /></span>
                <span className="tenant-summary-label">TOTAL AMOUNT</span>
                <strong>{formatAmount(tenant.total_amount)}</strong>
              </article>
              <article className="tenant-summary-card summary-duration">
                <span className="tenant-summary-icon"><Clock3 size={18} /></span>
                <span className="tenant-summary-label">STAY DURATION</span>
                <strong>{getTenantDuration(tenant.arrival_date, tenant.departure_date)}</strong>
              </article>
            </section>

            <section className="tenant-profile-section">
              <div className="tenant-profile-section-heading">
                <span className="tenant-section-icon tenant-section-person"><Users size={17} /></span>
                <div><h2>Personal details</h2><p>Account, household, and personal information</p></div>
                {!editing && (
                  <button className="secondary-button tenant-edit-button" type="button" onClick={() => {
                    setEditForm(createEditForm(tenant));
                    setError("");
                    setEditing(true);
                  }}>
                    <Pencil size={14} /> Edit tenant
                  </button>
                )}
              </div>
              {editing ? (
                <form className="tenant-full-editor" onSubmit={saveTenant}>
                  <label className="form-field"><span>Full name <i>*</i></span><input name="full_name" type="text" maxLength="150" required value={editForm.full_name} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Email address <i>*</i></span><input name="email" type="email" maxLength="254" required value={editForm.email} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Apartment unit <i>*</i></span>
                    <select name="apartment_id" required value={editForm.apartment_id} onChange={updateEditField}>
                      {apartments.map((apartment) => (
                        <option
                          key={apartment.apartment_id}
                          value={apartment.apartment_id}
                          disabled={apartment.unit_status === "Occupied" && String(apartment.apartment_id) !== String(tenant.apartment_id)}
                        >
                          {apartment.apartment_name} · #{apartment.apartment_id}{apartment.unit_status === "Occupied" ? " · Occupied" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="form-field"><span>Adults <i>*</i></span><input name="number_of_adults" type="number" min="0" step="1" required value={editForm.number_of_adults} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Children <i>*</i></span><input name="number_of_children" type="number" min="0" step="1" required value={editForm.number_of_children} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Nationality <i>*</i></span><input name="nationality" type="text" maxLength="100" required value={editForm.nationality} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Gender <i>*</i></span>
                    <select name="gender" required value={editForm.gender} onChange={updateEditField}>
                      <option value="" disabled>Select gender</option>
                      {genderOptions.map((gender) => <option key={gender} value={gender}>{gender}</option>)}
                    </select>
                  </label>
                  <label className="form-field"><span>Date of birth <i>*</i></span><input name="date_of_birth" type="date" max={new Date().toISOString().slice(0, 10)} required value={editForm.date_of_birth} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Monthly rent <i>*</i></span><input name="rent_amount" type="number" min="0" step="0.01" required value={editForm.rent_amount} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Security deposit <i>*</i></span><input name="security_deposit" type="number" min="0" step="0.01" required value={editForm.security_deposit} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Arrival date <i>*</i></span><input name="arrival_date" type="date" required value={editForm.arrival_date} onChange={updateEditField} /></label>
                  <label className="form-field"><span>Departure date <i>*</i></span><input name="departure_date" type="date" min={editForm.arrival_date || undefined} required value={editForm.departure_date} onChange={updateEditField} /></label>
                  <div className="tenant-full-editor-actions">
                    <button className="cancel-button" type="button" disabled={saving} onClick={() => {
                      setEditForm(createEditForm(tenant));
                      setError("");
                      setEditing(false);
                    }}>Cancel</button>
                    <button className="primary-button" type="submit" disabled={saving}>{saving ? "Saving..." : "Save tenant changes"}</button>
                  </div>
                </form>
              ) : (
                <div className="tenant-profile-info-grid">
                  <article><span>Full name</span><strong>{tenant.full_name}</strong></article>
                  <article><span>Email address</span><strong>{tenant.email}</strong></article>
                  <article><span>Apartment unit</span><strong>{tenant.apartment_name} · #{tenant.apartment_id}</strong></article>
                  <article><span>Adults</span><strong>{tenant.number_of_adults}</strong></article>
                  <article><span>Children</span><strong>{tenant.number_of_children}</strong></article>
                  <article><span>Nationality</span><strong>{tenant.nationality}</strong></article>
                  <article><span>Gender</span><strong>{tenant.gender}</strong></article>
                  <article><span>Date of birth</span><strong>{formatTenantDate(tenant.date_of_birth)}</strong></article>
                  <article><span>Registered on</span><strong>{new Date(tenant.created_at).toLocaleString()}</strong></article>
                </div>
              )}
            </section>

            <section className="tenant-profile-section tenant-stay-section">
              <div className="tenant-profile-section-heading">
                <span className="tenant-section-icon tenant-section-stay"><CalendarDays size={17} /></span>
                <div><h2>Stay dates</h2><p>Duration counts reached month-end boundaries, then remaining days.</p></div>
              </div>
              <div className="tenant-stay-current-dates">
                <div><span>Arrival date</span><strong>{formatTenantDate(tenant.arrival_date)}</strong></div>
                <div><span>Departure date</span><strong>{formatTenantDate(tenant.departure_date)}</strong></div>
                <div><span>Calculated duration</span><strong>{getTenantDuration(tenant.arrival_date, tenant.departure_date)}</strong></div>
              </div>
              <form className="tenant-stay-editor" onSubmit={saveDates}>
                <label className="form-field">
                  <span>Arrival date <i>*</i></span>
                  <input name="arrival_date" type="date" required value={dates.arrival_date} onChange={updateDate} />
                </label>
                <label className="form-field">
                  <span>Departure date <i>*</i></span>
                  <input
                    name="departure_date"
                    type="date"
                    min={dates.arrival_date || undefined}
                    required
                    value={dates.departure_date}
                    onChange={updateDate}
                  />
                </label>
                <button className="primary-button" type="submit" disabled={saving}>
                  <CalendarDays size={15} /> {saving ? "Saving..." : "Save stay dates"}
                </button>
              </form>
            </section>
          </>
        ) : null}
      </div>
    </main>
  );
}

export default TenantDetailsPage;
