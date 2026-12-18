import React, { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  DoorOpen,
  Eye,
  FileDown,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  MessageSquare,
  Images,
  Pencil,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
} from "lucide-react";
import ImageManager from "./ImageManager.jsx";
import ResidentOwnerChat from "./ResidentOwnerChat.jsx";
import westWindLogo from "./assets/west-wind-logo.png";
import {
  ApartmentIncomeChart,
  getApartmentIncomeData,
  getStayProgress,
} from "./DashboardVisualizations.jsx";
import {
  filterIncomeRecords,
  formatFinancialCents,
  getApartmentIncomeHighlights,
  getIncomeRecordsByDateRange,
  getMonthlyIncomeByApartment,
  getMonthlyExpenseTotalCents,
  getMonthlyIncomeRecords,
  sumAmountsInCents,
} from "./financialUtils.js";
import { formatTenantDate, toTenantDateInput } from "./tenantUtils.js";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const expenseReceiptTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const expenseReceiptMaxBytes = 10 * 1024 * 1024;
const apartmentPhotoTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const apartmentPhotoMaxBytes = 5 * 1024 * 1024;
const PAGE_SIZE = 5;

function useTablePagination(items, resetKey) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  return {
    page,
    setPage,
    totalPages,
    visibleItems: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
  };
}

function TablePagination({ page, totalPages, setPage, totalItems }) {
  if (totalPages <= 1) return null;
  const firstItem = (page - 1) * PAGE_SIZE + 1;
  const lastItem = Math.min(page * PAGE_SIZE, totalItems);
  return (
    <div className="table-footer">
      <span>Showing <strong>{firstItem}–{lastItem}</strong> of <strong>{totalItems}</strong></span>
      <div className="pagination">
        <button className="page-button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} aria-label="Previous page"><ChevronLeft size={16} /></button>
        <span className="page-current">{page}</span><span className="page-divider">/</span><span>{totalPages}</span>
        <button className="page-button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} aria-label="Next page"><ChevronRight size={16} /></button>
      </div>
    </div>
  );
}

const emptyForm = {
  apartment_id: "",
  apartment_name: "",
  apartment_rooms: "",
  type: "Furnished",
  floor: "",
  price: "",
};

function getTodayDateInput() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function createEmptyExpenseForm() {
  return {
    description: "",
    amount: "",
    expense_date: getTodayDateInput(),
  };
}

function getCurrentMonthInput() {
  return getTodayDateInput().slice(0, 7);
}

function getCurrentMonthDateRange() {
  const month = getCurrentMonthInput();
  const [year, monthNumber] = month.split("-").map(Number);
  return {
    start: `${month}-01`,
    end: new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10),
  };
}

function formatFloor(floor) {
  if (floor === 0) return "Ground floor";
  if (floor === 1) return "1st floor";
  if (floor === 2) return "2nd floor";
  if (floor === 3) return "3rd floor";
  return `${floor}th floor`;
}

function formatReportAmount(value) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

async function loadLogoDataUrl() {
  const response = await fetch(westWindLogo);
  if (!response.ok) throw new Error("Could not load the WEST WIND logo for the report.");
  const logoBlob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not prepare the WEST WIND logo for the report."));
    reader.readAsDataURL(logoBlob);
  });
}

async function createIncomeReport({ records, dateFrom, dateTo, apartmentLabel, search, totalCents }) {
  const [{ jsPDF }, logoDataUrl] = await Promise.all([
    import("jspdf"),
    loadLogoDataUrl(),
  ]);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const colors = {
    navy: [21, 54, 86],
    blue: [39, 119, 190],
    sky: [220, 240, 255],
    pale: [242, 249, 255],
    border: [197, 222, 241],
    ink: [43, 62, 80],
    muted: [101, 121, 139],
    white: [255, 255, 255],
  };
  const generatedAt = new Date().toLocaleString();
  const dateRangeLabel = `${formatTenantDate(dateFrom)} to ${formatTenantDate(dateTo)}`;
  const filters = [
    `Date range: ${dateRangeLabel}`,
    `Apartment: ${apartmentLabel}`,
    ...(search.trim() ? [`Search: ${search.trim()}`] : []),
  ];

  function drawHeader(isFirstPage) {
    pdf.setFillColor(...colors.navy);
    pdf.rect(0, 0, pageWidth, 43, "F");
    pdf.setFillColor(...colors.white);
    pdf.roundedRect(margin - 1, 8, 29, 27, 3, 3, "F");
    pdf.addImage(logoDataUrl, "PNG", margin + 1, 9, 25, 25);
    pdf.setFillColor(112, 204, 247);
    pdf.rect(0, 42, pageWidth, 1.5, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(170, 221, 250);
    pdf.text("WEST WIND  /  FINANCIALS", 47, 12);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.setTextColor(...colors.white);
    pdf.text("Income Report", 47, 22);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(220, 239, 253);
    pdf.text("Tenant rent overlapping the selected dates", 47, 29);
    pdf.setFontSize(7);
    pdf.setTextColor(183, 213, 235);
    pdf.text(`Generated ${generatedAt}`, 47, 36);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(170, 221, 250);
    pdf.text("INCOME", pageWidth - margin, 13, { align: "right" });
    if (!isFirstPage) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.setTextColor(...colors.blue);
      pdf.text("Recorded tenant rent for selected date range", margin, 53);
    }
  }

  function drawFooter(pageNumber, pageCount) {
    pdf.setDrawColor(...colors.border);
    pdf.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(...colors.muted);
    pdf.text("Recorded rent only; this report does not confirm payments received.", margin, pageHeight - 9);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...colors.blue);
    pdf.text(`Page ${pageNumber} of ${pageCount}`, pageWidth - margin, pageHeight - 9, { align: "right" });
  }

  drawHeader(true);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...colors.navy);
  pdf.text("REPORT PARAMETERS", margin, 56);
  let filterX = margin;
  let filterY = 62;
  let filterRowHeight = 9;
  filters.forEach((filterLabel) => {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    const maxTextWidth = pageWidth - margin * 2 - 10;
    const filterLines = pdf.splitTextToSize(filterLabel, maxTextWidth);
    const pillWidth = Math.min(
      Math.max(...filterLines.map((line) => pdf.getTextWidth(line))) + 10,
      pageWidth - margin * 2,
    );
    const pillHeight = Math.max(9, filterLines.length * 4 + 5);
    if (filterX + pillWidth > pageWidth - margin && filterX > margin) {
      filterY += filterRowHeight + 3;
      filterX = margin;
      filterRowHeight = 9;
    }
    pdf.setFillColor(...colors.pale);
    pdf.setDrawColor(...colors.border);
    pdf.roundedRect(filterX, filterY, pillWidth, pillHeight, 2, 2, "FD");
    pdf.setTextColor(...colors.navy);
    pdf.text(filterLines, filterX + 5, filterY + 5);
    filterX += pillWidth + 4;
    filterRowHeight = Math.max(filterRowHeight, pillHeight);
  });

  const summaryY = filterY + filterRowHeight + 8;
  pdf.setFillColor(...colors.sky);
  pdf.setDrawColor(...colors.border);
  pdf.roundedRect(margin, summaryY, pageWidth - margin * 2, 25, 3, 3, "FD");
  pdf.setFillColor(...colors.blue);
  pdf.roundedRect(margin, summaryY, 2, 25, 1, 1, "F");
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(...colors.muted);
  pdf.text("TOTAL FILTERED INCOME", margin + 7, summaryY + 9);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(17);
  pdf.setTextColor(...colors.navy);
  pdf.text(formatFinancialCents(totalCents), pageWidth - margin - 7, summaryY + 18, { align: "right" });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(...colors.muted);
  pdf.text(`${records.length} ${records.length === 1 ? "income record" : "income records"}`, margin, summaryY + 34);
  pdf.text(
    pdf.splitTextToSize(
      "Full monthly rent is shown for tenant stays overlapping the selected date range.",
      pageWidth - margin * 2,
    ),
    margin,
    summaryY + 40,
  );

  const tableTop = summaryY + 54;
  const columns = { tenant: margin + 3, apartment: 103, rent: pageWidth - margin - 4 };
  let rowY = tableTop + 13;

  function drawTableHeader() {
    pdf.setFillColor(...colors.sky);
    pdf.roundedRect(margin, rowY - 7, pageWidth - margin * 2, 11, 2, 2, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(...colors.navy);
    pdf.text("TENANT", columns.tenant, rowY);
    pdf.text("APARTMENT UNIT", columns.apartment, rowY);
    pdf.text("RECORDED MONTHLY RENT", columns.rent, rowY, { align: "right" });
    rowY += 11;
  }

  drawTableHeader();
  records.forEach((tenant, index) => {
    const tenantLines = pdf.splitTextToSize(String(tenant.full_name || "—"), 76);
    const apartmentLines = pdf.splitTextToSize(
      `${tenant.apartment_name || "—"} (#${tenant.apartment_id})`,
      72,
    );
    const rowHeight = Math.max(10, Math.max(tenantLines.length, apartmentLines.length) * 4 + 3);
    if (rowY + rowHeight > pageHeight - 21) {
      pdf.addPage();
      drawHeader(false);
      rowY = 65;
      drawTableHeader();
    }
    if (index % 2 === 0) {
      pdf.setFillColor(...colors.pale);
      pdf.rect(margin, rowY - 6, pageWidth - margin * 2, rowHeight, "F");
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(...colors.ink);
    pdf.text(tenantLines, columns.tenant, rowY);
    pdf.text(apartmentLines, columns.apartment, rowY);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...colors.blue);
    pdf.text(formatReportAmount(tenant.rent_amount), columns.rent, rowY, { align: "right" });
    pdf.setDrawColor(...colors.border);
    pdf.line(margin, rowY + rowHeight - 5, pageWidth - margin, rowY + rowHeight - 5);
    rowY += rowHeight;
  });

  if (!records.length) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(...colors.muted);
    pdf.text("No income records match the selected filters.", margin + 2, rowY + 3);
  }

  const pageCount = pdf.getNumberOfPages();
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    pdf.setPage(pageNumber);
    drawFooter(pageNumber, pageCount);
  }
  const apartmentSlug = apartmentLabel === "All apartment units"
    ? "all-units"
    : apartmentLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  pdf.save(`income-report-${dateFrom}-to-${dateTo}-${apartmentSlug}.pdf`);
}

