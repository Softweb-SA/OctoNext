// Runs before first paint. Same theme rule as frontend/src/app/core/services/theme.service.ts.
(function () {
  var theme = null;
  try { theme = localStorage.getItem('octonext.theme'); } catch (e) { /* storage blocked */ }
  if (theme !== 'light' && theme !== 'dark') {
    theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  document.documentElement.dataset.theme = theme;

  function failed() {
    // A later error must not take away a working UI in the middle of a print.
    if (document.querySelector('app-root[ng-version]')) return;
    var params = new URLSearchParams(location.search);
    if (!params.has('octonext')) {
      // Opened as the start page, so nobody asked for OctoNext in particular: go on with the classic interface.
      location.replace(location.pathname + '?octonext=0');
      return;
    }
    var fallback = document.getElementById('octonext-fallback');
    if (fallback) fallback.hidden = false;
  }
  // Capture: files that fail to load do not bubble. Only scripts and styles matter, not an icon.
  window.addEventListener('error', function (e) {
    var tag = e.target && e.target.tagName;
    if (!tag || tag === 'SCRIPT' || (tag === 'LINK' && e.target.rel === 'stylesheet')) failed();
  }, true);
  window.addEventListener('unhandledrejection', failed);
  window.addEventListener('octonext-bootstrap-failed', failed);
  // The app neither started nor reported an error.
  window.addEventListener('load', function () { setTimeout(failed, 15000); });
})();
