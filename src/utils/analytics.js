/**
 * ANSTAT Analytics & Conversion Telemetry Utility
 *
 * Architecture:
 * - Single source of truth: Google Tag Manager (GTM-KLWZSR8N) via window.dataLayer
 * - GA4 Measurement ID: G-5VF3DXFB6R (managed inside GTM container as a Google Tag)
 * - Anti-Duplication Safeguard: When GTM is active (window.google_tag_manager), events
 *   are pushed exclusively to window.dataLayer. Direct window.gtag calls are bypassed
 *   to prevent duplicate event ingestion in GA4.
 * - Strict PII Sanitization: Personal data (names, emails, phones, message text) is
 *   strictly stripped before any telemetry payload reaches dataLayer.
 */

// Denylist of keys that must NEVER be passed into analytics payloads
const PII_DENYLIST = new Set([
  "name",
  "fullname",
  "full_name",
  "email",
  "email_address",
  "phone",
  "telephone",
  "mobile",
  "message",
  "notes",
  "query",
  "comments",
  "description",
  "company",
]);

/**
 * Sanitizes event parameters to ensure zero PII is emitted to analytics
 */
const sanitizeParams = (params = {}) => {
  const clean = {};
  for (const [key, val] of Object.entries(params)) {
    if (!PII_DENYLIST.has(key.toLowerCase()) && typeof val !== "function") {
      clean[key] = val;
    }
  }
  return clean;
};

const getCurrentPath = () =>
  typeof window !== "undefined" ? window.location.pathname : "";

/**
 * Core event dispatcher
 */
export const trackEvent = (eventName, rawParams = {}) => {
  try {
    if (typeof window === "undefined") return;

    const params = sanitizeParams(rawParams);
    const payload = {
      event: eventName,
      timestamp: new Date().toISOString(),
      ...params,
    };

    // 1. Primary Dispatch: Push to window.dataLayer for GTM container processing
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(payload);

    // 2. Anti-Duplication Check:
    // If GTM is active (window.google_tag_manager defined), GTM tags own the GA4 dispatch.
    // We only invoke window.gtag directly if GTM is absent and gtag is present.
    const isGtmActive = !!(
      window.google_tag_manager &&
      Object.keys(window.google_tag_manager).length > 0
    );

    if (!isGtmActive && typeof window.gtag === "function") {
      window.gtag("event", eventName, params);
    }

    if (import.meta.env.DEV) {
      console.debug(`[ANSTAT Analytics] Event: ${eventName}`, payload);
    }
  } catch (err) {
    if (import.meta.env.DEV) {
      console.warn("[ANSTAT Analytics] Failed to track event:", err);
    }
  }
};

/**
 * Standardized Conversion & Engagement Event Dispatchers
 */

// Fired once when a visitor begins interacting with an enquiry form
export const trackFormStart = (formSource = "enquiry_form") => {
  trackEvent("contact_form_start", {
    form_source: formSource,
    page_path: getCurrentPath(),
  });
};

// Fired when a validated enquiry submission is attempted
export const trackFormSubmit = ({ division, timeline, budget } = {}) => {
  trackEvent("contact_form_submit", {
    service_division: division || "unspecified",
    timeline: timeline || "unspecified",
    budget_range: budget || "unspecified",
    page_path: getCurrentPath(),
  });
};

// Primary lead conversion event: MUST only fire after genuine confirmed submission success
export const trackGenerateLead = ({
  division,
  method = "server_relay",
  value = 0,
  currency = "INR",
} = {}) => {
  trackEvent("generate_lead", {
    service_division: division || "unspecified",
    submission_method: method,
    value,
    currency,
    page_path: getCurrentPath(),
  });
};

// Primary conversion CTA interactions (Discuss Your Project / Book a Consultation)
export const trackPrimaryCtaClick = (ctaLocation = "unknown", ctaLabel = "Discuss Your Project") => {
  trackEvent("primary_cta_click", {
    cta_location: ctaLocation,
    cta_label: ctaLabel,
    page_path: getCurrentPath(),
  });
};

// Backward-compatible alias for consultation CTA clicks
export const trackConsultationClick = (source = "unknown", label = "Discuss Your Project") => {
  trackPrimaryCtaClick(source, label);
};

// Phone CTA interaction
export const trackPhoneClick = (ctaLocation = "unknown") => {
  trackEvent("click_to_call", {
    cta_location: ctaLocation,
    destination: "+919019731057",
    page_path: getCurrentPath(),
  });
};

// WhatsApp CTA interaction
export const trackWhatsAppClick = (ctaLocation = "unknown") => {
  trackEvent("click_whatsapp", {
    cta_location: ctaLocation,
    destination: "https://wa.me/919019731057",
    page_path: getCurrentPath(),
  });
};

// Email CTA interaction
export const trackEmailClick = (ctaLocation = "unknown") => {
  trackEvent("click_email", {
    cta_location: ctaLocation,
    destination: "connect@anstat.co.in",
    page_path: getCurrentPath(),
  });
};

// Case study view engagement
export const trackCaseStudyView = (slug, clientName, source = "case_study_page") => {
  trackEvent("case_study_view", {
    case_study_slug: slug || "unknown",
    client_name: clientName || "unknown",
    view_source: source,
    page_path: getCurrentPath(),
  });
};

// OREN Marketplace outbound referral tracking
export const trackOrenMarketplaceClick = (ctaLocation = "unknown", destination = "https://oren.anstat.co.in/") => {
  trackEvent("oren_marketplace_click", {
    cta_location: ctaLocation,
    destination,
    page_path: getCurrentPath(),
  });
};

// Service page discovery view
export const trackServicePageView = (serviceSlug, serviceName) => {
  trackEvent("service_page_view", {
    service_slug: serviceSlug || getCurrentPath(),
    service_name: serviceName || "Service Page",
    page_path: getCurrentPath(),
  });
};

// Single Page Application (SPA) virtual page view tracker
export const trackPageView = ({ page_path, page_title, page_location } = {}) => {
  trackEvent("virtual_page_view", {
    page_path: page_path || getCurrentPath(),
    page_title: page_title || (typeof document !== "undefined" ? document.title : ""),
    page_location: page_location || (typeof window !== "undefined" ? window.location.href : ""),
  });
};

// ANSTAT x SCOOPFUL Scoop Racer campaign engagement (strictly zero PII / zero handles)
export const trackScoopRacerEvent = (actionName, extraParams = {}) => {
  trackEvent("scoop_racer_event", {
    game_action: actionName,
    page_path: getCurrentPath(),
    ...extraParams,
  });
};
