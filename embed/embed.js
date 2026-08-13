(function () {
  var currentScript = document.currentScript;

  function init() {
    var widgetId = currentScript.getAttribute('data-widget-id');
    var baseUrl = currentScript.getAttribute('data-base-url');

    if (!widgetId) {
      console.error('[lead-collector] data-widget-id eksik.');
      return;
    }
    if (!baseUrl) {
      console.error('[lead-collector] data-base-url eksik.');
      return;
    }

    var container = document.createElement('div');
    container.id = 'lead-collector-widget-' + widgetId;

    var iframe = document.createElement('iframe');
    iframe.src = baseUrl.replace(/\/$/, '') + '/?widgetId=' + encodeURIComponent(widgetId);
    iframe.style.display = 'block';
    iframe.style.border = 'none';
    iframe.style.width = '100%';
    iframe.style.height = '420px';
    iframe.setAttribute('title', 'Lead Collector form');
    iframe.setAttribute('loading', 'lazy');
    // Deliberately no scrolling="no" here: the iframe's height is meant
    // to always match its content via the resize postMessage below, so
    // scrolling should never normally be needed — but if that handshake
    // lags (slow paint/network, more likely on mobile than in local
    // testing) before the visitor interacts, a taller state (e.g.
    // switching to the appointment step) would render clipped with no
    // way to reach it. Leaving native scrolling enabled makes that a
    // scrollable iframe instead of content that silently disappears.

    container.appendChild(iframe);
    currentScript.parentNode.insertBefore(container, currentScript.nextSibling);

    window.addEventListener('message', function (event) {
      if (!event.data || event.data.source !== 'lead-collector-widget') return;
      if (event.data.widgetId !== widgetId) return;
      if (event.data.type === 'resize' && typeof event.data.height === 'number') {
        iframe.style.height = event.data.height + 'px';
      }
    });
  }

  init();
})();
