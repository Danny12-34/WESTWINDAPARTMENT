export function toTenantDateInput(dateValue) {
  if (!dateValue) return "";
  if (dateValue instanceof Date) {
    const year = dateValue.getFullYear();
    const month = String(dateValue.getMonth() + 1).padStart(2, "0");
    const day = String(dateValue.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return String(dateValue).slice(0, 10);
}

export function formatTenantDate(dateValue) {
  const dateOnly = toTenantDateInput(dateValue);
  return dateOnly
    ? new Date(`${dateOnly}T00:00:00`).toLocaleDateString()
    : "—";
}

export function findOccupiedRangeConflict(arrivalDate, departureDate, occupiedRanges) {
  const arrivalDateOnly = toTenantDateInput(arrivalDate);
  const departureDateOnly = toTenantDateInput(departureDate);
  if (
    !arrivalDateOnly ||
    !departureDateOnly ||
    departureDateOnly < arrivalDateOnly
  ) {
    return null;
  }

  return occupiedRanges.find((range) => {
    const rangeArrival = toTenantDateInput(range.arrival_date);
    const rangeDeparture = toTenantDateInput(range.departure_date);
    return (
      rangeArrival &&
      rangeDeparture &&
      arrivalDateOnly <= rangeDeparture &&
      departureDateOnly >= rangeArrival
    );
  }) || null;
}

function makeUtcDate(year, month, day) {
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month, day);
  return date;
}

export function getTenantDuration(arrivalDate, departureDate) {
  const arrivalDateOnly = toTenantDateInput(arrivalDate);
  const departureDateOnly = toTenantDateInput(departureDate);
  if (!arrivalDateOnly || !departureDateOnly || departureDateOnly < arrivalDateOnly) return "—";

  const arrival = new Date(`${arrivalDateOnly}T00:00:00Z`);
  const departure = new Date(`${departureDateOnly}T00:00:00Z`);
  if (Number.isNaN(arrival.getTime()) || Number.isNaN(departure.getTime())) return "—";

  const arrivalMonthEnd = makeUtcDate(
    arrival.getUTCFullYear(),
    arrival.getUTCMonth() + 1,
    0,
  ).getUTCDate();
  const departureMonthEnd = makeUtcDate(
    departure.getUTCFullYear(),
    departure.getUTCMonth() + 1,
    0,
  ).getUTCDate();
  const arrivalAtMonthEnd = arrival.getUTCDate() === arrivalMonthEnd;
  const departureAtMonthEnd = departure.getUTCDate() === departureMonthEnd;
  const monthDifference =
    (departure.getUTCFullYear() - arrival.getUTCFullYear()) * 12 +
    departure.getUTCMonth() -
    arrival.getUTCMonth();
  const months = Math.max(
    0,
    monthDifference + Number(departureAtMonthEnd) - Number(arrivalAtMonthEnd),
  );

  let durationStart = arrival;
  if (months > 0) {
    const arrivalMonthIndex =
      arrival.getUTCFullYear() * 12 + arrival.getUTCMonth();
    const lastCompletedMonthIndex =
      arrivalMonthIndex + months - 1 + Number(arrivalAtMonthEnd);
    const year = Math.floor(lastCompletedMonthIndex / 12);
    const month = lastCompletedMonthIndex % 12;
    durationStart = makeUtcDate(year, month + 1, 0);
  }

  const remainingDays = Math.round(
    (departure.getTime() - durationStart.getTime()) / 86400000,
  );
  const parts = [];
  if (months) parts.push(`${months} ${months === 1 ? "month" : "months"}`);
  if (remainingDays) {
    parts.push(`${remainingDays} ${remainingDays === 1 ? "day" : "days"}`);
  }
  return parts.join(", ") || "0 days";
}
