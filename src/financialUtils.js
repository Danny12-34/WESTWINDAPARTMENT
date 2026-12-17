import { toTenantDateInput } from "./tenantUtils.js";

function amountToCents(value) {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!match) throw new TypeError("Financial amounts must be non-negative with up to two decimals.");
  return BigInt(match[1]) * 100n + BigInt((match[2] || "").padEnd(2, "0"));
}

export function getMonthlyIncomeRecords(tenants, month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return [];
  const [year, monthNumber] = month.split("-").map(Number);
  const monthStart = `${month}-01`;
  const monthEnd = new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
  return tenants.filter((tenant) => {
    const arrival = toTenantDateInput(tenant.arrival_date);
    const departure = toTenantDateInput(tenant.departure_date);
    return arrival && departure && arrival <= monthEnd && departure >= monthStart;
  });
}

export function getIncomeRecordsByDateRange(tenants, dateFrom, dateTo) {
  const isValidDate = (date) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const parsedDate = new Date(`${date}T00:00:00Z`);
    return !Number.isNaN(parsedDate.getTime()) && parsedDate.toISOString().slice(0, 10) === date;
  };
  if (!isValidDate(dateFrom) || !isValidDate(dateTo) || dateFrom > dateTo) return [];

  return tenants.filter((tenant) => {
    const arrival = toTenantDateInput(tenant.arrival_date);
    const departure = toTenantDateInput(tenant.departure_date);
    return arrival && departure && arrival <= dateTo && departure >= dateFrom;
  });
}

export function filterIncomeRecords(records, apartmentId = "", search = "") {
  const searchTerm = search.trim().toLowerCase();
  return records.filter((tenant) => (
    (!apartmentId || String(tenant.apartment_id) === String(apartmentId)) &&
    (!searchTerm ||
      String(tenant.full_name || "").toLowerCase().includes(searchTerm) ||
      String(tenant.apartment_name || "").toLowerCase().includes(searchTerm))
  ));
}

export function getMonthlyIncomeByApartment(apartments, tenants, month) {
  const incomeByApartment = new Map(
    apartments.map((apartment) => [String(apartment.apartment_id), 0n]),
  );

  getMonthlyIncomeRecords(tenants, month).forEach((tenant) => {
    const apartmentId = String(tenant.apartment_id);
    if (!incomeByApartment.has(apartmentId)) return;
    incomeByApartment.set(
      apartmentId,
      incomeByApartment.get(apartmentId) + amountToCents(tenant.rent_amount),
    );
  });

  return apartments.map((apartment) => ({
    apartmentId: String(apartment.apartment_id),
    apartmentName: apartment.apartment_name,
    incomeCents: incomeByApartment.get(String(apartment.apartment_id)),
  }));
}

export function getApartmentIncomeHighlights(apartmentIncome) {
  const lowest = [...apartmentIncome].sort((first, second) => {
    if (first.incomeCents === second.incomeCents) {
      return first.apartmentName.localeCompare(second.apartmentName);
    }
    return first.incomeCents < second.incomeCents ? -1 : 1;
  });
  const highest = [...apartmentIncome].sort((first, second) => {
    if (first.incomeCents === second.incomeCents) {
      return first.apartmentName.localeCompare(second.apartmentName);
    }
    return first.incomeCents > second.incomeCents ? -1 : 1;
  });
  return { highest: highest.slice(0, 3), lowest: lowest.slice(0, 3) };
}

export function sumAmountsInCents(records, field) {
  return records.reduce((total, record) => total + amountToCents(record[field]), 0n);
}

export function getMonthlyExpenseTotalCents(expenses, month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return 0n;
  return expenses.reduce((total, expense) => (
    String(expense.expense_date).slice(0, 7) === month
      ? total + amountToCents(expense.amount)
      : total
  ), 0n);
}

export function formatFinancialCents(cents) {
  const isNegative = cents < 0n;
  const absoluteCents = isNegative ? -cents : cents;
  const whole = (absoluteCents / 100n).toLocaleString();
  const fraction = String(absoluteCents % 100n).padStart(2, "0");
  return `${isNegative ? "-" : ""}${whole}.${fraction}`;
}