async function createProfitLossReport({
  month,
  incomeRecords,
  expenseRecords,
  incomeCents,
  expenseCents,
  netCents,
}) {
  const [{ jsPDF }, logoDataUrl] = await Promise.all([
    import("jspdf"),
    loadLogoDataUrl(),
  ]);
  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 16;
  const colors = {
    navy: [21, 54, 86],
    blue: [39, 119, 190],
    sky: [220, 240, 255],
    pale: [242, 249, 255],
    border: [197, 222, 241],
    ink: [43, 62, 80],
    muted: [101, 121, 139],
    white: [255, 255, 255],
    loss: [174, 76, 72],
  };
  const generatedAt = new Date().toLocaleString();
  const monthLabel = new Date(`${month}-01T00:00:00`).toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });

  function drawHeader(isFirstPage) {
    pdf.setFillColor(...colors.navy);
    pdf.rect(0, 0, pageWidth, 43, "F");
    pdf.setFillColor(...colors.white);
    pdf.roundedRect(margin - 1, 8, 29, 27, 3, 3, "F");
    pdf.addImage(logoDataUrl, "PNG", margin + 1, 9, 25, 25);
    pdf.setFillColor(112, 204, 247);
    pdf.rect(0, 42, pageWidth, 1.5, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(170, 221, 250);
    pdf.text("WEST WIND  /  FINANCIALS", 47, 12);
    pdf.setFontSize(18);
    pdf.setTextColor(...colors.white);
    pdf.text("Profit & Loss Report", 47, 22);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(220, 239, 253);
    pdf.text(monthLabel, 47, 29);
    pdf.setFontSize(7);
    pdf.setTextColor(183, 213, 235);
    pdf.text(`Generated ${generatedAt}`, 47, 36);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(170, 221, 250);
    pdf.text("MONTHLY STATEMENT", pageWidth - margin, 13, { align: "right" });
    if (!isFirstPage) {
      pdf.setFontSize(8);
      pdf.setTextColor(...colors.blue);
      pdf.text(`${monthLabel} financial details`, margin, 53);
    }
  }

  function drawFooter(pageNumber, pageCount) {
    pdf.setDrawColor(...colors.border);
    pdf.line(margin, pageHeight - 14, pageWidth - margin, pageHeight - 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(...colors.muted);
    pdf.text("Recorded rent is not confirmation of payment received.", margin, pageHeight - 9);
    pdf.setFont("helvetica", "bold");
    pdf.setTextColor(...colors.blue);
    pdf.text(`Page ${pageNumber} of ${pageCount}`, pageWidth - margin, pageHeight - 9, { align: "right" });
  }

  drawHeader(true);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...colors.navy);
  pdf.text("MONTHLY SUMMARY", margin, 54);

  const summaryItems = [
    { label: "RECORDED INCOME", value: formatFinancialCents(incomeCents), color: colors.blue },
    { label: "RECORDED EXPENSES", value: formatFinancialCents(expenseCents), color: colors.blue },
    {
      label: netCents < 0n ? "RECORDED LOSS" : netCents > 0n ? "NET PROFIT" : "BREAK-EVEN",
      value: formatFinancialCents(netCents),
      color: netCents < 0n ? colors.loss : colors.navy,
    },
  ];
  const cardGap = 5;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 2) / 3;
  summaryItems.forEach((item, index) => {
    const x = margin + index * (cardWidth + cardGap);
    pdf.setFillColor(...colors.pale);
    pdf.setDrawColor(...colors.border);
    pdf.roundedRect(x, 60, cardWidth, 29, 2.5, 2.5, "FD");
    pdf.setFillColor(...item.color);
    pdf.roundedRect(x, 60, 2, 29, 1, 1, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(6.5);
    pdf.setTextColor(...colors.muted);
    pdf.text(item.label, x + 5, 69);
    pdf.setFontSize(12);
    pdf.setTextColor(...item.color);
    pdf.text(item.value, x + 5, 81);
  });
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  pdf.setTextColor(...colors.muted);
  pdf.text(
    "Income includes full monthly rent for tenants active during the month; expenses include items dated in the month.",
    margin,
    98,
  );

  let rowY = 112;
  function drawRecordsSection(title, records, columns, getValues, emptyMessage) {
    function drawSectionHeading(isContinuation) {
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(9);
      pdf.setTextColor(...colors.navy);
      pdf.text(`${title}${isContinuation ? " (continued)" : ""}`, margin, rowY);
      rowY += 8;
    }

    function drawColumnHeader() {
      pdf.setFillColor(...colors.sky);
      pdf.roundedRect(margin, rowY - 6, pageWidth - margin * 2, 10, 2, 2, "F");
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7);
      pdf.setTextColor(...colors.navy);
      columns.forEach((column) => pdf.text(column.label, column.x, rowY, column.align === "right" ? { align: "right" } : {}));
      rowY += 8;
    }

    function startContinuationPage() {
      pdf.addPage();
      drawHeader(false);
      rowY = 61;
      drawSectionHeading(true);
      drawColumnHeader();
    }

    if (rowY + 24 > pageHeight - 19) {
      startContinuationPage();
    } else {
      drawSectionHeading(false);
      drawColumnHeader();
    }

    if (!records.length) {
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(...colors.muted);
      pdf.text(emptyMessage, margin + 2, rowY + 2);
      rowY += 12;
      return;
    }

    records.forEach((record, index) => {
      const cellLines = getValues(record).map((value, columnIndex) => (
        pdf.splitTextToSize(String(value), columns[columnIndex].width)
      ));
      const rowHeight = Math.max(10, Math.max(...cellLines.map((lines) => lines.length)) * 4 + 3);
      if (rowY + rowHeight > pageHeight - 19) startContinuationPage();
      if (index % 2 === 0) {
        pdf.setFillColor(...colors.pale);
        pdf.rect(margin, rowY - 6, pageWidth - margin * 2, rowHeight, "F");
      }
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(...colors.ink);
      cellLines.forEach((lines, columnIndex) => {
        const column = columns[columnIndex];
        pdf.text(lines, column.x, rowY, column.align === "right" ? { align: "right" } : {});
      });
      pdf.setDrawColor(...colors.border);
      pdf.line(margin, rowY + rowHeight - 5, pageWidth - margin, rowY + rowHeight - 5);
      rowY += rowHeight;
    });
    rowY += 8;
  }

  drawRecordsSection(
    "Recorded rental income",
    incomeRecords,
    [
      { label: "TENANT", x: margin + 3, width: 73 },
      { label: "APARTMENT UNIT", x: 103, width: 72 },
      { label: "MONTHLY RENT", x: pageWidth - margin - 4, width: 35, align: "right" },
    ],
    (tenant) => [
      tenant.full_name || "—",
      `${tenant.apartment_name || "—"} (#${tenant.apartment_id})`,
      formatReportAmount(tenant.rent_amount),
    ],
    "No tenant rent records overlap this month.",
  );
  drawRecordsSection(
    "Recorded expenses",
    expenseRecords,
    [
      { label: "DATE", x: margin + 3, width: 31 },
      { label: "DESCRIPTION", x: 56, width: 102 },
      { label: "AMOUNT", x: pageWidth - margin - 4, width: 35, align: "right" },
    ],
    (expense) => [
      formatTenantDate(expense.expense_date),
      expense.description || "—",
      formatReportAmount(expense.amount),
    ],
    "No expenses were recorded for this month.",
  );

  const pageCount = pdf.getNumberOfPages();
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
    pdf.setPage(pageNumber);
    drawFooter(pageNumber, pageCount);
  }
  pdf.save(`profit-loss-report-${month}.pdf`);
}

