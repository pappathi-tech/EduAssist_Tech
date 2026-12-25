// Page navigation using the URL hash (#/dashboard, #/attendance, ...).
window.EduAssist = window.EduAssist || {};

(function () {
  const EA = window.EduAssist;
  const modules = {};

  // The six core modules plus the dashboard. Names are fixed.
  EA.NAV = [
    { id: 'dashboard',  label: 'Dashboard',                 icon: 'grid',      subtitle: 'Your teaching day at a glance' },
    { id: 'circulars',  label: 'Smart Circular Generator',  icon: 'file',      subtitle: 'Create professional circulars in seconds' },
    { id: 'timetable',  label: 'Exam Timetable Generator',  icon: 'calendar',  subtitle: 'Build clash-free exam schedules' },
    { id: 'lessons',    label: 'Lesson Planner',            icon: 'book',      subtitle: 'Plan lessons and track the syllabus' },
    { id: 'attendance', label: 'Attendance Management',     icon: 'userCheck', subtitle: 'Mark and review attendance' },
    { id: 'academics',  label: 'Academic Management',       icon: 'award',     subtitle: 'Marks, grades and student progress' },
    { id: 'assistant',  label: 'AI Teacher Assistant',      icon: 'sparkles',  subtitle: 'Your smart helper for everyday teaching' }
  ];

  // Each module file calls this to plug itself in.
  EA.registerModule = function (id, definition) {
    modules[id] = definition;
  };

  function currentId() {
    const id = (location.hash || '#/dashboard').replace('#/', '');
    return EA.NAV.some(function (n) { return n.id === id; }) ? id : 'dashboard';
  }

  function comingSoon(meta) {
    return '<div class="card coming">' +
      '<div class="stat-icon">' + EA.icon(meta.icon, 34) + '</div>' +
      '<span class="badge">Coming in a later step</span>' +
      '<h2>' + EA.esc(meta.label) + '</h2>' +
      '<p>This module is part of the roadmap. We will build it fully in its own step.</p>' +
      '</div>';
  }

  function render() {
    const id = currentId();
    const meta = EA.NAV.find(function (n) { return n.id === id; });
    const view = document.getElementById('view');

    document.getElementById('page-title').textContent = meta.label;
    document.getElementById('page-sub').textContent = meta.subtitle;

    document.querySelectorAll('.nav-item').forEach(function (a) {
      a.classList.toggle('active', a.dataset.route === id);
    });

    if (modules[id]) {
      modules[id].render(view);
    } else {
      view.innerHTML = comingSoon(meta);
    }

    // Replay the entrance animation
    view.classList.remove('view-enter');
    void view.offsetWidth;
    view.classList.add('view-enter');

    document.body.classList.remove('sidebar-open');
    window.scrollTo(0, 0);
  }

  EA.router = {
    start: function () {
      window.addEventListener('hashchange', render);
      render();
    }
  };
})();