import assert from "node:assert/strict";
import test from "node:test";
import {
  formatFinancialCents,
  filterIncomeRecords,
  getApartmentIncomeHighlights,
  getIncomeRecordsByDateRange,
  getMonthlyIncomeByApartment,
  getMonthlyExpenseTotalCents,
  getMonthlyIncomeRecords,
  sumAmountsInCents,
} from "./financialUtils.js";

test("monthly tenant income includes records overlapping the month", () => {
  const tenants = [
    { tenant_id: 1, arrival_date: "2026-03-01", departure_date: "2026-03-31" },
    { tenant_id: 2, arrival_date: "2026-02-20", departure_date: "2026-03-02" },
    { tenant_id: 3, arrival_date: "2026-04-01", departure_date: "2026-04-30" },
  ];

  assert.deepEqual(
    getMonthlyIncomeRecords(tenants, "2026-03").map((tenant) => tenant.tenant_id),
    [1, 2],
  );
  assert.deepEqual(getMonthlyIncomeRecords(tenants, ""), []);
});

test("date-range income includes stays overlapping either boundary", () => {
  const tenants = [
    { tenant_id: 1, arrival_date: "2026-03-01", departure_date: "2026-03-01" },
    { tenant_id: 2, arrival_date: "2026-02-20", departure_date: "2026-03-02" },
    { tenant_id: 3, arrival_date: "2026-03-30", departure_date: "2026-04-04" },
    { tenant_id: 4, arrival_date: "2026-02-20", departure_date: "2026-02-28" },
    { tenant_id: 5, arrival_date: "2026-04-01", departure_date: "2026-04-10" },
  ];

  assert.deepEqual(
    getIncomeRecordsByDateRange(tenants, "2026-03-01", "2026-03-31")
      .map((tenant) => tenant.tenant_id),
    [1, 2, 3],
  );
  assert.deepEqual(getIncomeRecordsByDateRange(tenants, "2026-03-31", "2026-03-01"), []);
  assert.deepEqual(getIncomeRecordsByDateRange(tenants, "2026-02-30", "2026-03-31"), []);
});

test("income filters by apartment unit and tenant or apartment name", () => {
  const records = [
    { tenant_id: 1, apartment_id: 101, apartment_name: "Garden Suite", full_name: "Amina" },
    { tenant_id: 2, apartment_id: 102, apartment_name: "Main House", full_name: "David" },
    { tenant_id: 3, apartment_id: 101, apartment_name: "Garden Suite", full_name: "Sara" },
  ];

  assert.deepEqual(
    filterIncomeRecords(records, "101").map((tenant) => tenant.tenant_id),
    [1, 3],
  );
  assert.deepEqual(
    filterIncomeRecords(records, "", "main").map((tenant) => tenant.tenant_id),
    [2],
  );
  assert.deepEqual(
    filterIncomeRecords(records, "101", "sara").map((tenant) => tenant.tenant_id),
    [3],
  );
});

test("monthly expense totals include only expenses dated in the selected month", () => {
  const expenses = [
    { expense_date: "2026-03-01", amount: "12.50" },
    { expense_date: "2026-03-31", amount: "7.55" },
    { expense_date: "2026-04-01", amount: "99.00" },
  ];

  assert.equal(getMonthlyExpenseTotalCents(expenses, "2026-03"), 2005n);
  assert.equal(getMonthlyExpenseTotalCents(expenses, ""), 0n);
  assert.equal(sumAmountsInCents([{ amount: "0.10" }, { amount: "0.20" }], "amount"), 30n);
  assert.equal(formatFinancialCents(-2005n), "-20.05");
});

test("monthly apartment income includes overlapping tenants and zero-income units", () => {
  const apartments = [
    { apartment_id: 101, apartment_name: "Main House" },
    { apartment_id: 102, apartment_name: "Garden Suite" },
    { apartment_id: 103, apartment_name: "Empty Unit" },
  ];
  const tenants = [
    { apartment_id: 101, rent_amount: "850.50", arrival_date: "2026-02-20", departure_date: "2026-03-02" },
    { apartment_id: 101, rent_amount: "400.25", arrival_date: "2026-03-15", departure_date: "2026-03-31" },
    { apartment_id: 102, rent_amount: "50.00", arrival_date: "2026-03-31", departure_date: "2026-04-02" },
    { apartment_id: 102, rent_amount: "900.00", arrival_date: "2026-04-01", departure_date: "2026-04-30" },
    { apartment_id: 999, rent_amount: "200.00", arrival_date: "2026-03-01", departure_date: "2026-03-31" },
  ];

  assert.deepEqual(
    getMonthlyIncomeByApartment(apartments, tenants, "2026-03"),
    [
      { apartmentId: "101", apartmentName: "Main House", incomeCents: 125075n },
      { apartmentId: "102", apartmentName: "Garden Suite", incomeCents: 5000n },
      { apartmentId: "103", apartmentName: "Empty Unit", incomeCents: 0n },
    ],
  );
});

test("apartment income highlights return the three highest and lowest units", () => {
  const incomes = [
    { apartmentId: "1", apartmentName: "Unit 1", incomeCents: 0n },
    { apartmentId: "2", apartmentName: "Unit 2", incomeCents: 5000n },
    { apartmentId: "3", apartmentName: "Unit 3", incomeCents: 10000n },
    { apartmentId: "4", apartmentName: "Unit 4", incomeCents: 20000n },
    { apartmentId: "5", apartmentName: "Unit 5", incomeCents: 30000n },
  ];

  const highlights = getApartmentIncomeHighlights(incomes);

  assert.deepEqual(highlights.highest.map((apartment) => apartment.apartmentId), ["5", "4", "3"]);
  assert.deepEqual(highlights.lowest.map((apartment) => apartment.apartmentId), ["1", "2", "3"]);
});