async function createOwnerPortfolioReport(apartments, tenants) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 14;
  const today = new Date().toISOString().slice(0, 10);
  const generatedAt = new Date().toLocaleString();
  const unitIncome = getApartmentIncomeData(apartments, tenants);
  const currentRent = unitIncome.reduce((sum, unit) => sum + unit.currentRent, 0);
  const upcomingRent = unitIncome.reduce((sum, unit) => sum + unit.upcomingRent, 0);
  const deposits = tenants.reduce((sum, tenant) => sum + (Number(tenant.security_deposit) || 0), 0);
  const stayCounts = tenants.reduce((counts, tenant) => {
    const { status } = getStayProgress(tenant.arrival_date, tenant.departure_date);
    if (status === "In progress") counts.current += 1;
    else if (status === "Upcoming") counts.upcoming += 1;
    else if (status === "Completed") counts.completed += 1;
    else counts.unavailable += 1;
    return counts;
  }, { current: 0, upcoming: 0, completed: 0, unavailable: 0 });

  function drawPageHeading(title, subtitle) {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(17);
    pdf.setTextColor(43, 76, 52);
    pdf.text(title, margin, 17);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(105, 119, 108);
    pdf.text(subtitle, margin, 24);
    pdf.setDrawColor(220, 229, 220);
    pdf.line(margin, 29, pageWidth - margin, 29);
  }

  function drawTableHeader(labels, xPositions, y) {
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.setTextColor(79, 99, 82);
    labels.forEach((label, index) => pdf.text(label, xPositions[index], y));
    pdf.setDrawColor(220, 229, 220);
    pdf.line(margin, y + 2, pageWidth - margin, y + 2);
    pdf.setFont("helvetica", "normal");
    pdf.setTextColor(56, 67, 58);
  }

  pdf.setFillColor(43, 76, 52);
  pdf.rect(0, 0, pageWidth, 34, "F");
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(20);
  pdf.setTextColor(255, 255, 255);
  pdf.text("Owner Portfolio Report", margin, 16);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(226, 237, 228);
  pdf.text(`Generated ${generatedAt}`, margin, 24);

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(11);
  pdf.setTextColor(43, 76, 52);
  pdf.text("Portfolio summary", margin, 47);
  const summaryItems = [
    ["Apartment units", apartments.length],
    ["Resident records", tenants.length],
    ["Current recorded rent / month", formatReportAmount(currentRent)],
    ["Upcoming recorded rent / month", formatReportAmount(upcomingRent)],
  ];
  const cardGap = 5;
  const cardWidth = (pageWidth - margin * 2 - cardGap * 3) / 4;
  summaryItems.forEach(([label, value], index) => {
    const x = margin + index * (cardWidth + cardGap);
    pdf.setDrawColor(224, 232, 224);
    pdf.setFillColor(249, 251, 249);
    pdf.roundedRect(x, 53, cardWidth, 26, 2, 2, "FD");
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(112, 126, 115);
    pdf.text(label, x + 4, 61);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(49, 93, 61);
    pdf.text(String(value), x + 4, 72);
  });

  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(55, 74, 59);
  pdf.text("Resident stay-date overview", margin, 94);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(91, 107, 95);
  pdf.text(
    `In stay dates: ${stayCounts.current}   Upcoming: ${stayCounts.upcoming}   Completed: ${stayCounts.completed}   Dates unavailable: ${stayCounts.unavailable}`,
    margin,
    101,
  );
  pdf.text(`Security deposits recorded: ${formatReportAmount(deposits)}`, margin, 108);
  pdf.setFontSize(8);
  pdf.setTextColor(125, 91, 43);
  const disclaimer = "Important: This report summarizes rent and deposit amounts recorded in resident records. The system does not track payments collected, so these figures are not proof of income received.";
  pdf.text(pdf.splitTextToSize(disclaimer, pageWidth - margin * 2), margin, 123);

  pdf.addPage();
  drawPageHeading(
    "Recorded rent by apartment unit",
    `Based on resident stay dates as of ${today}; gray bars have unavailable dates. This is not a payment history.`,
  );
  const unitColumns = {
    name: margin,
    currentBar: 72,
    currentValue: 108,
    futureBar: 137,
    futureValue: 173,
    undatedBar: 202,
    undatedValue: 238,
  };
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(7);
  pdf.setTextColor(79, 99, 82);
  pdf.text("APARTMENT UNIT", unitColumns.name, 37);
  pdf.text("IN STAY DATES", unitColumns.currentBar, 37);
  pdf.text("UPCOMING", unitColumns.futureBar, 37);
  pdf.text("NO DATES", unitColumns.undatedBar, 37);
  let graphY = 44;
  const maxRent = unitIncome.reduce(
    (maximum, unit) => Math.max(maximum, unit.currentRent, unit.upcomingRent, unit.undatedRent),
    0,
  );
  const graphBarWidth = 35;
  const graphRow = (unit) => {
    const label = `#${unit.apartment.apartment_id} ${unit.apartment.apartment_name}`;
    const labelLines = pdf.splitTextToSize(label, 62);
    const rowHeight = Math.max(8, labelLines.length * 3.2 + 2);
    if (graphY + rowHeight > pageHeight - 13) {
      pdf.addPage();
      drawPageHeading(
        "Recorded rent by apartment unit",
        `Based on resident stay dates as of ${today}; gray bars have unavailable dates.`,
      );
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7);
      pdf.setTextColor(79, 99, 82);
      pdf.text("APARTMENT UNIT", unitColumns.name, 37);
      pdf.text("IN STAY DATES", unitColumns.currentBar, 37);
      pdf.text("UPCOMING", unitColumns.futureBar, 37);
      pdf.text("NO DATES", unitColumns.undatedBar, 37);
      graphY = 44;
    }

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(56, 67, 58);
    pdf.text(labelLines, unitColumns.name, graphY + 2.5);
    const currentWidth = maxRent > 0 ? (unit.currentRent / maxRent) * graphBarWidth : 0;
    const upcomingWidth = maxRent > 0 ? (unit.upcomingRent / maxRent) * graphBarWidth : 0;
    pdf.setFillColor(235, 241, 235);
    pdf.roundedRect(unitColumns.currentBar, graphY, graphBarWidth, 3.2, 1, 1, "F");
    if (currentWidth > 0) {
      pdf.setFillColor(57, 116, 76);
      pdf.roundedRect(unitColumns.currentBar, graphY, currentWidth, 3.2, 1, 1, "F");
    }
    pdf.setFillColor(235, 241, 235);
    pdf.roundedRect(unitColumns.futureBar, graphY, graphBarWidth, 3.2, 1, 1, "F");
    if (upcomingWidth > 0) {
      pdf.setFillColor(211, 168, 94);
      pdf.roundedRect(unitColumns.futureBar, graphY, upcomingWidth, 3.2, 1, 1, "F");
    }
    const undatedWidth = maxRent > 0 ? (unit.undatedRent / maxRent) * graphBarWidth : 0;
    pdf.setFillColor(235, 241, 235);
    pdf.roundedRect(unitColumns.undatedBar, graphY, graphBarWidth, 3.2, 1, 1, "F");
    if (undatedWidth > 0) {
      pdf.setFillColor(170, 184, 173);
      pdf.roundedRect(unitColumns.undatedBar, graphY, undatedWidth, 3.2, 1, 1, "F");
    }
    pdf.setFontSize(7);
    pdf.setTextColor(56, 67, 58);
    pdf.text(formatReportAmount(unit.currentRent), unitColumns.currentValue + 24, graphY + 2.7, { align: "right" });
    pdf.text(formatReportAmount(unit.upcomingRent), unitColumns.futureValue + 24, graphY + 2.7, { align: "right" });
    pdf.text(formatReportAmount(unit.undatedRent), unitColumns.undatedValue + 24, graphY + 2.7, { align: "right" });
    pdf.setDrawColor(239, 243, 239);
    pdf.line(margin, graphY + rowHeight - 1, pageWidth - margin, graphY + rowHeight - 1);
    graphY += rowHeight;
  };
  if (unitIncome.length) unitIncome.forEach(graphRow);
  else {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(105, 119, 108);
    pdf.text("No apartment units are recorded.", margin, 48);
  }

  pdf.addPage();
  drawPageHeading("Apartment unit report", "Unit inventory and recorded rent breakdown.");
  const inventoryXs = [margin, 76, 96, 122, 141, 160, 191, 222, 254];
  const inventoryLabels = ["UNIT", "ROOMS", "TYPE", "FLOOR", "RECORDS", "CURRENT RENT", "UPCOMING RENT", "NO-DATE RENT", "DEPOSIT"];
  let inventoryY = 39;
  drawTableHeader(inventoryLabels, inventoryXs, inventoryY);
  inventoryY += 7;
  unitIncome.forEach((unit) => {
    const apartment = unit.apartment;
    const nameLines = pdf.splitTextToSize(`#${apartment.apartment_id} ${apartment.apartment_name}`, 58);
    const rowHeight = Math.max(7, nameLines.length * 3.2 + 2);
    if (inventoryY + rowHeight > pageHeight - 13) {
      pdf.addPage();
      drawPageHeading("Apartment unit report (continued)", "Unit inventory and recorded rent breakdown.");
      inventoryY = 39;
      drawTableHeader(inventoryLabels, inventoryXs, inventoryY);
      inventoryY += 7;
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(56, 67, 58);
    pdf.text(nameLines, inventoryXs[0], inventoryY + 2.5);
    pdf.text(String(apartment.apartment_rooms), inventoryXs[1], inventoryY + 2.5);
    pdf.text(String(apartment.type), inventoryXs[2], inventoryY + 2.5);
    pdf.text(formatFloor(apartment.floor), inventoryXs[3], inventoryY + 2.5);
    pdf.text(String(unit.tenantRecords), inventoryXs[4], inventoryY + 2.5);
    pdf.text(formatReportAmount(unit.currentRent), inventoryXs[5] + 27, inventoryY + 2.5, { align: "right" });
    pdf.text(formatReportAmount(unit.upcomingRent), inventoryXs[6] + 27, inventoryY + 2.5, { align: "right" });
    pdf.text(formatReportAmount(unit.undatedRent), inventoryXs[7] + 27, inventoryY + 2.5, { align: "right" });
    pdf.text(formatReportAmount(unit.securityDeposit), inventoryXs[8] + 27, inventoryY + 2.5, { align: "right" });
    pdf.setDrawColor(239, 243, 239);
    pdf.line(margin, inventoryY + rowHeight - 1, pageWidth - margin, inventoryY + rowHeight - 1);
    inventoryY += rowHeight;
  });
  if (!unitIncome.length) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(105, 119, 108);
    pdf.text("No apartment units are recorded.", margin, 49);
  }

  pdf.addPage();
  drawPageHeading("Resident charge and stay report", "Recorded resident details; amounts do not indicate payment.");
  const residentXs = [margin, 70, 139, 201, 231, 264];
  const residentLabels = ["RESIDENT", "APARTMENT UNIT", "STAY DATES", "RENT / MONTH", "DEPOSIT", "TOTAL"];
  let residentY = 39;
  drawTableHeader(residentLabels, residentXs, residentY);
  residentY += 7;
  tenants.forEach((tenant) => {
    const unitLabel = `#${tenant.apartment_id} ${tenant.apartment_name}`;
    const nameLines = pdf.splitTextToSize(tenant.full_name, 50);
    const unitLines = pdf.splitTextToSize(unitLabel, 62);
    const stayLines = pdf.splitTextToSize(
      `${formatTenantDate(tenant.arrival_date)} - ${formatTenantDate(tenant.departure_date)}`,
      56,
    );
    const rowHeight = Math.max(7, Math.max(nameLines.length, unitLines.length, stayLines.length) * 3.2 + 2);
    if (residentY + rowHeight > pageHeight - 13) {
      pdf.addPage();
      drawPageHeading("Resident charge and stay report (continued)", "Recorded resident details; amounts do not indicate payment.");
      residentY = 39;
      drawTableHeader(residentLabels, residentXs, residentY);
      residentY += 7;
    }
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(56, 67, 58);
    pdf.text(nameLines, residentXs[0], residentY + 2.5);
    pdf.text(unitLines, residentXs[1], residentY + 2.5);
    pdf.text(stayLines, residentXs[2], residentY + 2.5);
    pdf.text(formatReportAmount(tenant.rent_amount), residentXs[3] + 25, residentY + 2.5, { align: "right" });
    pdf.text(formatReportAmount(tenant.security_deposit), residentXs[4] + 25, residentY + 2.5, { align: "right" });
    pdf.text(formatReportAmount(tenant.total_amount), residentXs[5] + 18, residentY + 2.5, { align: "right" });
    pdf.setDrawColor(239, 243, 239);
    pdf.line(margin, residentY + rowHeight - 1, pageWidth - margin, residentY + rowHeight - 1);
    residentY += rowHeight;
  });
  if (!tenants.length) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(105, 119, 108);
    pdf.text("No resident records are linked to apartment units.", margin, 49);
  }

  const pageCount = pdf.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(125, 139, 127);
    pdf.text("Recorded amounts only; payments collected are not tracked.", margin, pageHeight - 7);
    pdf.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 7, { align: "right" });
  }
  pdf.save(`owner-portfolio-report-${today}.pdf`);
}

