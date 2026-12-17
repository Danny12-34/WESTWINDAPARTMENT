import React from "react";
import { formatTenantDate, toTenantDateInput } from "./tenantUtils.js";
import { formatFinancialCents, getMonthlyIncomeByApartment } from "./financialUtils.js";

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

export function ApartmentIncomeChart({ apartments, tenants, month, incomeData }) {
  const data = incomeData || getMonthlyIncomeByApartment(apartments, tenants, month);
  if (!data.length) {
    return (
      <div className="empty-state owner-income-chart-empty">
        <strong>No apartment units to chart</strong>
        <span>Add an apartment unit to see its recorded monthly rent.</span>
      </div>
    );
  }

  const largestIncome = data.reduce(
    (largest, item) => item.incomeCents > largest ? item.incomeCents : largest,
    0n,
  );
  const axisMaximum = largestIncome === 0n
    ? 100n
    : ((largestIncome + 99n) / 100n) * 100n;
  const chartWidth = Math.max(760, data.length * 120 + 120);
  const chartHeight = 360;
  const plotLeft = 86;
  const plotRight = chartWidth - 28;
  const plotTop = 24;
  const plotHeight = 242;
  const plotWidth = plotRight - plotLeft;
  const unitWidth = plotWidth / data.length;
  const barWidth = Math.min(58, unitWidth * 0.52);
  const baseline = plotTop + plotHeight;

  return (
    <div className="owner-income-chart-scroll">
      <svg
        className="owner-income-chart"
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        role="img"
        aria-label={`Recorded monthly rent by apartment unit for ${month}. The horizontal axis shows apartment units and the vertical axis shows rent amounts.`}
        style={{ width: "100%", minWidth: `${chartWidth}px` }}
      >
        <title>Recorded monthly rent by apartment unit for {month}</title>
        {Array.from({ length: 5 }, (_, index) => {
          const y = plotTop + (plotHeight * index) / 4;
          const amount = (axisMaximum * BigInt(4 - index)) / 4n;
          return (
            <g className="owner-income-gridline" key={index}>
              <line x1={plotLeft} y1={y} x2={plotRight} y2={y} />
              <text x={plotLeft - 12} y={y + 4} textAnchor="end">
                {formatFinancialCents(amount)}
              </text>
            </g>
          );
        })}
        <line className="owner-income-axis" x1={plotLeft} y1={plotTop} x2={plotLeft} y2={baseline} />
        <line className="owner-income-axis" x1={plotLeft} y1={baseline} x2={plotRight} y2={baseline} />
        <text
          className="owner-income-axis-title"
          x="17"
          y={plotTop + plotHeight / 2}
          textAnchor="middle"
          transform={`rotate(-90 17 ${plotTop + plotHeight / 2})`}
        >
          Monthly rent
        </text>
        {data.map((item, index) => {
          const center = plotLeft + unitWidth * (index + 0.5);
          const barHeight = Number(item.incomeCents) / Number(axisMaximum) * plotHeight;
          const label = item.apartmentName.length > 17
            ? `${item.apartmentName.slice(0, 15)}…`
            : item.apartmentName;
          return (
            <g className="owner-income-bar-group" key={item.apartmentId}>
              <title>{`${item.apartmentName}: ${formatFinancialCents(item.incomeCents)}`}</title>
              <rect
                className="owner-income-bar"
                x={center - barWidth / 2}
                y={baseline - barHeight}
                width={barWidth}
                height={barHeight}
                rx="4"
              />
              <text className="owner-income-value" x={center} y={baseline - barHeight - 8} textAnchor="middle">
                {formatFinancialCents(item.incomeCents)}
              </text>
              <text className="owner-income-unit" x={center} y={baseline + 22} textAnchor="middle">
                {label}
              </text>
            </g>
          );
        })}
        <text className="owner-income-axis-title" x={(plotLeft + plotRight) / 2} y={chartHeight - 9} textAnchor="middle">
          Apartment unit
        </text>
      </svg>
    </div>
  );
}

export function OwnerVisualizations({ tenants }) {
  const totals = tenants.reduce((current, tenant) => ({
    rent: current.rent + (Number(tenant.rent_amount) || 0),
    deposit: current.deposit + (Number(tenant.security_deposit) || 0),
    total: current.total + (Number(tenant.total_amount) || 0),
  }), { rent: 0, deposit: 0, total: 0 });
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

    </div>
  );
}
