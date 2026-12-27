import React, { useEffect, useState } from "react";
import { ArrowRight, Building2, ChevronLeft, ChevronRight, ExternalLink, LogIn, MapPin, Menu, Phone, Send, UserPlus, X } from "lucide-react";
import apartmentExterior from "./assets/OUT3.jpeg";
import apartmentCourtyard from "./assets/OUT2.jpeg";
import apartmentEntrance from "./assets/0UT1.jpeg";
import apartmentLivingRoom from "./assets/INSIDE.jpeg";
import apartmentDiningRoom from "./assets/DINING.jpeg";
import apartmentWardrobe from "./assets/BEDROOM-WARDROBE.jpeg";
import apartmentBathroomToilet from "./assets/BATHROOM-TOILET.jpeg";
import apartmentBathroomSink from "./assets/BATHROOM-SINK.jpeg";
import apartmentBathroomShower from "./assets/BATHROOM-SHOWER.jpeg";
import apartmentBathroomEnsuite from "./assets/BATHROOM-ENSUITE.jpeg";
import apartmentBedroomWindow from "./assets/BEDROOM-WINDOW.jpeg";
import apartmentEntryWalkway from "./assets/APARTMENT-COURTYARD.jpeg";
import apartmentKitchen from "./assets/APARTMENT-KITCHEN.jpeg";
import apartmentNeighborhood from "./assets/NEIGHBORHOOD-VIEW.jpeg";
import westWindLogo from "./assets/west-wind-logo.png";
import { formatTenantDate } from "./tenantUtils.js";

const API_URL = import.meta.env.VITE_API_URL || "/api";
const featuredPhotos = [
  { id: "dining-room", name: "A warm place to gather", description: "Comfortable living spaces at WEST WIND APARTMENT.", src: apartmentDiningRoom },
  { id: "exterior", name: "A welcoming place to call home", description: "A first look at WEST WIND APARTMENT.", src: apartmentExterior },
  { id: "courtyard", name: "Room to settle in", description: "A closer look at the apartment community.", src: apartmentCourtyard },
  { id: "entrance", name: "Come on in", description: "Thoughtful details from the outside in.", src: apartmentEntrance },
  { id: "living-room", name: "Comfort, right at home", description: "A warm, inviting space made for living.", src: apartmentLivingRoom },
  { id: "kitchen", name: "Cook, gather, and unwind", description: "An open-plan kitchen and living area.", src: apartmentKitchen },
  { id: "bedroom-wardrobe", name: "A restful place to recharge", description: "A calm bedroom with generous storage.", src: apartmentWardrobe },
  { id: "bedroom-window", name: "A room filled with daylight", description: "Bright bedroom windows and a neighborhood view.", src: apartmentBedroomWindow },
  { id: "bathroom-ensuite", name: "A bright, well-appointed bathroom", description: "Clean finishes and a spacious layout.", src: apartmentBathroomEnsuite },
  { id: "bathroom-shower", name: "Everyday comfort", description: "A private bathroom with shower and toilet.", src: apartmentBathroomShower },
  { id: "bathroom-sink", name: "Thoughtful bathroom details", description: "A clean, practical washroom space.", src: apartmentBathroomSink },
  { id: "bathroom-toilet", name: "A fresh and private bathroom", description: "Bright tile and modern bathroom fixtures.", src: apartmentBathroomToilet },
  { id: "entry-walkway", name: "A welcoming entrance", description: "A quiet walkway into the apartment community.", src: apartmentEntryWalkway },
  { id: "neighborhood", name: "A view of the neighborhood", description: "Discover the surroundings near WEST WIND APARTMENT.", src: apartmentNeighborhood },
];

function formatFloor(floor) {
  if (floor === 0) return "Ground floor";
  const suffix = floor % 100 >= 11 && floor % 100 <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" }[floor % 10] || "th");
  return `${floor}${suffix} floor`;
}
const imageGroups = [
  { id: "slides", title: "A place to feel at home", description: "Explore our property." },
  { id: "content", title: "Thoughtfully made for living", description: "Discover what makes WEST WIND APARTMENT special." },
];

