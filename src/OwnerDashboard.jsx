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
  X,
} from "lucide-react";
import ImageManager from "./ImageManager.jsx";
import ResidentOwnerChat from "./ResidentOwnerChat.jsx";
import {
  getApartmentIncomeData,
  getStayProgress,
  OwnerVisualizations,
} from "./DashboardVisualizations.jsx";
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

function formatReportAmount(value) {
  return Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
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
  const [saving, setSaving] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [imageManagerOpen, setImageManagerOpen] = useState(false);
  const [portfolioReportLoading, setPortfolioReportLoading] = useState(false);
  const [portfolioReportError, setPortfolioReportError] = useState("");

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
    loadPasswordResetRequests();
    loadTenants();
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
            <MessageSquare size={18} /> <span>Contact inbox</span><span className="nav-count">{contactMessages.length}</span>
          </a>
          <a className="nav-link" href="#resident-chat" onClick={() => setMobileNavOpen(false)}>
            <MessageCircle size={18} /> <span>Resident chats</span>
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

          {!loading && !error && !tenantsLoading && !tenantsError && apartments.length > 0 && (
            <section className="listing-section owner-analytics-section" aria-label="Tenant and financial visualizations">
              <div className="section-heading">
                <div>
                  <div className="section-kicker">PORTFOLIO OVERVIEW</div>
                  <h2>Unit income &amp; resident insights</h2>
                  <p>Recorded rent by unit and resident stay dates, not payment collections.</p>
                </div>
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
              {portfolioReportError && <div className="alert error-alert" role="alert">{portfolioReportError}</div>}
              <OwnerVisualizations apartments={apartments} tenants={tenants} />
            </section>
          )}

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
                        {passwordResetRequests.map((resetRequest) => {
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

          <section className="listing-section">
            <ResidentOwnerChat
              user={user}
              residents={users.filter((account) => account.role === "resident")}
            />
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
      {imageManagerOpen && (
        <ImageManager
          onClose={() => setImageManagerOpen(false)}
        />
      )}
    </div>
  );
}

export default OwnerDashboard;
