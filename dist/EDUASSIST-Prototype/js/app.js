(function () {
  const EA = window.EduAssist;

  function buildSidebar() {
    document.getElementById('brand-logo').innerHTML = EA.icon('cap', 26);

    document.getElementById('nav-list').innerHTML =
      '<div class="nav-label">Main</div>' +
      EA.NAV.map(function (n, i) {
        const label = i === 1 ? '<div class="nav-label">Modules</div>' : (n.group === 'setup' ? '<div class="nav-label">Setup</div>' : '');
        return label + '<a class="nav-item" href="#/' + n.id + '" data-route="' + n.id + '">' +
          EA.icon(n.icon, 20) + '<span>' + EA.esc(n.label) + '</span></a>';
      }).join('');
  }

  function buildTopbar() {
    document.getElementById('menu-btn').innerHTML = EA.icon('menu', 20);
    document.getElementById('search-icon').innerHTML = EA.icon('search', 18);
    document.getElementById('bell-icon').innerHTML = EA.icon('bell', 20);

    const profile = EA.storage.get('profile', { name: 'Teacher' });
    document.getElementById('avatar').textContent = (profile.name || 'T').charAt(0).toUpperCase();
  }

  function setupMobileMenu() {
    document.getElementById('menu-btn').addEventListener('click', function () {
      document.body.classList.add('sidebar-open');
    });
    document.getElementById('overlay').addEventListener('click', function () {
      document.body.classList.remove('sidebar-open');
    });
  }

  function renderNotifications() {
    const list = EA.storage.get('notifications', []);
    document.getElementById('notif-dot').hidden = !list.some(function (n) { return !n.read; });
    document.getElementById('notif-list').innerHTML = list.map(function (n) {
      return '<div class="list-item ' + (n.read ? '' : 'unread') + '">' +
        '<div class="list-icon">' + EA.icon('bell', 17) + '</div>' +
        '<div><div class="list-title">' + EA.esc(n.title) + '</div>' +
        '<div class="list-time">' + EA.timeAgo(n.time) + '</div></div></div>';
    }).join('') || '<p class="list-time" style="padding:16px">You are all caught up.</p>';
  }

  function setupNotifications() {
    const btn = document.getElementById('notif-btn');
    const panel = document.getElementById('notif-panel');

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
    });
    document.addEventListener('click', function (e) {
      if (!panel.contains(e.target)) panel.hidden = true;
    });
    document.getElementById('mark-read').addEventListener('click', function () {
      const list = EA.storage.get('notifications', []).map(function (n) {
        n.read = true;
        return n;
      });
      EA.storage.set('notifications', list);
      renderNotifications();
      EA.toast('All notifications marked as read');
    });
    renderNotifications();
  }

  function setupSearch() {
    document.getElementById('global-search').addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && this.value.trim()) {
        EA.toast('Global search will be connected in a later step');
      }
    });
  }

  EA.whenReady(function () {
    EA.storage.seedDemoData();
    buildSidebar();
    buildTopbar();
    setupMobileMenu();
    setupNotifications();
    setupSearch();
    EA.router.start();
  });
})();