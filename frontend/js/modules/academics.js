// Academic Management: enter marks, see results and grades, track each student's progress.
(function () {
  const EA = window.EduAssist;

  const COLLEGE_NAME = 'RENGANAYAGI VARATHARAJ College of Engineering';
  const PASS_PCT = 50;
  const LOW_ATT = 75;
  const PRESETS = ['IAT 1', 'IAT 2', 'IAT 3', 'IAT 4', 'Model Exam', 'Assignment', 'Lab Internal', 'Other'];
  const GRADES = [[91, 'O'], [81, 'A+'], [71, 'A'], [61, 'B+'], [50, 'B']];

  let tab = 'enter';
  let ent = { classId: '', subjectKey: '', preset: 'IAT 1', custom: '', max: 100, date: '', vals: {}, ab: {}, existed: false, loadedFor: '' };
  let res = { classId: '', subjectKey: '', name: '' };
  let prog = { classId: '', stu: 0 };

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

  function gradeOf(pct) {
    for (let i = 0; i < GRADES.length; i++) {
      if (pct >= GRADES[i][0]) return GRADES[i][1];
    }
    return 'RA';
  }

  function gradeBadge(g) {
    return '<span class="grade grade-' + g.replace('+', 'plus') + '">' + EA.esc(g) + '</span>';
  }

  function classes() { return EA.getClasses ? EA.getClasses() : EA.storage.get('classes', []); }
  function findClass(id) { return classes().find(function (c) { return c.id === id; }); }
  function cname(c) { return c ? (EA.className ? EA.className(c) : c.year + ' Year ' + c.dept) : 'Deleted class'; }
  function subsOf(classId) { const c = findClass(classId); return c && c.subjects ? c.subjects : []; }
  function subKey(s) { return s.code || s.name; }
  function subLabel(s) { return (s.code ? s.code + ' - ' : '') + s.name; }
  function stuKey(s) { return (s.roll || '') + '|' + s.name; }
  function markRecords() { return EA.storage.get('marks', []); }

  function byDate(a, b) {
    return (a.date || '').localeCompare(b.date || '') || String(a.name).localeCompare(String(b.name));
  }

  function recordsFor(classId, subjectKey) {
    return markRecords().filter(function (r) { return r.classId === classId && r.subjectKey === subjectKey; }).sort(byDate);
  }

  function pill(css, num, label) {
    return '<div class="att-pill ' + css + '"><b>' + num + '</b>' + label + '</div>';
  }

  function field(id, label, control) {
    return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + '</div>';
  }
  function sel(id, html) { return '<select class="input" id="' + id + '">' + html + '</select>'; }

  function opts(list, selected) {
    return list.map(function (v) {
      return '<option' + (v === selected ? ' selected' : '') + '>' + EA.esc(v) + '</option>';
    }).join('');
  }

  function classOptions(selectedId) {
    return classes().map(function (c) {
      return '<option value="' + EA.esc(c.id) + '"' + (c.id === selectedId ? ' selected' : '') + '>' + EA.esc(cname(c)) + '</option>';
    }).join('');
  }

  function subjectOptions(classId, selectedKey) {
    const subs = subsOf(classId);
    if (!subs.length) return '<option value="">No subjects. Add them in My Classes</option>';
    return subs.map(function (s, i) {
      return '<option value="' + i + '"' + (subKey(s) === selectedKey ? ' selected' : '') + '>' + EA.esc(subLabel(s)) + '</option>';
    }).join('');
  }

  function keyFromIndex(classId, v) {
    const s = subsOf(classId)[Number(v)];
    return s ? subKey(s) : '';
  }

  function fixClassSubject(o) {
    const list = classes();
    if (!list.some(function (c) { return c.id === o.classId; })) { o.classId = list[0].id; o.subjectKey = ''; }
    const subs = subsOf(o.classId);
    if (!subs.some(function (s) { return subKey(s) === o.subjectKey; })) {
      o.subjectKey = subs.length ? subKey(subs[0]) : '';
    }
  }

  function logActivity(text) {
    const acts = EA.storage.get('activities', []);
    acts.unshift({ icon: 'award', title: text, time: Date.now() });
    EA.storage.set('activities', acts.slice(0, 8));
  }

  function noSubjectsHtml() {
    return '<div class="card cls-empty" style="margin-top:20px"><h3>No subjects in this class</h3>' +
      '<p>Add subjects in My Classes (use Edit on the class).</p>' +
      '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
  }

  // ===== Tab 1: Enter marks =====
  function entName() { return ent.preset === 'Other' ? String(ent.custom || '').trim() : ent.preset; }
  function entId() { return ent.classId + '|' + ent.subjectKey + '|' + entName(); }

  function loadEntry() {
    const id = entId();
    const rec = markRecords().find(function (r) { return r.id === id; });
    const cls = findClass(ent.classId);
    ent.vals = {};
    ent.ab = {};
    (cls ? cls.students : []).forEach(function (s) {
      const k = stuKey(s);
      const v = rec ? rec.marks[k] : undefined;
      if (v === 'AB') { ent.ab[k] = true; ent.vals[k] = ''; }
      else { ent.ab[k] = false; ent.vals[k] = v === undefined ? '' : String(v); }
    });
    if (rec) { ent.max = rec.max; ent.date = rec.date; }
    ent.existed = !!rec;
    ent.loadedFor = id;
  }

  function entryHtml() {
    fixClassSubject(ent);
    if (!ent.date) ent.date = todayInput();
    if (ent.loadedFor !== entId()) loadEntry();
    const cls = findClass(ent.classId);

    const controls = '<div class="card ac-no-print"><div class="att-controls">' +
      field('e-class', 'Class', sel('e-class', classOptions(ent.classId))) +
      field('e-subject', 'Subject', sel('e-subject', subjectOptions(ent.classId, ent.subjectKey))) +
      field('e-name', 'Assessment', sel('e-name', opts(PRESETS, ent.preset))) +
      (ent.preset === 'Other' ? field('e-custom', 'Assessment name', '<input class="input" id="e-custom" type="text" />') : '') +
      field('e-max', 'Maximum marks', '<input class="input" id="e-max" type="number" min="1" />') +
      field('e-date', 'Date', '<input class="input" id="e-date" type="date" />') +
      '</div></div>';

    if (!subsOf(ent.classId).length) return controls + noSubjectsHtml();
    if (!cls.students.length) {
      return controls + '<div class="card cls-empty" style="margin-top:20px"><h3>No students in this class</h3>' +
        '<p>Add the student list in My Classes (use Edit on the class).</p>' +
        '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
    }

    const hint = ent.existed ? 'Marks saved earlier for this assessment. You are editing them.' : 'Type the marks. Tick AB for absent students.';
    return controls + '<div class="card ac-no-print" style="margin-top:20px">' +
      '<p class="att-roll" style="margin-bottom:10px">' + hint + ' &nbsp; <b id="e-count"></b></p>' +
      '<div class="btn-row"><button class="btn btn-primary" id="e-save">Save marks</button></div>' +
      '<div id="e-list"></div>' +
      '<div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" id="e-save2">Save marks</button></div>' +
    '</div>';
  }

  function fillEntry() {
    const c = document.getElementById('e-custom');
    if (c) c.value = ent.custom || '';
    const m = document.getElementById('e-max');
    if (m) m.value = ent.max;
    const d = document.getElementById('e-date');
    if (d) d.value = ent.date;

    const host = document.getElementById('e-list');
    if (!host) return;
    const students = findClass(ent.classId).students;

    host.innerHTML = students.map(function (s, i) {
      return '<div class="ac-row"><div><div class="att-name">' + (i + 1) + '. ' + EA.esc(s.name) + '</div>' +
        (s.roll ? '<div class="att-roll">' + EA.esc(s.roll) + '</div>' : '') + '</div>' +
        '<div class="ac-entry"><input class="input ac-input" type="number" min="0" step="0.5" placeholder="Marks" data-i="' + i + '" />' +
        '<label class="ac-ab"><input type="checkbox" data-ab="' + i + '" /> AB</label></div></div>';
    }).join('');

    host.querySelectorAll('.ac-input').forEach(function (inp) {
      const k = stuKey(students[Number(inp.dataset.i)]);
      inp.value = ent.vals[k];
      inp.disabled = !!ent.ab[k];
    });
    host.querySelectorAll('[data-ab]').forEach(function (cb) {
      cb.checked = !!ent.ab[stuKey(students[Number(cb.dataset.ab)])];
    });
    updateCount();
  }

  function updateCount() {
    const el = document.getElementById('e-count');
    if (!el) return;
    const students = findClass(ent.classId).students;
    let done = 0;
    students.forEach(function (s) {
      const k = stuKey(s);
      if (ent.ab[k] || String(ent.vals[k] || '').trim() !== '') done++;
    });
    el.textContent = done + ' of ' + students.length + ' filled';
  }

  function saveEntry() {
    const cls = findClass(ent.classId);
    const sub = subsOf(ent.classId).find(function (s) { return subKey(s) === ent.subjectKey; });
    const name = entName();
    const max = Number(ent.max);
    if (!cls || !sub) { EA.toast('Choose a class and subject'); return; }
    if (!name) { EA.toast('Type the assessment name'); return; }
    if (!(max > 0)) { EA.toast('Maximum marks must be more than 0'); return; }

    const marks = {};
    let missing = 0;
    let bad = 0;
    cls.students.forEach(function (s) {
      const k = stuKey(s);
      if (ent.ab[k]) { marks[k] = 'AB'; return; }
      const raw = String(ent.vals[k] === undefined ? '' : ent.vals[k]).trim();
      if (raw === '') { missing++; return; }
      const n = Number(raw);
      if (isNaN(n) || n < 0 || n > max) { bad++; return; }
      marks[k] = n;
    });
    if (bad) { EA.toast(bad + ' marks are below 0 or above the maximum'); return; }
    if (missing) { EA.toast('Type marks or tick AB for ' + missing + ' students'); return; }

    const id = entId();
    const list = markRecords();
    const rec = {
      id: id, classId: ent.classId, subjectKey: ent.subjectKey, subjectLabel: subLabel(sub),
      name: name, max: max, date: ent.date, marks: marks, savedAt: Date.now()
    };
    const i = list.findIndex(function (r) { return r.id === id; });
    if (i >= 0) {
      list[i] = rec;
    } else {
      list.push(rec);
      logActivity('Marks entered: ' + name + ' - ' + subLabel(sub));
    }
    EA.storage.set('marks', list);
    ent.existed = true;
    EA.toast('Marks saved');
    renderBody();
  }

  // ===== Tab 2: Results =====
  function resultsHtml() {
    fixClassSubject(res);
    const cls = findClass(res.classId);
    const recs = recordsFor(res.classId, res.subjectKey);
    if (!recs.some(function (r) { return r.name === res.name; })) res.name = recs.length ? recs[0].name : '';
    const rec = recs.find(function (r) { return r.name === res.name; });

    const controls = '<div class="card ac-no-print"><div class="att-controls">' +
      field('r-class', 'Class', sel('r-class', classOptions(res.classId))) +
      field('r-subject', 'Subject', sel('r-subject', subjectOptions(res.classId, res.subjectKey))) +
      field('r-name', 'Assessment', sel('r-name', recs.length ? opts(recs.map(function (r) { return r.name; }), res.name) : '<option>No marks saved yet</option>')) +
      '</div></div>';

    if (!subsOf(res.classId).length) return controls + noSubjectsHtml();
    if (!rec) {
      return controls + '<div class="card cls-empty" style="margin-top:20px"><h3>No marks saved yet</h3>' +
        '<p>Use the Enter Marks tab first.</p></div>';
    }

    let appeared = 0;
    let passed = 0;
    let absent = 0;
    let sum = 0;
    let hi = null;
    let lo = null;

    const rows = cls.students.map(function (s, i) {
      const v = rec.marks[stuKey(s)];
      let cells;
      if (v === undefined) {
        cells = '<td>-</td><td>-</td><td>-</td><td>-</td>';
      } else if (v === 'AB') {
        absent++;
        cells = '<td>AB</td><td>-</td><td>' + gradeBadge('AB') + '</td><td>Absent</td>';
      } else {
        const pct = v / rec.max * 100;
        const ok = pct >= PASS_PCT;
        appeared++;
        if (ok) passed++;
        sum += pct;
        hi = hi === null ? v : Math.max(hi, v);
        lo = lo === null ? v : Math.min(lo, v);
        cells = '<td>' + v + ' / ' + rec.max + '</td><td>' + pct.toFixed(1) + '%</td><td>' + gradeBadge(gradeOf(pct)) + '</td>' +
          '<td class="' + (ok ? 'pct-ok' : 'pct-low') + '">' + (ok ? 'Pass' : 'RA') + '</td>';
      }
      return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(s.roll) + '</td><td>' + EA.esc(s.name) + '</td>' + cells + '</tr>';
    }).join('');

    const avg = appeared ? (sum / appeared).toFixed(1) + '%' : '-';
    const passPct = appeared ? Math.round(passed / appeared * 100) + '%' : '-';

    return controls + '<div class="card" style="margin-top:20px">' +
      '<div style="text-align:center;margin-bottom:16px">' +
        '<div style="font-size:18px;font-weight:800">' + EA.esc(COLLEGE_NAME) + '</div>' +
        '<div style="font-weight:700;margin-top:2px">' + EA.esc(rec.name) + ' - Result Analysis</div>' +
        '<div class="att-roll">' + EA.esc(cname(cls)) + ' &middot; ' + EA.esc(rec.subjectLabel) + ' &middot; Max marks ' + rec.max +
          (rec.date ? ' &middot; ' + EA.esc(fmtDate(rec.date)) : '') + '</div></div>' +
      '<div class="att-summary">' + pill('', appeared, 'Appeared') + pill('p', passed, 'Passed') +
        pill('a', appeared - passed, 'RA') + pill('l', absent, 'Absent') + pill('od', passPct, 'Pass %') + '</div>' +
      '<div class="ac-scroll"><table class="att-table"><thead><tr>' +
        '<th>#</th><th>Roll No</th><th>Name</th><th>Marks</th><th>%</th><th>Grade</th><th>Result</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="att-roll" style="margin-top:12px">Class average: <b>' + avg + '</b> &middot; Highest: <b>' + (hi === null ? '-' : hi) +
        '</b> &middot; Lowest: <b>' + (lo === null ? '-' : lo) + '</b> &middot; Pass mark: ' + PASS_PCT +
        '%. Grades: O 91+, A+ 81+, A 71+, B+ 61+, B 50+, RA below 50.</p>' +
      '<div class="btn-row ac-no-print" style="margin-top:12px">' +
        '<button class="btn btn-primary" id="r-print">Print / Save PDF</button>' +
        '<button class="btn btn-outline" id="r-edit">Edit marks</button>' +
        '<button class="btn btn-danger" id="r-del">Delete this assessment</button>' +
      '</div></div>';
  }

  // ===== Tab 3: Student progress =====
  function attendancePct(classId, k) {
    let total = 0;
    let ok = 0;
    EA.storage.get('attendance', []).forEach(function (r) {
      if (r.classId !== classId) return;
      const v = r.marks[k];
      if (v) { total++; if (v === 'P' || v === 'OD' || v === 'L') ok++; }
    });
    return total ? ok / total * 100 : null;
  }

  function progressHtml() {
    const list = classes();
    if (!list.some(function (c) { return c.id === prog.classId; })) { prog.classId = list[0].id; prog.stu = 0; }
    const cls = findClass(prog.classId);
    const students = cls.students || [];
    if (prog.stu >= students.length) prog.stu = 0;

    const controls = '<div class="card ac-no-print"><div class="att-controls">' +
      field('p-class', 'Class', sel('p-class', classOptions(prog.classId))) +
      field('p-student', 'Student', sel('p-student', students.map(function (s, i) {
        return '<option value="' + i + '"' + (i === prog.stu ? ' selected' : '') + '>' + EA.esc((s.roll ? s.roll + ' - ' : '') + s.name) + '</option>';
      }).join(''))) + '</div></div>';

    if (!students.length) {
      return controls + '<div class="card cls-empty" style="margin-top:20px"><h3>No students in this class</h3>' +
        '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
    }

    const s = students[prog.stu];
    const k = stuKey(s);
    const entries = markRecords().filter(function (r) { return r.classId === prog.classId && r.marks[k] !== undefined; }).sort(byDate);
    const scored = entries.filter(function (r) { return r.marks[k] !== 'AB'; }).map(function (r) {
      return { rec: r, pct: r.marks[k] / r.max * 100 };
    });
    const att = attendancePct(prog.classId, k);

    if (!entries.length) {
      return controls + '<div class="card" style="margin-top:20px"><h3>' + EA.esc(s.name) + '</h3>' +
        '<p class="att-roll">No marks entered for this student yet.</p>' +
        (att !== null ? '<p class="att-roll">Attendance: <b>' + att.toFixed(1) + '%</b></p>' : '') + '</div>';
    }

    const pcts = scored.map(function (x) { return x.pct; });
    const avg = pcts.length ? pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length : null;
    const best = pcts.length ? Math.max.apply(null, pcts) : null;
    const worst = pcts.length ? Math.min.apply(null, pcts) : null;
    const f1 = function (v) { return v === null ? '-' : v.toFixed(1) + '%'; };

    const bars = scored.map(function (x) {
      return '<div class="trend-col"><span class="trend-val">' + x.pct.toFixed(0) + '%</span>' +
        '<div class="trend-bar' + (x.pct < PASS_PCT ? ' low' : '') + '" style="height:' + Math.max(4, Math.round(x.pct * 1.1)) + 'px"></div>' +
        '<span class="trend-lbl">' + EA.esc(x.rec.subjectKey) + '<br>' + EA.esc(x.rec.name) + '</span></div>';
    }).join('');

    const rows = entries.map(function (r) {
      const v = r.marks[k];
      if (v === 'AB') {
        return '<tr><td>' + EA.esc(r.subjectLabel) + '</td><td>' + EA.esc(r.name) + '</td><td>' + EA.esc(fmtDate(r.date)) +
          '</td><td>AB</td><td>-</td><td>' + gradeBadge('AB') + '</td></tr>';
      }
      const pct = v / r.max * 100;
      return '<tr><td>' + EA.esc(r.subjectLabel) + '</td><td>' + EA.esc(r.name) + '</td><td>' + EA.esc(fmtDate(r.date)) +
        '</td><td>' + v + ' / ' + r.max + '</td><td class="' + (pct < PASS_PCT ? 'pct-low' : 'pct-ok') + '">' +
        pct.toFixed(1) + '%</td><td>' + gradeBadge(gradeOf(pct)) + '</td></tr>';
    }).join('');

    return controls + '<div class="card" style="margin-top:20px">' +
      '<div class="card-head"><h3>' + EA.esc(s.name) + '</h3><span>' + EA.esc(s.roll) + ' &middot; ' + EA.esc(cname(cls)) + '</span></div>' +
      '<div class="att-summary">' + pill('', scored.length, 'Assessments') + pill('p', f1(avg), 'Average') +
        pill('od', f1(best), 'Best') + pill('l', f1(worst), 'Lowest') +
        pill(att !== null && att < LOW_ATT ? 'a' : 'p', att === null ? '-' : att.toFixed(1) + '%', 'Attendance') + '</div>' +
      (bars ? '<div class="trend">' + bars + '</div>' : '') +
      '<div class="ac-scroll" style="margin-top:14px"><table class="att-table"><thead><tr>' +
        '<th>Subject</th><th>Assessment</th><th>Date</th><th>Marks</th><th>%</th><th>Grade</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<div class="btn-row ac-no-print" style="margin-top:12px"><button class="btn btn-primary" id="p-print">Print / Save PDF</button></div>' +
    '</div>';
  }

  // ===== Page =====
  function emptyHtml() {
    return '<div class="card cls-empty"><h3>Add your class first</h3>' +
      '<p>Academic Management uses the students and subjects you enter in My Classes.</p>' +
      '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
  }

  function renderBody() {
    const body = document.getElementById('ac-body');
    if (!body) return;
    document.querySelectorAll('.att-tabs .tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    if (!classes().length) { body.innerHTML = emptyHtml(); return; }

    if (tab === 'enter') {
      body.innerHTML = entryHtml();
      fillEntry();
    } else if (tab === 'results') {
      body.innerHTML = resultsHtml();
    } else {
      body.innerHTML = tab === 'analysis' ? (EA.analysisHtml ? EA.analysisHtml() : '<div class="card">analysis.js is missing</div>') : progressHtml();
    }
  }

  function printWithTitle(title) {
    const old = document.title;
    document.title = String(title).replace(/[\/\\:*?"<>|\s]+/g, '-').slice(0, 60);
    window.print();
    setTimeout(function () { document.title = old; }, 600);
  }

  function onInput(e) {
    if (e.target.classList.contains('ac-input')) {
      const students = findClass(ent.classId).students;
      ent.vals[stuKey(students[Number(e.target.dataset.i)])] = e.target.value;
      updateCount();
    }
  }

  function onChange(e) {
    const t = e.target;
    const id = t.id;

    if (t.dataset.ab !== undefined) {
      const students = findClass(ent.classId).students;
      ent.ab[stuKey(students[Number(t.dataset.ab)])] = t.checked;
      const inp = document.querySelector('.ac-input[data-i="' + t.dataset.ab + '"]');
      if (inp) inp.disabled = t.checked;
      updateCount();
    } else if (id === 'e-class') { ent.classId = t.value; ent.subjectKey = ''; renderBody(); }
    else if (id === 'e-subject') { ent.subjectKey = keyFromIndex(ent.classId, t.value); renderBody(); }
    else if (id === 'e-name') { ent.preset = t.value; renderBody(); }
    else if (id === 'e-custom') { ent.custom = t.value; renderBody(); }
    else if (id === 'e-max') { ent.max = t.value; }
    else if (id === 'e-date') { ent.date = t.value; }
    else if (id === 'r-class') { res.classId = t.value; res.subjectKey = ''; res.name = ''; renderBody(); }
    else if (id === 'r-subject') { res.subjectKey = keyFromIndex(res.classId, t.value); res.name = ''; renderBody(); }
    else if (id === 'r-name') { res.name = t.value; renderBody(); }
    else if (id === 'p-class') { prog.classId = t.value; prog.stu = 0; renderBody(); }
    else if (id === 'p-student') { prog.stu = Number(t.value); renderBody(); }
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'e-save' || b.id === 'e-save2') {
      saveEntry();
    } else if (b.id === 'r-print') {
      printWithTitle('Result-' + res.name + '-' + res.subjectKey);
    } else if (b.id === 'p-print') {
      const st = (findClass(prog.classId).students || [])[prog.stu];
      printWithTitle('Progress-' + (st ? st.name : 'Student'));
    } else if (b.id === 'r-edit') {
      const rec = recordsFor(res.classId, res.subjectKey).find(function (r) { return r.name === res.name; });
      if (rec) {
        ent.classId = rec.classId;
        ent.subjectKey = rec.subjectKey;
        if (PRESETS.indexOf(rec.name) >= 0 && rec.name !== 'Other') { ent.preset = rec.name; ent.custom = ''; }
        else { ent.preset = 'Other'; ent.custom = rec.name; }
        ent.loadedFor = '';
        tab = 'enter';
        renderBody();
      }
    } else if (b.id === 'r-del') {
      if (confirm('Delete these marks?')) {
        const id = res.classId + '|' + res.subjectKey + '|' + res.name;
        EA.storage.set('marks', markRecords().filter(function (r) { return r.id !== id; }));
        res.name = '';
        renderBody();
      }
    }
  }

  EA.registerModule('academics', {
    render: function (view) {
      ent.loadedFor = '';
      view.innerHTML =
        '<div class="att-tabs ac-no-print">' +
          '<button class="tab-btn" data-tab="enter">Enter Marks</button>' +
          '<button class="tab-btn" data-tab="results">Results</button>' +
          '<button class="tab-btn" data-tab="progress">Student Progress</button>' +
          '<button class="tab-btn" data-tab="analysis">Result Analysis</button>' +
        '</div><div id="ac-body"></div>';

      view.querySelector('.att-tabs').addEventListener('click', function (e) {
        const b = e.target.closest('.tab-btn');
        if (!b) return;
        tab = b.dataset.tab;
        renderBody();
      });

      const body = document.getElementById('ac-body');
      body.addEventListener('input', onInput);
      body.addEventListener('change', onChange);
      body.addEventListener('click', onClick);
      renderBody();
    }
  });
})();