import React, { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import AuthPage from "./AuthPage.jsx";
import ChargeSummaryVerificationPage from "./ChargeSummaryVerificationPage.jsx";
import LandingPage from "./LandingPage.jsx";
import OwnerDashboard from "./OwnerDashboard.jsx";
import PasswordRecoveryPage from "./PasswordRecoveryPage.jsx";
import ResidentDashboard from "./ResidentDashboard.jsx";
import TenantRegistrationPage from "./TenantRegistrationPage.jsx";
import TenantDetailsPage from "./TenantDetailsPage.jsx";
import SEO from "./SEO.jsx";

const API_URL = import.meta.env.VITE_API_URL || "/api";

function AppContent({ path, setPath }) {  
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");

  function navigate(nextPath) {
    const destination = new URL(nextPath, window.location.origin);
    const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const destinationPath = `${destination.pathname}${destination.search}${destination.hash}`;
    if (currentPath !== destinationPath) {
      window.history.pushState({}, "", destinationPath);
    }
    setPath(destination.pathname);
    if (destination.hash) {
      window.requestAnimationFrame(() => {
        document.getElementById(decodeURIComponent(destination.hash.slice(1)))
          ?.scrollIntoView({ behavior: "smooth" });
      });
    }
  }

  useEffect(() => {
    function handlePopState() {
      setPath(window.location.pathname);
      if (window.location.hash) {
        window.requestAnimationFrame(() => {
          document.getElementById(decodeURIComponent(window.location.hash.slice(1)))
            ?.scrollIntoView({ behavior: "smooth" });
        });
      }
    }
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check your sign-in status.");
        setUser(data.user);
      } catch (error) {
        setSessionError(error.message || "Could not connect to the server.");
      } finally {
        setCheckingSession(false);
      }
    }
    checkSession();
  }, []);

  useEffect(() => {
    const bookingApartmentId = new URLSearchParams(window.location.search).get("apartment_id");
    if (
      !checkingSession &&
      ["/login", "/signup"].includes(path) &&
      !bookingApartmentId
    ) {
      if (user?.role === "owner") navigate("/dashboard");
      if (user?.role === "resident") navigate("/resident-dashboard");
    }
  }, [checkingSession, path, user]);

  useEffect(() => {
    if (!checkingSession && path === "/resident-dashboard" && !user) {
      navigate("/login");
    }
  }, [checkingSession, path, user]);

  function handleAuthenticated(authenticatedUser, authenticatedApartmentId = "") {
    setUser(authenticatedUser);
    setSessionError("");
    const bookingApartmentId =
      authenticatedApartmentId ||
      new URLSearchParams(window.location.search).get("apartment_id");
    navigate(
      bookingApartmentId
        ? `/tenant-registration?apartment_id=${encodeURIComponent(bookingApartmentId)}`
        : authenticatedUser.role === "owner"
          ? "/dashboard"
          : "/resident-dashboard",
    );
  }

  async function handleSignOut() {
    try {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not sign out.");
      setUser(null);
      setSessionError("");
      navigate("/");
    } catch (error) {
      setSessionError(error.message || "Could not sign out.");
    }
  }

  if (checkingSession) {
    return (
      <main className="auth-page auth-loading">
        <div className="spinner" />
        <span>Loading WEST WIND APARTMENT...</span>
      </main>
    );
  }

  const ownerDashboardRoute = /^\/dashboard(?:\/(apartments|bookings|expenses|income|media|messages|profit-loss|resident-chats|tenants|users))?$/.exec(path);
  if (ownerDashboardRoute && user?.role === "owner") {
    return (
      <OwnerDashboard
        page={ownerDashboardRoute[1] || "overview"}
        user={user}
        onNavigate={navigate}
        onSignOut={handleSignOut}
      />
    );
  }

  if (path === "/resident-dashboard" && user?.role === "resident") {
    return <ResidentDashboard user={user} onNavigate={navigate} onSignOut={handleSignOut} />;
  }

  const tenantDetailsMatch = /^\/tenant-details\/([1-9]\d*)$/.exec(path);
  if (tenantDetailsMatch && user?.role === "owner") {
    return (
      <TenantDetailsPage
        tenantId={tenantDetailsMatch[1]}
        startEditing={new URLSearchParams(window.location.search).get("edit") === "1"}
        user={user}
        onNavigate={navigate}
        onSignOut={handleSignOut}
      />
    );
  }

  if (path === "/tenant-registration" && user) {
    return (
      <TenantRegistrationPage
        user={user}
        onNavigate={navigate}
        onSignOut={handleSignOut}
      />
    );
  }

  if (path === "/forgot-password") {
    return <PasswordRecoveryPage onNavigate={navigate} />;
  }

  const chargeSummaryMatch = /^\/verify-charge-summary\/([a-f0-9]{64})$/.exec(path);
  if (chargeSummaryMatch) {
    return (
      <ChargeSummaryVerificationPage
        token={chargeSummaryMatch[1]}
        onNavigate={navigate}
      />
    );
  }

  if (path === "/login" || path === "/signup") {
    return (
      <AuthPage
        mode={path === "/signup" ? "signup" : "login"}
        onNavigate={navigate}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <>
      {sessionError && (
        <div className="alert session-alert" role="alert">
          <span><Building2 size={15} /> {sessionError}</span>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}
      <LandingPage
        page={
          path === "/about"
            ? "about"
            : path === "/contact"
              ? "contact"
              : path === "/booking"
                ? "booking"
                : "home"
        }
        user={user}
        notice={
          path.startsWith("/dashboard") || path.startsWith("/tenant-details/")
            ? "Owner access is required to open the management dashboard."
            : path === "/resident-dashboard"
              ? "Please sign in with a resident account to view this dashboard."
            : ""
        }
        onNavigate={navigate}
        onSignOut={handleSignOut}
      />
    </>
  );
}



function App() {
  const [path, setPath] = useState(
    window.location.pathname
  );

  return (
    <>
      <SEO path={path} />

      <AppContent
        path={path}
        setPath={setPath}
      />
    </>
  );
}

export default App;

// export default AppContent;
