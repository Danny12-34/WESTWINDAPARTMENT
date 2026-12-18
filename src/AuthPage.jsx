import React, { useState } from "react";
import { ArrowLeft, LogIn, UserPlus } from "lucide-react";
import westWindLogo from "./assets/west-wind-logo.png";

const API_URL = import.meta.env.VITE_API_URL || "/api";

function AuthPage({ mode, onNavigate, onAuthenticated }) {
  const isSignup = mode === "signup";
  const apartmentId = new URLSearchParams(window.location.search).get("apartment_id") || "";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/auth/${isSignup ? "signup" : "login"}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not sign in.");
      onAuthenticated(data.user, apartmentId);
    } catch (requestError) {
      setError(requestError.message || "Could not connect to the server.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <button className="auth-back" onClick={() => onNavigate("/")}>
        <ArrowLeft size={16} /> Back to home
      </button>
      <section className="auth-card">
        <a className="auth-brand" href="/" onClick={(event) => { event.preventDefault(); onNavigate("/"); }}>
          <span className="brand-mark"><img className="brand-logo" src={westWindLogo} alt="" /></span>
          <span><strong>WEST WIND APARTMENT</strong></span>
        </a>
        <div className="auth-heading">
          <span className="landing-eyebrow">{isSignup ? "JOIN WEST WIND APARTMENT" : "ACCOUNT ACCESS"}</span>
          <h1>{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p>{isSignup ? "Create an account to get started." : "Sign in to access your resident or owner account."}</p>
        </div>
        {isSignup && <div className="auth-owner-note">The first account created becomes the property Owner. Later accounts receive resident access and a personal resident dashboard.</div>}
        <form className="auth-form" onSubmit={submit}>
          {isSignup && (
            <label className="form-field">
              <span>Full name <i>*</i></span>
              <input autoComplete="name" maxLength="100" required value={fullName} onChange={(event) => setFullName(event.target.value)} />
            </label>
          )}
          <label className="form-field">
            <span>Email address <i>*</i></span>
            <input type="email" autoComplete="email" maxLength="254" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </label>
          <label className="form-field">
            <span>Password <i>*</i></span>
            <input type="password" autoComplete={isSignup ? "new-password" : "current-password"} minLength="8" maxLength="128" required value={password} onChange={(event) => setPassword(event.target.value)} />
            {isSignup && <small>Use at least 8 characters.</small>}
          </label>
          {!isSignup && (
            <button
              className="auth-forgot"
              type="button"
              onClick={() => onNavigate("/forgot-password")}
            >
              Forgot password?
            </button>
          )}
          {error && <div className="alert modal-error" role="alert">{error}</div>}
          <button type="submit" className="primary-button auth-submit" disabled={submitting}>
            {isSignup ? <UserPlus size={16} /> : <LogIn size={16} />}
            {submitting ? "Please wait..." : isSignup ? "Create account" : "Log in"}
          </button>
        </form>
        <p className="auth-switch">
          {isSignup ? "Already have an account?" : "New to WEST WIND APARTMENT?"}{" "}
          <button onClick={() => onNavigate(
            isSignup
              ? apartmentId ? `/login?apartment_id=${encodeURIComponent(apartmentId)}` : "/login"
              : apartmentId ? `/signup?apartment_id=${encodeURIComponent(apartmentId)}` : "/signup",
          )}>
            {isSignup ? "Log in" : "Create an account"}
          </button>
        </p>
      </section>
    </main>
  );
}

export default AuthPage;
