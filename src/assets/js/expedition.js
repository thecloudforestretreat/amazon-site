/* Expedition interactions use the existing consent-gated analytics client. */
(function () {
  const originKeys = ["site", "source", "medium", "campaign", "term", "content", "landing_page", "referrer", "at"];
  function decorateHandoff(link) {
    const url = new URL(link.href);
    if (url.hostname !== "experienceecuador.com") return;
    originKeys.forEach(key => url.searchParams.delete("ee_origin_" + key));
    const first = window.etaAnalytics?.firstTouch();
    if (first) {
      const safe = value => String(value || "").includes("@") ? "" : String(value || "").slice(0, 200);
      url.searchParams.set("ee_origin_site", "experiencetheamazon.com");
      for (const key of ["source", "medium", "campaign", "term", "content"]) {
        const value = safe(first[key]); if (value) url.searchParams.set("ee_origin_" + key, value);
      }
      // Transfer public paths and campaign context only; never visitor IDs or guest fields.
      try {
        const landing = new URL(first.landing_page || "/", location.origin);
        if (["experiencetheamazon.com", "www.experiencetheamazon.com"].includes(landing.hostname))
          url.searchParams.set("ee_origin_landing_page", landing.origin + landing.pathname);
      } catch (_) {}
      try {
        if (first.referrer) {
          const ref = new URL(first.referrer);
          if (["https:", "http:"].includes(ref.protocol)) url.searchParams.set("ee_origin_referrer", ref.origin);
        }
      } catch (_) {}
      url.searchParams.set("ee_origin_at", first.captured_at);
    }
    link.href = url.href;
  }
  document.addEventListener("click", function (event) {
    const link = event.target.closest?.('a[data-cta-id="shiripuno_inquiry"]');
    if (link) decorateHandoff(link);
  }, true);
  document.querySelectorAll('main details[data-analytics-label]').forEach(function (detail) {
    detail.addEventListener('toggle', function () {
      if (detail.open) window.etaAnalytics?.track('faq_expand', {
        faq_id: detail.dataset.analyticsLabel,
        cta_position: 'expedition_faq'
      });
    });
  });
})();
