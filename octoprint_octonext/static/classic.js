// Runs in the classic interface: ?settings=<tab>[,<tab>] opens the settings dialog at the first tab that exists,
// in the look of OctoNext and over the whole page. Without that parameter nothing changes.
(function () {
  var asked = new URLSearchParams(location.search).get('settings');
  if (!asked) return;

  var root = document.documentElement;
  var theme = null;
  try { theme = localStorage.getItem('octonext.theme'); } catch (e) { /* storage blocked */ }
  if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  root.dataset.octonext = theme;

  function OctonextViewModel(parameters) {
    var settings = parameters[0];
    var login = parameters[1];
    var access = parameters[2];
    var opened = false;

    this.onStartupComplete = this.onUserLoggedIn = function () {
      if (opened) return;
      var tab = asked.split(',').filter(function (t) { return /^[A-Za-z0-9_]+$/.test(t) && document.getElementById('settings_' + t); })[0];
      // Nothing to show: give the classic interface back
      if (!tab || !login.hasPermission(access.permissions.SETTINGS)) return delete root.dataset.octonext;
      opened = true;
      root.dataset.octonext = theme;
      settings.show('settings_' + tab);
      $('#settings_dialog').on('hidden', function (e) {
        if (e.target === this) location.href = BASEURL + '?octonext=1#/settings';
      });
    };
  }

  $(function () {
    $('#settings_dialog > .modal-header').prepend($('<img alt="" width="34" height="34">').attr('src', BASEURL + 'plugin/octonext/static/dist/browser/logo.svg'));
    OCTOPRINT_VIEWMODELS.push({
      construct: OctonextViewModel,
      dependencies: ['settingsViewModel', 'loginStateViewModel', 'accessViewModel']
    });
  });
})();
