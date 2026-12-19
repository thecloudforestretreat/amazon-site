(function () {
  "use strict";

  const config = window.ETA_SITE_CONFIG;
  if (!config) return;

  const consentKey = "eta_analytics_consent_v1";
  const attributionKey = "eta_first_touch_v1";
  const privateMode = navigator.globalPrivacyControl === true || navigator.doNotTrack === "1";
  const maxTouchAge = 90 * 24 * 60 * 60 * 1000;
  const productionHosts = new Set(config.analytics.productionHosts || []);
  const isProduction = config.environment === "production" && productionHosts.has(window.location.hostname);
  const isSpanish = (document.documentElement.lang || "en").toLowerCase().startsWith("es");

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
    wait_for_update: 500
  });
  window.gtag("set", "ads_data_redaction", true);

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (_) { return null; }
  }

  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (_) {}
  }

  function context() {
    const data = document.documentElement.dataset;
    return {
      page_id: data.pageId || "unknown",
      pair_id: data.pairId || "unknown",
      language: document.documentElement.lang || "en",
      page_type: data.pageType || "unknown",
      country: data.country || "",
      topic_cluster: data.topicCluster || "",
      funnel_stage: data.funnelStage || "awareness"
    };
  }

  let gtmLoaded = false;
  let destinationConfigured = false;
  function configureDestination() {
    if (destinationConfigured || !config.analytics.ga4Id) return;
    destinationConfigured = true;
    window.gtag("config", config.analytics.ga4Id, { send_page_view: false, allow_google_signals: false });
  }
  function loadGtm() {
    if (!isProduction || privateMode || gtmLoaded) return;
    gtmLoaded = true;
    window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(config.analytics.gtmId);
    document.head.appendChild(script);
  }

  function sendPageView() {
    if (!isProduction || privateMode) return;
    configureDestination();
    window.gtag("event", "page_view", Object.assign(context(), {
      send_to: config.analytics.ga4Id,
      page_title: document.title,
      page_location: window.location.origin + window.location.pathname,
      page_referrer: document.referrer ? new URL(document.referrer).origin : ""
    }));
  }

  function track(name, values) {
    if (!isProduction || privateMode || storageGet(consentKey) !== "granted") return;
    configureDestination();
    const parameters = Object.assign(context(), values || {}, { send_to: config.analytics.ga4Id });
    delete parameters.email;
    delete parameters.phone;
    delete parameters.name;
    delete parameters.message;
    window.gtag("event", name, parameters);
  }

  function setConsent(value) {
    const granted = value === "granted" && !privateMode;
    storageSet(consentKey, granted ? "granted" : "denied");
    window.gtag("consent", "update", { analytics_storage: granted ? "granted" : "denied" });
    if (granted) { captureAttribution(); loadGtm(); sendPageView(); }
    document.getElementById("eta-consent")?.remove();
  }

  function showConsent(force) {
    if (!force && storageGet(consentKey)) return;
    document.getElementById("eta-consent")?.remove();
    const banner = document.createElement("section");
    banner.id = "eta-consent";
    banner.className = "eta-consent";
    banner.setAttribute("role", "dialog");
    banner.setAttribute("aria-label", isSpanish ? "Preferencias de privacidad" : "Privacy choices");
    banner.innerHTML = isSpanish
      ? "<strong>Tu privacidad importa</strong><p>Usamos analítica opcional para mejorar la planificación de viajes. No enviamos el contenido de formularios a Google Analytics. <a href='/es/politica-de-privacidad/'>Política de privacidad</a>.</p><div><button type='button' data-consent='granted'>Permitir analítica</button><button type='button' data-consent='denied'>Rechazar</button></div>"
      : "<strong>Your privacy matters</strong><p>We use optional analytics to improve trip planning. We do not send form contents to Google Analytics. <a href='/privacy-policy/'>Privacy policy</a>.</p><div><button type='button' data-consent='granted'>Allow analytics</button><button type='button' data-consent='denied'>Reject</button></div>";
    banner.addEventListener("click", function (event) {
      const button = event.target.closest("[data-consent]");
      if (button) setConsent(button.dataset.consent);
    });
    document.body.appendChild(banner);
  }

  function firstTouch() {
    if (privateMode || storageGet(consentKey) !== "granted") return null;
    try {
      const value = JSON.parse(storageGet(attributionKey) || "null");
      const age = value && Date.now() - Date.parse(value.captured_at);
      return value && Number.isFinite(age) && age >= 0 && age < maxTouchAge ? value : null;
    } catch (_) { return null; }
  }

  function captureAttribution() {
    if (privateMode || storageGet(consentKey) !== "granted" || firstTouch()) return;
    const query = new URLSearchParams(window.location.search);
    let referrer = "", host = "";
    try {
      const u = new URL(document.referrer);
      if (u.hostname.replace(/^www\./, "") !== location.hostname.replace(/^www\./, "")) {
        host = u.hostname.replace(/^www\./, ""); referrer = u.origin + u.pathname;
      }
    } catch (_) {}
    const organic = /(^|\.)google\./.test(host) ? "google" : /(^|\.)bing\.com$/.test(host) ? "bing" : /(^|\.)duckduckgo\.com$/.test(host) ? "duckduckgo" : "";
    const publicValue = value => String(value || "").includes("@") ? "" : String(value || "").slice(0, 200);
    storageSet(attributionKey, JSON.stringify({
      source: publicValue(query.get("utm_source")) || organic || host || "direct",
      medium: publicValue(query.get("utm_medium")) || (organic ? "organic" : host ? "referral" : "(none)"),
      campaign: publicValue(query.get("utm_campaign")),
      term: publicValue(query.get("utm_term")), content: publicValue(query.get("utm_content")),
      landing_page: window.location.pathname, referrer,
      captured_at: new Date().toISOString()
    }));
  }

  document.addEventListener("click", function (event) {
    const element = event.target.closest("a,button");
    if (!element) return;
    const href = element.getAttribute("href") || "";
    const common = {
      cta_id: element.dataset.ctaId || "",
      cta_position: element.dataset.ctaPosition || "",
      link_text: (element.dataset.analyticsLabel || element.textContent || "").trim().slice(0, 80)
    };
    if (element.dataset.analyticsEvent) {
      // Give an outbound inquiry event time to dispatch before leaving this origin.
      if (element.dataset.ctaId === "shiripuno_inquiry" && isProduction && !privateMode && storageGet(consentKey) === "granted" && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && (!event.button || event.button === 0) && !element.target) {
        event.preventDefault();
        let navigated = false;
        const proceed = function () { if (!navigated) { navigated = true; window.location.assign(element.href); } };
        window.setTimeout(proceed, 650);
        return track(element.dataset.analyticsEvent, Object.assign(common, { transport_type: "beacon", event_timeout: 600, event_callback: proceed }));
      }
      return track(element.dataset.analyticsEvent, common);
    }
    if (/wa\.me/i.test(href)) return track("click_whatsapp", common);
    if (/^mailto:/i.test(href)) return track("click_email", common);
  }, true);

  window.etaAnalytics = {
    track,
    openPrivacyChoices: function () { showConsent(true); },
    firstTouch
  };

  if (!privateMode && storageGet(consentKey) === "granted") {
    captureAttribution();
    loadGtm();
    window.gtag("consent", "update", { analytics_storage: "granted" });
    sendPageView();
  }
  document.addEventListener("DOMContentLoaded", function () { showConsent(false); });
})();
