// Timetable tab: makes a class timetable (8 periods a day) from the Subject Allocation.
(function () {
  const EA = window.EduAssist;
  const A = EA.assist;
  const DAYS = A.days;

  const EXTRA_FIXED = ['Library', 'Mentor', 'Placement', 'Naan Mudhalvan', 'Sports', 'Seminar'];
  const PERIOD_TIME_INDEX = [0, 1, 3, 4, 6, 7, 9, 10];
  const TIME_LABELS = ['Period 1', 'Period 2', 'Break', 'Period 3', 'Period 4', 'Lunch', 'Period 5', 'Period 6', 'Break', 'Period 7', 'Period 8'];
  const BREAKS = ['BREAK TIME', 'LUNCH BREAK', 'BREAK TIME'];
  const DEFAULT_TIMINGS = [
    '09.10 - 10.00 AM', '10.00 - 10.50 AM', '10.50 - 11.10 AM', '11.10 - 12.00 AM', '12.00 - 12.50 PM', '12.50 - 01.30 PM',
    '01.30 - 02.10 PM', '02.10 - 02.50 PM', '02.50 - 03.00 PM', '03.00 - 03.40 PM', '03.40 - 04.20 PM'
  ];
  const DEPT_FULL = {
    'CSE': 'COMPUTER SCIENCE AND ENGINEERING',
    'AI&DS': 'ARTIFICIAL INTELLIGENCE AND DATA SCIENCE',
    'ECE': 'ELECTRONICS AND COMMUNICATION ENGINEERING',
    'EEE': 'ELECTRICAL AND ELECTRONICS ENGINEERING',
    'MECH': 'MECHANICAL ENGINEERING',
    'IT': 'INFORMATION TECHNOLOGY'
  };

  const style = document.createElement('style');
  style.textContent = [
    '.tt-edit{width:100%;border-collapse:collapse;font-size:13px;min-width:860px}',
    '.tt-edit th,.tt-edit td{border:1px solid var(--border);padding:4px;text-align:center}',
    '.tt-edit th{background:var(--primary-soft);font-size:12px}',
    '.tt-edit .as-time{font-weight:400;color:var(--text-muted);font-size:10.5px}',
    '.tt-cell{padding:6px 4px;font-size:12.5px;text-align:center;min-width:92px}',
    '.tt-k-s{background:#F3EEFF}.tt-k-l{background:#EAF8F1}.tt-k-f{background:#FFF7E8}',
    '.tt-grid{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px;text-align:center}',
    '.tt-grid th,.tt-grid td{border:1px solid #111;padding:6px 4px}',
    '.tt-grid .tt-day{text-align:left;padding-left:8px;font-weight:700}',
    '.tt-vtxt{display:inline-block;writing-mode:vertical-rl;transform:rotate(180deg);font-weight:700;letter-spacing:1px}',
    '.tt-info{width:100%;border-collapse:collapse;margin-top:6px;font-size:13px}',
    '.tt-info td{border:1px solid #111;padding:3px 8px;width:50%}'
  ].join('\n');
  document.head.appendChild(style);

  let st = { classId: '', loadedFor: '', days: 6, seed: 1, grid: null, meta: null, genWarns: [] };

  // ===== Basics =====
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  function emptyGrid() {
    const g = [];
    for (let d = 0; d < 6; d++) g.push(['', '', '', '', '', '', '', '']);
    return g;
  }

  function newMeta(cls) {
    return {
      academicYear: '2026-2027 (EVEN)', effective: '', rev: '',
      deptFull: DEPT_FULL[cls.dept] || String(cls.dept || '').toUpperCase(),
      timings: DEFAULT_TIMINGS.slice()
    };
  }

  function loadFor(cls) {
    const saved = EA.storage.get('timetables', {})[cls.id];
    if (saved) {
      st.grid = JSON.parse(JSON.stringify(saved.grid));
      st.meta = Object.assign(newMeta(cls), saved.meta || {});
      st.days = saved.days || 6;
    } else {
      st.grid = emptyGrid();
      st.meta = newMeta(cls);
      st.days = 6;
    }
    st.genWarns = [];
    st.loadedFor = cls.id;
  }

  function ensure() {
    const list = A.classes();
    if (!list.some(function (c) { return c.id === st.classId; })) { st.classId = list[0].id; st.loadedFor = ''; }
    if (st.loadedFor !== st.classId) loadFor(A.findClass(st.classId));
  }

  function kind(token) { return token ? token.charAt(0).toLowerCase() : 'e'; }

  function tokenLabel(token, alloc) {
    if (!token) return '';
    const k = token.charAt(0);
    const rest = token.slice(2);
    if (k === 'F') return rest;
    const it = alloc.items[rest];
    const short = it ? it.short : rest;
    return k === 'L' ? short + ' LAB' : short;
  }

  // ===== Faculty: who teaches what, and who is busy in other classes =====
  function facultyOf(classId, token) {
    if (!token || (token.charAt(0) !== 'S' && token.charAt(0) !== 'L')) return '';
    const cls = A.findClass(classId);
    if (!cls) return '';
    const key = token.slice(2);
    const sub = (cls.subjects || []).find(function (s) { return A.subKey(s) === key; });
    const saved = EA.storage.get('allocations', {})[classId];
    const it = saved && saved.items && saved.items[key];
    const f = it && it.faculty !== undefined ? it.faculty : (sub ? sub.faculty : '');
    return String(f || '').trim().toLowerCase();
  }

  function busyMap(classId) {
    const busy = [];
    for (let d = 0; d < 6; d++) {
      const row = [];
      for (let p = 0; p < 8; p++) row.push(new Set());
      busy.push(row);
    }
    const all = EA.storage.get('timetables', {});
    Object.keys(all).forEach(function (cid) {
      if (cid === classId) return;
      const g = all[cid].grid || [];
      const n = all[cid].days || 6;
      for (let d = 0; d < n && d < 6; d++) {
        for (let p = 0; p < 8; p++) {
          const f = facultyOf(cid, g[d] && g[d][p]);
          if (f) busy[d][p].add(f);
        }
      }
    });
    return busy;
  }

  // ===== The generator =====
  function generate() {
    const cls = A.findClass(st.classId);
    const alloc = A.getAlloc(cls);
    const days = st.days;
    const grid = emptyGrid();
    const warns = [];
    const busy = busyMap(st.classId);
    const rand = rng(st.seed * 7919 + 17);

    alloc.fixed.forEach(function (f) {
      if (f.day >= days) return;
      for (let p = f.from; p <= f.to; p++) grid[f.day][p - 1] = 'F:' + f.name;
    });

    const subs = (cls.subjects || []).map(function (s) {
      const key = A.subKey(s);
      const it = alloc.items[key];
      return { key: key, it: it, label: s.name, fac: String(it.faculty || '').trim().toLowerCase() };
    });

    function facOk(d, p, f) { return !f || !busy[d][p].has(f); }

    const count = {};
    subs.forEach(function (s) { count[s.key] = [0, 0, 0, 0, 0, 0]; });
    const labsPerDay = [0, 0, 0, 0, 0, 0];
    const filled = [0, 0, 0, 0, 0, 0];
    grid.forEach(function (row, d) { row.forEach(function (c) { if (c) filled[d]++; }); });

    // 1. Labs go first, two periods together (1-2, 3-4, 5-6 or 7-8).
    subs.forEach(function (s) {
      const blocks = Math.ceil((Number(s.it.lab) || 0) / 2);
      for (let b = 0; b < blocks; b++) {
        let best = null;
        let bestScore = -1e9;
        for (let d = 0; d < days; d++) {
          for (let q = 0; q < 8; q += 2) {
            if (grid[d][q] || grid[d][q + 1]) continue;
            if (!facOk(d, q, s.fac) || !facOk(d, q + 1, s.fac)) continue;
            const sc = rand() * 10 - 40 * count[s.key][d] - 25 * labsPerDay[d] - 3 * filled[d] + (q >= 4 ? 4 : 0);
            if (sc > bestScore) { bestScore = sc; best = [d, q]; }
          }
        }
        if (!best) { warns.push('Could not place a lab block for ' + s.label); continue; }
        grid[best[0]][best[1]] = 'L:' + s.key;
        grid[best[0]][best[1] + 1] = 'L:' + s.key;
        count[s.key][best[0]]++;
        labsPerDay[best[0]]++;
        filled[best[0]] += 2;
      }
    });

    // 2. Theory hours, one subject at a time, spread over the week.
    let maxH = 0;
    subs.forEach(function (s) { maxH = Math.max(maxH, Number(s.it.theory) || 0); });

    for (let r = 0; r < maxH; r++) {
      const order = subs.slice().sort(function () { return rand() - 0.5; });
      order.forEach(function (s) {
        if ((Number(s.it.theory) || 0) <= r) return;
        const token = 'S:' + s.key;
        let best = null;
        let clash = false;
        let bestScore = -1e9;

        for (let pass = 0; pass < 2 && !best; pass++) {
          for (let d = 0; d < days; d++) {
            for (let p = 0; p < 8; p++) {
              if (grid[d][p]) continue;
              if (pass === 0 && !facOk(d, p, s.fac)) continue;
              const adj = (p > 0 && grid[d][p - 1] === token ? 1 : 0) + (p < 7 && grid[d][p + 1] === token ? 1 : 0);
              const sc = rand() * 6 - 60 * count[s.key][d] - 20 * adj - 1.5 * filled[d] - 0.3 * p;
              if (sc > bestScore) { bestScore = sc; best = [d, p]; clash = (pass === 1); }
            }
          }
        }

        if (!best) { warns.push('No free period left for ' + s.label); return; }
        grid[best[0]][best[1]] = token;
        count[s.key][best[0]]++;
        filled[best[0]]++;
        if (clash) warns.push(s.label + ': the faculty is already teaching another class on ' + DAYS[best[0]] + ' period ' + (best[1] + 1));
      });
    }

    st.grid = grid;
    st.genWarns = warns;
  }

  // ===== Checks =====
  function clashList(cls, alloc) {
    const busy = busyMap(st.classId);
    const out = [];
    for (let d = 0; d < st.days; d++) {
      for (let p = 0; p < 8; p++) {
        const t = st.grid[d][p];
        const f = facultyOf(st.classId, t);
        if (f && busy[d][p].has(f)) {
          const it = alloc.items[t.slice(2)];
          out.push(DAYS[d] + ' period ' + (p + 1) + ': ' + (it ? it.faculty : f) + ' is already teaching another class');
        }
      }
    }
    return out;
  }

  function placedCounts() {
    const c = {};
    st.grid.slice(0, st.days).forEach(function (row) {
      row.forEach(function (t) { if (t) c[t] = (c[t] || 0) + 1; });
    });
    return c;
  }

  function warnHtml(cls, alloc) {
    const any = st.grid.slice(0, st.days).some(function (row) { return row.some(function (t) { return t; }); });
    if (!any) return '';
    const list = st.genWarns.concat(clashList(cls, alloc));
    const uniq = list.filter(function (w, i) { return list.indexOf(w) === i; });
    if (!uniq.length) return '<div class="as-ok">No faculty clashes found.</div>';
    return '<div class="as-warn"><b>Please check:</b><br>' + uniq.map(function (w) { return EA.esc(w); }).join('<br>') + '</div>';
  }

  function hoursHtml(cls, alloc) {
    const c = placedCounts();
    const rows = (cls.subjects || []).map(function (s) {
      const key = A.subKey(s);
      const it = alloc.items[key];
      const th = Number(it.theory) || 0;
      const lb = Number(it.lab) || 0;
      const pth = c['S:' + key] || 0;
      const plb = c['L:' + key] || 0;
      if (!th && !lb && !pth && !plb) return '';
      return '<tr><td>' + EA.esc(it.short) + '</td><td>' + EA.esc(s.name) + '</td>' +
        '<td class="' + (pth === th ? 'as-good' : 'as-bad') + '">' + pth + ' / ' + th + '</td>' +
        '<td class="' + (plb === lb ? 'as-good' : 'as-bad') + '">' + plb + ' / ' + lb + '</td></tr>';
    }).join('');
    return '<div class="as-scroll" style="margin-top:14px"><table class="as-tbl"><thead><tr><th>Short</th><th>Subject</th><th>Theory (placed / needed)</th><th>Lab (placed / needed)</th></tr></thead><tbody>' +
      rows + '</tbody></table></div>';
  }

  // ===== Screen: editable grid =====
  function tokenList(cls, alloc) {
    const list = [['', '-']];
    (cls.subjects || []).forEach(function (s) {
      const key = A.subKey(s);
      list.push(['S:' + key, alloc.items[key].short]);
    });
    (cls.subjects || []).forEach(function (s) {
      const key = A.subKey(s);
      if ((Number(alloc.items[key].lab) || 0) > 0) list.push(['L:' + key, alloc.items[key].short + ' LAB']);
    });
    const names = [];
    alloc.fixed.forEach(function (f) { if (names.indexOf(f.name) < 0) names.push(f.name); });
    EXTRA_FIXED.forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); });
    names.forEach(function (n) { list.push(['F:' + n, n]); });
    return list;
  }

  function cellSelect(list, alloc, d, p, value) {
    let found = false;
    let html = list.map(function (o) {
      if (o[0] === value) found = true;
      return '<option value="' + A.attr(o[0]) + '"' + (o[0] === value ? ' selected' : '') + '>' + EA.esc(o[1]) + '</option>';
    }).join('');
    if (!found && value) {
      html += '<option value="' + A.attr(value) + '" selected>' + EA.esc(tokenLabel(value, alloc)) + '</option>';
    }
    return '<select class="input tt-cell" data-d="' + d + '" data-p="' + p + '">' + html + '</select>';
  }

  function editHtml(cls, alloc) {
    const list = tokenList(cls, alloc);
    const head = '<tr><th>Day</th>' + PERIOD_TIME_INDEX.map(function (ti, p) {
      return '<th>P' + (p + 1) + '<br><span class="as-time">' + EA.esc(st.meta.timings[ti]) + '</span></th>';
    }).join('') + '</tr>';
    let rows = '';
    for (let d = 0; d < st.days; d++) {
      rows += '<tr><th>' + DAYS[d].slice(0, 3) + '</th>';
      for (let p = 0; p < 8; p++) {
        const v = st.grid[d][p];
        rows += '<td class="tt-k-' + kind(v) + '">' + cellSelect(list, alloc, d, p, v) + '</td>';
      }
      rows += '</tr>';
    }
    return '<table class="tt-edit"><thead>' + head + '</thead><tbody>' + rows + '</tbody></table>';
  }

  // ===== Paper: the college format =====
  function paperHtml(cls, alloc) {
    const m = st.meta;
    const T = m.timings;
    const n = st.days;

    const info = '<table class="tt-info">' +
      '<tr><td>Year / Sem: <b>' + EA.esc(cls.year + ' / ' + cls.sem) + '</b></td><td>Department: <b>' + EA.esc(cls.dept) + '</b></td></tr>' +
      '<tr><td>Section: <b>' + EA.esc(cls.section) + '</b></td><td>Class Room: <b>' + EA.esc(cls.room) + '</b></td></tr>' +
      '<tr><td>Class In-Charge: <b>' + EA.esc(cls.incharge) + '</b></td><td>Academic Year: <b>' + EA.esc(m.academicYear) + '</b></td></tr>' +
      '<tr><td>Rev. No.: <b>' + EA.esc(m.rev) + '</b></td><td>With effect from: <b>' + EA.esc(A.fmtDate(m.effective)) + '</b></td></tr></table>';

    const head = '<tr><th rowspan="2">Day / Period</th><th>1</th><th>2</th><th rowspan="2">' + EA.esc(T[2]) + '</th><th>3</th><th>4</th>' +
      '<th rowspan="2">' + EA.esc(T[5]) + '</th><th>5</th><th>6</th><th rowspan="2">' + EA.esc(T[8]) + '</th><th>7</th><th>8</th></tr>' +
      '<tr>' + PERIOD_TIME_INDEX.map(function (ti) { return '<th>' + EA.esc(T[ti]) + '</th>'; }).join('') + '</tr>';

    let body = '';
    for (let d = 0; d < n; d++) {
      let r = '<tr><th class="tt-day">' + DAYS[d] + '</th>';
      for (let q = 0; q < 4; q++) {
        const a = st.grid[d][q * 2];
        const b = st.grid[d][q * 2 + 1];
        if (a && a === b && (a.charAt(0) === 'L' || a.charAt(0) === 'F')) {
          r += '<td colspan="2">' + EA.esc(tokenLabel(a, alloc)) + '</td>';
        } else {
          r += '<td>' + EA.esc(tokenLabel(a, alloc)) + '</td><td>' + EA.esc(tokenLabel(b, alloc)) + '</td>';
        }
        if (q < 3 && d === 0) r += '<td rowspan="' + n + '"><span class="tt-vtxt">' + BREAKS[q] + '</span></td>';
      }
      body += r + '</tr>';
    }

    const subs = cls.subjects || [];
    let theory = subs.filter(function (s) { return (Number(alloc.items[A.subKey(s)].theory) || 0) > 0; });
    if (!theory.length) theory = subs;
    const labs = subs.filter(function (s) { return (Number(alloc.items[A.subKey(s)].lab) || 0) > 0; });

    const theoryTable = '<table class="as-pt"><tr><th style="width:15%">SUB CODE</th><th>SUBJECT NAME</th><th style="width:34%">NAME OF THE FACULTY</th></tr>' +
      theory.map(function (s) {
        return '<tr><td>' + EA.esc(s.code) + '</td><td>' + EA.esc(s.name) + '</td><td>' + EA.esc(alloc.items[A.subKey(s)].faculty) + '</td></tr>';
      }).join('') + '</table>';

    const labTable = labs.length
      ? '<table class="as-pt"><tr><th style="width:15%">SUB CODE</th><th>LABORATORY NAME</th><th style="width:34%">NAME OF THE FACULTY</th></tr>' +
        labs.map(function (s) {
          return '<tr><td>' + EA.esc(s.code) + '</td><td>' + EA.esc(s.name) + '</td><td>' + EA.esc(alloc.items[A.subKey(s)].faculty) + '</td></tr>';
        }).join('') + '</table>'
      : '';

    return '<div class="as-paper tt"><div class="as-box">' +
      A.collegeHead('<div class="as-dept">DEPARTMENT OF ' + EA.esc(m.deptFull) + '</div><div class="as-title">TIME TABLE</div>') +
      info + '<table class="tt-grid"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' +
      theoryTable + labTable +
      '<div class="as-sig"><span>Dept. TT Coordinator</span><span>HoD / ' + EA.esc(cls.dept) + '</span><span>Principal</span></div>' +
    '</div></div>';
  }

  // ===== Refreshing the screen =====
  function refreshDerived() {
    const cls = A.findClass(st.classId);
    const alloc = A.getAlloc(cls);
    const w = document.getElementById('tt-warn');
    const h = document.getElementById('tt-hours');
    const pp = document.getElementById('tt-paper');
    if (w) w.innerHTML = warnHtml(cls, alloc);
    if (h) h.innerHTML = hoursHtml(cls, alloc);
    if (pp) pp.innerHTML = paperHtml(cls, alloc);
  }

  function refreshAll() {
    const cls = A.findClass(st.classId);
    const alloc = A.getAlloc(cls);
    const e = document.getElementById('tt-edit');
    if (e) e.innerHTML = editHtml(cls, alloc);
    refreshDerived();
  }

  function setVal(id, v) {
    const el = document.getElementById(id);
    if (el) el.value = v || '';
  }

  function save() {
    const all = EA.storage.get('timetables', {});
    all[st.classId] = { grid: st.grid, meta: st.meta, days: st.days, savedAt: Date.now() };
    EA.storage.set('timetables', all);
    const acts = EA.storage.get('activities', []);
    acts.unshift({ icon: 'calendar', title: 'Class timetable saved: ' + A.cname(A.findClass(st.classId)), time: Date.now() });
    EA.storage.set('activities', acts.slice(0, 8));
    EA.toast('Timetable saved');
  }

  function printIt() {
    const tag = document.createElement('style');
    tag.textContent = '@page{size:A4 landscape;margin:8mm}';
    document.head.appendChild(tag);
    const done = function () {
      tag.remove();
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    A.printTitle('Timetable-' + A.cname(A.findClass(st.classId)));
  }

  // ===== The tab =====
  function render(host) {
    ensure();

    host.onchange = function (e) {
      const t = e.target;
      if (t.id === 'tt-class') {
        st.classId = t.value;
        st.loadedFor = '';
        render(host);
      } else if (t.id === 'tt-days') {
        st.days = Number(t.value);
        refreshAll();
      } else if (t.classList.contains('tt-cell')) {
        st.grid[Number(t.dataset.d)][Number(t.dataset.p)] = t.value;
        t.parentNode.className = 'tt-k-' + kind(t.value);
        refreshDerived();
      }
    };

    host.oninput = function (e) {
      const t = e.target;
      const map = { 'tt-ay': 'academicYear', 'tt-eff': 'effective', 'tt-rev': 'rev', 'tt-dept': 'deptFull' };
      if (map[t.id]) {
        st.meta[map[t.id]] = t.value;
        refreshDerived();
      } else if (t.classList.contains('tt-time')) {
        st.meta.timings[Number(t.dataset.i)] = t.value;
        refreshDerived();
      }
    };

    host.onclick = function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      const cls = A.findClass(st.classId);

      if (b.id === 'tt-gen' || b.id === 'tt-regen') {
        const alloc = A.getAlloc(cls);
        let total = 0;
        (cls.subjects || []).forEach(function (s) {
          const it = alloc.items[A.subKey(s)];
          total += (Number(it.theory) || 0) + (Number(it.lab) || 0);
        });
        if (!total) { EA.toast('Set the hours in Subject Allocation first'); return; }
        if (b.id === 'tt-regen') st.seed++;
        generate();
        refreshAll();
        EA.toast('Timetable ready. You can change any cell.');
      } else if (b.id === 'tt-clear') {
        st.grid = emptyGrid();
        st.genWarns = [];
        refreshAll();
      } else if (b.id === 'tt-save') {
        save();
      } else if (b.id === 'tt-print') {
        printIt();
      }
    };

    const cls = A.findClass(st.classId);
    if (!(cls.subjects || []).length) {
      host.innerHTML = '<div class="card as-noprint"><div class="att-controls">' +
        A.field('tt-class', 'Class', A.sel('tt-class', A.classOptions(st.classId))) + '</div></div>' +
        '<div class="card cls-empty" style="margin-top:20px"><h3>No subjects in this class</h3>' +
        '<p>Add subjects and faculty in My Classes (use Edit on the class).</p>' +
        '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
      return;
    }

    host.innerHTML =
      '<div class="card as-noprint"><div class="att-controls">' +
        A.field('tt-class', 'Class', A.sel('tt-class', A.classOptions(st.classId))) +
        A.field('tt-days', 'Days per week', A.sel('tt-days',
          '<option value="6"' + (st.days === 6 ? ' selected' : '') + '>6 (Mon - Sat)</option>' +
          '<option value="5"' + (st.days === 5 ? ' selected' : '') + '>5 (Mon - Fri)</option>')) +
        A.field('tt-ay', 'Academic year', '<input class="input" id="tt-ay" type="text" />') +
        A.field('tt-eff', 'With effect from', '<input class="input" id="tt-eff" type="date" />') +
        A.field('tt-rev', 'Rev. No. (optional)', '<input class="input" id="tt-rev" type="text" />') +
        A.field('tt-dept', 'Department full name', '<input class="input" id="tt-dept" type="text" />') +
      '</div>' +
      '<details style="margin-top:14px"><summary style="cursor:pointer;font-weight:600;color:var(--primary)">Period timings (change if your college uses other times)</summary>' +
        '<div class="as-grid2" style="margin-top:10px">' +
        TIME_LABELS.map(function (l, i) {
          return '<div class="field"><label>' + l + '</label><input class="input tt-time" data-i="' + i + '" type="text" /></div>';
        }).join('') + '</div></details>' +
      '<div class="btn-row" style="margin-top:16px">' +
        '<button class="btn btn-primary" id="tt-gen">Generate timetable</button>' +
        '<button class="btn btn-outline" id="tt-regen">Try a different one</button>' +
        '<button class="btn btn-outline" id="tt-save">Save</button>' +
        '<button class="btn btn-outline" id="tt-print">Print / Save PDF</button>' +
        '<button class="btn btn-danger" id="tt-clear">Clear all</button>' +
      '</div>' +
      '<p class="ai-note" style="margin-top:8px">The timetable uses the hours and faculty from Subject Allocation. ' +
        'It keeps one subject from repeating too often in a day, puts labs in 2-period blocks and avoids a faculty teaching two classes at the same time.</p></div>' +
      '<div id="tt-warn" class="as-noprint"></div>' +
      '<div class="card as-noprint" style="margin-top:20px"><div class="card-head"><h3>Timetable grid</h3><span>Change any cell with the drop-down</span></div>' +
        '<div class="as-scroll" id="tt-edit"></div><div id="tt-hours"></div></div>' +
      '<div class="as-paper-wrap" id="tt-paper"></div>';

    setVal('tt-ay', st.meta.academicYear);
    setVal('tt-eff', st.meta.effective);
    setVal('tt-rev', st.meta.rev);
    setVal('tt-dept', st.meta.deptFull);
    host.querySelectorAll('.tt-time').forEach(function (inp) {
      inp.value = st.meta.timings[Number(inp.dataset.i)] || '';
    });
    refreshAll();
  }

  EA.assistantTabs.timetable = { render: render };
})();