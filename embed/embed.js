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
    iframe.setAttribute('scrolling', 'no');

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
