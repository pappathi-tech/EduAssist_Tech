// "Create new" start screen for every module + a clean start (no demo numbers).
(function () {
  const EA = window.EduAssist;
  const PREFIX = 'eduassist:';

  // ===== Clean start (browser version only) =====
  EA.storage.seedDemoData = function () {
    if (EA.mode === 'server') return;
    if (EA.storage.get('cleanStart', false)) return;

    const old = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf(PREFIX) === 0 && k !== PREFIX + 'cleanStart') old.push(k);
    }

    let wipe = false;
    if (old.length) {
      wipe = confirm('Old test or demo data was found in this browser.\n\nClear it and start fresh?\n\nOK = clear everything and start fresh\nCancel = keep the data as it is');
      if (wipe) old.forEach(function (k) { localStorage.removeItem(k); });
    }

    if (!old.length || wipe) {
      const s = EA.storage;
      s.set('profile', { name: 'Teacher', role: 'Teacher' });
      s.set('stats', { classes: 0, students: 0, circulars: 0, lessons: 0 });
      s.set('weeklyAttendance', []);
      s.set('attendanceSplit', { present: 0, late: 0, absent: 0 });
      s.set('activities', []);
      s.set('notifications', []);
      s.set('seeded', true);
    }
    EA.storage.set('cleanStart', true);
  };

  // ===== Styles =====
  const style = document.createElement('style');
  style.textContent = [
    '.cn-landing{max-width:660px;margin:36px auto 0;text-align:center;background:#fff;border:1px solid var(--border);border-radius:var(--radius);box-shadow:var(--shadow-sm);padding:40px 28px}',
    '.cn-icon{width:76px;height:76px;border-radius:24px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;margin:0 auto 16px}',
    '.cn-landing h2{font-size:24px;margin-bottom:6px}',
    '.cn-landing p{color:var(--text-muted);margin-bottom:18px}',
    '.cn-count{display:inline-block;background:var(--primary-soft);color:var(--primary);border-radius:999px;padding:5px 14px;font-weight:700;font-size:13px;margin-bottom:22px}',
    '.cn-row{display:flex;gap:12px;justify-content:center;flex-wrap:wrap}',
    '.cn-big{font-size:16px;padding:14px 26px}',
    '.cn-bar{margin-bottom:14px}',
    '@media print{.cn-landing,.cn-bar{display:none!important}}'
  ].join('\n');
  document.head.appendChild(style);

  // ===== What each module offers =====
  function click(sel) {
    const el = document.querySelector(sel);
    if (el) el.click();
  }

  const MODULES = {
    circulars: {
      key: 'circulars', unit: 'saved circulars', needsClass: false,
      text: 'Make a circular in the college format.',
      create: function () { click('#btn-new'); }
    },
    timetable: {
      key: 'examTimetables', unit: 'saved exam timetables', needsClass: false,
      text: 'Make an exam schedule with dates, days and clash checks.',
      create: function () { click('#t-new'); }
    },
    classes: {
      key: 'classes', unit: 'classes', needsClass: false,
      text: 'Add a class with its subjects, faculty and students.',
      create: function () { click('#c-clear'); const d = document.getElementById('c-dept'); if (d) d.focus(); }
    },
    lessons: {
      key: 'lessons', unit: 'lesson plans', needsClass: true,
      text: 'Plan a lesson and track the syllabus.',
      create: function () { click('.lp-screen .tab-btn[data-tab="new"]'); click('#l-clear'); }
    },
    attendance: {
      key: 'attendance', unit: 'attendance sessions', needsClass: true,
      text: 'Mark attendance for a class.',
      create: function () { click('.att-tabs .tab-btn[data-tab="mark"]'); }
    },
    academics: {
      key: 'marks', unit: 'assessments with marks', needsClass: true,
      text: 'Enter marks, see results and student progress.',
      create: function () { click('.att-tabs .tab-btn[data-tab="enter"]'); }
    },
    assistant: {
      key: 'timetables', unit: 'class timetables', needsClass: true,
      text: 'Subject allocation, class timetable and discipline activities.',
      choices: [
        ['allocation', '+ New subject allocation'],
        ['timetable', '+ New timetable'],
        ['discipline', '+ New discipline activity']
      ],
      create: function (tab) { click('.as-tabs .tab-btn[data-tab="' + tab + '"]'); }
    }
  };

  function countOf(key) {
    const v = EA.storage.get(key, []);
    if (Array.isArray(v)) return v.length;
    return v && typeof v === 'object' ? Object.keys(v).length : 0;
  }

  function hasClasses() {
    const list = EA.getClasses ? EA.getClasses() : EA.storage.get('classes', []);
    return list.length > 0;
  }

  function navInfo(id) {
    return EA.NAV.find(function (n) { return n.id === id; }) || { label: id, icon: 'grid' };
  }

  // ===== The start screen =====
  function landingEl(id, meta, wrap) {
    const info = navInfo(id);
    const n = countOf(meta.key);
    const el = document.createElement('div');
    el.className = 'cn-landing';

    let buttons;
    if (meta.needsClass && !hasClasses()) {
      buttons = '<a class="btn btn-primary cn-big" href="#/classes">+ Add your class first</a>';
    } else if (meta.choices) {
      buttons = meta.choices.map(function (c) {
        return '<button class="btn btn-primary cn-big" data-cn="create" data-tab="' + c[0] + '">' + c[1] + '</button>';
      }).join('');
    } else {
      buttons = '<button class="btn btn-primary cn-big" data-cn="create">+ Create new</button>' +
        (n ? '<button class="btn btn-outline cn-big" data-cn="open">Open saved</button>' : '');
    }

    el.innerHTML = '<div class="cn-icon">' + EA.icon(info.icon, 34) + '</div>' +
      '<h2>' + EA.esc(info.label) + '</h2><p>' + EA.esc(meta.text) + '</p>' +
      '<div class="cn-count">' + n + ' ' + EA.esc(meta.unit) + '</div>' +
      '<div class="cn-row">' + buttons + '</div>';

    el.addEventListener('click', function (e) {
      const b = e.target.closest('[data-cn]');
      if (!b) return;
      reveal(wrap, el);
      if (b.dataset.cn === 'create') setTimeout(function () { meta.create(b.dataset.tab); }, 0);
    });
    return el;
  }

  function reveal(wrap, landing) {
    landing.remove();
    wrap.hidden = false;
    const bar = document.createElement('div');
    bar.className = 'cn-bar';
    bar.innerHTML = '<button class="btn btn-outline btn-sm">&larr; Back</button>';
    bar.querySelector('button').addEventListener('click', function () {
      window.dispatchEvent(new Event('hashchange'));
    });
    wrap.insertBefore(bar, wrap.firstChild);
  }

  // ===== Put the start screen in front of a module, each time the module is drawn =====
  const view = document.getElementById('view');
  let busy = false;

  function enhance() {
    if (busy || !view) return;
    const id = (location.hash || '#/dashboard').replace('#/', '');
    const meta = MODULES[id];
    if (!meta) return;
    const first = view.firstElementChild;
    if (!first || first.classList.contains('cn-landing') || first.classList.contains('cn-module')) return;

    busy = true;
    const wrap = document.createElement('div');
    wrap.className = 'cn-module';
    wrap.hidden = true;
    while (view.firstChild) wrap.appendChild(view.firstChild);
    view.appendChild(landingEl(id, meta, wrap));
    view.appendChild(wrap);
    busy = false;
  }

  if (view) new MutationObserver(enhance).observe(view, { childList: true });
})();