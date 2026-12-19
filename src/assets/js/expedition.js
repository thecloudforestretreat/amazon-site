/* Expedition interactions use the existing consent-gated analytics client. */
(function () {
  document.querySelectorAll('main details[data-analytics-label]').forEach(function (detail) {
    detail.addEventListener('toggle', function () {
      if (detail.open) window.etaAnalytics?.track('faq_expand', {
        faq_id: detail.dataset.analyticsLabel,
        cta_position: 'expedition_faq'
      });
    });
  });
})();
