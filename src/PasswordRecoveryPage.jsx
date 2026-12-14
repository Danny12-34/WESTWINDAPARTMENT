import React, { useState } from "react";
import { ArrowLeft, Building2, KeyRound } from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "/api";

function PasswordRecoveryPage({ onNavigate }) {
  const [email, setEmail] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmedPassword, setConfirmedPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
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
          recovery_code: recoveryCode,
          password,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not reset your password.");
      setNotice(data.message);
    } catch (requestError) {
      setError(requestError.message || "Could not connect to the server.");
    } finally {
      setSubmitting(false);
    }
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
          <span className="brand-mark"><Building2 size={21} /></span>
          <span><strong>WEST WIND APARTMENT</strong></span>
        </a>
        <div className="auth-heading">
          <span className="landing-eyebrow">ACCOUNT RECOVERY</span>
          <h1>Reset your password</h1>
          <p>Ask the property owner for a recovery code, then enter it with your new password.</p>
        </div>

        <div className="auth-owner-note">
          For your security, the owner will verify your identity before issuing a one-time code. Codes expire after 30 minutes.
        </div>

        {notice ? (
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
        ) : (
          <form className="auth-form" onSubmit={submit}>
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
            <label className="form-field">
              <span>Recovery code <i>*</i></span>
              <input
                type="text"
                autoComplete="one-time-code"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck="false"
                maxLength="64"
                pattern="[a-fA-F0-9]{64}"
                required
                value={recoveryCode}
                onChange={(event) => setRecoveryCode(event.target.value.trim())}
              />
              <small>Enter the 64-character code provided by the owner.</small>
            </label>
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
        )}

        {!notice && (
          <p className="auth-switch">
            Remembered your password? <button type="button" onClick={() => onNavigate("/login")}>Log in</button>
          </p>
        )}
      </section>
    </main>
  );
}

export default PasswordRecoveryPage;
