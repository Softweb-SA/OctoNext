// Runs in the classic interface: ?settings=<tab>[,<tab>] opens the settings dialog at the first tab that exists.
$(function () {
  function OctonextViewModel(parameters) {
    var settings = parameters[0];
    var login = parameters[1];
    var access = parameters[2];
    var wanted = (new URLSearchParams(location.search).get('settings') || '').split(',').filter(function (t) {
      return /^[A-Za-z0-9_]+$/.test(t) && document.getElementById('settings_' + t);
    })[0];

    this.onStartupComplete = this.onUserLoggedIn = function () {
      if (!wanted || !login.hasPermission(access.permissions.SETTINGS)) return;
      var tab = 'settings_' + wanted;
      wanted = null; // once
      settings.show(tab);
    };
  }

  OCTOPRINT_VIEWMODELS.push({
    construct: OctonextViewModel,
    dependencies: ['settingsViewModel', 'loginStateViewModel', 'accessViewModel']
  });
});
