// Attendance Management: mark attendance for a class and see percentage reports.
(function () {
  const EA = window.EduAssist;

  const COLLEGE_NAME = 'RENGANAYAGI VARATHARAJ College of Engineering';
  const STATUS_LIST = ['P', 'A', 'OD', 'L'];
  const PERIODS = ['Full day', 'Period 1', 'Period 2', 'Period 3', 'Period 4', 'Period 5', 'Period 6', 'Period 7', 'Period 8'];
  const LOW_LIMIT = 75;
  const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  let tab = 'mark';
  let mark = { classId: '', date: '', period: 'Full day', statuses: {}, existed: false, loadedFor: '' };
  let rep = { classId: '', from: '', to: '' };

  // ===== Small helpers =====
  function pad(n) { return String(n).padStart(2, '0'); }

  function todayInput() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fmtDate(v) {
    if (!v) return '';
    const p = v.split('-');
    return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : v;
  }

  function dayLabel(v) {
    const p = v.split('-');
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return DAY_SHORT[d.getDay()] + ' ' + p[2];
  }

  function classes() { return EA.getClasses ? EA.getClasses() : EA.storage.get('classes', []); }
  function findClass(id) { return classes().find(function (c) { return c.id === id; }); }
  function cname(c) { return EA.className ? EA.className(c) : c.year + ' Year ' + c.dept; }
  function stuKey(s) { return (s.roll || '') + '|' + s.name; }
  function records() { return EA.storage.get('attendance', []); }
  function recId(classId, date, period) { return classId + '|' + date + '|' + period; }

  function classOptions(selectedId) {
    return classes().map(function (c) {
      return '<option value="' + EA.esc(c.id) + '"' + (c.id === selectedId ? ' selected' : '') + '>' +
        EA.esc(cname(c)) + '</option>';
    }).join('');
  }

  function pill(css, num, label) {
    return '<div class="att-pill ' + css + '"><b>' + num + '</b>' + label + '</div>';
  }

  function ensureSelections() {
    const list = classes();
    if (!list.length) return false;
    if (!list.some(function (c) { return c.id === mark.classId; })) {
      mark.classId = list[0].id;
      mark.loadedFor = '';
    }
    if (!mark.date) mark.date = todayInput();
    if (!list.some(function (c) { return c.id === rep.classId; })) rep.classId = list[0].id;
    return true;
  }

  // ===== Marking =====
  function loadMarks() {
    const cls = findClass(mark.classId);
    const id = recId(mark.classId, mark.date, mark.period);
    const rec = records().find(function (r) { return r.id === id; });
    const st = {};
    (cls ? cls.students : []).forEach(function (s) {
      const k = stuKey(s);
      st[k] = rec && rec.marks[k] ? rec.marks[k] : 'P';
    });
    mark.statuses = st;
    mark.existed = !!rec;
    mark.loadedFor = id;
  }

  function countStatuses(students) {
    const n = { P: 0, A: 0, OD: 0, L: 0 };
    students.forEach(function (s) {
      const v = mark.statuses[stuKey(s)];
      if (n[v] !== undefined) n[v]++;
    });
    return n;
  }

  function renderSummary() {
    const host = document.getElementById('att-summary');
    if (!host) return;
    const cls = findClass(mark.classId);
    const students = cls ? cls.students : [];
    const n = countStatuses(students);
    host.innerHTML = pill('', students.length, 'Total') + pill('p', n.P, 'Present') +
      pill('a', n.A, 'Absent') + pill('od', n.OD, 'On Duty') + pill('l', n.L, 'Late');
  }

  function renderList() {
    const host = document.getElementById('att-list');
    if (!host) return;
    const cls = findClass(mark.classId);
    const students = cls ? cls.students : [];

    host.innerHTML = students.map(function (s, i) {
      const cur = mark.statuses[stuKey(s)] || 'P';
      return '<div class="att-row" data-i="' + i + '"><div>' +
        '<div class="att-name">' + (i + 1) + '. ' + EA.esc(s.name) + '</div>' +
        (s.roll ? '<div class="att-roll">' + EA.esc(s.roll) + '</div>' : '') +
        '</div><div class="seg">' +
        STATUS_LIST.map(function (st) {
          return '<button class="seg-btn' + (cur === st ? ' on-' + st : '') + '" data-s="' + st + '">' + st + '</button>';
        }).join('') + '</div></div>';
    }).join('');
    renderSummary();
  }

  function markHtml() {
    const cls = findClass(mark.classId);
    if (mark.loadedFor !== recId(mark.classId, mark.date, mark.period)) loadMarks();
    const students = cls.students || [];

    const controls = '<div class="card"><div class="att-controls">' +
      '<div class="field"><label for="m-class">Class</label><select class="input" id="m-class">' + classOptions(mark.classId) + '</select></div>' +
      '<div class="field"><label for="m-date">Date</label><input class="input" type="date" id="m-date" value="' + EA.esc(mark.date) + '" /></div>' +
      '<div class="field"><label for="m-period">Period</label><select class="input" id="m-period">' +
        PERIODS.map(function (p) {
          return '<option' + (p === mark.period ? ' selected' : '') + '>' + p + '</option>';
        }).join('') + '</select></div>' +
      '</div></div>';

    if (!students.length) {
      return controls + '<div class="card cls-empty" style="margin-top:20px"><h3>No students in this class</h3>' +
        '<p>Add the student list in My Classes (use Edit on the class).</p>' +
        '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
    }

    const hint = mark.existed
      ? 'Saved earlier for this date and period. You are editing it.'
      : 'Everyone is Present by default. Tap A, OD or L for the others.';

    return controls + '<div class="card" style="margin-top:20px">' +
      '<div class="att-summary" id="att-summary"></div>' +
      '<p class="att-roll" style="margin-bottom:12px">' + hint + ' &nbsp; P = Present, A = Absent, OD = On Duty, L = Late</p>' +
      '<div class="btn-row" style="margin-bottom:8px">' +
        '<button class="btn btn-outline btn-sm" id="m-all">All Present</button>' +
        '<button class="btn btn-primary" id="m-save">Save attendance</button>' +
      '</div>' +
      '<div id="att-list"></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" id="m-save2">Save attendance</button></div>' +
    '</div>';
  }

  function saveMarks() {
    const cls = findClass(mark.classId);
    if (!cls || !cls.students.length) return;
    const id = recId(mark.classId, mark.date, mark.period);
    const marks = {};
    cls.students.forEach(function (s) { marks[stuKey(s)] = mark.statuses[stuKey(s)] || 'P'; });

    const list = records();
    const rec = { id: id, classId: mark.classId, date: mark.date, period: mark.period, marks: marks, savedAt: Date.now() };
    const i = list.findIndex(function (r) { return r.id === id; });
    if (i >= 0) {
      list[i] = rec;
    } else {
      list.push(rec);
      logActivity('Attendance marked: ' + cname(cls) + ' (' + fmtDate(mark.date) + ')');
    }
    EA.storage.set('attendance', list);
    syncDashboard();
    mark.existed = true;
    renderBody();
    EA.toast('Attendance saved');
  }

  function logActivity(text) {
    const acts = EA.storage.get('activities', []);
    acts.unshift({ icon: 'userCheck', title: text, time: Date.now() });
    EA.storage.set('activities', acts.slice(0, 8));
  }

  // Dashboard charts read these two keys.
  function syncDashboard() {
    const recs = records();
    if (!recs.length) return;
    const byDate = {};
    recs.forEach(function (r) {
      const d = byDate[r.date] || (byDate[r.date] = { P: 0, A: 0, OD: 0, L: 0 });
      Object.keys(r.marks).forEach(function (k) {
        const v = r.marks[k];
        if (d[v] !== undefined) d[v]++;
      });
    });
    const dates = Object.keys(byDate).sort();

    const weekly = dates.slice(-6).map(function (ds) {
      const d = byDate[ds];
      const tot = d.P + d.A + d.OD + d.L;
      return { day: dayLabel(ds), value: tot ? Math.round((d.P + d.OD + d.L) / tot * 100) : 0 };
    });
    EA.storage.set('weeklyAttendance', weekly);

    const last = byDate[dates[dates.length - 1]];
    const total = last.P + last.A + last.OD + last.L;
    const present = total ? Math.round((last.P + last.OD) / total * 100) : 0;
    const late = total ? Math.round(last.L / total * 100) : 0;
    EA.storage.set('attendanceSplit', { present: present, late: late, absent: Math.max(0, 100 - present - late) });
  }

  function bindMark() {
    document.getElementById('m-class').addEventListener('change', function (e) {
      mark.classId = e.target.value;
      renderBody();
    });
    document.getElementById('m-date').addEventListener('change', function (e) {
      if (e.target.value) { mark.date = e.target.value; renderBody(); }
    });
    document.getElementById('m-period').addEventListener('change', function (e) {
      mark.period = e.target.value;
      renderBody();
    });

    const all = document.getElementById('m-all');
    if (all) {
      all.addEventListener('click', function () {
        const cls = findClass(mark.classId);
        cls.students.forEach(function (s) { mark.statuses[stuKey(s)] = 'P'; });
        renderList();
      });
      document.getElementById('m-save').addEventListener('click', saveMarks);
      document.getElementById('m-save2').addEventListener('click', saveMarks);
      document.getElementById('att-list').addEventListener('click', function (e) {
        const b = e.target.closest('.seg-btn');
        if (!b) return;
        const row = b.closest('.att-row');
        const s = findClass(mark.classId).students[Number(row.dataset.i)];
        mark.statuses[stuKey(s)] = b.dataset.s;
        renderList();
      });
    }
  }

  // ===== Report =====
  function reportHtml() {
    const cls = findClass(rep.classId);
    const students = cls.students || [];
    const recs = records().filter(function (r) {
      return r.classId === rep.classId && (!rep.from || r.date >= rep.from) && (!rep.to || r.date <= rep.to);
    });

    const controls = '<div class="card"><div class="att-controls">' +
      '<div class="field"><label for="r-class">Class</label><select class="input" id="r-class">' + classOptions(rep.classId) + '</select></div>' +
      '<div class="field"><label for="r-from">From (optional)</label><input class="input" type="date" id="r-from" value="' + EA.esc(rep.from) + '" /></div>' +
      '<div class="field"><label for="r-to">To (optional)</label><input class="input" type="date" id="r-to" value="' + EA.esc(rep.to) + '" /></div>' +
      '</div></div>';

    let range = 'All dates';
    if (rep.from && rep.to) range = fmtDate(rep.from) + ' to ' + fmtDate(rep.to);
    else if (rep.from) range = 'From ' + fmtDate(rep.from);
    else if (rep.to) range = 'Up to ' + fmtDate(rep.to);

    const head = '<div style="text-align:center;margin-bottom:16px">' +
      '<div style="font-size:18px;font-weight:800">' + EA.esc(COLLEGE_NAME) + '</div>' +
      '<div style="font-weight:700;margin-top:2px">Attendance Report</div>' +
      '<div class="att-roll">' + EA.esc(cname(cls)) + ' &middot; ' + EA.esc(range) + ' &middot; ' + recs.length + ' sessions</div></div>';

    if (!students.length) {
      return controls + '<div class="card cls-empty" style="margin-top:20px"><h3>No students in this class</h3>' +
        '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
    }
    if (!recs.length) {
      return controls + '<div class="card" style="margin-top:20px">' + head +
        '<p class="att-roll" style="text-align:center">No attendance saved for this class in this period yet.</p></div>';
    }

    let sum = 0;
    let counted = 0;
    let low = 0;
    const rows = students.map(function (s, i) {
      const k = stuKey(s);
      const c = { P: 0, A: 0, OD: 0, L: 0 };
      recs.forEach(function (r) {
        const v = r.marks[k];
        if (c[v] !== undefined) c[v]++;
      });
      const total = c.P + c.A + c.OD + c.L;
      const pct = total ? (c.P + c.OD + c.L) / total * 100 : null;
      if (pct !== null) { sum += pct; counted++; if (pct < LOW_LIMIT) low++; }
      return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(s.roll) + '</td><td>' + EA.esc(s.name) + '</td>' +
        '<td>' + total + '</td><td>' + c.P + '</td><td>' + c.A + '</td><td>' + c.OD + '</td><td>' + c.L + '</td>' +
        '<td class="' + (pct !== null && pct < LOW_LIMIT ? 'pct-low' : 'pct-ok') + '">' +
          (pct === null ? '-' : pct.toFixed(1) + '%') + '</td></tr>';
    }).join('');

    const avg = counted ? (sum / counted).toFixed(1) + '%' : '-';

    return controls + '<div class="card" style="margin-top:20px">' + head +
      '<div class="att-scroll"><table class="att-table"><thead><tr>' +
        '<th>#</th><th>Roll No</th><th>Name</th><th>Sessions</th><th>P</th><th>A</th><th>OD</th><th>L</th><th>%</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="att-roll" style="margin-top:12px">Class average: <b>' + avg + '</b> &middot; Below ' + LOW_LIMIT + '%: <b>' + low + '</b> students. ' +
        'Percentage = (P + OD + L) / sessions.</p>' +
      '<div class="btn-row att-no-print" style="margin-top:12px"><button class="btn btn-primary" id="r-print">Print / Save PDF</button></div>' +
    '</div>';
  }

  function bindReport() {
    document.getElementById('r-class').addEventListener('change', function (e) { rep.classId = e.target.value; renderBody(); });
    document.getElementById('r-from').addEventListener('change', function (e) { rep.from = e.target.value; renderBody(); });
    document.getElementById('r-to').addEventListener('change', function (e) { rep.to = e.target.value; renderBody(); });
    const pr = document.getElementById('r-print');
    if (pr) {
      pr.addEventListener('click', function () {
        const cls = findClass(rep.classId);
        const old = document.title;
        document.title = 'Attendance-' + (cls ? cname(cls) : 'Report').replace(/[\/\\:*?"<>|\s]+/g, '-');
        window.print();
        setTimeout(function () { document.title = old; }, 600);
      });
    }
  }

  // ===== Page =====
  function emptyHtml() {
    return '<div class="card cls-empty"><h3>Add your class first</h3>' +
      '<p>Attendance uses the students you enter in My Classes.</p>' +
      '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
  }

  function renderBody() {
    const body = document.getElementById('att-body');
    if (!body) return;
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    if (!ensureSelections()) { body.innerHTML = emptyHtml(); return; }

    if (tab === 'mark') {
      body.innerHTML = markHtml();
      bindMark();
      renderList();
    } else {
      body.innerHTML = reportHtml();
      bindReport();
    }
  }

  EA.registerModule('attendance', {
    render: function (view) {
      mark.loadedFor = '';
      view.innerHTML =
        '<div class="att-tabs">' +
          '<button class="tab-btn" data-tab="mark">Mark Attendance</button>' +
          '<button class="tab-btn" data-tab="report">Report</button>' +
        '</div><div id="att-body"></div>';

      view.querySelector('.att-tabs').addEventListener('click', function (e) {
        const b = e.target.closest('.tab-btn');
        if (!b) return;
        tab = b.dataset.tab;
        renderBody();
      });
      renderBody();
    }
  });
})();