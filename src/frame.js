/**
* The page a share link opens: a sticky header (logo, title, revision) above the artifact itself.
*
* Rendered here rather than by the SPA so a share link paints immediately instead of booting a
* React bundle first. That means the handful of values below are the one place in the Worker that
* duplicates design tokens; keep them in sync with web/index.css by hand.
*
* The artifact goes in a sandboxed iframe without allow-same-origin, so it cannot reach this
* page's DOM or cookies. Its src is a signed /preview/<token>/ URL because a sandboxed frame's
* sub-resource requests are cross-site and carry no cookie — the token is what lets a private or
* password-locked artifact load its own CSS and images.
*/
var COLORS = {
	bg: "#0f1115",
	surface: "#161a21",
	border: "#272d38",
	text: "#e7ebf0",
	muted: "#9aa4b2"
};
function escapeHtml(s) {
	return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;");
}
/** The parcels mark, inlined so the header needs no second request. */
var LOGO = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 4 6v6l8 4 8-4V6l-8-4Z"/><path d="M4 6l8 4 8-4"/><path d="M12 10v6"/><path d="M4 14v4l4 2"/><path d="M20 14v4l-4 2"/></svg>`;
/**
* Keeps the share link's #section and the artifact's in step, so a reload or a copied link lands on
* the same heading. The frame is cross-origin (sandboxed), so the two directions differ:
* - in: the link's hash is appended to the frame's src, which any artifact honours natively;
* - out: the artifact has to tell us, with postMessage({ type: "openartifact:hash", hash: "#id" }).
* The message is untrusted. It is accepted only from our own frame, only as a plain fragment, and it
* can do nothing but replace this page's fragment. web/lib/sectionHash.ts is the admin page's copy.
*/
var HASH_SYNC = `(function () {
  var frame = document.querySelector("iframe");
  var base = frame.getAttribute("src");
  var ok = function (h) { return typeof h === "string" && /^#[A-Za-z0-9._~%!$&'()*+,;=:@\\/?-]{1,200}$/.test(h); };
  var push = function () { if (ok(location.hash)) frame.src = base + location.hash; };
  push();
  addEventListener("hashchange", push);
  addEventListener("message", function (e) {
    if (e.source !== frame.contentWindow) return;
    var d = e.data;
    if (!d || d.type !== "openartifact:hash" || !ok(d.hash) || d.hash === location.hash) return;
    history.replaceState(history.state, "", d.hash);
  });
})();`;
function renderFrame(opts) {
	const title = escapeHtml(opts.title || opts.artifactId);
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title}</title>
<style>
  :root { color-scheme: dark; }
  html, body { height: 100%; }
  body {
    margin: 0;
    background: ${COLORS.bg};
    color: ${COLORS.text};
    font: 14px/1.4 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
    display: flex;
    flex-direction: column;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 10px 16px;
    background: ${COLORS.surface};
    border-bottom: 1px solid ${COLORS.border};
  }
  a.brand { display: inline-flex; align-items: center; gap: 8px; color: ${COLORS.text}; text-decoration: none; flex: none; }
  a.brand span { font-weight: 600; letter-spacing: -0.01em; }
  .sep { color: ${COLORS.muted}; flex: none; }
  h1 { font-size: 14px; font-weight: 500; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rev { margin-left: auto; flex: none; color: ${COLORS.muted}; font-variant-numeric: tabular-nums;
         border: 1px solid ${COLORS.border}; border-radius: 999px; padding: 2px 10px; }
  iframe { flex: 1 1 auto; width: 100%; border: 0; background: #fff; }
  @media (max-width: 480px) { a.brand span { display: none; } }
</style>
</head>
<body>
<header>
  <a class="brand" href="/" title="openartifact">${LOGO}<span>openartifact</span></a>
  <span class="sep" aria-hidden="true">/</span>
  <h1>${title}</h1>
  <span class="rev" title="Revision ${opts.revision}">v${opts.revision}</span>
</header>
<iframe src="${opts.previewUrl}" title="${title}" sandbox="allow-scripts allow-forms allow-popups"></iframe>
<script>${HASH_SYNC}</script>
</body>
</html>`;
}

export { renderFrame };
