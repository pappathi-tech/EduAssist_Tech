// Exam Timetable Generator: builds an exam schedule circular in the college format.
(function () {
  const EA = window.EduAssist;

  // ===== College details. Edit here if anything is wrong. =====
  const COLLEGE = {
    name1: 'RENGANAYAGI VARATHARAJ',
    name2: 'College of Engineering',
    tagline: '(Where Quality and Discipline Matter)',
    address: 'Salvarpatti, Sivakasi - 626128',
    approval: 'Approved by AICTE, New Delhi & Affiliated to Anna University, Chennai',
    refPrefix: 'RVCE/Academics/2026-27/',
    signer: 'Principal',
    copyTo: [
      'All Heads of the Departments (AI&DS, CSE, ECE, EEE & MECH S&H)',
      'Controller of Examinations',
      'IQAC Office',
      'Office File'
    ]
  };

  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const SESSION_ORDER = { FN: 0, AN: 1 };
  const DEFAULT_INSTRUCTIONS = [
    'Students are advised to prepare thoroughly for the examinations.',
    'All students must report to the examination hall on time and carry their College ID Card.',
    'Any student unable to attend the examination due to valid reasons shall inform the respective HoD in advance.',
    'The rescheduled test for Placement Training students will be conducted only with the approval of the respective department.'
  ];

  let state = null;

  // ===== Small helpers =====
  function pad(n) { return String(n).padStart(2, '0'); }

  function toInput(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function todayInput() { return toInput(new Date()); }

  function fmtDate(v) {
    if (!v) return '';
    const p = v.split('-');
    return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : v;
  }

  function dayName(v) {
    if (!v) return '';
    const p = v.split('-');
    if (p.length !== 3) return '';
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? '' : DAYS[d.getDay()];
  }

  function lines(text) {
    return String(text || '').split('\n')
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  function rich(text) {
    return EA.esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  }

  function emptyRow() {
    return { date: '', session: 'FN', code: '', name: '', cls: '', portion: '' };
  }

  function newDraft() {
    const used = EA.storage.get('circulars', []).length + EA.storage.get('examTimetables', []).length;
    return {
      id: null,
      ref: COLLEGE.refPrefix + String(used + 1).padStart(3, '0'),
      date: todayInput(),
      subject: 'INTERNAL ASSESSMENT TEST (IAT) SCHEDULE',
      intro: 'All students are hereby informed that the Internal Assessment Tests (IAT) will be conducted as per the following schedule.',
      classInfo: '',
      subjectsText: '',
      startDate: '',
      session: 'FN',
      gap: 0,
      skipSat: false,
      fnTime: '10.00 AM - 12.00 Noon',
      anTime: '02.00 PM - 04.00 PM',
      rows: [],
      instructions: DEFAULT_INSTRUCTIONS.join('\n'),
      closing: 'All students are instructed to adhere to the above schedule and attend the examinations without fail.',
      signer: COLLEGE.signer,
      copyTo: COLLEGE.copyTo.join('\n')
    };
  }

  // ===== Subjects text -> list =====
  function parseSubjects(text) {
    return lines(text).map(function (line) {
      const m = line.match(/^([A-Za-z]*\d[A-Za-z0-9]*)\s*[-:,]\s*(.+)$/);
      return m ? { code: m[1], name: m[2].trim() } : { code: '', name: line };
    });
  }

  // ===== Generate dates (Sundays skipped) =====
  function generate() {
    const subs = parseSubjects(state.subjectsText);
    if (!subs.length) { EA.toast('Type the subjects first'); return; }
    if (!state.startDate) { EA.toast('Choose the first exam date'); return; }

    const p = state.startDate.split('-');
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    const gap = Math.max(0, Number(state.gap) || 0);
    const rows = [];

    subs.forEach(function (s) {
      while (d.getDay() === 0 || (state.skipSat && d.getDay() === 6)) {
        d.setDate(d.getDate() + 1);
      }
      rows.push({ date: toInput(d), session: state.session, code: s.code, name: s.name, cls: '', portion: '' });
      d.setDate(d.getDate() + 1 + gap);
    });

    state.rows = rows;
    renderRows();
    renderPaper();
    EA.toast(rows.length + ' exams scheduled');
  }

  function sortedRows() {
    return state.rows.slice().sort(function (a, b) {
      const byDate = (a.date || '9999').localeCompare(b.date || '9999');
      if (byDate !== 0) return byDate;
      return (SESSION_ORDER[a.session] || 0) - (SESSION_ORDER[b.session] || 0);
    });
  }

  // ===== Clash check =====
  function warnings() {
    const out = [];
    const seen = {};
    state.rows.forEach(function (r, i) {
      if (!r.date) { out.push('Row ' + (i + 1) + ': date is missing'); return; }
      if (dayName(r.date) === 'Sunday') {
        out.push('Row ' + (i + 1) + ': ' + fmtDate(r.date) + ' is a Sunday');
      }
      const key = r.date + '|' + r.session + '|' + String(r.cls || '').trim().toLowerCase();
      if (seen[key] !== undefined) {
        out.push('Rows ' + (seen[key] + 1) + ' and ' + (i + 1) + ': two exams on ' + fmtDate(r.date) + ' (' + r.session + ')');
      } else {
        seen[key] = i;
      }
    });
    return out;
  }

  function renderWarnings() {
    const host = document.getElementById('tt-warn-host');
    if (!host) return;
    if (!state.rows.length) { host.innerHTML = ''; return; }
    const w = warnings();
    host.innerHTML = w.length
      ? '<div class="tt-warn"><b>Please check:</b><br>' + w.map(function (x) { return EA.esc(x); }).join('<br>') + '</div>'
      : '<div class="tt-ok">No clashes found.</div>';
  }

  // ===== The paper =====
  function logoBox(key) {
    const logos = EA.storage.get('circularLogos', {});
    return logos[key]
      ? '<div class="lh-logo"><img src="' + logos[key] + '" alt="logo"></div>'
      : '<div class="lh-logo empty">Logo</div>';
  }

  function tableHtml() {
    const rows = sortedRows().filter(function (r) { return r.date || r.code || r.name; });
    if (!rows.length) return '';
    const showCls = rows.some(function (r) { return String(r.cls || '').trim(); });
    const showPortion = rows.some(function (r) { return String(r.portion || '').trim(); });

    const head = '<tr><th>Date</th><th>Day</th><th>Session &amp; Time</th><th>Course Code</th><th>Course Name</th>' +
      (showCls ? '<th>Class</th>' : '') + (showPortion ? '<th>Portion Covered</th>' : '') + '</tr>';

    const body = rows.map(function (r) {
      const time = r.session === 'AN' ? state.anTime : state.fnTime;
      return '<tr>' +
        '<td class="nw">' + EA.esc(fmtDate(r.date)) + '</td>' +
        '<td>' + EA.esc(dayName(r.date)) + '</td>' +
        '<td><b>' + EA.esc(r.session) + '</b>' + (time ? '<br>' + EA.esc(time) : '') + '</td>' +
        '<td class="nw">' + EA.esc(r.code) + '</td>' +
        '<td>' + EA.esc(r.name) + '</td>' +
        (showCls ? '<td>' + EA.esc(r.cls) + '</td>' : '') +
        (showPortion ? '<td>' + EA.esc(r.portion) + '</td>' : '') +
      '</tr>';
    }).join('');

    return '<table class="c-table">' + head + body + '</table>';
  }

  function paperHtml(d) {
    const instr = lines(d.instructions);
    const copy = lines(d.copyTo);

    return '<div class="paper">' +
      '<div class="lh">' + logoBox('left') +
        '<div class="lh-center">' +
          '<div class="lh-name">' + EA.esc(COLLEGE.name1) + '</div>' +
          '<div class="lh-sub">' + EA.esc(COLLEGE.name2) + '</div>' +
          '<div class="lh-tag">' + EA.esc(COLLEGE.tagline) + '</div>' +
          '<div class="lh-addr">' + EA.esc(COLLEGE.address) + '</div>' +
          '<div class="lh-appr">' + EA.esc(COLLEGE.approval) + '</div>' +
        '</div>' + logoBox('right') +
      '</div>' +
      '<div class="ref-row"><span>Ref. No.: ' + EA.esc(d.ref) + '</span>' +
        '<span>Date: ' + EA.esc(fmtDate(d.date)) + '</span></div>' +
      '<div class="c-title">Circular</div>' +
      (d.subject ? '<div class="c-sub">' + rich(d.subject) + '</div>' : '') +
      '<div class="c-body">' +
        String(d.intro || '').split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(Boolean)
          .map(function (p) { return '<p>' + rich(p) + '</p>'; }).join('') +
      '</div>' +
      (d.classInfo ? '<div class="c-class">' + EA.esc(d.classInfo) + '</div>' : '') +
      tableHtml() +
      (instr.length
        ? '<div class="c-instr"><h4>Instructions to Students</h4><ol>' +
            instr.map(function (s) { return '<li>' + EA.esc(s) + '</li>'; }).join('') + '</ol></div>'
        : '') +
      (d.closing ? '<div class="c-closing">' + rich(d.closing) + '</div>' : '') +
      '<div class="c-sign"><div><div class="sign-space"></div>' + EA.esc(d.signer) + '</div></div>' +
      (copy.length
        ? '<div class="c-copy">Copy To :<ol>' +
            copy.map(function (c) { return '<li>' + EA.esc(c) + '</li>'; }).join('') + '</ol></div>'
        : '') +
    '</div>';
  }

  function renderPaper() {
    const host = document.getElementById('paper-host');
    if (host) host.innerHTML = paperHtml(state);
    renderWarnings();
  }

  // ===== Exam rows editor =====
  function renderRows() {
    const host = document.getElementById('tt-rows');
    if (!host) return;

    host.innerHTML = state.rows.length
      ? state.rows.map(function (r, i) {
          return '<div class="tt-row" data-i="' + i + '">' +
            '<input class="input" type="date" data-k="date" aria-label="Date" />' +
            '<select class="input" data-k="session" aria-label="Session"><option value="FN">FN</option><option value="AN">AN</option></select>' +
            '<input class="input" type="text" data-k="code" placeholder="Course code" />' +
            '<input class="input" type="text" data-k="cls" placeholder="Class (optional)" />' +
            '<input class="input full" type="text" data-k="name" placeholder="Course name" />' +
            '<input class="input full" type="text" data-k="portion" placeholder="Portion covered (optional)" />' +
            '<button class="btn btn-danger btn-sm tt-del" data-del="' + i + '">Remove</button>' +
          '</div>';
        }).join('')
      : '<small>No exams yet. Use Generate schedule, or Add row.</small>';

    host.querySelectorAll('.tt-row').forEach(function (rowEl) {
      const r = state.rows[Number(rowEl.dataset.i)];
      rowEl.querySelectorAll('[data-k]').forEach(function (inp) {
        inp.value = r[inp.dataset.k] || '';
      });
    });
    renderWarnings();
  }

  function onRowsEdit(e) {
    const inp = e.target.closest('[data-k]');
    if (!inp) return;
    const rowEl = inp.closest('.tt-row');
    state.rows[Number(rowEl.dataset.i)][inp.dataset.k] = inp.value;
    renderPaper();
  }

  function onRowsClick(e) {
    const btn = e.target.closest('[data-del]');
    if (!btn) return;
    state.rows.splice(Number(btn.dataset.del), 1);
    renderRows();
    renderPaper();
  }

  // ===== Form =====
  function field(id, label, type, hint) {
    let control;
    if (type === 'textarea') {
      control = '<textarea class="textarea" id="' + id + '"></textarea>';
    } else if (type === 'session') {
      control = '<select class="input" id="' + id + '"><option value="FN">FN (Forenoon)</option><option value="AN">AN (Afternoon)</option></select>';
    } else if (type === 'number') {
      control = '<input class="input" id="' + id + '" type="number" min="0" max="7" />';
    } else {
      control = '<input class="input" id="' + id + '" type="' + type + '" />';
    }
    return '<div class="field"><label for="' + id + '">' + label + '</label>' + control +
      (hint ? '<small>' + hint + '</small>' : '') + '</div>';
  }

  function formHtml() {
    return '<h3>Exam timetable details</h3>' +
      '<div class="row2">' + field('t-ref', 'Ref. No.', 'text') + field('t-date', 'Circular date', 'date') + '</div>' +
      field('t-subject', 'Exam name (subject line)', 'text', 'Example: INTERNAL ASSESSMENT TEST (IAT) SCHEDULE') +
      field('t-intro', 'Opening sentence', 'textarea') +
      field('t-class', 'Class (optional)', 'text', 'Example: III Year / VI Semester - CSE') +

      '<div class="tt-box"><h4>1. Make the schedule</h4>' +
        field('t-subjects', 'Subjects (one per line)', 'textarea', 'Write code - name. Example: CCS356 - Object Oriented Software Engineering') +
        '<div class="row2">' + field('t-start', 'First exam date', 'date') + field('t-session', 'Session for all', 'session') + '</div>' +
        '<div class="row2">' + field('t-gap', 'Gap days between exams', 'number', '0 means next day. Sundays are always skipped.') +
          '<div class="field"><label>Saturdays</label><label class="check-row"><input type="checkbox" id="t-skipsat" /> Skip Saturdays</label></div></div>' +
        '<div class="row2">' + field('t-fn', 'FN time', 'text') + field('t-an', 'AN time', 'text') + '</div>' +
        '<button class="btn btn-primary" id="t-generate">Generate schedule</button>' +
      '</div>' +

      '<div class="tt-box"><h4>2. Check and edit the exam list</h4>' +
        '<div id="tt-warn-host"></div><div class="tt-rows" id="tt-rows"></div>' +
        '<div class="btn-row"><button class="btn btn-outline btn-sm" id="t-add">Add row</button>' +
        '<button class="btn btn-outline btn-sm" id="t-sort">Sort by date</button></div>' +
      '</div>' +

      field('t-instr', 'Instructions to students (one per line)', 'textarea') +
      field('t-closing', 'Closing sentence', 'textarea') +
      field('t-signer', 'Signed by', 'text') +
      field('t-copy', 'Copy To (one per line)', 'textarea') +
      '<small>College logos: add them once in Smart Circular Generator. The same logos are used here.</small>' +
      '<div class="btn-row">' +
        '<button class="btn btn-primary" id="t-print">Print / Save PDF</button>' +
        '<button class="btn btn-outline" id="t-save">Save</button>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline btn-sm" id="t-new">New timetable</button>' +
        '<button class="btn btn-outline btn-sm" id="t-sample">Fill sample</button>' +
      '</div>';
  }

  const FIELD_MAP = {
    't-ref': 'ref', 't-date': 'date', 't-subject': 'subject', 't-intro': 'intro', 't-class': 'classInfo',
    't-subjects': 'subjectsText', 't-start': 'startDate', 't-session': 'session', 't-gap': 'gap',
    't-fn': 'fnTime', 't-an': 'anTime', 't-instr': 'instructions', 't-closing': 'closing',
    't-signer': 'signer', 't-copy': 'copyTo'
  };

  function fillForm() {
    Object.keys(FIELD_MAP).forEach(function (id) {
      const v = state[FIELD_MAP[id]];
      document.getElementById(id).value = v === null || v === undefined ? '' : v;
    });
    document.getElementById('t-skipsat').checked = !!state.skipSat;
  }

  // ===== Saving, history =====
  function logActivity(text) {
    const acts = EA.storage.get('activities', []);
    acts.unshift({ icon: 'calendar', title: text, time: Date.now() });
    EA.storage.set('activities', acts.slice(0, 8));
  }

  function save() {
    if (!state.rows.length) { EA.toast('Add at least one exam first'); return; }
    const list = EA.storage.get('examTimetables', []);
    const copy = JSON.parse(JSON.stringify(state));
    copy.savedAt = Date.now();
    const i = state.id ? list.findIndex(function (c) { return c.id === state.id; }) : -1;

    if (i >= 0) {
      list[i] = copy;
    } else {
      state.id = 't' + Date.now();
      copy.id = state.id;
      list.unshift(copy);
      logActivity('Exam timetable saved: ' + (state.subject || state.ref));
    }
    EA.storage.set('examTimetables', list);
    renderHistory();
    EA.toast('Timetable saved');
  }

  function renderHistory() {
    const host = document.getElementById('hist-host');
    if (!host) return;
    const list = EA.storage.get('examTimetables', []);
    host.innerHTML = '<div class="card-head"><h3>Saved exam timetables</h3><span>' + list.length + ' saved</span></div>' +
      (list.length ? list.map(function (c) {
        return '<div class="hist-item"><div><div class="hist-title">' + EA.esc(c.subject || 'Exam timetable') +
          '</div><div class="hist-meta">' + EA.esc(c.ref) + ' &middot; ' + EA.esc(fmtDate(c.date)) +
          ' &middot; ' + c.rows.length + ' exams</div></div>' +
          '<div class="btn-row"><button class="btn btn-outline btn-sm" data-act="open" data-id="' + EA.esc(c.id) + '">Open</button>' +
          '<button class="btn btn-danger btn-sm" data-act="del" data-id="' + EA.esc(c.id) + '">Delete</button></div></div>';
      }).join('') : '<p class="hist-meta">Nothing saved yet. Make a timetable and press Save.</p>');
  }

  function onHistoryClick(e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const list = EA.storage.get('examTimetables', []);
    const id = btn.dataset.id;

    if (btn.dataset.act === 'open') {
      const found = list.find(function (c) { return c.id === id; });
      if (found) {
        state = JSON.parse(JSON.stringify(found));
        fillForm();
        renderRows();
        renderPaper();
        window.scrollTo(0, 0);
      }
    } else if (btn.dataset.act === 'del') {
      if (confirm('Delete this timetable?')) {
        EA.storage.set('examTimetables', list.filter(function (c) { return c.id !== id; }));
        if (state.id === id) state.id = null;
        renderHistory();
      }
    }
  }

  function print() {
    const old = document.title;
    document.title = String(state.ref || 'Exam-Timetable').replace(/[\/\\:*?"<>|]/g, '-');
    window.print();
    setTimeout(function () { document.title = old; }, 600);
  }

  function fillSample() {
    state.classInfo = 'III Year / VI Semester - CSE';
    state.subjectsText = [
      'CCS356 - Object Oriented Software Engineering',
      'CS3691 - Embedded Systems and IoT',
      'OEE351 - Renewable Energy System',
      'CCS366 - Software Testing and Automation',
      'CCS341 - Data Warehousing',
      'CCS354 - Network Security'
    ].join('\n');
    state.startDate = '2027-01-11';
    state.session = 'FN';
    state.gap = 0;
    state.skipSat = false;
    fillForm();
    generate();
  }

  // ===== Plug into the app =====
  EA.registerModule('timetable', {
    render: function (view) {
      if (!state) state = newDraft();

      view.innerHTML =
        '<div class="circ-layout">' +
          '<div class="card circ-form">' + formHtml() + '</div>' +
          '<div><div class="paper-wrap" id="paper-host"></div>' +
          '<div class="card circ-history" id="hist-host"></div></div>' +
        '</div>';

      fillForm();

      Object.keys(FIELD_MAP).forEach(function (id) {
        const el = document.getElementById(id);
        ['input', 'change'].forEach(function (evt) {
          el.addEventListener(evt, function (e) {
            state[FIELD_MAP[id]] = e.target.value;
            renderPaper();
          });
        });
      });

      document.getElementById('t-skipsat').addEventListener('change', function (e) {
        state.skipSat = e.target.checked;
      });

      const rowsHost = document.getElementById('tt-rows');
      rowsHost.addEventListener('input', onRowsEdit);
      rowsHost.addEventListener('change', onRowsEdit);
      rowsHost.addEventListener('click', onRowsClick);

      document.getElementById('t-generate').addEventListener('click', generate);
      document.getElementById('t-add').addEventListener('click', function () {
        state.rows.push(emptyRow());
        renderRows();
        renderPaper();
      });
      document.getElementById('t-sort').addEventListener('click', function () {
        state.rows = sortedRows();
        renderRows();
        renderPaper();
      });
      document.getElementById('t-print').addEventListener('click', print);
      document.getElementById('t-save').addEventListener('click', save);
      document.getElementById('t-sample').addEventListener('click', fillSample);
      document.getElementById('t-new').addEventListener('click', function () {
        state = newDraft();
        fillForm();
        renderRows();
        renderPaper();
      });
      document.getElementById('hist-host').addEventListener('click', onHistoryClick);

      renderRows();
      renderPaper();
      renderHistory();
    }
  });
})();