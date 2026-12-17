import React, { useEffect, useState } from "react";
import { ArrowLeft, KeyRound } from "lucide-react";
import westWindLogo from "./assets/west-wind-logo.png";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const REQUEST_TOKEN_KEY = "password-reset-request-token";
const REQUEST_EMAIL_KEY = "password-reset-request-email";
const REQUEST_SUBMITTED_AT_KEY = "password-reset-request-submitted-at";
const REQUEST_EXPIRY_MS = 24 * 60 * 60 * 1000;

function PasswordRecoveryPage({ onNavigate }) {
  const [email, setEmail] = useState(() => sessionStorage.getItem(REQUEST_EMAIL_KEY) || "");
  const [requestToken, setRequestToken] = useState(() => sessionStorage.getItem(REQUEST_TOKEN_KEY) || "");
  const [requestStatus, setRequestStatus] = useState(requestToken ? "pending" : "");
  const [requestSubmittedAt, setRequestSubmittedAt] = useState(
    () => Number(sessionStorage.getItem(REQUEST_SUBMITTED_AT_KEY)) || Date.now(),
  );
  const [password, setPassword] = useState("");
  const [confirmedPassword, setConfirmedPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!requestToken || requestStatus === "rejected" || requestStatus === "expired") {
      return undefined;
    }

    let active = true;
    let continuePolling = true;
    let timer;
    async function checkRequest() {
      try {
        if (requestStatus !== "approved" && Date.now() - requestSubmittedAt >= REQUEST_EXPIRY_MS) {
          continuePolling = false;
          if (active) setRequestStatus("expired");
          return;
        }
        const response = await fetch(`${API_URL}/auth/password-reset-requests/status`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ request_token: requestToken }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check your request.");
        if (active) {
          setRequestStatus(data.status);
          setError("");
        }
        if (data.status === "rejected" || data.status === "expired") continuePolling = false;
      } catch (requestError) {
        if (active) setError(requestError.message || "Could not connect to the server.");
      } finally {
        if (active && continuePolling) timer = window.setTimeout(checkRequest, 5000);
      }
    }

    checkRequest();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [requestToken, requestStatus, requestSubmittedAt]);

  async function submitRequest(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const response = await fetch(`${API_URL}/auth/password-reset-requests`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not submit your request.");
      sessionStorage.setItem(REQUEST_TOKEN_KEY, data.request_token);
      sessionStorage.setItem(REQUEST_EMAIL_KEY, email);
      const submittedAt = Date.now();
      sessionStorage.setItem(REQUEST_SUBMITTED_AT_KEY, String(submittedAt));
      setRequestToken(data.request_token);
      setRequestStatus("pending");
      setRequestSubmittedAt(submittedAt);
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.message || "Could not connect to the server.");
    } finally {
      setSubmitting(false);
    }
  }

  async function resetPassword(event) {
    event.preventDefault();
    setError("");

    if (password !== confirmedPassword) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/reset-password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          request_token: requestToken,
          password,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reset your password.");
      sessionStorage.removeItem(REQUEST_TOKEN_KEY);
      sessionStorage.removeItem(REQUEST_EMAIL_KEY);
      sessionStorage.removeItem(REQUEST_SUBMITTED_AT_KEY);
      setRequestToken("");
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.message || "Could not connect to the server.");
    } finally {
      setSubmitting(false);
    }
  }

  function startNewRequest() {
    sessionStorage.removeItem(REQUEST_TOKEN_KEY);
    sessionStorage.removeItem(REQUEST_EMAIL_KEY);
    sessionStorage.removeItem(REQUEST_SUBMITTED_AT_KEY);
    setRequestToken("");
    setRequestSubmittedAt(Date.now());
    setEmail("");
    setRequestStatus("");
    setNotice("");
    setError("");
  }

  return (
    <main className="auth-page">
      <button className="auth-back" type="button" onClick={() => onNavigate("/login")}>
        <ArrowLeft size={16} /> Back to login
      </button>
      <section className="auth-card">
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
        <div className="auth-heading">
          <span className="landing-eyebrow">ACCOUNT RECOVERY</span>
          <h1>Reset your password</h1>
          <p>Request approval from the property owner to reset your password.</p>
        </div>

        <div className="auth-owner-note">
          The owner will review your request in the dashboard. Keep this page open; once approved, you can set a new password here.
        </div>

        {notice && !requestToken ? (
          <>
            <div className="password-recovery-success" role="status">{notice}</div>
            <button
              type="button"
              className="password-recovery-login"
              onClick={() => onNavigate("/login")}
            >
              Return to login
            </button>
          </>
        ) : !requestToken ? (
          <form className="auth-form" onSubmit={submitRequest}>
            <label className="form-field">
              <span>Account email <i>*</i></span>
              <input
                type="email"
                autoComplete="email"
                maxLength="254"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            {error && <div className="alert modal-error" role="alert">{error}</div>}
            <button type="submit" className="primary-button auth-submit" disabled={submitting}>
              <KeyRound size={16} />
              {submitting ? "Submitting..." : "Request password reset"}
            </button>
          </form>
        ) : requestStatus === "approved" ? (
          <form className="auth-form" onSubmit={resetPassword}>
            <div className="password-recovery-success" role="status">
              Your request is approved. Set a new password within 30 minutes.
            </div>
            <label className="form-field">
              <span>New password <i>*</i></span>
              <input
                type="password"
                autoComplete="new-password"
                minLength="8"
                maxLength="128"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <small>Use between 8 and 128 characters.</small>
            </label>
            <label className="form-field">
              <span>Confirm new password <i>*</i></span>
              <input
                type="password"
                autoComplete="new-password"
                minLength="8"
                maxLength="128"
                required
                value={confirmedPassword}
                onChange={(event) => setConfirmedPassword(event.target.value)}
              />
            </label>
            {error && <div className="alert modal-error" role="alert">{error}</div>}
            <button type="submit" className="primary-button auth-submit" disabled={submitting}>
              <KeyRound size={16} />
              {submitting ? "Please wait..." : "Reset password"}
            </button>
          </form>
        ) : requestStatus === "rejected" || requestStatus === "expired" ? (
          <>
            <div className="alert modal-error" role="alert">
              {requestStatus === "rejected"
                ? "The owner did not approve this request."
                : "This request has expired."}
            </div>
            <button type="button" className="password-recovery-login" onClick={startNewRequest}>
              Submit another request
            </button>
          </>
        ) : (
          <>
            <div className="password-recovery-success" role="status">
              {notice || "Your request is waiting for the owner’s approval. This page will update automatically."}
            </div>
            {error && <div className="alert modal-error" role="alert">{error}</div>}
          </>
        )}

        {!requestToken && !notice && (
          <p className="auth-switch">
            Remembered your password? <button type="button" onClick={() => onNavigate("/login")}>Log in</button>
          </p>
        )}
      </section>
    </main>
  );
}

export default PasswordRecoveryPage;
