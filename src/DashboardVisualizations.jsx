import React from "react";
import { formatTenantDate, toTenantDateInput } from "./tenantUtils.js";

function formatAmount(value) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function getStayProgress(arrivalDate, departureDate) {
  const arrival = toTenantDateInput(arrivalDate);
  const departure = toTenantDateInput(departureDate);
  const today = new Date().toISOString().slice(0, 10);
  if (!arrival || !departure || departure < arrival) {
    return { status: "Dates unavailable", percentage: 0 };
  }
  if (today < arrival) return { status: "Upcoming", percentage: 0 };
  if (today > departure) return { status: "Completed", percentage: 100 };

  const start = Date.parse(`${arrival}T00:00:00Z`);
  const end = Date.parse(`${departure}T00:00:00Z`);
  const current = Date.parse(`${today}T00:00:00Z`);
  const elapsedDays = (current - start) / 86400000 + 1;
  const durationDays = Math.max(1, (end - start) / 86400000 + 1);
  return {
    status: "In progress",
    percentage: Math.min(100, Math.round((elapsedDays / durationDays) * 100)),
  };
}

export function ChargeBreakdown({ rent, deposit, total }) {
  const rentAmount = Number(rent) || 0;
  const depositAmount = Number(deposit) || 0;
  const totalAmount = Number(total) || 0;
  const circumference = 2 * Math.PI * 48;
  const rentLength = totalAmount > 0 ? circumference * (rentAmount / totalAmount) : 0;
  const depositLength = totalAmount > 0 ? circumference * (depositAmount / totalAmount) : 0;

  return (
    <div className="resident-chart-content">
      <svg className="resident-donut-chart" viewBox="0 0 140 140" role="img" aria-label="Monthly rent and security deposit breakdown">
        <circle cx="70" cy="70" r="48" className="resident-donut-track" />
        <circle
          cx="70"
          cy="70"
          r="48"
          className="resident-donut-rent"
          strokeDasharray={`${rentLength} ${circumference}`}
        />
        <circle
          cx="70"
          cy="70"
          r="48"
          className="resident-donut-deposit"
          strokeDasharray={`${depositLength} ${circumference}`}
          strokeDashoffset={-rentLength}
        />
        <text x="70" y="66" className="resident-donut-label">TOTAL</text>
        <text x="70" y="83" className="resident-donut-value">{formatAmount(totalAmount)}</text>
      </svg>
      <div className="resident-chart-legend">
        <div><span className="resident-legend-dot rent-dot" /><span>Monthly rent</span><strong>{formatAmount(rentAmount)}</strong></div>
        <div><span className="resident-legend-dot deposit-dot" /><span>Security deposit</span><strong>{formatAmount(depositAmount)}</strong></div>
      </div>
    </div>
  );
}

export function StayProgress({ arrivalDate, departureDate }) {
  const { status, percentage } = getStayProgress(arrivalDate, departureDate);
  const statusClass = status === "In progress"
    ? "in-progress"
    : status === "Dates unavailable"
      ? "unavailable"
      : status.toLowerCase();
  return (
    <article className="resident-visual-card resident-stay-progress-card">
      <div className="resident-visual-heading">
        <div><span className="resident-eyebrow">YOUR RESIDENCY</span><h2>Stay progress</h2></div>
        <span className={`resident-stay-status ${statusClass}`}>{status}</span>
      </div>
      <div className="resident-progress-summary">
        <strong>{percentage}%</strong>
        <span>{status === "Upcoming" ? "Stay begins" : status === "Completed" ? "Stay completed" : "Time elapsed"}</span>
      </div>
      <div
        className="resident-progress-track"
        role="progressbar"
        aria-label="Stay progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <span style={{ width: `${percentage}%` }} />
      </div>
      <div className="resident-progress-dates">
        <div><span>Arrival</span><strong>{formatTenantDate(arrivalDate)}</strong></div>
        <div><span>Departure</span><strong>{formatTenantDate(departureDate)}</strong></div>
      </div>
      <p className="resident-progress-note">Progress is calculated from your recorded arrival and departure dates.</p>
    </article>
  );
}

export function getApartmentIncomeData(apartments, tenants) {
  const summaries = new Map(apartments.map((apartment) => [
    String(apartment.apartment_id),
    {
      apartment,
      currentRent: 0,
      upcomingRent: 0,
      undatedRent: 0,
      securityDeposit: 0,
      tenantRecords: 0,
    },
  ]));

  tenants.forEach((tenant) => {
    const summary = summaries.get(String(tenant.apartment_id));
    if (!summary) return;
    const rent = Number(tenant.rent_amount) || 0;
    summary.securityDeposit += Number(tenant.security_deposit) || 0;
    summary.tenantRecords += 1;

    const { status } = getStayProgress(tenant.arrival_date, tenant.departure_date);
    if (status === "In progress") {
      summary.currentRent += rent;
    } else if (status === "Upcoming") {
      summary.upcomingRent += rent;
    } else if (status === "Dates unavailable") {
      summary.undatedRent += rent;
    }
  });

  return [...summaries.values()];
}

