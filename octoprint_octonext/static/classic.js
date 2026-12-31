// Runs in the classic interface. OctoNext shows OctoPrint's own settings inside its settings page: a frame with
// ?settings=<tab>[,<tab>], where only the content of the dialog is visible. Without that parameter nothing changes.
(function () {
  var asked = new URLSearchParams(location.search).get('settings');
  if (!asked || window.parent === window) return;

  var root = document.documentElement;
  function setTheme(theme) { root.dataset.octonext = theme === 'light' ? 'light' : 'dark'; }
  function tell(message) { window.parent.postMessage(message, location.origin); }
  try { setTheme(localStorage.getItem('octonext.theme')); } catch (e) { setTheme('dark'); }

  function tabs() {
    var group = -1; // by number, the names depend on the language of OctoPrint
    return $('#settingsTabs > li').get().reduce(function (list, li) {
      if (li.classList.contains('nav-header')) group++;
      else if (li.style.display !== 'none') list.push({ id: li.id.replace(/^settings_|_link$/g, ''), label: li.innerText.trim(), group: group });
      return list;
    }, []);
  }

  function OctonextViewModel(parameters) {
    var settings = parameters[0];
    var login = parameters[1];
    var access = parameters[2];
    var opened = false;

    function show(wanted) {
      var tab = String(wanted).split(',').filter(function (t) { return /^[A-Za-z0-9_]+$/.test(t) && document.getElementById('settings_' + t); })[0];
      if (tab) settings.selectTab('settings_' + tab);
    }

    this.onStartupComplete = this.onUserLoggedIn = function () {
      if (opened || !login.hasPermission(access.permissions.SETTINGS)) return;
      opened = true;
      var dialog = $('#settings_dialog').removeClass('fade fade-in');
      settings.show();
      show(asked);
      // The dialog is the page here, so it stays. "Save" hides it when everything went well.
      dialog.on('hide', function (e) { if (e.target === this) e.preventDefault(); });
      settings.hide = function () { tell({ octonext: 'saved' }); };
      window.addEventListener('message', function (e) {
        if (e.origin !== location.origin || e.source !== window.parent || !e.data) return;
        if (e.data.octonext === 'show') show(e.data.tab);
        if (e.data.octonext === 'theme') setTheme(e.data.theme);
      });
      tell({ octonext: 'ready', tabs: tabs() });
    };
  }

  $(function () {
    OCTOPRINT_VIEWMODELS.push({
      construct: OctonextViewModel,
      dependencies: ['settingsViewModel', 'loginStateViewModel', 'accessViewModel']
    });
  });
})();
