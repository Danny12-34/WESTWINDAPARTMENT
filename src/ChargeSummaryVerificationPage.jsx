import React, { useEffect, useState } from "react";
import { ArrowLeft, CircleCheck, CircleX } from "lucide-react";
import { formatTenantDate } from "./tenantUtils.js";

const API_URL = import.meta.env.VITE_API_URL || "/api";

function formatAmount(value) {
  return Number(value).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function readEmbeddedSnapshot() {
  const encoded = new URLSearchParams(window.location.hash.slice(1)).get("data");
  if (!encoded) return { snapshot: null, error: "This QR code does not contain embedded summary data." };
  try {
    return { snapshot: JSON.parse(encoded), error: "" };
  } catch {
    return { snapshot: null, error: "The summary data embedded in this QR code is invalid." };
  }
}

function snapshotsMatch(verified, embedded) {
  if (!verified || !embedded) return false;
  const verifiedKeys = Object.keys(verified).sort();
  const embeddedKeys = Object.keys(embedded).sort();
  return JSON.stringify(verifiedKeys) === JSON.stringify(embeddedKeys) &&
    verifiedKeys.every((key) => verified[key] === embedded[key]);
}

function ChargeSummaryVerificationPage({ token, onNavigate }) {
  const [document, setDocument] = useState(null);
  const [embedded] = useState(readEmbeddedSnapshot);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function verify() {
      try {
        const response = await fetch(`${API_URL}/charge-summaries/verify/${token}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not verify this charge summary.");
        if (active) setDocument(data);
      } catch (verifyError) {
        if (active) setError(verifyError.message || "Could not connect to the server.");
      } finally {
        if (active) setLoading(false);
      }
    }

    verify();
    return () => {
      active = false;
    };
  }, [token]);

  const isVerified = document && (
    !embedded.snapshot || snapshotsMatch(document.snapshot, embedded.snapshot)
  );

  return (
    <main className="charge-verify-page">
      <header className="charge-verify-header">
        <button type="button" onClick={() => onNavigate("/")}>
          <ArrowLeft size={16} /> WEST WIND APARTMENT
        </button>
      </header>
      <section className="charge-verify-card">
        {loading ? (
          <div className="resident-loading"><span className="spinner" /> Verifying document...</div>
        ) : error ? (
          <>
            <CircleX className="charge-verify-icon is-invalid" size={40} />
            <h1>Could not verify this document</h1>
            <p>{error}</p>
          </>
        ) : (
          <>
            {isVerified
              ? <CircleCheck className="charge-verify-icon is-valid" size={40} />
              : <CircleX className="charge-verify-icon is-invalid" size={40} />}
            <span className="resident-eyebrow">DOCUMENT VERIFICATION</span>
            <h1>{isVerified ? "Verified charge summary" : "Summary data does not match"}</h1>
            <p>
              {isVerified
                ? embedded.snapshot
                  ? "The embedded details match the record stored by WEST WIND APARTMENT."
                  : "This reference matches a charge summary stored by WEST WIND APARTMENT."
                : embedded.error || "The document data could not be matched with the stored record."}
            </p>
            {document && (
              <>
                <div className="charge-verify-reference">
                  Reference <strong>{document.snapshot.document_reference}</strong>
                </div>
                <div className="charge-verify-details">
                  <Info label="Resident" value={document.snapshot.resident_name} />
                  <Info label="Apartment" value={`${document.snapshot.apartment_name} · Unit #${document.snapshot.apartment_id}`} />
                  <Info label="Arrival date" value={formatTenantDate(document.snapshot.arrival_date)} />
                  <Info label="Departure date" value={formatTenantDate(document.snapshot.departure_date)} />
                  <Info label="Monthly rent" value={formatAmount(document.snapshot.rent_amount)} />
                  <Info label="Security deposit" value={formatAmount(document.snapshot.security_deposit)} />
                  <Info label="Total amount" value={formatAmount(document.snapshot.total_amount)} />
                  <Info label="Issued" value={new Date(document.snapshot.issued_at).toLocaleString()} />
                </div>
                <div className="charge-verify-disclaimer">
                  This is a charge summary only; it is not proof of payment.
                </div>
              </>
            )}
          </>
        )}
      </section>
    </main>
  );
}

function Info({ label, value }) {
  return <article><span>{label}</span><strong>{value ?? "—"}</strong></article>;
}

export default ChargeSummaryVerificationPage;
