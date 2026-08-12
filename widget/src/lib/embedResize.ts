// Tells the parent page (via /embed/embed.js) how tall the widget's
// content is, so the embedding iframe can grow/shrink instead of
// showing scrollbars or clipped content. No-op when not embedded —
// window.parent is just window, and nothing listens for the message.
//
// Measures/observes document.body rather than document.documentElement:
// <html> always covers at least the viewport, so its scrollHeight floors
// out at the iframe's *current* height instead of tracking real content,
// and a ResizeObserver on it never fires for changes that stay under
// that floor. <body> has no such floor and shrinks/grows with content.
export function reportSize(widgetId: string) {
  window.parent.postMessage(
    {
      source: 'lead-collector-widget',
      widgetId,
      type: 'resize',
      height: document.body.scrollHeight,
    },
    '*',
  )
}
