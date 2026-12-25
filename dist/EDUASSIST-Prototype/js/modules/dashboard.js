(function () {
  const EA = window.EduAssist;

  function greeting() {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  }

  function statCard(icon, value, label, trend) {
    return '<div class="card stat">' +
      '<div class="stat-icon">' + EA.icon(icon, 24) + '</div>' +
      '<div><div class="stat-value">' + EA.esc(value) + '</div>' +
      '<div class="stat-label">' + EA.esc(label) + '</div>' +
      '<div class="stat-trend">' + EA.esc(trend) + '</div></div></div>';
  }

  function donut(split) {
    const total = split.present + split.late + split.absent || 1;
    const parts = [
      { label: 'Present', value: split.present, color: '#6C3CE9' },
      { label: 'Late',    value: split.late,    color: '#B99AFF' },
      { label: 'Absent',  value: split.absent,  color: '#E3DAF8' }
    ];
    let offset = 0;
    const circles = parts.map(function (p) {
      const pct = (p.value / total) * 100;
      const c = '<circle cx="18" cy="18" r="15.9155" fill="none" stroke="' + p.color +
        '" stroke-width="3.6" stroke-dasharray="' + pct + ' ' + (100 - pct) +
        '" stroke-dashoffset="' + (-offset) + '"/>';
      offset += pct;
      return c;
    }).join('');
    const legend = parts.map(function (p) {
      return '<div><i style="background:' + p.color + '"></i>' + p.label + ' &nbsp;<strong>' + p.value + '%</strong></div>';
    }).join('');

    return '<div class="donut-wrap"><div class="donut">' +
      '<svg viewBox="0 0 36 36" width="170" height="170">' + circles + '</svg>' +
      '<div class="donut-center"><strong>' + split.present + '%</strong><span>Present</span></div></div>' +
      '<div class="legend">' + legend + '</div></div>';
  }

  EA.registerModule('dashboard', {
    render: function (view) {
      const s = EA.storage;
      const profile = s.get('profile', { name: 'Teacher' });
      const stats = s.get('stats', { classes: 0, students: 0, circulars: 0, lessons: 0 });
      const week = s.get('weeklyAttendance', []);
      const split = s.get('attendanceSplit', { present: 0, late: 0, absent: 0 });
      const acts = s.get('activities', []);

      const bars = week.map(function (d) {
        return '<div class="bar-col"><span class="bar-val">' + d.value + '%</span>' +
          '<div class="bar" data-h="' + d.value + '"></div>' +
          '<span class="bar-day">' + EA.esc(d.day) + '</span></div>';
      }).join('');

      const actions = EA.NAV.filter(function (n) { return n.id !== 'dashboard' && n.group !== 'setup'; }).map(function (n) {
        return '<a class="action" href="#/' + n.id + '"><span class="ai">' + EA.icon(n.icon, 19) +
          '</span>' + EA.esc(n.label) + '</a>';
      }).join('');

      const activity = acts.map(function (a) {
        return '<div class="list-item"><div class="list-icon">' + EA.icon(a.icon, 18) + '</div>' +
          '<div><div class="list-title">' + EA.esc(a.title) + '</div>' +
          '<div class="list-time">' + EA.timeAgo(a.time) + '</div></div></div>';
      }).join('') || '<p class="list-time">No activity yet.</p>';

      view.innerHTML =
        '<section class="hero"><div>' +
          '<h2>' + greeting() + ', ' + EA.esc(profile.name) + '</h2>' +
          '<p>Your AI-powered teaching assistant is ready. Plan, track and create, all in one place.</p></div>' +
          '<a class="btn btn-light" href="#/circulars">' + EA.icon('plus', 18) + ' New Circular</a>' +
        '</section>' +

        '<section class="grid grid-4">' +
          statCard('users', stats.students, 'Total Students', 'Demo data') +
          statCard('cap', stats.classes, 'Classes', 'Demo data') +
          statCard('file', stats.circulars, 'Circulars Issued', 'Demo data') +
          statCard('book', stats.lessons, 'Lessons Planned', 'Demo data') +
        '</section>' +

        '<section class="grid grid-2">' +
          '<div class="card"><div class="card-head"><h3>Weekly Attendance</h3><span>This week (demo)</span></div>' +
            '<div class="bars">' + bars + '</div></div>' +
          '<div class="card"><div class="card-head"><h3>Attendance Split</h3><span>Today (demo)</span></div>' +
            donut(split) + '</div>' +
        '</section>' +

        '<section class="grid grid-2b">' +
          '<div class="card"><div class="card-head"><h3>Quick Access</h3></div>' +
            '<div class="actions-grid">' + actions + '</div></div>' +
          '<div class="card"><div class="card-head"><h3>Recent Activity</h3></div>' +
            '<div class="list">' + activity + '</div></div>' +
        '</section>';

      // Animate the bars after the page appears
      requestAnimationFrame(function () {
        setTimeout(function () {
          view.querySelectorAll('.bar').forEach(function (b) {
            b.style.height = b.dataset.h + '%';
          });
        }, 60);
      });
    }
  });
})();