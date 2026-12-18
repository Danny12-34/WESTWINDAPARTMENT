import React, { useEffect, useState } from "react";
import {
  Building2,
  CalendarDays,
  DoorOpen,
  FileDown,
  Home,
  LogOut,
  MapPin,
  MessageCircle,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { formatTenantDate, getTenantDuration } from "./tenantUtils.js";
import { ChargeBreakdown, StayProgress } from "./DashboardVisualizations.jsx";
import ResidentOwnerChat from "./ResidentOwnerChat.jsx";
import westWindLogo from "./assets/west-wind-logo.png";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const PUBLIC_APP_URL =
  import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin;

function formatAmount(value) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatFloor(floor) {
  if (floor === 0) return "Ground floor";
  const suffix = floor % 100 >= 11 && floor % 100 <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" }[floor % 10] || "th");
  return `${floor}${suffix} floor`;
}

function ResidentDashboard({ user, onNavigate, onSignOut }) {
  const [tenant, setTenant] = useState(null);
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [documentLoading, setDocumentLoading] = useState(false);
  const [documentError, setDocumentError] = useState("");
  const [activeNav, setActiveNav] = useState("#overview");

  async function loadTenant() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/tenants/me`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your resident information.");
      setTenant(data.tenant);
    } catch (loadError) {
      setError(loadError.message || "Could not connect to the server.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadTenant();
    loadBooking();
  }, []);

  async function loadBooking() {
    try {
      const response = await fetch(`${API_URL}/bookings/me`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load your booking.");
      setBooking(data.booking);
    } catch {
      setBooking(null);
    }
  }

  async function downloadBookingProof() {
    if (!booking || booking.status !== "approved") return;
    setDocumentLoading(true);
    setDocumentError("");
    try {
      const [{ jsPDF }, { default: QRCode }] = await Promise.all([
        import("jspdf"),
        import("qrcode"),
      ]);
      const residentInformationUrl = new URL("/resident-dashboard", PUBLIC_APP_URL);
      const qrImage = await QRCode.toDataURL(residentInformationUrl.toString(), {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 280,
      });
      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      pdf.setFillColor(36, 75, 112);
      pdf.rect(0, 0, pageWidth, 40, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.text("WEST WIND APARTMENT", 18, 19);
      pdf.setFontSize(10);
      pdf.text("APPROVED BOOKING PROOF", 18, 29);
      pdf.setTextColor(42, 55, 68);
      pdf.setFontSize(9);
      pdf.text(`Booking reference: #${booking.booking_id}`, 18, 52);
      pdf.text(`Approved: ${formatTenantDate(booking.reviewed_at)}`, 18, 59);
      const rows = [
        ["Resident", booking.full_name],
        ["Apartment", `${booking.apartment_name} · Unit #${booking.apartment_id}`],
        ["Arrival date", formatTenantDate(booking.arrival_date)],
        ["Departure date", formatTenantDate(booking.departure_date)],
        ["Monthly rent", formatAmount(booking.rent_amount)],
        ["Security deposit", formatAmount(booking.security_deposit)],
        ["Total amount", formatAmount(Number(booking.rent_amount) + Number(booking.security_deposit))],
      ];
      let y = 77;
      rows.forEach(([label, value], index) => {
        if (index === 4) {
          pdf.setDrawColor(220, 228, 235);
          pdf.line(18, y - 6, 192, y - 6);
        }
        pdf.setFont("helvetica", index === rows.length - 1 ? "bold" : "normal");
        pdf.setTextColor(104, 119, 133);
        pdf.text(label, 18, y);
        pdf.setTextColor(42, 55, 68);
        pdf.text(String(value), 192, y, { align: "right" });
        y += 12;
      });
      pdf.setFontSize(8);
      pdf.setTextColor(104, 119, 133);
      pdf.text("Scan the QR code to open the signed-in resident information page.", 18, 188);
      pdf.addImage(qrImage, "PNG", pageWidth - 57, 204, 39, 39);
      pdf.setFontSize(7);
      pdf.text("RESIDENT INFORMATION", pageWidth - 57, 248);
      pdf.save(`booking-proof-${booking.booking_id}.pdf`);
    } catch (downloadError) {
      setDocumentError(downloadError.message || "Could not create your booking proof.");
    } finally {
      setDocumentLoading(false);
    }
  }

  async function downloadChargeSummary() {
    setDocumentLoading(true);
    setDocumentError("");
    try {
      const response = await fetch(`${API_URL}/tenants/me/charge-summary`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not create your charge summary.");

      const [{ jsPDF }, { default: QRCode }] = await Promise.all([
        import("jspdf"),
        import("qrcode"),
      ]);
      const residentInformationUrl = new URL("/resident-dashboard", PUBLIC_APP_URL);
      const qrImage = await QRCode.toDataURL(residentInformationUrl.toString(), {
        errorCorrectionLevel: "M",
        margin: 1,
        width: 280,
      });

      const pdf = new jsPDF();
      const pageWidth = pdf.internal.pageSize.getWidth();
      pdf.setFillColor(36, 75, 112);
      pdf.rect(0, 0, pageWidth, 40, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(18);
      pdf.setFont("helvetica", "bold");
      pdf.text("WEST WIND APARTMENT", 18, 19);
      pdf.setFontSize(10);
      pdf.setFont("helvetica", "normal");
      pdf.text("RESIDENT CHARGE SUMMARY", 18, 29);
      pdf.setTextColor(42, 55, 68);
      pdf.setFontSize(9);
      pdf.text(`Document reference: ${data.snapshot.document_reference}`, 18, 52);
      pdf.text(`Issued: ${new Date(data.snapshot.issued_at).toLocaleString()}`, 18, 59);

      const rows = [
        ["Resident", data.snapshot.resident_name],
        ["Apartment", `${data.snapshot.apartment_name} · Unit #${data.snapshot.apartment_id}`],
        ["Arrival date", formatTenantDate(data.snapshot.arrival_date)],
        ["Departure date", formatTenantDate(data.snapshot.departure_date)],
        ["Monthly rent", formatAmount(data.snapshot.rent_amount)],
        ["Security deposit", formatAmount(data.snapshot.security_deposit)],
        ["Total amount", formatAmount(data.snapshot.total_amount)],
      ];
      let y = 77;
      rows.forEach(([label, value], index) => {
        if (index === 4) {
          pdf.setDrawColor(220, 228, 235);
          pdf.line(18, y - 6, 192, y - 6);
        }
        pdf.setFont("helvetica", index === rows.length - 1 ? "bold" : "normal");
        pdf.setTextColor(104, 119, 133);
        pdf.text(label, 18, y);
        pdf.setTextColor(42, 55, 68);
        pdf.text(String(value), 192, y, { align: "right" });
        y += 12;
      });

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      pdf.setTextColor(104, 119, 133);
      pdf.text("This document summarizes charges currently on file. It is not proof of payment.", 18, 181);
      pdf.text("Scan the QR code to open the signed-in resident information page.", 18, 188);
      pdf.addImage(qrImage, "PNG", pageWidth - 57, 204, 39, 39);
      pdf.setFontSize(7);
      pdf.text("RESIDENT INFORMATION", pageWidth - 57, 248);
      pdf.save(`charge-summary-${data.snapshot.document_reference}.pdf`);
    } catch (downloadError) {
      setDocumentError(downloadError.message || "Could not create your charge summary.");
    } finally {
      setDocumentLoading(false);
    }
  }

  const navItems = [
    { href: "#overview", label: "Overview", icon: Home },
    { href: "#personal-details", label: "Personal details", icon: UserRound },
    { href: "#apartment-details", label: "Apartment", icon: Building2 },
    { href: "#stay-and-amounts", label: "Stay & amounts", icon: Wallet },
    { href: "#account-details", label: "Account", icon: Users },
    { href: "#owner-chat", label: "Chat with owner", icon: MessageCircle },
  ];

  return (
    <div className="resident-dashboard-page">
      <aside className="resident-sidebar">
        <a
          className="resident-brand"
          href="#overview"
          onClick={(event) => {
            event.preventDefault();
            onNavigate("/resident-dashboard");
          }}
        >
          <span className="resident-brand-mark"><img src={westWindLogo} alt="" /></span>
          <span><strong>WEST WIND</strong><small>RESIDENT PORTAL</small></span>
        </a>

        <div className="resident-sidebar-label">MY HOME</div>
        <nav className="resident-side-nav" aria-label="Resident dashboard">
          {navItems.map(({ href, label, icon: Icon }) => (
            <a
              className={activeNav === href ? "active" : ""}
              href={href}
              key={href}
              onClick={() => setActiveNav(href)}
            >
              <Icon size={17} /> {label}
            </a>
          ))}
        </nav>

        <div className="resident-sidebar-bottom">
          <div className="resident-sidebar-profile">
            <span className="resident-avatar">{(user.full_name || user.email).slice(0, 1).toUpperCase()}</span>
            <span><strong>{user.full_name}</strong><small>Resident account</small></span>
          </div>
          <button className="resident-signout" type="button" onClick={onSignOut}>
            <LogOut size={16} /> Sign out
          </button>
        </div>
      </aside>

      <main className="resident-main">
        <header className="resident-topbar">
          <div><span>RESIDENT DASHBOARD</span><strong>{user.full_name}</strong></div>
          <span className="resident-account-email">{user.email}</span>
        </header>

        <div className="resident-content">
          {loading ? (
            <div className="resident-loading"><span className="spinner" /> Loading your information...</div>
          ) : error ? (
            <div className="alert error-alert resident-load-error" role="alert">
              <span>{error}</span>
              <button type="button" onClick={loadTenant}>Try again</button>
            </div>
          ) : !tenant ? (
            <section className="resident-empty-card" id="overview">
              <span className="resident-section-icon"><Building2 size={20} /></span>
              <span className="resident-eyebrow">WELCOME TO YOUR RESIDENT PORTAL</span>
              <h1>Your account is ready</h1>
              <p>Your account is not linked to a resident record yet. Complete your tenant registration to see your apartment and stay information here.</p>
              <button className="primary-button" type="button" onClick={() => onNavigate("/tenant-registration")}>
                <DoorOpen size={16} /> Complete tenant registration
              </button>
            </section>
          ) : (
            <>
              <section className="resident-hero" id="overview">
                <div>
                  <span className="resident-eyebrow">YOUR RESIDENT RECORD · #{tenant.tenant_id}</span>
                  <h1>Welcome, {tenant.full_name}</h1>
                  <p>Your apartment, stay dates, and resident information in one place.</p>
                  <span className="resident-unit-pill"><MapPin size={14} /> {tenant.apartment_name} · Unit #{tenant.apartment_id}</span>
                  <button className="resident-download-button" type="button" onClick={downloadChargeSummary} disabled={documentLoading}>
                    <FileDown size={15} /> {documentLoading ? "Preparing PDF..." : "Download charge summary"}
                  </button>
                  {booking?.status === "approved" && (
                    <button className="resident-download-button" type="button" onClick={downloadBookingProof} disabled={documentLoading}>
                      <FileDown size={15} /> {documentLoading ? "Preparing PDF..." : "Download booking proof"}
                    </button>
                  )}
                </div>
                <Building2 className="resident-hero-mark" size={88} strokeWidth={1} />
              </section>
              {documentError && <div className="alert error-alert resident-document-error" role="alert">{documentError}</div>}

              <section className="resident-summary-grid" aria-label="Resident summary">
                <article><span><Wallet size={16} /></span><small>MONTHLY RENT</small><strong>{formatAmount(tenant.rent_amount)}</strong></article>
                <article><span><Building2 size={16} /></span><small>SECURITY DEPOSIT</small><strong>{formatAmount(tenant.security_deposit)}</strong></article>
                <article><span><Wallet size={16} /></span><small>TOTAL AMOUNT</small><strong>{formatAmount(tenant.total_amount)}</strong></article>
                <article><span><CalendarDays size={16} /></span><small>STAY DURATION</small><strong>{getTenantDuration(tenant.arrival_date, tenant.departure_date)}</strong></article>
              </section>

              <section className="resident-visual-grid" aria-label="Stay and charge visualizations">
                <article className="resident-visual-card">
                  <div className="resident-visual-heading">
                    <div><span className="resident-eyebrow">CHARGES ON FILE</span><h2>Amount breakdown</h2></div>
                    <span className="resident-visual-caption">Not payment status</span>
                  </div>
                  <ChargeBreakdown
                    rent={tenant.rent_amount}
                    deposit={tenant.security_deposit}
                    total={tenant.total_amount}
                  />
                </article>
                <StayProgress
                  arrivalDate={tenant.arrival_date}
                  departureDate={tenant.departure_date}
                />
              </section>

              <section className="resident-info-section" id="personal-details">
                <div className="resident-section-heading">
                  <span className="resident-section-icon"><UserRound size={17} /></span>
                  <div><h2>Personal details</h2><p>Information in your resident record</p></div>
                </div>
                <div className="resident-info-grid">
                  <Info label="Full name" value={tenant.full_name} />
                  <Info label="Account email" value={user.email} />
                  <Info label="Date of birth" value={formatTenantDate(tenant.date_of_birth)} />
                  <Info label="Nationality" value={tenant.nationality} />
                  <Info label="Gender" value={tenant.gender} />
                  <Info label="Adults" value={tenant.number_of_adults} />
                  <Info label="Children" value={tenant.number_of_children} />
                  <Info label="Record created" value={new Date(tenant.created_at).toLocaleDateString()} />
                </div>
              </section>

              <section className="resident-info-section" id="apartment-details">
                <div className="resident-section-heading">
                  <span className="resident-section-icon resident-apartment-icon"><Building2 size={17} /></span>
                  <div><h2>Apartment details</h2><p>Your registered apartment unit</p></div>
                </div>
                <div className="resident-info-grid">
                  <Info label="Apartment" value={tenant.apartment_name} />
                  <Info label="Unit number" value={`#${tenant.apartment_id}`} />
                  <Info label="Rooms" value={tenant.apartment_rooms} />
                  <Info label="Furnishing" value={tenant.apartment_type} />
                  <Info label="Floor" value={formatFloor(tenant.apartment_floor)} />
                </div>
              </section>

              <section className="resident-info-section" id="stay-and-amounts">
                <div className="resident-section-heading">
                  <span className="resident-section-icon resident-stay-icon"><CalendarDays size={17} /></span>
                  <div><h2>Stay & amounts</h2><p>Current dates and amounts saved in your record</p></div>
                </div>
                <div className="resident-info-grid">
                  <Info label="Arrival date" value={formatTenantDate(tenant.arrival_date)} />
                  <Info label="Departure date" value={formatTenantDate(tenant.departure_date)} />
                  <Info label="Stay duration" value={getTenantDuration(tenant.arrival_date, tenant.departure_date)} />
                  <Info label="Monthly rent" value={formatAmount(tenant.rent_amount)} />
                  <Info label="Security deposit" value={formatAmount(tenant.security_deposit)} />
                  <Info label="Total amount" value={formatAmount(tenant.total_amount)} />
                </div>
              </section>

              <section className="resident-info-section" id="account-details">
                <div className="resident-section-heading">
                  <span className="resident-section-icon resident-account-icon"><Users size={17} /></span>
                  <div><h2>Account</h2><p>Your signed-in account information</p></div>
                </div>
                <div className="resident-info-grid">
                  <Info label="Account name" value={user.full_name} />
                  <Info label="Sign-in email" value={user.email} />
                  <Info label="Account type" value="Resident" />
                </div>
              </section>
            </>
          )}
          <ResidentOwnerChat user={user} />
        </div>
      </main>
    </div>
  );
}

function Info({ label, value }) {
  return <article><span>{label}</span><strong>{value ?? "—"}</strong></article>;
}

export default ResidentDashboard;