export function OwnerVisualizations({ apartments, tenants }) {
  const totals = tenants.reduce((current, tenant) => ({
    rent: current.rent + (Number(tenant.rent_amount) || 0),
    deposit: current.deposit + (Number(tenant.security_deposit) || 0),
    total: current.total + (Number(tenant.total_amount) || 0),
  }), { rent: 0, deposit: 0, total: 0 });
  const unitIncome = getApartmentIncomeData(apartments, tenants);
  const maximumUnitRent = unitIncome.reduce(
    (maximum, unit) => Math.max(maximum, unit.currentRent, unit.upcomingRent, unit.undatedRent),
    0,
  );
  const stayCounts = tenants.reduce((counts, tenant) => {
    const { status } = getStayProgress(tenant.arrival_date, tenant.departure_date);
    if (status === "In progress") counts.active += 1;
    else if (status === "Upcoming") counts.upcoming += 1;
    else if (status === "Completed") counts.completed += 1;
    else counts.unavailable += 1;
    return counts;
  }, { active: 0, upcoming: 0, completed: 0, unavailable: 0 });
  const activePercentage = tenants.length
    ? Math.round((stayCounts.active / tenants.length) * 100)
    : 0;

  return (
    <div className="resident-visual-grid owner-visual-grid">
      <article className="resident-visual-card">
        <div className="resident-visual-heading">
          <div><span className="resident-eyebrow">PORTFOLIO CHARGES</span><h2>Recorded amount breakdown</h2></div>
          <span className="resident-visual-caption">Not payment status</span>
        </div>
        <ChargeBreakdown rent={totals.rent} deposit={totals.deposit} total={totals.total} />
        <p className="owner-visual-note">Totals are summed from {tenants.length} linked resident {tenants.length === 1 ? "record" : "records"}.</p>
      </article>

      <article className="resident-visual-card">
        <div className="resident-visual-heading">
          <div><span className="resident-eyebrow">TENANT OVERVIEW</span><h2>Stay status</h2></div>
          <span className="resident-visual-caption">{tenants.length} records</span>
        </div>
        <div className="resident-progress-summary">
          <strong>{stayCounts.active}</strong>
          <span>currently within their stay dates</span>
        </div>
        <div
          className="owner-stay-progress-track"
          role="progressbar"
          aria-label="Resident records currently within their stay dates"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={activePercentage}
        >
          <span className="stay-active-bar" style={{ width: `${activePercentage}%` }} />
          <span className="stay-upcoming-bar" style={{ width: `${tenants.length ? (stayCounts.upcoming / tenants.length) * 100 : 0}%` }} />
          <span className="stay-completed-bar" style={{ width: `${tenants.length ? (stayCounts.completed / tenants.length) * 100 : 0}%` }} />
          <span className="stay-unavailable-bar" style={{ width: `${tenants.length ? (stayCounts.unavailable / tenants.length) * 100 : 0}%` }} />
        </div>
        <div className="owner-stay-legend">
          <div><span className="stay-active-dot" /> In stay dates <strong>{stayCounts.active}</strong></div>
          <div><span className="stay-upcoming-dot" /> Upcoming <strong>{stayCounts.upcoming}</strong></div>
          <div><span className="stay-completed-dot" /> Completed <strong>{stayCounts.completed}</strong></div>
          {stayCounts.unavailable > 0 && (
            <div><span className="stay-unavailable-dot" /> Dates unavailable <strong>{stayCounts.unavailable}</strong></div>
          )}
        </div>
      </article>

      <article className="resident-visual-card owner-unit-income-card">
        <div className="resident-visual-heading">
          <div><span className="resident-eyebrow">UNIT BREAKDOWN</span><h2>Recorded rent by apartment</h2></div>
          <span className="resident-visual-caption">{apartments.length} units</span>
        </div>
        <p className="owner-income-disclaimer">Recorded rent amounts by stay dates; this is not a payment or collection history.</p>
        <div className="owner-unit-income-list" role="list" aria-label="Recorded rent by apartment unit">
          {unitIncome.map((unit) => (
            <div className="owner-unit-income-item" key={unit.apartment.apartment_id} role="listitem">
              <div className="owner-unit-income-title">
                <strong>#{unit.apartment.apartment_id} · {unit.apartment.apartment_name}</strong>
                <span>{unit.tenantRecords} linked {unit.tenantRecords === 1 ? "record" : "records"}</span>
              </div>
              <IncomeBar
                label="In stay dates"
                amount={unit.currentRent}
                max={maximumUnitRent}
                kind="current"
              />
              <IncomeBar
                label="Upcoming"
                amount={unit.upcomingRent}
                max={maximumUnitRent}
                kind="upcoming"
              />
              <IncomeBar
                label="Dates unavailable"
                amount={unit.undatedRent}
                max={maximumUnitRent}
                kind="undated"
              />
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}

function IncomeBar({ label, amount, max, kind }) {
  const percentage = max > 0 ? Math.min(100, (amount / max) * 100) : 0;
  return (
    <div className="owner-unit-income-row">
      <span>{label}</span>
      <div className="owner-unit-income-track">
        <span className={`owner-unit-income-fill ${kind}`} style={{ width: `${percentage}%` }} />
      </div>
      <strong>{formatAmount(amount)}</strong>
    </div>
  );
}