function LandingPage({ page, user, notice, onNavigate, onSignOut }) {
  const [images, setImages] = useState({ slides: [], content: [] });
  const [videos, setVideos] = useState({ slides: [], content: [] });
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [error, setError] = useState("");
  const [contactForm, setContactForm] = useState({ name: "", message: "" });
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFormError, setContactFormError] = useState("");
  const [contactFormSuccess, setContactFormSuccess] = useState("");
  const [bookingApartments, setBookingApartments] = useState([]);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState("");
  const [residentBooking, setResidentBooking] = useState(null);

  const accountPath =
    user?.role === "owner"
      ? "/dashboard"
      : user?.role === "resident"
        ? "/resident-dashboard"
        : "/signup";
  const accountActionLabel =
    user?.role === "owner"
      ? "Open dashboard"
      : user?.role === "resident"
        ? "Resident dashboard"
        : "Become a resident";

  useEffect(() => {
    if (page !== "booking") return undefined;
    const controller = new AbortController();
    async function loadBookingOptions() {
      setBookingLoading(true);
      setBookingError("");
      try {
        const response = await fetch(`${API_URL}/booking-apartments`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load apartment units.");
        setBookingApartments(data);
        if (user?.role === "resident") {
          const bookingResponse = await fetch(`${API_URL}/bookings/me`, {
            credentials: "include",
            signal: controller.signal,
          });
          const bookingData = await bookingResponse.json();
          if (!bookingResponse.ok) throw new Error(bookingData.error || "Could not load your booking.");
          setResidentBooking(bookingData.booking);
        }
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          setBookingError(loadError.message || "Could not load apartment units.");
        }
      } finally {
        if (!controller.signal.aborted) setBookingLoading(false);
      }
    }
    loadBookingOptions();
    return () => controller.abort();
  }, [page, user]);

  useEffect(() => {
    if (page !== "home") return undefined;
    const controller = new AbortController();
    const loadErrors = [];
    async function loadCategory(resource, id) {
      try {
        const response = await fetch(`${API_URL}/${resource}/${id}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || `Could not load property ${resource}.`);
        return data;
      } catch (loadError) {
        if (loadError.name !== "AbortError") {
          console.error(`Could not load ${id} ${resource}:`, loadError);
          loadErrors.push(`${id} ${resource}`);
        }
        return [];
      }
    }

    Promise.all([
      Promise.all(imageGroups.map(async ({ id }) => [id, await loadCategory("images", id)])),
      Promise.all(["slides", "content"].map(async (id) => [id, await loadCategory("videos", id)])),
    ])
      .then(([imageGroupsResult, videoGroupsResult]) => {
        if (controller.signal.aborted) return;
        setImages(Object.fromEntries(imageGroupsResult));
        setVideos(Object.fromEntries(videoGroupsResult));
        setError(loadErrors.length ? `Could not load some property media: ${loadErrors.join(", ")}.` : "");
      })
      .catch((loadError) => {
        if (loadError.name !== "AbortError") {
          setError(loadError.message || "Could not load property media.");
        }
      });
    return () => controller.abort();
  }, [page]);

  function bookApartment(apartment) {
    if (user?.role === "resident") {
      onNavigate(`/tenant-registration?apartment_id=${apartment.apartment_id}`);
      return;
    }
    if (user?.role === "owner") {
      onNavigate(`/tenant-registration?apartment_id=${apartment.apartment_id}`);
      return;
    }
    onNavigate(`/signup?apartment_id=${apartment.apartment_id}`);
  }

  const uploadedHeroItems = [
    ...images.slides.map((image) => ({
      id: image.photo_id,
      name: image.photo_name,
      description: image.description,
      src: `${API_URL}/images/slides/${image.photo_id}/file`,
      type: "image",
    })),
    ...videos.slides.map((video) => ({
      id: video.video_id,
      name: video.video_name,
      description: video.description,
      type: "video",
    })),
  ];
  const heroItems = [
    ...featuredPhotos.map((photo) => ({ ...photo, type: "image" })),
    ...uploadedHeroItems,
  ];
  const galleryPhotos = [
    ...featuredPhotos,
    ...images.content.map((image) => ({
      id: image.photo_id,
      name: image.photo_name,
      description: image.description,
      src: `${API_URL}/images/content/${image.photo_id}/file`,
    })),
  ];
  const hasHeroVideos = videos.slides.length > 0;

  useEffect(() => {
    if (page !== "home" || heroItems.length < 2 || hasHeroVideos) return undefined;
    const intervalId = window.setInterval(() => {
      setActiveSlideIndex((currentIndex) => (currentIndex + 1) % heroItems.length);
    }, 3000);
    return () => window.clearInterval(intervalId);
  }, [page, heroItems.length, hasHeroVideos]);

  const activeSlide = heroItems[activeSlideIndex];

  function showPreviousSlide() {
    if (!heroItems.length) return;
    setActiveSlideIndex((currentIndex) =>
      (currentIndex - 1 + heroItems.length) % heroItems.length,
    );
  }

  function showNextSlide() {
    if (!heroItems.length) return;
    setActiveSlideIndex((currentIndex) => (currentIndex + 1) % heroItems.length);
  }

  function navigateFromMenu(path) {
    setIsMenuOpen(false);
    onNavigate(path);
  }

  function signOutFromMenu() {
    setIsMenuOpen(false);
    onSignOut();
  }

  async function submitContactMessage(event) {
    event.preventDefault();
    setContactSubmitting(true);
    setContactFormError("");
    setContactFormSuccess("");
    try {
      const response = await fetch(`${API_URL}/contact-messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactForm.name.trim(),
          message: contactForm.message.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not send your message.");
      setContactForm({ name: "", message: "" });
      setContactFormSuccess("Thank you. Your message has been received.");
    } catch (submitError) {
      setContactFormError(submitError.message || "Could not connect to the server.");
    } finally {
      setContactSubmitting(false);
    }
  }

  return (
    <div className="landing-page">
      <header className="site-header">
        <a className="site-brand" href="/" onClick={(event) => { event.preventDefault(); navigateFromMenu("/"); }}>
          <span className="site-brand-mark">
            <img src={westWindLogo} alt="" />
          </span>
          <span className="site-brand-copy"><strong>WEST WIND APARTMENT</strong></span>
        </a>
        <button
          className="site-nav-toggle"
          type="button"
          aria-label={isMenuOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={isMenuOpen}
          aria-controls="main-navigation"
          onClick={() => setIsMenuOpen((isOpen) => !isOpen)}
        >
          {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav
          className={`site-nav${isMenuOpen ? " site-nav-open" : ""}`}
          id="main-navigation"
          aria-label="Main navigation"
        >
          <a
            className={page === "home" ? "site-nav-active" : ""}
            href="/"
            onClick={(event) => { event.preventDefault(); navigateFromMenu("/"); }}
          >Home</a>
          {page === "home" && (
            <>
              <a href="#property" onClick={() => setIsMenuOpen(false)}>The property</a>
              <a href="#gallery" onClick={() => setIsMenuOpen(false)}>Photos</a>
              <a href="#videos" onClick={() => setIsMenuOpen(false)}>Videos</a>
            </>
          )}
          <a
            className={page === "about" ? "site-nav-active" : ""}
            href="/about"
            onClick={(event) => { event.preventDefault(); navigateFromMenu("/about"); }}
          >About</a>
          <a
            className={page === "booking" ? "site-nav-active" : ""}
            href="/booking"
            onClick={(event) => { event.preventDefault(); navigateFromMenu("/booking"); }}
          >Booking</a>
          <a
            className={page === "contact" ? "site-nav-active" : ""}
            href="/contact"
            onClick={(event) => { event.preventDefault(); navigateFromMenu("/contact"); }}
          >Contact</a>
          {user ? (
            <>
              {user.role === "owner" && (
                <button className="site-nav-primary" onClick={() => navigateFromMenu("/dashboard")}>Dashboard <ArrowRight size={15} /></button>
              )}
              {user.role === "resident" && (
                <button className="site-nav-primary" onClick={() => navigateFromMenu("/resident-dashboard")}>Resident dashboard <ArrowRight size={15} /></button>
              )}
              <button className="site-nav-link site-nav-account" onClick={signOutFromMenu}>Sign out</button>
            </>
          ) : (
            <>
              <button className="site-nav-link" onClick={() => navigateFromMenu("/login")}><LogIn size={15} /> Log in</button>
              <button className="site-nav-primary" onClick={() => navigateFromMenu("/signup")}><UserPlus size={15} /> Join us</button>
            </>
          )}
        </nav>
      </header>

      <main className={page === "home" ? undefined : "landing-info-main"}>
        {page === "booking" ? (
          <section className="info-page booking-page">
            <div className="info-page-hero">
              <span className="landing-section-eyebrow">Apartment booking</span>
              <h1>Choose your <em>apartment.</em></h1>
              <p>Review the available units and submit your booking for owner approval.</p>
            </div>
            {bookingLoading ? (
              <div className="empty-state"><div className="spinner" />Loading apartment units...</div>
            ) : bookingError ? (
              <div className="alert error-alert" role="alert">{bookingError}</div>
            ) : (
              <div className="booking-card-grid">
                {bookingApartments.map((apartment) => {
                  const hasBooking = Boolean(residentBooking?.apartment_id === apartment.apartment_id);
                  const disabled = hasBooking;
                  return (
                    <article className="booking-unit-card" key={apartment.apartment_id}>
                      <div className="booking-unit-image">
                        {apartment.has_photo ? (
                          <img
                            src={`${API_URL}/apartments/${apartment.apartment_id}/photo`}
                            alt={`${apartment.apartment_name} apartment`}
                          />
                        ) : (
                          <Building2 size={44} strokeWidth={1.4} />
                        )}
                        <span className={`booking-unit-status ${apartment.unit_status === "Available" ? "available" : "occupied"}`}>
                          {apartment.unit_status}
                        </span>
                      </div>
                      <div className="booking-unit-content">
                        <span>Unit #{apartment.apartment_id}</span>
                        <h2>{apartment.apartment_name}</h2>
                        <p>{apartment.apartment_rooms} rooms · {apartment.type} · {formatFloor(apartment.floor)}</p>
                        <div className="booking-unit-occupied-ranges">
                          <small>{apartment.unit_status === "Occupied" ? "Occupied from" : "Occupied date ranges"}</small>
                          {apartment.occupied_ranges?.length ? (
                            <ul>
                              {apartment.occupied_ranges.map((range) => (
                                <li key={`${range.arrival_date}-${range.departure_date}`}>
                                  {formatTenantDate(range.arrival_date)} – {formatTenantDate(range.departure_date)}
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span>{apartment.unit_status === "Occupied" ? "Occupied range unavailable" : "No occupied dates"}</span>
                          )}
                        </div>
                        <strong><small>Amount</small>{Number(apartment.price).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                        <button
                          className="landing-cta"
                          type="button"
                          disabled={disabled}
                          onClick={() => bookApartment(apartment)}
                        >
                          {hasBooking ? "Booking submitted" : "Book this unit"}
                          <ArrowRight size={15} />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        ) : page === "about" ? (
          <section className="info-page about-page">
            <div className="info-page-hero">
              <span className="landing-section-eyebrow">About WEST WIND APARTMENT</span>
              <h1>A welcoming place to feel <em>at home.</em></h1>
              <p>WEST WIND APARTMENT is a residential community in Kibagabaga, Kigali, created around comfortable spaces and a welcoming everyday experience.</p>
            </div>
            <figure className="info-page-feature-image">
              <img src={apartmentDiningRoom} alt="Bright dining and living space at WEST WIND APARTMENT" />
            </figure>
            <div className="about-story">
              <div>
                <span className="landing-section-eyebrow">Our approach</span>
                <h2>Thoughtful living, with care in the details.</h2>
              </div>
              <p>We believe a home should feel comfortable, cared for, and easy to settle into. WEST WIND APARTMENT brings together thoughtfully arranged apartments, attentive management, and a community atmosphere that feels welcoming from the start.</p>
            </div>
            <div className="about-pillars">
              <article><span>01</span><h3>Comfort</h3><p>Spaces designed to support the routines and moments of everyday life.</p></article>
              <article><span>02</span><h3>Care</h3><p>A considerate residential experience for people who call WEST WIND APARTMENT home.</p></article>
              <article><span>03</span><h3>Community</h3><p>A welcoming place to settle in and make your own.</p></article>
            </div>
            <a className="landing-cta about-contact-link" href="/contact" onClick={(event) => { event.preventDefault(); navigateFromMenu("/contact"); }}>
              Get in touch <ArrowRight size={16} />
            </a>
          </section>
        ) : page === "contact" ? (
          <section className="info-page contact-page">
            <div className="info-page-hero">
              <span className="landing-section-eyebrow">Contact WEST WIND APARTMENT</span>
              <h1>Let’s start a <em>conversation.</em></h1>
              <p>Have a question about WEST WIND APARTMENT? Call us or find our location in Kibagabaga, Kigali.</p>
            </div>
            <figure className="info-page-feature-image contact-feature-image">
              <img src={apartmentDiningRoom} alt="Interior at WEST WIND APARTMENT" />
            </figure>
            <div className="contact-layout">
              <div className="contact-details">
                <a className="contact-card" href="tel:+250788679290">
                  <span className="contact-card-icon"><Phone size={20} /></span>
                  <span><small>Call us</small><strong>0788679290</strong><em>Tap to call WEST WIND APARTMENT</em></span>
                  <ArrowRight size={17} />
                </a>
                <a
                  className="contact-card"
                  href="https://www.google.com/maps/search/?api=1&query=Kibagabaga%2C%20Kigali%2C%20Rwanda"
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="contact-card-icon"><MapPin size={20} /></span>
                  <span><small>Visit us</small><strong>Kibagabaga, Kigali</strong><em>Open this location in Google Maps</em></span>
                  <ExternalLink size={17} />
                </a>
                <p className="contact-note">For directions, please confirm the exact address with us by phone.</p>
              </div>
              <div className="contact-map">
                <iframe
                  title="Map of Kibagabaga, Kigali"
                  src="https://maps.google.com/maps?q=Kibagabaga%2C%20Kigali%2C%20Rwanda&output=embed"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            </div>
            <form className="contact-message-form" onSubmit={submitContactMessage}>
              <div className="contact-form-heading">
                <span className="landing-section-eyebrow">Send us a message</span>
                <h2>How can we help?</h2>
                <p>Leave your name and message. The property owner can review it in the dashboard.</p>
              </div>
              <label className="contact-form-field">
                <span>Your name</span>
                <input
                  type="text"
                  name="name"
                  autoComplete="name"
                  maxLength={100}
                  required
                  value={contactForm.name}
                  onChange={(event) => setContactForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Enter your name"
                />
              </label>
              <label className="contact-form-field">
                <span>Your message</span>
                <textarea
                  name="message"
                  rows={5}
                  maxLength={5000}
                  required
                  value={contactForm.message}
                  onChange={(event) => setContactForm((current) => ({ ...current, message: event.target.value }))}
                  placeholder="Write your message here"
                />
              </label>
              {contactFormError && <p className="contact-form-feedback contact-form-error" role="alert">{contactFormError}</p>}
              {contactFormSuccess && <p className="contact-form-feedback contact-form-success" role="status">{contactFormSuccess}</p>}
              <div className="contact-form-footer">
                <p>Replies are saved in the owner dashboard and are not emailed.</p>
                <button className="landing-cta" type="submit" disabled={contactSubmitting}>
                  {contactSubmitting ? "Sending..." : "Send message"} <Send size={15} />
                </button>
              </div>
            </form>
          </section>
        ) : (
          <>
        <section
          className="landing-hero"
          id="welcome"
          aria-label="Welcome to WEST WIND APARTMENT"
        >
          <div className="landing-hero-copy">
            <span className="landing-eyebrow"><span /> Welcome to WEST WIND APARTMENT</span>
            <h1>Furnished Apartments in <em>Kibagabaga, Kigali.</em></h1>
            <p>West Wind Apartment offers modern, comfortable furnished apartments in Kibagabaga with welcoming spaces and attentive living for every day.</p>
            {user?.role === "resident" ? (
              <p className="landing-notice">Signed in as {user.full_name}. Open your resident dashboard to view your account information.</p>
            ) : notice ? <p className="landing-notice">{notice}</p> : null}
            <div className="landing-hero-actions">
              <button className="landing-cta" onClick={() => onNavigate(accountPath)}>
                {accountActionLabel} <ArrowRight size={16} />
              </button>
              <a className="landing-gallery-link" href="#gallery">Explore the property <ArrowRight size={15} /></a>
            </div>
            <div className="landing-location"><MapPin size={14} /><span>WEST WIND APARTMENT</span></div>
          </div>

          <div className="landing-hero-visual" role="group" aria-roledescription="carousel" aria-label="Property media carousel">
            {heroItems.length ? (
              <>
                {heroItems.map((item, index) => (
                  <div
                    className={`landing-slide${index === activeSlideIndex ? " is-active" : ""}`}
                    key={`${item.type}-${item.id}`}
                    aria-hidden={index !== activeSlideIndex}
                  >
                    {item.type === "video" ? (
                      <video
                        className="landing-slide-photo"
                        src={`${API_URL}/videos/slides/${item.id}/file`}
                        aria-label={item.description || item.name}
                        controls
                        muted
                        playsInline
                        preload="metadata"
                      />
                    ) : (
                      <>
                        <img className="landing-slide-backdrop" src={item.src} alt="" aria-hidden="true" />
                        <img
                          className="landing-slide-photo"
                          src={item.src}
                          alt={item.description || item.name}
                        />
                      </>
                    )}
                  </div>
                ))}
                {activeSlide && (
                  <div className="landing-image-caption">
                    <span>{activeSlide.type === "video" ? "Featured video" : "Featured space"}</span>
                    <strong>{activeSlide.description || activeSlide.name}</strong>
                  </div>
                )}
                {heroItems.length > 1 && (
                  <div className="landing-slide-controls" aria-label="Choose a property photo">
                    <button type="button" aria-label="Previous property photo" onClick={showPreviousSlide}><ChevronLeft size={17} /></button>
                    <span>{String(activeSlideIndex + 1).padStart(2, "0")} / {String(heroItems.length).padStart(2, "0")}</span>
                    <button type="button" aria-label="Next property photo" onClick={showNextSlide}><ChevronRight size={17} /></button>
                  </div>
                )}
              </>
            ) : (
              <div className="landing-image-placeholder">
                <Building2 size={54} />
                <span>Welcome to WEST WIND APARTMENT</span>
              </div>
            )}
          </div>
        </section>

        {error && <div className="alert landing-alert" role="alert">{error}</div>}

        <section className="landing-property" id="property">
          <div className="landing-property-heading">
            <div>
              <span className="landing-section-eyebrow">A considered way to live</span>
              <h2>Comfort, community,<br />and care in every detail.</h2>
            </div>
            <p>WEST WIND APARTMENT brings warm interiors and a dependable residential experience together in one welcoming place.</p>
          </div>
          <div className="landing-feature-grid">
            <article><span>01</span><h3>Comfortable spaces</h3><p>Thoughtfully arranged homes designed for everyday living.</p></article>
            <article><span>02</span><h3>Attentive management</h3><p>A clear, responsive experience for residents and guests.</p></article>
            <article><span>03</span><h3>A place to belong</h3><p>A calm community atmosphere that feels welcoming from the start.</p></article>
          </div>
        </section>

        <section className="landing-gallery" id="gallery">
          <div className="landing-section-heading">
            <div>
              <span className="landing-section-eyebrow">Inside WEST WIND APARTMENT</span>
              <h2>Property photos.</h2>
            </div>
            <p>Browse photos of the apartments and shared spaces.</p>
          </div>
          {imageGroups.filter((group) => group.id === "content").map((group) => (
            <div className="landing-image-group" key={group.id}>
              <div className="landing-group-title">
                <h3>{group.title}</h3>
                <span>{String(galleryPhotos.length).padStart(2, "0")} {galleryPhotos.length === 1 ? "photo" : "photos"}</span>
              </div>
              {galleryPhotos.length ? (
                <div className="landing-image-grid">
                  {galleryPhotos.map((image) => (
                    <figure key={image.id}>
                      <img
                        src={image.src}
                        alt={image.description || image.name}
                        loading="lazy"
                      />
                      <figcaption>
                        <strong>{image.name}</strong>
                        {image.description && <span>{image.description}</span>}
                      </figcaption>
                    </figure>
                  ))}
                </div>
              ) : (
                <div className="landing-empty">Photos for this section will appear here.</div>
              )}
            </div>
          ))}
        </section>

        <section className="landing-gallery landing-video-gallery" id="videos">
          <div className="landing-section-heading">
            <div>
              <span className="landing-section-eyebrow">Take a closer look</span>
              <h2>{videos.content.length ? "Property videos." : "More to discover at WEST WIND APARTMENT."}</h2>
            </div>
            <p>{videos.content.length
              ? "Watch videos featuring WEST WIND APARTMENT and its living spaces."
              : "Explore the apartment photos and imagine your next chapter in a welcoming community."}</p>
          </div>
          <div className="landing-image-group">
            <div className="landing-group-title">
              <h3>{videos.content.length ? "Thoughtfully made for living" : "A place to feel at home"}</h3>
              <span>{videos.content.length
                ? `${String(videos.content.length).padStart(2, "0")} ${videos.content.length === 1 ? "video" : "videos"}`
                : "WEST WIND APARTMENT"}</span>
            </div>
            {videos.content.length ? (
              <div className="landing-image-grid">
                {videos.content.map((video) => (
                  <figure key={video.video_id}>
                    <video
                      src={`${API_URL}/videos/content/${video.video_id}/file`}
                      aria-label={video.description || video.video_name}
                      controls
                      muted
                      playsInline
                      preload="metadata"
                    />
                    <figcaption>
                      <strong>{video.video_name}</strong>
                      {video.description && <span>{video.description}</span>}
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className="landing-video-invite">
                <span className="landing-video-invite-mark"><Building2 size={26} /></span>
                <div className="landing-video-invite-copy">
                  <span>YOUR NEXT CHAPTER</span>
                  <h4>Picture a place that feels like yours.</h4>
                  <p>Take a look through our apartment photos, explore the spaces, and discover WEST WIND APARTMENT.</p>
                </div>
                <div className="landing-video-invite-actions">
                  <a href="#gallery">Browse apartment photos <ArrowRight size={15} /></a>
                  <button onClick={() => onNavigate(accountPath)}>
                    {accountActionLabel} <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
          </>
        )}
      </main>

      <footer className="landing-footer">
        <div className="landing-footer-cta">
          <div>
            <span className="landing-footer-kicker">A place to call your own</span>
            <h2>Make room for <em>what matters.</em></h2>
            <p>Discover thoughtful spaces and a warmer way to feel at home.</p>
          </div>
          <button
            className="landing-footer-action"
            onClick={() => onNavigate(accountPath)}
          >
            {accountActionLabel}
            <ArrowRight size={16} />
          </button>
        </div>

        <div className="landing-footer-main">
          <a className="landing-footer-brand" href="/" onClick={(event) => { event.preventDefault(); navigateFromMenu("/"); }} aria-label="WEST WIND APARTMENT, back to home">
            <Building2 size={22} />
            <span><strong>WEST WIND APARTMENT</strong></span>
          </a>
          <p>Comfortable spaces, attentive care, and a community made for everyday living.</p>
          <nav className="landing-footer-nav" aria-label="Footer navigation">
            <a href="/" onClick={(event) => { event.preventDefault(); navigateFromMenu("/"); }}>Home</a>
            <a href="/about" onClick={(event) => { event.preventDefault(); navigateFromMenu("/about"); }}>About</a>
            <a href="/contact" onClick={(event) => { event.preventDefault(); navigateFromMenu("/contact"); }}>Contact</a>
            {page === "home" && (
              <>
                <a href="#property">The property</a>
                <a href="#gallery">Photos</a>
                <a href="#videos">Videos</a>
              </>
            )}
          </nav>
        </div>

        <div className="landing-footer-bottom">
          <span>© {new Date().getFullYear()} WEST WIND APARTMENT. All rights reserved.</span>
          {page === "home" ? (
            <a href="#welcome">Back to top <span aria-hidden="true">↑</span></a>
          ) : (
            <a href="#" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Back to top <span aria-hidden="true">↑</span></a>
          )}
          <span>Made for a better place to call home <b>♥</b></span>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