function OwnerDashboard({ user, onNavigate, onSignOut, page: activePage = "overview" }) {
  const isFinancialPage = ["expenses", "income", "profit-loss"].includes(activePage);
  const pageTitle = {
    overview: "Overview",
    apartments: "Apartments",
    bookings: "Bookings",
    expenses: "Expenses",
    income: "Income",
    media: "Media library",
    messages: "Contact inbox",
    "profit-loss": "Loss/Profit",
    "resident-chats": "Resident chats",
    tenants: "Tenants",
    users: "Users",
  }[activePage] || "Overview";
  const [apartments, setApartments] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [expensesLoading, setExpensesLoading] = useState(true);
  const [expensesError, setExpensesError] = useState("");
  const [expenseForm, setExpenseForm] = useState(createEmptyExpenseForm);
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [deletingExpenseId, setDeletingExpenseId] = useState("");
  const [editingExpenseId, setEditingExpenseId] = useState("");
  const [expenseSearch, setExpenseSearch] = useState("");
  const [expenseDateFrom, setExpenseDateFrom] = useState("");
  const [expenseDateTo, setExpenseDateTo] = useState("");
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseDetails, setExpenseDetails] = useState(null);
  const [expenseReceiptFile, setExpenseReceiptFile] = useState(null);
  const [expenseReceiptUploading, setExpenseReceiptUploading] = useState(false);
  const [expenseModalError, setExpenseModalError] = useState("");
  const [expenseReceiptError, setExpenseReceiptError] = useState("");
  const [expensesNotice, setExpensesNotice] = useState("");
  const [selectedFinancialMonth, setSelectedFinancialMonth] = useState(getCurrentMonthInput);
  const [incomeDateFrom, setIncomeDateFrom] = useState(() => getCurrentMonthDateRange().start);
  const [incomeDateTo, setIncomeDateTo] = useState(() => getCurrentMonthDateRange().end);
  const [incomeSearch, setIncomeSearch] = useState("");
  const [incomeApartmentFilter, setIncomeApartmentFilter] = useState("");
  const [incomeReportLoading, setIncomeReportLoading] = useState(false);
  const [incomeReportError, setIncomeReportError] = useState("");
  const [tenants, setTenants] = useState([]);
  const [tenantsLoading, setTenantsLoading] = useState(true);
  const [tenantsError, setTenantsError] = useState("");
  const [deletingTenantId, setDeletingTenantId] = useState("");
  const [bookings, setBookings] = useState([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");
  const [bookingActionId, setBookingActionId] = useState("");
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
  const [passwordResetRequests, setPasswordResetRequests] = useState([]);
  const [passwordResetRequestsLoading, setPasswordResetRequestsLoading] = useState(true);
  const [passwordResetRequestsError, setPasswordResetRequestsError] = useState("");
  const [passwordResetRequestActionId, setPasswordResetRequestActionId] = useState("");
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
  const [apartmentPhotoFile, setApartmentPhotoFile] = useState(null);
  const [apartmentPhotoError, setApartmentPhotoError] = useState("");
  const [saving, setSaving] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [financialMenuOpen, setFinancialMenuOpen] = useState(() => isFinancialPage);
  const [portfolioReportLoading, setPortfolioReportLoading] = useState(false);
  const [portfolioReportError, setPortfolioReportError] = useState("");
  const [profitLossReportLoading, setProfitLossReportLoading] = useState(false);
  const [profitLossReportError, setProfitLossReportError] = useState("");

  useEffect(() => {
    if (isFinancialPage) setFinancialMenuOpen(true);
  }, [isFinancialPage]);

  useEffect(() => {
    if (activePage !== "expenses") {
      setExpenseModalOpen(false);
      setExpenseDetails(null);
      setExpenseReceiptFile(null);
    }
  }, [activePage]);

  async function downloadPortfolioReport() {
    setPortfolioReportLoading(true);
    setPortfolioReportError("");
    try {
      await createOwnerPortfolioReport(apartments, tenants);
    } catch (reportError) {
      setPortfolioReportError(reportError.message || "Could not create the portfolio report.");
    } finally {
      setPortfolioReportLoading(false);
    }
  }

  async function downloadIncomeReport() {
    setIncomeReportLoading(true);
    setIncomeReportError("");
    try {
      const selectedApartment = apartments.find(
        (apartment) => String(apartment.apartment_id) === incomeApartmentFilter,
      );
      await createIncomeReport({
        records: filteredIncomeRecords,
        dateFrom: incomeDateFrom,
        dateTo: incomeDateTo,
        apartmentLabel: selectedApartment
          ? `${selectedApartment.apartment_name} (#${selectedApartment.apartment_id})`
          : "All apartment units",
        search: incomeSearch,
        totalCents: filteredIncomeTotalCents,
      });
    } catch (reportError) {
      setIncomeReportError(reportError.message || "Could not create the income report.");
    } finally {
      setIncomeReportLoading(false);
    }
  }

  async function downloadProfitLossReport() {
    setProfitLossReportLoading(true);
    setProfitLossReportError("");
    try {
      await createProfitLossReport({
        month: selectedFinancialMonth,
        incomeRecords: monthlyIncomeRecords,
        expenseRecords: monthlyExpenseRecords,
        incomeCents: monthlyRentIncomeCents,
        expenseCents: monthlyExpenseTotalCents,
        netCents: monthlyProfitLossCents,
      });
    } catch (reportError) {
      setProfitLossReportError(reportError.message || "Could not create the profit and loss report.");
    } finally {
      setProfitLossReportLoading(false);
    }
  }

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

  async function loadExpenses() {
    setExpensesLoading(true);
    setExpensesError("");
    try {
      const response = await fetch(`${API_URL}/expenses`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load expenses.");
      setExpenses(data);
    } catch (loadError) {
      setExpensesError(loadError.message || "Could not connect to the server.");
    } finally {
      setExpensesLoading(false);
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

  async function deleteTenant(tenant) {
    if (!window.confirm(`Delete tenant "${tenant.full_name}"? This cannot be undone.`)) {
      return;
    }
    setDeletingTenantId(String(tenant.tenant_id));
    setTenantsError("");
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 15000);
      const response = await fetch(`${API_URL}/tenants/${tenant.tenant_id}`, {
        method: "DELETE",
        credentials: "include",
        signal: controller.signal,
      });
      window.clearTimeout(timeoutId);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete tenant.");
      await loadTenants();
    } catch (deleteError) {
      setTenantsError(
        deleteError.name === "AbortError"
          ? "The delete request took too long. Please try again."
          : deleteError.message || "Could not delete tenant.",
      );
    } finally {
      setDeletingTenantId("");
    }
  }

  async function loadBookings() {
    setBookingsLoading(true);
    setBookingsError("");
    try {
      const response = await fetch(`${API_URL}/bookings`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load bookings.");
      setBookings(data);
    } catch (loadError) {
      setBookingsError(loadError.message || "Could not load bookings.");
    } finally {
      setBookingsLoading(false);
    }
  }

  async function reviewBooking(bookingId, action) {
    setBookingActionId(String(bookingId));
    setBookingsError("");
    try {
      const response = await fetch(`${API_URL}/bookings/${bookingId}/${action}`, {
        method: "PATCH",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Could not ${action} booking.`);
      await Promise.all([loadBookings(), loadTenants(), loadApartments()]);
    } catch (reviewError) {
      setBookingsError(reviewError.message || `Could not ${action} booking.`);
    } finally {
      setBookingActionId("");
    }
  }

  useEffect(() => {
    loadApartments();
    loadExpenses();
    loadContactMessages();
    loadUsers();
    loadPasswordResetRequests();
    loadTenants();
    loadBookings();
    const refreshRequests = window.setInterval(loadPasswordResetRequests, 30000);
    return () => window.clearInterval(refreshRequests);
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

  async function loadPasswordResetRequests() {
    setPasswordResetRequestsLoading(true);
    setPasswordResetRequestsError("");
    try {
      const response = await fetch(`${API_URL}/password-reset-requests`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load password reset requests.");
      setPasswordResetRequests(data);
    } catch (loadError) {
      setPasswordResetRequestsError(loadError.message || "Could not load password reset requests.");
    } finally {
      setPasswordResetRequestsLoading(false);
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

  const expenseDateRangeInvalid = Boolean(expenseDateFrom && expenseDateTo && expenseDateFrom > expenseDateTo);
  const filteredExpenses = useMemo(() => {
    const normalizedSearch = expenseSearch.trim().toLowerCase();
    return expenses.filter((expense) => {
      const description = String(expense.description || "").toLowerCase();
      const expenseDate = toTenantDateInput(expense.expense_date);
      return !expenseDateRangeInvalid &&
        (!normalizedSearch || description.includes(normalizedSearch)) &&
        (!expenseDateFrom || expenseDate >= expenseDateFrom) &&
        (!expenseDateTo || expenseDate <= expenseDateTo);
    });
  }, [expenses, expenseDateFrom, expenseDateRangeInvalid, expenseDateTo, expenseSearch]);

  const totalRooms = apartments.reduce(
    (total, apartment) => total + apartment.apartment_rooms,
    0,
  );
  const furnishedCount = apartments.filter(
    (apartment) => apartment.type === "Furnished",
  ).length;
  const unfurnishedCount = apartments.filter(
    (apartment) => apartment.type === "Unfurnished",
  ).length;
  const occupiedApartmentIds = new Set(
    tenants
      .filter((tenant) => getStayProgress(tenant.arrival_date, tenant.departure_date).status === "In progress")
      .map((tenant) => String(tenant.apartment_id)),
  );
  const occupiedApartmentCount = apartments.filter(
    (apartment) => occupiedApartmentIds.has(String(apartment.apartment_id)),
  ).length;
  const noActiveStayCount = apartments.length - occupiedApartmentCount;
  const monthlyIncomeRecords = getMonthlyIncomeRecords(tenants, selectedFinancialMonth);
  const incomeDateRangeInvalid = !incomeDateFrom || !incomeDateTo || incomeDateFrom > incomeDateTo;
  const incomeDateRangeRecords = useMemo(
    () => incomeDateRangeInvalid
      ? []
      : getIncomeRecordsByDateRange(tenants, incomeDateFrom, incomeDateTo),
    [incomeDateFrom, incomeDateRangeInvalid, incomeDateTo, tenants],
  );
  const filteredIncomeRecords = useMemo(
    () => filterIncomeRecords(incomeDateRangeRecords, incomeApartmentFilter, incomeSearch),
    [incomeApartmentFilter, incomeDateRangeRecords, incomeSearch],
  );
  const filteredIncomeTotalCents = sumAmountsInCents(filteredIncomeRecords, "rent_amount");
  const monthlyApartmentIncome = useMemo(
    () => getMonthlyIncomeByApartment(apartments, tenants, selectedFinancialMonth),
    [apartments, tenants, selectedFinancialMonth],
  );
  const { highest: highestIncomeApartments, lowest: lowestIncomeApartments } = useMemo(
    () => getApartmentIncomeHighlights(monthlyApartmentIncome),
    [monthlyApartmentIncome],
  );
  const monthlyRentIncomeCents = sumAmountsInCents(monthlyIncomeRecords, "rent_amount");
  const monthlyExpenseRecords = expenses.filter(
    (expense) => String(expense.expense_date).slice(0, 7) === selectedFinancialMonth,
  );
  const monthlyExpenseTotalCents = getMonthlyExpenseTotalCents(expenses, selectedFinancialMonth);
  const monthlyProfitLossCents = monthlyRentIncomeCents - monthlyExpenseTotalCents;
  const financialDataLoading = tenantsLoading || expensesLoading;
  const financialDataError = tenantsError || expensesError;
  const monthlyResultLabel = financialDataError
    ? "Unavailable"
    : financialDataLoading
      ? "Calculating..."
      : monthlyProfitLossCents < 0n
        ? "Recorded loss"
        : monthlyProfitLossCents > 0n
          ? "Recorded profit"
          : "Break-even";
  const totalPages = Math.max(1, Math.ceil(filteredApartments.length / PAGE_SIZE));
  const visibleApartments = filteredApartments.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );
  const filteredUsers = useMemo(() => users.filter((account) => {
    const searchTerm = userSearch.trim().toLowerCase();
    return !searchTerm ||
      account.full_name.toLowerCase().includes(searchTerm) ||
      account.email.toLowerCase().includes(searchTerm) ||
      String(account.user_id).includes(searchTerm);
  }), [userSearch, users]);

  const incomePagination = useTablePagination(
    filteredIncomeRecords,
    `${incomeDateFrom}|${incomeDateTo}|${incomeApartmentFilter}|${incomeSearch}`,
  );
  const expensePagination = useTablePagination(
    filteredExpenses,
    `${expenseSearch}|${expenseDateFrom}|${expenseDateTo}`,
  );
  const bookingPagination = useTablePagination(bookings, String(bookings.length));
  const tenantPagination = useTablePagination(tenants, String(tenants.length));
  const passwordResetPagination = useTablePagination(
    passwordResetRequests,
    String(passwordResetRequests.length),
  );
  const userPagination = useTablePagination(filteredUsers, `${userSearch}|${users.length}`);
  const contactPagination = useTablePagination(contactMessages, String(contactMessages.length));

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

  async function updatePasswordResetRequest(resetRequest, status) {
    const action = status === "approved" ? "approve" : "reject";
    const confirmation = status === "approved"
      ? `Approve ${resetRequest.full_name}'s request? Verify the resident's identity before approving.`
      : `Reject the password reset request from ${resetRequest.full_name}?`;
    if (!window.confirm(confirmation)) {
      return;
    }

    setPasswordResetRequestActionId(String(resetRequest.request_id));
    setPasswordResetRequestsError("");
    setUsersNotice("");
    try {
      const response = await fetch(`${API_URL}/password-reset-requests/${resetRequest.request_id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || `Could not ${action} this request.`);
      setPasswordResetRequests((current) =>
        current.filter((item) => String(item.request_id) !== String(resetRequest.request_id)),
      );
      setUsersNotice(
        status === "approved"
          ? `${resetRequest.full_name} can now reset their password in the browser where they submitted the request.`
          : `Rejected the password reset request from ${resetRequest.full_name}.`,
      );
    } catch (actionError) {
      setPasswordResetRequestsError(actionError.message || `Could not ${action} this request.`);
    } finally {
      setPasswordResetRequestActionId("");
    }
  }

  function openCreateModal() {
    setEditingApartment(null);
    setForm(emptyForm);
    setApartmentPhotoFile(null);
    setApartmentPhotoError("");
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
      price: String(apartment.price ?? ""),
    });
    setApartmentPhotoFile(null);
    setApartmentPhotoError("");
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
      price: Number(form.price),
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
      if (apartmentPhotoFile) {
        const photoResponse = await fetch(`${API_URL}/apartments/${data.apartment_id}/photo`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": apartmentPhotoFile.type },
          body: apartmentPhotoFile,
        });
        const photoData = await photoResponse.json();
        if (!photoResponse.ok) {
          setEditingApartment(data);
          throw new Error(photoData.error || "Apartment saved, but the photo could not be uploaded.");
        }
      }
      setModalOpen(false);
      await loadApartments();
    } catch (saveError) {
      setError(saveError.message || "Could not save apartment.");
    } finally {
      setSaving(false);
    }

  }

  function handleApartmentPhotoChange(event) {
    const file = event.currentTarget.files?.[0] || null;
    if (!file) {
      setApartmentPhotoFile(null);
      setApartmentPhotoError("");
      return;
    }
    if (!apartmentPhotoTypes.has(file.type)) {
      setApartmentPhotoFile(null);
      setApartmentPhotoError("Choose a JPEG, PNG, WebP, or GIF photo.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size > apartmentPhotoMaxBytes) {
      setApartmentPhotoFile(null);
      setApartmentPhotoError("Apartment photos must be 5 MB or smaller.");
      event.currentTarget.value = "";
      return;
    }
    setApartmentPhotoFile(file);
    setApartmentPhotoError("");
  }

  async function uploadExpenseReceipt(expenseId, file) {
    const params = new URLSearchParams({ filename: file.name });
    const response = await fetch(`${API_URL}/expenses/${expenseId}/receipt?${params}`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": file.type },
      body: file,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not upload the receipt.");
    return data;
  }

  function handleExpenseReceiptChange(event) {
    const file = event.currentTarget.files?.[0] || null;
    if (!file) {
      setExpenseReceiptFile(null);
      setExpenseReceiptError("");
      return;
    }
    if (!expenseReceiptTypes.has(file.type)) {
      setExpenseReceiptFile(null);
      setExpenseReceiptError("Choose a PDF, JPEG, PNG, or WebP receipt.");
      event.currentTarget.value = "";
      return;
    }
    if (file.size > expenseReceiptMaxBytes) {
      setExpenseReceiptFile(null);
      setExpenseReceiptError("Receipt files must be 10 MB or smaller.");
      event.currentTarget.value = "";
      return;
    }
    setExpenseReceiptFile(file);
    setExpenseReceiptError("");
  }

  function openExpenseCreateModal() {
    setEditingExpenseId("");
    setExpenseForm(createEmptyExpenseForm());
    setExpenseReceiptFile(null);
    setExpenseModalError("");
    setExpenseReceiptError("");
    setExpensesNotice("");
    setExpenseModalOpen(true);
  }

  async function saveExpense(event) {
    event.preventDefault();
    setExpenseSaving(true);
    setExpenseModalError("");
    setExpensesNotice("");
    try {
      const isEditing = Boolean(editingExpenseId);
      const response = await fetch(
        isEditing ? `${API_URL}/expenses/${editingExpenseId}` : `${API_URL}/expenses`,
        {
          method: isEditing ? "PUT" : "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...expenseForm,
            description: expenseForm.description.trim(),
            amount: expenseForm.amount,
          }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save expense.");

      let receiptFailure = "";
      if (expenseReceiptFile) {
        try {
          await uploadExpenseReceipt(data.expense_id, expenseReceiptFile);
        } catch (uploadError) {
          receiptFailure = uploadError.message || "Could not upload the receipt.";
        }
      }

      setExpenseForm(createEmptyExpenseForm());
      setExpenseReceiptFile(null);
      setEditingExpenseId("");
      setExpenseModalOpen(false);
      await loadExpenses();
      setExpensesNotice(receiptFailure
        ? `Expense saved, but its receipt could not be uploaded: ${receiptFailure} Open the expense details to try again.`
        : isEditing ? "Expense updated." : "Expense registered.");
    } catch (saveError) {
      setExpenseModalError(saveError.message || "Could not save expense.");
    } finally {
      setExpenseSaving(false);
    }
  }

  function editExpense(expense) {
    setExpenseDetails(null);
    setExpenseReceiptFile(null);
    setExpenseReceiptError("");
    setExpenseModalError("");
    setEditingExpenseId(String(expense.expense_id));
    setExpenseForm({
      description: expense.description,
      amount: String(expense.amount),
      expense_date: toTenantDateInput(expense.expense_date),
    });
    setExpenseModalOpen(true);
  }

  function closeExpenseModal() {
    setExpenseModalOpen(false);
    setEditingExpenseId("");
    setExpenseForm(createEmptyExpenseForm());
    setExpenseReceiptFile(null);
    setExpenseModalError("");
    setExpenseReceiptError("");
  }

  async function saveExpenseReceipt(event) {
    event.preventDefault();
    if (!expenseDetails || !expenseReceiptFile) return;
    setExpenseReceiptUploading(true);
    setExpenseReceiptError("");
    setExpensesNotice("");
    try {
      const receipt = await uploadExpenseReceipt(expenseDetails.expense_id, expenseReceiptFile);
      setExpenseDetails((current) => current && ({
        ...current,
        receipt_filename: receipt.original_filename,
        receipt_mime_type: receipt.mime_type,
        receipt_size: receipt.file_size,
      }));
      setExpenseReceiptFile(null);
      await loadExpenses();
      setExpensesNotice("Receipt uploaded.");
    } catch (uploadError) {
      setExpenseReceiptError(uploadError.message || "Could not upload the receipt.");
    } finally {
      setExpenseReceiptUploading(false);
    }
  }

  async function deleteExpense(expense) {
    if (!window.confirm(`Delete "${expense.description}" expense? This cannot be undone.`)) {
      return;
    }
    setDeletingExpenseId(String(expense.expense_id));
    setExpensesError("");
    try {
      const response = await fetch(`${API_URL}/expenses/${expense.expense_id}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not delete expense.");
      if (String(expense.expense_id) === editingExpenseId) closeExpenseModal();
      if (String(expense.expense_id) === String(expenseDetails?.expense_id)) setExpenseDetails(null);
      await loadExpenses();
      setExpensesNotice("Expense deleted.");
    } catch (deleteError) {
      setExpensesError(deleteError.message || "Could not delete expense.");
    } finally {
      setDeletingExpenseId("");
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

  function navigateOwnerPage(nextPage) {
    setMobileNavOpen(false);
    onNavigate(nextPage === "overview" ? "/dashboard" : `/dashboard/${nextPage}`);
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNavOpen ? "sidebar-open" : ""}`}>
        <a className="brand" href="#" aria-label="WEST WIND APARTMENT home">
          <span className="brand-mark">
            <img className="brand-logo" src={westWindLogo} alt="" />
          </span>
          <span className="brand-copy">
            <strong>WEST WIND APARTMENT</strong>
          </span>
        </a>

        <div className="workspace-label">WORKSPACE</div>
        <nav className="side-nav" aria-label="Main navigation">
          <a
            className={`nav-link ${activePage === "overview" ? "active" : ""}`}
            href="/dashboard"
            onClick={(event) => { event.preventDefault(); navigateOwnerPage("overview"); }}
          >
            <LayoutDashboard size={18} /> <span>Overview</span>
          </a>
          <a className={`nav-link ${activePage === "apartments" ? "active" : ""}`} aria-current={activePage === "apartments" ? "page" : undefined} href="/dashboard/apartments" onClick={(event) => { event.preventDefault(); navigateOwnerPage("apartments"); }}>
            <Building2 size={18} /> <span>Apartments</span><span className="nav-count">{apartments.length}</span>
          </a>
          <div className="nav-financial-group">
            <button
              className={`nav-link financial-nav ${isFinancialPage ? "active" : ""}`}
              type="button"
              aria-expanded={financialMenuOpen}
              aria-controls="financial-submenu"
              onClick={() => setFinancialMenuOpen((open) => !open)}
            >
              <Wallet size={18} />
              <span>Financial</span>
              <ChevronDown size={15} className={financialMenuOpen ? "financial-chevron-open" : ""} />
            </button>
            {financialMenuOpen && (
              <div className="nav-submenu" id="financial-submenu">
                <a className={activePage === "expenses" ? "active" : ""} aria-current={activePage === "expenses" ? "page" : undefined} href="/dashboard/expenses" onClick={(event) => { event.preventDefault(); navigateOwnerPage("expenses"); }}>
                  <span>Expenses</span><span className="nav-count">{expenses.length}</span>
                </a>
                <a className={activePage === "income" ? "active" : ""} aria-current={activePage === "income" ? "page" : undefined} href="/dashboard/income" onClick={(event) => { event.preventDefault(); navigateOwnerPage("income"); }}>Income</a>
                <a className={activePage === "profit-loss" ? "active" : ""} aria-current={activePage === "profit-loss" ? "page" : undefined} href="/dashboard/profit-loss" onClick={(event) => { event.preventDefault(); navigateOwnerPage("profit-loss"); }}>Loss/Profit</a>
              </div>
            )}
          </div>
          <a className={`nav-link ${activePage === "tenants" ? "active" : ""}`} aria-current={activePage === "tenants" ? "page" : undefined} href="/dashboard/tenants" onClick={(event) => { event.preventDefault(); navigateOwnerPage("tenants"); }}>
            <Users size={18} /> <span>Tenants</span><span className="nav-count">{tenants.length}</span>
          </a>
          <a className={`nav-link ${activePage === "bookings" ? "active" : ""}`} aria-current={activePage === "bookings" ? "page" : undefined} href="/dashboard/bookings" onClick={(event) => { event.preventDefault(); navigateOwnerPage("bookings"); }}>
            <DoorOpen size={18} /> <span>Bookings</span><span className="nav-count">{bookings.length}</span>
          </a>
          <a className={`nav-link ${activePage === "messages" ? "active" : ""}`} aria-current={activePage === "messages" ? "page" : undefined} href="/dashboard/messages" onClick={(event) => { event.preventDefault(); navigateOwnerPage("messages"); }}>
            <MessageSquare size={18} /> <span>Contact inbox</span><span className="nav-count">{contactMessages.length}</span>
          </a>
          <a className={`nav-link ${activePage === "resident-chats" ? "active" : ""}`} aria-current={activePage === "resident-chats" ? "page" : undefined} href="/dashboard/resident-chats" onClick={(event) => { event.preventDefault(); navigateOwnerPage("resident-chats"); }}>
            <MessageCircle size={18} /> <span>Resident chats</span>
          </a>
          <a className={`nav-link ${activePage === "users" ? "active" : ""}`} aria-current={activePage === "users" ? "page" : undefined} href="/dashboard/users" onClick={(event) => { event.preventDefault(); navigateOwnerPage("users"); }}>
            <Users size={18} /> <span>Users</span><span className="nav-count">{users.length}</span>
          </a>
          <a
            className={`nav-link media-nav ${activePage === "media" ? "active" : ""}`}
            aria-current={activePage === "media" ? "page" : undefined}
            href="/dashboard/media"
            onClick={(event) => { event.preventDefault(); navigateOwnerPage("media"); }}
          >
            <Images size={18} /> <span>Media library</span>
          </a>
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
          <div className="breadcrumb">Workspace <ChevronRight size={14} /> <strong>{pageTitle}</strong></div>
          <div className="topbar-right">
            <span className="today-label"><span className="status-dot" /> Property management</span>
            <div className="top-avatar">LG</div>
          </div>
        </header>

        <div className={`page-wrap ${activePage === "tenants" ? "tenant-directory-page" : ""}`}>
          {activePage === "overview" && (
            <>
          <section className="stats-grid" aria-label="Apartment and occupancy summary">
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
            <article className="stat-card">
              <div className="stat-top"><span className="stat-icon stat-icon-sand"><Building2 size={17} /></span><span className="stat-label">UNFURNISHED</span></div>
              <div className="stat-value">{loading ? "—" : unfurnishedCount.toString().padStart(2, "0")}</div>
              <div className="stat-note">{apartments.length ? `${Math.round((unfurnishedCount / apartments.length) * 100)}% of listed apartments` : "No apartments listed yet"}</div>
              <span className="stat-accent accent-room" />
            </article>
            <article className="stat-card">
              <div className="stat-top"><span className="stat-icon stat-icon-sage"><Users size={17} /></span><span className="stat-label">OCCUPIED</span></div>
              <div className="stat-value">{loading || tenantsLoading || tenantsError ? "—" : occupiedApartmentCount.toString().padStart(2, "0")}</div>
              <div className="stat-note">Tenant stay includes today</div>
              <span className="stat-accent accent-furnished" />
            </article>
            <article className="stat-card">
              <div className="stat-top"><span className="stat-icon stat-icon-sand"><DoorOpen size={17} /></span><span className="stat-label">NO ACTIVE STAY</span></div>
              <div className="stat-value">{loading || tenantsLoading || tenantsError ? "—" : noActiveStayCount.toString().padStart(2, "0")}</div>
              <div className="stat-note">No current tenant stay recorded</div>
              <span className="stat-accent accent-room" />
            </article>
          </section>

          <section className="listing-section owner-analytics-section" aria-label="Monthly rental income by apartment unit">
            <div className="section-heading">
              <div>
                <div className="section-kicker">MONTHLY RENTAL INCOME</div>
                <h2>Income by apartment unit</h2>
                <p>Recorded tenant rent for the selected month, grouped by apartment unit.</p>
              </div>
              <div className="owner-overview-actions">
                <label className="owner-finance-month form-field">
                  <span>Reporting month</span>
                  <input
                    type="month"
                    value={selectedFinancialMonth}
                    onChange={(event) => setSelectedFinancialMonth(event.target.value || getCurrentMonthInput())}
                  />
                </label>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={downloadPortfolioReport}
                  disabled={portfolioReportLoading || tenantsLoading || loading}
                >
                  <FileDown size={16} />
                  {portfolioReportLoading ? "Preparing report..." : "Download portfolio report"}
                </button>
              </div>
            </div>
            {error && <div className="alert error-alert" role="alert"><span>{error}</span><button type="button" onClick={loadApartments}>Try again</button></div>}
            {tenantsError && <div className="alert error-alert" role="alert"><span>{tenantsError}</span><button type="button" onClick={loadTenants}>Try again</button></div>}
            {portfolioReportError && <div className="alert error-alert" role="alert">{portfolioReportError}</div>}
            {loading || tenantsLoading ? (
              <div className="empty-state"><div className="spinner" />Loading apartment income...</div>
            ) : error || tenantsError ? null : (
              <ApartmentIncomeChart
                apartments={apartments}
                tenants={tenants}
                month={selectedFinancialMonth}
                incomeData={monthlyApartmentIncome}
              />
            )}
          </section>

          <section className="listing-section owner-income-highlights-section" aria-label="Monthly apartment income highlights and result">
            <div className="section-heading">
              <div>
                <div className="section-kicker">MONTHLY SUMMARY</div>
                <h2>Income highlights</h2>
                <p>Highest and lowest apartment income, plus the month's net result for {selectedFinancialMonth}.</p>
              </div>
            </div>
            {loading || tenantsLoading || expensesLoading ? (
              <div className="empty-state"><div className="spinner" />Calculating monthly summary...</div>
            ) : error || tenantsError || expensesError ? (
              <div>
                {error && <div className="alert error-alert" role="alert"><span>{error}</span><button type="button" onClick={loadApartments}>Try again</button></div>}
                {tenantsError && <div className="alert error-alert" role="alert"><span>{tenantsError}</span><button type="button" onClick={loadTenants}>Try again</button></div>}
                {expensesError && <div className="alert error-alert" role="alert"><span>{expensesError}</span><button type="button" onClick={loadExpenses}>Try again</button></div>}
              </div>
            ) : (
              <div className="owner-income-highlights-grid">
                <article className="owner-income-highlight-card">
                  <span className="section-kicker">TOP PERFORMERS</span>
                  <h3>3 highest income units</h3>
                  {highestIncomeApartments.length ? (
                    <ol className="owner-income-ranking-list">
                      {highestIncomeApartments.map((apartment, index) => (
                        <li key={apartment.apartmentId}>
                          <span className="owner-income-rank">{index + 1}</span>
                          <span className="owner-income-rank-name">{apartment.apartmentName}</span>
                          <strong>{formatFinancialCents(apartment.incomeCents)}</strong>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="owner-income-empty-note">No apartment units to rank.</p>}
                </article>
                <article className="owner-income-highlight-card">
                  <span className="section-kicker">LOWEST INCOME</span>
                  <h3>3 lowest income units</h3>
                  {lowestIncomeApartments.length ? (
                    <ol className="owner-income-ranking-list">
                      {lowestIncomeApartments.map((apartment, index) => (
                        <li key={apartment.apartmentId}>
                          <span className="owner-income-rank">{index + 1}</span>
                          <span className="owner-income-rank-name">{apartment.apartmentName}</span>
                          <strong>{formatFinancialCents(apartment.incomeCents)}</strong>
                        </li>
                      ))}
                    </ol>
                  ) : <p className="owner-income-empty-note">No apartment units to rank.</p>}
                </article>
                <article className={`owner-income-highlight-card owner-income-result-card ${monthlyProfitLossCents < 0n ? "loss" : "profit"}`}>
                  <span className="section-kicker">MONTHLY RESULT</span>
                  <h3>{monthlyProfitLossCents < 0n ? "Loss" : monthlyProfitLossCents > 0n ? "Profit" : "Break-even"}</h3>
                  <strong>{formatFinancialCents(monthlyProfitLossCents < 0n ? -monthlyProfitLossCents : monthlyProfitLossCents)}</strong>
                  <p>Recorded result for {selectedFinancialMonth}</p>
                </article>
              </div>
            )}
          </section>

            </>
          )}

          {(activePage === "income" || activePage === "profit-loss") && (
          <section className="listing-section owner-finance-section owner-finance-page" aria-label={activePage === "income" ? "Income from tenant records" : "Monthly loss or profit"}>
            <div className="section-heading">
              <div>
                <div className="section-kicker">FINANCIAL OVERVIEW</div>
                <h2>{activePage === "income" ? "Income" : "Loss/Profit"}</h2>
                <p>{activePage === "income" ? "Income from tenant stays overlapping your selected date range." : "Monthly recorded tenant rent compared with all property expenses."}</p>
              </div>
              {activePage === "income" ? (
                <div className="owner-income-date-range" aria-label="Income date range filters">
                  <label className="owner-income-date-field form-field">
                    <span>From date</span>
                    <input
                      type="date"
                      aria-label="Income start date"
                      value={incomeDateFrom}
                      max={incomeDateTo || undefined}
                      onChange={(event) => setIncomeDateFrom(event.target.value)}
                    />
                  </label>
                  <label className="owner-income-date-field form-field">
                    <span>To date</span>
                    <input
                      type="date"
                      aria-label="Income end date"
                      value={incomeDateTo}
                      min={incomeDateFrom || undefined}
                      onChange={(event) => setIncomeDateTo(event.target.value)}
                    />
                  </label>
                </div>
              ) : (
                <div className="owner-finance-header-actions">
                  <label className="owner-finance-month form-field">
                    <span>Reporting month</span>
                    <input
                      type="month"
                      value={selectedFinancialMonth}
                      onChange={(event) => setSelectedFinancialMonth(event.target.value || getCurrentMonthInput())}
                    />
                  </label>
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={downloadProfitLossReport}
                    disabled={profitLossReportLoading || financialDataLoading || Boolean(financialDataError)}
                  >
                    <FileDown size={16} />
                    {profitLossReportLoading ? "Preparing PDF..." : "Download PDF report"}
                  </button>
                </div>
              )}
            </div>
            {tenantsError && (
              <div className="alert error-alert" role="alert">
                <span>{tenantsError}</span><button type="button" onClick={loadTenants}>Try again</button>
              </div>
            )}
            {activePage === "profit-loss" && expensesError && (
              <div className="alert error-alert" role="alert">
                <span>{expensesError}</span><button type="button" onClick={loadExpenses}>Try again</button>
              </div>
            )}
            {activePage === "profit-loss" && profitLossReportError && (
              <div className="alert error-alert" role="alert">{profitLossReportError}</div>
            )}
            {activePage === "income" && incomeDateRangeInvalid && (
              <div className="alert error-alert" role="alert">Select a valid start and end date range.</div>
            )}
            <div className="owner-finance-panels owner-finance-panels-single">
              {activePage === "income" && (
              <article className="owner-finance-panel" id="income">
                <div className="owner-finance-panel-heading">
                  <div><span className="section-kicker">INCOME</span><h3>Recorded tenant rent</h3></div>
                </div>
                <div className="owner-income-total-highlight">
                  <span>Filtered income: {formatTenantDate(incomeDateFrom)} to {formatTenantDate(incomeDateTo)}</span>
                  <strong>{tenantsLoading || tenantsError || incomeDateRangeInvalid ? "—" : formatFinancialCents(filteredIncomeTotalCents)}</strong>
                </div>
                <p className="owner-finance-note">
                  Full recorded monthly rent for tenants whose stay overlaps this date range. This is not confirmation of payment received.
                </p>
                <div className="owner-income-table-toolbar">
                  <label className="search-box">
                    <Search size={17} />
                    <input
                      type="search"
                      placeholder="Search tenant or apartment..."
                      aria-label="Search income by tenant or apartment"
                      value={incomeSearch}
                      onChange={(event) => setIncomeSearch(event.target.value)}
                    />
                  </label>
                  <label className="owner-income-apartment-filter form-field">
                    <span>Apartment unit</span>
                    <select
                      aria-label="Filter income by apartment unit"
                      value={incomeApartmentFilter}
                      onChange={(event) => setIncomeApartmentFilter(event.target.value)}
                    >
                      <option value="">All apartment units</option>
                      {apartments.map((apartment) => (
                        <option key={apartment.apartment_id} value={apartment.apartment_id}>
                          {apartment.apartment_name} (#{apartment.apartment_id})
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="secondary-button owner-income-report-button"
                    type="button"
                    onClick={downloadIncomeReport}
                    disabled={incomeReportLoading || tenantsLoading || Boolean(tenantsError) || loading || incomeDateRangeInvalid}
                  >
                    <FileDown size={15} />
                    {incomeReportLoading ? "Preparing PDF..." : "Download PDF report"}
                  </button>
                  <span className="results-count">{filteredIncomeRecords.length} {filteredIncomeRecords.length === 1 ? "record" : "records"}</span>
                </div>
                {incomeReportError && <div className="alert error-alert" role="alert">{incomeReportError}</div>}
                <div className="table-scroll owner-finance-table-scroll">
                  <table>
                    <thead><tr><th>TENANT</th><th>APARTMENT</th><th>MONTHLY RENT</th></tr></thead>
                    <tbody>
                      {tenantsLoading ? (
                        <tr><td colSpan="3"><div className="empty-state"><div className="spinner" />Loading tenant records...</div></td></tr>
                      ) : tenantsError ? (
                        <tr><td colSpan="3"><div className="empty-state">Tenant income could not be loaded.</div></td></tr>
                      ) : filteredIncomeRecords.length ? incomePagination.visibleItems.map((tenant) => (
                        <tr key={tenant.tenant_id}>
                          <td>{tenant.full_name}</td>
                          <td>{tenant.apartment_name}</td>
                          <td><strong>{formatReportAmount(tenant.rent_amount)}</strong></td>
                        </tr>
                      )) : (
                        <tr><td colSpan="3"><div className="empty-state">{incomeDateRangeInvalid ? "Select a valid date range to view income." : incomeDateRangeRecords.length ? "No income records match the selected filters." : "No tenant stays overlap the selected date range."}</div></td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={incomePagination.page}
                  totalPages={incomePagination.totalPages}
                  setPage={incomePagination.setPage}
                  totalItems={filteredIncomeRecords.length}
                />
              </article>
              )}

              {activePage === "profit-loss" && (
              <article className="owner-finance-panel" id="profit-loss">
                <div className="owner-finance-panel-heading">
                  <div><span className="section-kicker">LOSS / PROFIT</span><h3>Recorded monthly result</h3></div>
                  <span className={`owner-finance-result ${monthlyProfitLossCents < 0n && !financialDataLoading && !financialDataError ? "loss" : "profit"}`}>
                    {financialDataLoading || financialDataError ? "—" : formatFinancialCents(monthlyProfitLossCents)}
                  </span>
                </div>
                <p className="owner-finance-note">Recorded tenant rent minus all expenses dated in {selectedFinancialMonth}. This is an estimate, not an accounting statement.</p>
                <dl className="owner-finance-breakdown">
                  <div><dt>Recorded tenant rent</dt><dd>{tenantsLoading || tenantsError ? "—" : formatFinancialCents(monthlyRentIncomeCents)}</dd></div>
                  <div><dt>All recorded expenses</dt><dd>{financialDataLoading || expensesError ? "—" : formatFinancialCents(monthlyExpenseTotalCents)}</dd></div>
                  <div className={`owner-finance-net ${monthlyProfitLossCents < 0n && !financialDataLoading && !financialDataError ? "loss" : ""}`}>
                    <dt>{monthlyResultLabel}</dt>
                    <dd>{financialDataLoading || financialDataError ? "—" : formatFinancialCents(monthlyProfitLossCents < 0n ? -monthlyProfitLossCents : monthlyProfitLossCents)}</dd>
                  </div>
                </dl>
              </article>
              )}
            </div>
          </section>
          )}

          {activePage === "expenses" && (
          <section className="listing-section owner-expenses-section" id="expenses" aria-label="Expense records">
            <div className="section-heading">
              <div>
                <div className="section-kicker">PROPERTY COSTS</div>
                <h2>Expenses <span className="heading-count">{expenses.length}</span></h2>
                <p>Search and review all recorded property expenses.</p>
              </div>
              <button className="primary-button owner-expense-create-button" type="button" onClick={openExpenseCreateModal}>
                <Plus size={17} /> Register expense
              </button>
            </div>
            {expensesError && (
              <div className="alert error-alert" role="alert">
                <span>{expensesError}</span><button type="button" onClick={loadExpenses}>Try again</button>
              </div>
            )}
            {expensesNotice && <div className="message-notice" role="status">{expensesNotice}</div>}
            <div className="owner-expense-filters">
              <label className="search-box owner-expense-search">
                <Search size={17} />
                <input
                  type="search"
                  placeholder="Search expense name..."
                  aria-label="Search expense name"
                  value={expenseSearch}
                  onChange={(event) => setExpenseSearch(event.target.value)}
                />
              </label>
              <label className="form-field owner-expense-date-filter">
                <span>From date</span>
                <input type="date" value={expenseDateFrom} onChange={(event) => setExpenseDateFrom(event.target.value)} />
              </label>
              <label className="form-field owner-expense-date-filter">
                <span>To date</span>
                <input type="date" value={expenseDateTo} onChange={(event) => setExpenseDateTo(event.target.value)} />
              </label>
              <button
                className="secondary-button owner-expense-clear-filters"
                type="button"
                onClick={() => { setExpenseSearch(""); setExpenseDateFrom(""); setExpenseDateTo(""); }}
                disabled={!expenseSearch && !expenseDateFrom && !expenseDateTo}
              >
                Clear filters
              </button>
            </div>
            {expenseDateRangeInvalid && (
              <div className="alert error-alert" role="alert">From date must be on or before the To date.</div>
            )}
            <div className="table-card owner-expense-table-card">
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr><th>DATE</th><th>EXPENSE NAME</th><th>AMOUNT</th><th>RECEIPT</th><th className="actions-heading">ACTIONS</th></tr>
                  </thead>
                  <tbody>
                    {expensesLoading ? (
                      <tr><td colSpan="5"><div className="empty-state"><div className="spinner" />Loading expenses...</div></td></tr>
                    ) : filteredExpenses.length ? expensePagination.visibleItems.map((expense) => (
                      <tr key={expense.expense_id}>
                        <td>{formatTenantDate(expense.expense_date)}</td>
                        <td>{expense.description}</td>
                        <td><strong>{formatReportAmount(expense.amount)}</strong></td>
                        <td>{expense.receipt_filename ? "Attached" : "—"}</td>
                        <td>
                          <div className="owner-expense-row-actions">
                          <button
                            className="secondary-button owner-expense-details-button"
                            type="button"
                            disabled={deletingExpenseId === String(expense.expense_id)}
                            onClick={() => {
                              setExpenseDetails(expense);
                              setExpenseReceiptFile(null);
                              setExpenseReceiptError("");
                              setExpensesNotice("");
                            }}
                          >
                            <Eye size={14} /> View details
                          </button>
                          <button
                            className="row-action"
                            type="button"
                            aria-label={`Edit ${expense.description} expense`}
                            title="Edit expense"
                            disabled={deletingExpenseId === String(expense.expense_id) || expenseSaving}
                            onClick={() => editExpense(expense)}
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            className="row-action delete-action"
                            type="button"
                            aria-label={`Delete ${expense.description} expense`}
                            title="Delete expense"
                            disabled={deletingExpenseId === String(expense.expense_id) || expenseSaving}
                            onClick={() => deleteExpense(expense)}
                          >
                            <Trash2 size={15} />
                          </button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan="5">
                        <div className="empty-state">
                          <strong>{expenses.length ? "No expenses match these filters" : "No expenses recorded yet"}</strong>
                          <span>{expenses.length ? "Try another expense name or date range." : "Use Register expense to add the first record."}</span>
                        </div>
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
              <TablePagination
                page={expensePagination.page}
                totalPages={expensePagination.totalPages}
                setPage={expensePagination.setPage}
                totalItems={filteredExpenses.length}
              />
            </div>
          </section>
          )}

          {activePage === "media" && <ImageManager isPage />}

          {activePage === "apartments" && (
          <section className="listing-section" id="apartments">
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
                    <tr><th>APARTMENT</th><th>ROOMS</th><th>FURNISHING</th><th>FLOOR</th><th>PRICE</th><th>UNIT STATUS</th><th className="actions-heading">ACTIONS</th></tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan="7"><div className="empty-state"><div className="spinner" />Loading your apartments...</div></td></tr>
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
                        <td>{Number(apartment.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td><span className={`type-badge ${apartment.unit_status === "Available" ? "badge-furnished" : "badge-unfurnished"}`}><span />{apartment.unit_status}</span></td>
                        <td>
                          <div className="row-actions">
                            <button className="row-action" aria-label={`Edit ${apartment.apartment_name}`} title="Edit apartment" onClick={() => openEditModal(apartment)}><Pencil size={15} /></button>
                            <button className="row-action delete-action" aria-label={`Delete ${apartment.apartment_name}`} title="Delete apartment" onClick={() => deleteApartment(apartment)}><Trash2 size={15} /></button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan="7">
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
          )}

          {activePage === "bookings" && (
          <section className="listing-section" id="bookings">
            <div className="section-heading">
              <div>
                <div className="section-kicker">BOOKING APPROVALS</div>
                <h2>Apartment bookings <span className="heading-count">{bookings.length}</span></h2>
                <p>Review and approve or reject resident booking requests.</p>
              </div>
              <button className="secondary-button" type="button" onClick={loadBookings} disabled={bookingsLoading}>
                {bookingsLoading ? "Refreshing..." : "Refresh"}
              </button>
            </div>

            {bookingsError && (
              <div className="alert error-alert" role="alert">
                <span>{bookingsError}</span><button onClick={loadBookings}>Try again</button>
              </div>
            )}
            {bookingsLoading ? (
              <div className="empty-state"><div className="spinner" />Loading bookings...</div>
            ) : bookings.length ? (
              <div className="table-card booking-table-card">
                <div className="table-scroll">
                  <table className="tenant-table booking-table">
                    <thead><tr><th>RESIDENT</th><th>UNIT</th><th>DATES</th><th>RENT</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
                    <tbody>
                      {bookingPagination.visibleItems.map((booking) => (
                        <tr key={booking.booking_id}>
                          <td>{booking.full_name}</td>
                          <td>{booking.apartment_name} · Unit #{booking.apartment_id}</td>
                          <td>{formatTenantDate(booking.arrival_date)} – {formatTenantDate(booking.departure_date)}</td>
                          <td>{Number(booking.rent_amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td>{booking.status}</td>
                          <td>
                            {booking.status === "pending" ? (
                              <div className="booking-table-actions">
                                <button
                                  className="primary-button"
                                  type="button"
                                  disabled={bookingActionId === String(booking.booking_id)}
                                  onClick={() => reviewBooking(booking.booking_id, "approve")}
                                >
                                  Approve
                                </button>
                                <button
                                  className="secondary-button"
                                  type="button"
                                  disabled={bookingActionId === String(booking.booking_id)}
                                  onClick={() => reviewBooking(booking.booking_id, "reject")}
                                >
                                  Reject
                                </button>
                              </div>
                            ) : "Reviewed"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={bookingPagination.page}
                  totalPages={bookingPagination.totalPages}
                  setPage={bookingPagination.setPage}
                  totalItems={bookings.length}
                />
              </div>
            ) : (
              <div className="empty-state">
                <span className="empty-icon"><DoorOpen size={22} /></span>
                <strong>No apartment bookings</strong>
                <span>Resident booking requests will appear here.</span>
              </div>
            )}
          </section>
          )}

          {activePage === "tenants" && (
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
                      {tenantPagination.visibleItems.map((tenant) => (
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
                            <div className="tenant-table-actions">
                              <button
                                className="secondary-button tenant-view-button"
                                type="button"
                                onClick={() => onNavigate(`/tenant-details/${tenant.tenant_id}`)}
                              >
                                <Eye size={14} /> View details
                              </button>
                              <button
                                className="secondary-button tenant-table-edit-button"
                                type="button"
                                onClick={() => onNavigate(`/tenant-details/${tenant.tenant_id}?edit=1`)}
                              >
                                <Pencil size={14} /> Edit
                              </button>
                              <button
                                className="secondary-button tenant-delete-button"
                                type="button"
                                disabled={deletingTenantId === String(tenant.tenant_id)}
                                onClick={() => deleteTenant(tenant)}
                              >
                                <Trash2 size={14} /> {deletingTenantId === String(tenant.tenant_id) ? "Deleting..." : "Delete"}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={tenantPagination.page}
                  totalPages={tenantPagination.totalPages}
                  setPage={tenantPagination.setPage}
                  totalItems={tenants.length}
                />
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
          )}

          {activePage === "users" && (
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

            <div className="password-reset-requests">
              <div className="section-heading">
                <div>
                  <div className="section-kicker">ACCOUNT ACCESS</div>
                  <h3>Password reset requests <span className="heading-count">{passwordResetRequests.length}</span></h3>
                  <p>Approve a resident's request to let them reset their password in the same browser.</p>
                </div>
                <button
                  className="secondary-button"
                  type="button"
                  onClick={loadPasswordResetRequests}
                  disabled={passwordResetRequestsLoading}
                >
                  {passwordResetRequestsLoading ? "Refreshing..." : "Refresh"}
                </button>
              </div>
              {passwordResetRequestsError && (
                <div className="alert error-alert" role="alert">
                  <span>{passwordResetRequestsError}</span>
                  <button onClick={loadPasswordResetRequests}>Try again</button>
                </div>
              )}
              {passwordResetRequestsLoading ? (
                <div className="empty-state"><div className="spinner" />Loading password reset requests...</div>
              ) : passwordResetRequests.length ? (
                <div className="table-card">
                  <div className="table-scroll">
                    <table className="user-table">
                      <thead>
                        <tr><th>RESIDENT</th><th>EMAIL</th><th>REQUESTED</th><th className="actions-heading">ACTIONS</th></tr>
                      </thead>
                      <tbody>
                        {passwordResetPagination.visibleItems.map((resetRequest) => {
                          const isBusy = passwordResetRequestActionId === String(resetRequest.request_id);
                          return (
                            <tr key={resetRequest.request_id}>
                              <td><div className="user-name-cell"><strong>{resetRequest.full_name}</strong><small>Account #{resetRequest.user_id}</small></div></td>
                              <td>{resetRequest.email}</td>
                              <td>{new Date(resetRequest.created_at).toLocaleString()}</td>
                              <td className="user-actions-cell">
                                <div className="user-table-actions">
                                  <button
                                    className="secondary-button"
                                    type="button"
                                    disabled={Boolean(passwordResetRequestActionId)}
                                    onClick={() => updatePasswordResetRequest(resetRequest, "approved")}
                                  >
                                    <Check size={14} /> {isBusy ? "Working..." : "Approve"}
                                  </button>
                                  <button
                                    className="user-delete-button"
                                    type="button"
                                    disabled={Boolean(passwordResetRequestActionId)}
                                    onClick={() => updatePasswordResetRequest(resetRequest, "rejected")}
                                  >
                                    <X size={14} /> Reject
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination
                    page={passwordResetPagination.page}
                    totalPages={passwordResetPagination.totalPages}
                    setPage={passwordResetPagination.setPage}
                    totalItems={passwordResetRequests.length}
                  />
                </div>
              ) : (
                <div className="empty-state">There are no pending password reset requests.</div>
              )}
            </div>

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
                      {userPagination.visibleItems.map((account) => {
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
                <TablePagination
                  page={userPagination.page}
                  totalPages={userPagination.totalPages}
                  setPage={userPagination.setPage}
                  totalItems={filteredUsers.length}
                />
              </div>
            ) : (
              <div className="empty-state">
                <span className="empty-icon"><Users size={22} /></span>
                <strong>{users.length ? "No users match your search" : "No user accounts found"}</strong>
                <span>{users.length ? "Try another name, email, or ID." : "User accounts will appear here."}</span>
              </div>
            )}
          </section>
          )}

          {activePage === "resident-chats" && (
          <section className="listing-section">
            <ResidentOwnerChat
              user={user}
              residents={users.filter((account) => account.role === "resident")}
            />
          </section>
          )}

          {activePage === "messages" && (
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
                      {contactPagination.visibleItems.map((contactMessage) => {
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
                <TablePagination
                  page={contactPagination.page}
                  totalPages={contactPagination.totalPages}
                  setPage={contactPagination.setPage}
                  totalItems={contactMessages.length}
                />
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
          )}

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
                <label className="form-field"><span>Amount <i>*</i></span><input name="price" type="number" min="0" step="0.01" required value={form.price} onChange={updateField} placeholder="e.g. 500.00" /><small>Amount shown to residents when booking.</small></label>
                <label className="form-field form-field-wide"><span>Apartment photo</span><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleApartmentPhotoChange} /><small>{apartmentPhotoFile ? apartmentPhotoFile.name : "Choose a JPEG, PNG, WebP, or GIF photo up to 5 MB."}</small></label>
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
              {apartmentPhotoError && modalOpen && <div className="alert modal-error" role="alert">{apartmentPhotoError}</div>}
              <div className="modal-actions">
                <button type="button" className="cancel-button" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : <><Check size={17} /> {editingApartment ? "Save changes" : "Add apartment"}</>}</button>
              </div>
            </form>
          </section>
        </div>
      )}
      {expenseModalOpen && (
        <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !expenseSaving) closeExpenseModal(); }}>
          <section className="modal owner-expense-modal" role="dialog" aria-modal="true" aria-labelledby="expense-modal-title">
            <div className="modal-header">
              <div>
                <span className="modal-kicker">{editingExpenseId ? "UPDATE RECORD" : "NEW RECORD"}</span>
                <h2 id="expense-modal-title">{editingExpenseId ? "Edit expense" : "Register expense"}</h2>
                <p>Save the expense details and optionally attach a receipt.</p>
              </div>
              <button className="icon-button close-modal" type="button" onClick={closeExpenseModal} aria-label="Close expense form" disabled={expenseSaving}>
                <X size={19} />
              </button>
            </div>
            <form id="expense-form" onSubmit={saveExpense}>
              <div className="owner-expense-form-fields">
                <label className="form-field">
                  <span>Expense name <i>*</i></span>
                  <input
                    type="text"
                    maxLength="160"
                    required
                    value={expenseForm.description}
                    onChange={(event) => setExpenseForm((current) => ({ ...current, description: event.target.value }))}
                    placeholder="e.g. Plumbing repair"
                  />
                </label>
                <div className="owner-expense-form-row">
                  <label className="form-field">
                    <span>Amount <i>*</i></span>
                    <input
                      type="number"
                      min="0.01"
                      max="9999999999.99"
                      step="0.01"
                      required
                      value={expenseForm.amount}
                      onChange={(event) => setExpenseForm((current) => ({ ...current, amount: event.target.value }))}
                      placeholder="0.00"
                    />
                  </label>
                  <label className="form-field">
                    <span>Date <i>*</i></span>
                    <input
                      type="date"
                      required
                      value={expenseForm.expense_date}
                      onChange={(event) => setExpenseForm((current) => ({ ...current, expense_date: event.target.value }))}
                    />
                  </label>
                </div>
                <label className="form-field">
                  <span>Receipt (optional)</span>
                  <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={handleExpenseReceiptChange} />
                  <small>{expenseReceiptFile ? `Selected: ${expenseReceiptFile.name}` : "PDF, JPEG, PNG, or WebP; up to 10 MB."}</small>
                </label>
              </div>
              {expenseReceiptError && <div className="alert error-alert modal-error" role="alert">{expenseReceiptError}</div>}
              {expenseModalError && <div className="alert error-alert modal-error" role="alert">{expenseModalError}</div>}
              <div className="modal-actions">
                <button type="button" className="cancel-button" onClick={closeExpenseModal} disabled={expenseSaving}>Cancel</button>
                <button type="submit" className="primary-button" disabled={expenseSaving}>
                  {expenseSaving ? "Saving..." : <><Check size={17} /> {editingExpenseId ? "Save changes" : "Register expense"}</>}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {expenseDetails && (
        <div className="modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !expenseReceiptUploading) {
            setExpenseDetails(null);
            setExpenseReceiptFile(null);
          }
        }}>
          <section className="modal owner-expense-details-modal" role="dialog" aria-modal="true" aria-labelledby="expense-details-title">
            <div className="modal-header">
              <div>
                <span className="modal-kicker">EXPENSE DETAILS</span>
                <h2 id="expense-details-title">{expenseDetails.description}</h2>
                <p>Recorded {formatTenantDate(expenseDetails.expense_date)}</p>
              </div>
              <button
                className="icon-button close-modal"
                type="button"
                onClick={() => { setExpenseDetails(null); setExpenseReceiptFile(null); }}
                aria-label="Close expense details"
                disabled={expenseReceiptUploading}
              >
                <X size={19} />
              </button>
            </div>
            <dl className="owner-expense-detail-grid">
              <div><dt>Expense name</dt><dd>{expenseDetails.description}</dd></div>
              <div><dt>Amount</dt><dd>{formatReportAmount(expenseDetails.amount)}</dd></div>
              <div><dt>Date</dt><dd>{formatTenantDate(expenseDetails.expense_date)}</dd></div>
            </dl>
            <div className="owner-expense-receipt-details">
              <div>
                <span className="section-kicker">RECEIPT</span>
                {expenseDetails.receipt_filename ? (
                  <a
                    className="owner-expense-receipt-link"
                    href={`${API_URL}/expenses/${expenseDetails.expense_id}/receipt`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {expenseDetails.receipt_filename} · Download receipt
                  </a>
                ) : <p>No receipt attached.</p>}
              </div>
              <form className="owner-expense-receipt-form" onSubmit={saveExpenseReceipt}>
                <label className="form-field">
                  <span>{expenseDetails.receipt_filename ? "Replace receipt (optional)" : "Attach receipt (optional)"}</span>
                  <input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" onChange={handleExpenseReceiptChange} />
                  <small>{expenseReceiptFile ? `Selected: ${expenseReceiptFile.name}` : "PDF, JPEG, PNG, or WebP; up to 10 MB."}</small>
                </label>
                {expenseReceiptError && <div className="alert error-alert" role="alert">{expenseReceiptError}</div>}
                <button className="secondary-button" type="submit" disabled={!expenseReceiptFile || expenseReceiptUploading}>
                  {expenseReceiptUploading ? "Uploading..." : expenseDetails.receipt_filename ? "Replace receipt" : "Upload receipt"}
                </button>
              </form>
            </div>
            <div className="modal-actions">
              <button className="user-delete-button" type="button" onClick={() => deleteExpense(expenseDetails)} disabled={deletingExpenseId === String(expenseDetails.expense_id) || expenseReceiptUploading}>
                <Trash2 size={15} /> Delete
              </button>
              <button className="secondary-button" type="button" onClick={() => editExpense(expenseDetails)} disabled={expenseReceiptUploading}>
                <Pencil size={15} /> Edit expense
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

export default OwnerDashboard;
