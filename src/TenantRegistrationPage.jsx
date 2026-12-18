import React, { useEffect, useState } from "react";
import { ArrowLeft, Building2, LogOut, UserPlus } from "lucide-react";
import westWindLogo from "./assets/west-wind-logo.png";
import { findOccupiedRangeConflict, formatTenantDate } from "./tenantUtils.js";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const genderOptions = ["Male", "Female", "Other", "Prefer not to say"];

function createEmptyForm(user, apartmentId = "") {
  return {
    full_name: user.full_name || "",
    email: user.email || "",
    apartment_id: apartmentId,
    number_of_adults: "1",
    number_of_children: "0",
    rent_amount: "",
    security_deposit: "",
    nationality: "",
    gender: "",
    date_of_birth: "",
    arrival_date: "",
    departure_date: "",
  };
}

function TenantRegistrationPage({ user, onNavigate, onSignOut }) {
  const isOwner = user.role === "owner";
  const bookingApartmentId = new URLSearchParams(window.location.search).get("apartment_id") || "";
  const isBooking = !isOwner && Boolean(bookingApartmentId);
  const [apartments, setApartments] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [form, setForm] = useState(() => createEmptyForm(user, bookingApartmentId));
  const [existingTenant, setExistingTenant] = useState(null);
  const [existingBooking, setExistingBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadOptions() {
      setLoading(true);
      setError("");
      try {
        const requests = [
          fetch(
            `${API_URL}/${isBooking ? "booking-apartments" : "tenant-apartments"}`,
            { credentials: "include" },
          ),
        ];
        if (isOwner) {
          requests.push(
            fetch(`${API_URL}/users`, { credentials: "include" }),
            fetch(`${API_URL}/tenants`, { credentials: "include" }),
          );
        } else if (isBooking) {
          requests.push(fetch(`${API_URL}/bookings/me`, { credentials: "include" }));
        } else {
          requests.push(fetch(`${API_URL}/tenants/me`, { credentials: "include" }));
        }

        const responses = await Promise.all(requests);
        const data = await Promise.all(responses.map((response) => response.json()));
        for (let index = 0; index < responses.length; index += 1) {
          if (!responses[index].ok) {
            throw new Error(data[index].error || "Could not load tenant registration details.");
          }
        }
        setApartments(data[0]);
        if (isOwner) {
          const registeredUserIds = new Set(data[2].map((tenant) => String(tenant.user_id)));
          const availableAccounts = data[1].filter((account) =>
            account.role === "resident" && !registeredUserIds.has(String(account.user_id)),
          );
          setAccounts(availableAccounts);
          const selectedApartment = data[0].find(
            (apartment) => String(apartment.apartment_id) === bookingApartmentId,
          );
          setForm((current) => ({
            ...current,
            apartment_id: bookingApartmentId,
            rent_amount: selectedApartment?.price || current.rent_amount,
          }));
        } else if (isBooking) {
          setExistingBooking(data[1].booking);
          const selectedApartment = data[0].find(
            (apartment) => String(apartment.apartment_id) === bookingApartmentId,
          );
          setForm((current) => ({
            ...current,
            full_name: user.full_name || current.full_name,
            email: user.email || current.email,
            apartment_id: bookingApartmentId,
            rent_amount: selectedApartment?.price || current.rent_amount,
          }));
        } else {
          setExistingTenant(data[1].tenant);
          setForm((current) => ({ ...current, email: user.email }));
        }
      } catch (loadError) {
        setError(loadError.message || "Could not load tenant registration details.");
      } finally {
        setLoading(false);
      }
    }

    loadOptions();
  }, [isBooking, isOwner, bookingApartmentId, user.email]);

  const totalAmount =
    (Number(form.rent_amount) || 0) + (Number(form.security_deposit) || 0);
  const selectedApartment = apartments.find(
    (apartment) => String(apartment.apartment_id) === String(form.apartment_id),
  );
  const occupiedRanges = selectedApartment?.occupied_ranges || [];
  const conflictingRange = findOccupiedRangeConflict(
    form.arrival_date,
    form.departure_date,
    occupiedRanges,
  );

  function updateField(event) {
    const { name, value } = event.target;
    if (name === "email" && isOwner) {
      const selectedAccount = accounts.find((account) => account.email === value);
      setForm((current) => ({
        ...current,
        email: value,
        full_name: selectedAccount?.full_name || "",
      }));
      return;
    }
    if (name === "apartment_id") {
      const selectedApartment = apartments.find(
        (apartment) => String(apartment.apartment_id) === value,
      );
      setForm((current) => ({
        ...current,
        apartment_id: value,
        rent_amount: selectedApartment?.price || current.rent_amount,
      }));
      return;
    }
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function submit(event) {
    event.preventDefault();
    if (conflictingRange) {
      setError(
        `The selected dates overlap an occupied period (${formatTenantDate(conflictingRange.arrival_date)} – ${formatTenantDate(conflictingRange.departure_date)}).`,
      );
      return;
    }
    setSubmitting(true);
    setError("");
    const payload = {
      full_name: form.full_name.trim(),
      apartment_id: Number(form.apartment_id),
      number_of_adults: Number(form.number_of_adults),
      number_of_children: Number(form.number_of_children),
      rent_amount: form.rent_amount,
      security_deposit: form.security_deposit,
      nationality: form.nationality.trim(),
      gender: form.gender,
      date_of_birth: form.date_of_birth,
      arrival_date: form.arrival_date,
      departure_date: form.departure_date,
    };
    if (isOwner) payload.email = form.email;

    try {
      const response = await fetch(isBooking ? `${API_URL}/bookings` : `${API_URL}/tenants`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not register tenant.");
      if (isBooking) setExistingBooking(data.booking);
      else setExistingTenant(data.tenant);
    } catch (submitError) {
      setError(submitError.message || "Could not register tenant.");
    } finally {
      setSubmitting(false);
    }
  }

  const backPath = isOwner ? "/dashboard" : "/resident-dashboard";

  return (
    <main className="auth-page tenant-registration-page">
      <section className="auth-card tenant-registration-card">
        <button className="auth-back" type="button" onClick={() => onNavigate(backPath)}>
          <ArrowLeft size={16} /> Back to dashboard
        </button>
        <a
          className="auth-brand"
          href="/"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("/");
          }}
        >
          <span className="brand-mark"><img className="brand-logo" src={westWindLogo} alt="" /></span>
          <span><strong>WEST WIND APARTMENT</strong></span>
        </a>
        <div className="tenant-registration-heading">
          <span className="landing-eyebrow">TENANT DETAILS</span>
          <h1>{existingBooking ? "Booking submitted" : existingTenant ? "Tenant registration complete" : isBooking ? "Book an apartment" : "Register a tenant"}</h1>
          <p>
            {existingBooking
              ? "Your booking is waiting for owner approval."
              : existingTenant
              ? "Tenant information and apartment details are saved to the property database."
              : isOwner
                ? "Link a tenant to an existing resident account."
                : "Complete your resident registration using your account email."}
          </p>
        </div>

        {loading ? (
          <div className="empty-state"><div className="spinner" />Loading registration details...</div>
        ) : existingBooking ? (
          <div className="tenant-registration-result" role="status">
            <strong>{existingBooking.full_name}</strong>
            <span>{existingBooking.apartment_name} · Unit #{existingBooking.apartment_id}</span>
            <span>Status: {existingBooking.status}</span>
            <button className="primary-button" type="button" onClick={() => onNavigate("/booking")}>
              Return to booking
            </button>
          </div>
        ) : existingTenant ? (
          <div className="tenant-registration-result" role="status">
            <strong>{existingTenant.full_name}</strong>
            <span>{existingTenant.email}</span>
            <span>{existingTenant.apartment_name} · Unit #{existingTenant.apartment_id}</span>
            <span>Total amount: {Number(existingTenant.total_amount).toLocaleString()}</span>
            <button className="primary-button" type="button" onClick={() => onNavigate(backPath)}>
              Return to dashboard
            </button>
          </div>
        ) : (
          <form className="tenant-registration-form" onSubmit={submit}>
            <div className="form-grid">
              <label className="form-field">
                <span>Tenant name <i>*</i></span>
                <input
                  name="full_name"
                  type="text"
                  autoComplete="name"
                  maxLength="150"
                  required
                  value={form.full_name}
                  onChange={updateField}
                />
                {isOwner && <small>Filled from the selected account email; you can edit it.</small>}
              </label>
              <label className="form-field">
                <span>Account email <i>*</i></span>
                {isOwner ? (
                  <select name="email" required value={form.email} onChange={updateField}>
                    <option value="">Select a resident account</option>
                    {accounts.map((account) => (
                      <option key={account.user_id} value={account.email}>
                        {account.email} — {account.full_name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input name="email" type="email" value={form.email} readOnly />
                )}
                <small>{isOwner ? "The email must belong to an existing resident account." : "This is the email used to create your account."}</small>
              </label>
              <label className="form-field">
                <span>Apartment unit <i>*</i></span>
                <select name="apartment_id" required value={form.apartment_id} onChange={updateField} disabled={isBooking}>
                  <option value="">Select an apartment</option>
                  {apartments.map((apartment) => (
                    <option key={apartment.apartment_id} value={apartment.apartment_id}>
                      Unit #{apartment.apartment_id} — {apartment.apartment_name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-field">
                <span>Number of adults <i>*</i></span>
                <input name="number_of_adults" type="number" min="0" step="1" required value={form.number_of_adults} onChange={updateField} />
              </label>
              <label className="form-field">
                <span>Number of children <i>*</i></span>
                <input name="number_of_children" type="number" min="0" step="1" required value={form.number_of_children} onChange={updateField} />
              </label>
              <label className="form-field">
                <span>Monthly rent / amount due <i>*</i></span>
                <input name="rent_amount" type="number" min="0" step="0.01" required value={form.rent_amount} onChange={updateField} />
              </label>
              <label className="form-field">
                <span>Security deposit <i>*</i></span>
                <input name="security_deposit" type="number" min="0" step="0.01" required value={form.security_deposit} onChange={updateField} />
              </label>
              <label className="form-field">
                <span>Total amount</span>
                <input type="text" readOnly value={totalAmount.toFixed(2)} />
                <small>Calculated as monthly rent plus security deposit.</small>
              </label>
              <label className="form-field">
                <span>Nationality <i>*</i></span>
                <input name="nationality" type="text" maxLength="100" required value={form.nationality} onChange={updateField} />
              </label>
              <label className="form-field">
                <span>Gender <i>*</i></span>
                <select name="gender" required value={form.gender} onChange={updateField}>
                  <option value="">Select gender</option>
                  {genderOptions.map((option) => <option key={option}>{option}</option>)}
                </select>
              </label>
              <label className="form-field">
                <span>Date of birth <i>*</i></span>
                <input name="date_of_birth" type="date" max={new Date().toISOString().slice(0, 10)} required value={form.date_of_birth} onChange={updateField} />
              </label>
              <label className="form-field">
                <span>Arrival date <i>*</i></span>
                <input name="arrival_date" type="date" required value={form.arrival_date} onChange={updateField} />
              </label>
              <label className="form-field">
                <span>Departure date <i>*</i></span>
                <input
                  name="departure_date"
                  type="date"
                  min={form.arrival_date || undefined}
                  required
                  value={form.departure_date}
                  onChange={updateField}
                />
              </label>
              {isBooking && occupiedRanges.length > 0 && (
                <div className="occupied-range-note">
                  <strong>Occupied date ranges</strong>
                  <ul>
                    {occupiedRanges.map((range) => (
                      <li key={`${range.arrival_date}-${range.departure_date}`}>
                        {formatTenantDate(range.arrival_date)} – {formatTenantDate(range.departure_date)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            {conflictingRange && (
              <div className="alert modal-error" role="alert">
                The selected dates overlap an occupied period (
                {formatTenantDate(conflictingRange.arrival_date)} – {formatTenantDate(conflictingRange.departure_date)}
                ).
              </div>
            )}
            {error && <div className="alert modal-error" role="alert">{error}</div>}
            {!apartments.length && (
              <div className="alert modal-error" role="alert">
                Add an apartment before registering a tenant.
              </div>
            )}
            {isOwner && !accounts.length && (
              <div className="alert modal-error" role="alert">
                There are no resident accounts yet. The tenant must create an account first.
              </div>
            )}
            <div className="tenant-registration-actions">
              <button
                className="primary-button"
                type="submit"
                disabled={
                  submitting ||
                  Boolean(conflictingRange) ||
                  !apartments.length ||
                  (isOwner && !accounts.length)
                }
              >
                <UserPlus size={16} /> {submitting ? "Submitting..." : isBooking ? "Submit booking" : "Register tenant"}
              </button>
              <button className="secondary-button" type="button" onClick={onSignOut}>
                <LogOut size={15} /> Sign out
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}

export default TenantRegistrationPage;
