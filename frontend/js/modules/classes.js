// My Classes: enter classes, subjects and students once. Other modules reuse this data.
(function () {
  const EA = window.EduAssist;

  // Adds "My Classes" to the sidebar under the Setup heading.
  if (!EA.NAV.some(function (n) { return n.id === 'classes'; })) {
    EA.NAV.push({
      id: 'classes', label: 'My Classes', icon: 'users',
      subtitle: 'Add your classes, subjects and students once', group: 'setup'
    });
  }

  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
  let editingId = null;
  let stuRows = [];

  // Small styles for the student table
  const style = document.createElement('style');
  style.textContent = [
    '.stu-scroll{max-height:340px;overflow:auto;border:1px solid var(--border);border-radius:12px}',
    '.stu-scroll .att-table th,.stu-scroll .att-table td{padding:6px 8px}',
    '.stu-scroll .att-table th{position:sticky;top:0;background:#fff}',
    '.stu-scroll input{min-width:120px;padding:8px 10px}',
    '#cls-print{display:none}',
    '@media print{.cls-screen{display:none!important}#cls-print{display:block!important}}'
  ].join('\n');
  document.head.appendChild(style);

  function loadAll() { return EA.storage.get('classes', []); }

  function className(c) {
    return c.year + ' Year ' + c.dept + (c.section ? ' - ' + c.section : '');
  }

  // Other modules use these two helpers.
  EA.getClasses = loadAll;
  EA.className = className;

  // ===== Reading text =====
  function splitLines(text) {
    return String(text || '').split('\n')
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  }

  // "CCS356 - Object Oriented Software Engineering - Mrs.A.Ramsurya, AP/CSE"
  function parseSubjects(text) {
    return splitLines(text).map(function (line) {
      const m = line.match(/^([A-Za-z]{0,5}\d[A-Za-z0-9]*)\s*(?:[-:,|]|\t)\s*(.+)$/);
      let code = '';
      let rest = line;
      if (m) { code = m[1]; rest = m[2]; }
      const parts = rest.split(/\s*\|\s*|\t|\s+[-\u2013]\s+/)
        .map(function (s) { return s.trim(); })
        .filter(Boolean);
      return { code: code, name: parts[0] || '', faculty: parts.slice(1).join(', ') };
    });
  }

  // "101 - Student Name"  (a tab, a dash or a comma works; or just a name)
  function parseStudents(text) {
    return splitLines(text).map(function (line) {
      const m = line.match(/^([A-Za-z0-9\/.]*\d[A-Za-z0-9\/.]*)\s*(?:[-:,|]|\t)\s*(.+)$/);
      return m ? { roll: m[1], name: m[2].trim() } : { roll: '', name: line };
    });
  }

  function subjectsToText(list) {
    return list.map(function (s) {
      return [s.code, s.name, s.faculty].filter(Boolean).join(' - ');
    }).join('\n');
  }

  // ===== Student table (form) =====
  function blankRows(n) {
    const a = [];
    for (let i = 0; i < n; i++) a.push({ roll: '', name: '' });
    return a;
  }

  function filledCount() {
    return stuRows.filter(function (r) { return String(r.roll).trim() || String(r.name).trim(); }).length;
  }

  function updateCount() {
    const el = document.getElementById('c-stu-count');
    if (el) el.textContent = filledCount() + ' students entered';
  }

  function drawStuRows() {
    const host = document.getElementById('c-stu-host');
    if (!host) return;
    host.innerHTML = '<div class="stu-scroll"><table class="att-table"><thead><tr><th>#</th><th>Register number</th><th>Student name</th><th></th></tr></thead><tbody>' +
      stuRows.map(function (r, i) {
        return '<tr><td>' + (i + 1) + '</td>' +
          '<td><input class="input" data-r="' + i + '" data-f="roll" /></td>' +
          '<td><input class="input" data-r="' + i + '" data-f="name" /></td>' +
          '<td><button class="btn btn-danger btn-sm" data-rm="' + i + '">X</button></td></tr>';
      }).join('') + '</tbody></table></div>';

    host.querySelectorAll('input[data-r]').forEach(function (inp) {
      inp.value = stuRows[Number(inp.dataset.r)][inp.dataset.f] || '';
    });
    updateCount();
  }

  // ===== Form =====
  function field(id, label, tag, hint) {
    const control = tag === 'textarea'
      ? '<textarea class="textarea" id="' + id + '"></textarea>'
      : '<input class="input" id="' + id + '" type="text" />';
    return '<div class="field"><label for="' + id + '">' + label + '</label>' + control +
      (hint ? '<small>' + hint + '</small>' : '') + '</div>';
  }

  function select(id, label, options) {
    return '<div class="field"><label for="' + id + '">' + label + '</label>' +
      '<select class="input" id="' + id + '">' +
      options.map(function (o) { return '<option value="' + o + '">' + o + '</option>'; }).join('') +
      '</select></div>';
  }

  function formHtml() {
    return '<h3 id="c-title">Add a class</h3>' +
      '<div class="row2">' + field('c-dept', 'Department', 'text', 'Example: CSE') + field('c-section', 'Section', 'text', 'Example: A') + '</div>' +
      '<div class="row2">' + select('c-year', 'Year', ['I', 'II', 'III', 'IV']) + select('c-sem', 'Semester', ROMAN) + '</div>' +
      field('c-room', 'Class room', 'text', 'Example: A - 321 (Third Floor)') +
      field('c-incharge', 'Class in-charge', 'text', 'Example: Mrs.P.Suganthi, AP/CSE') +
      field('c-subjects', 'Subjects (one per line)', 'textarea', 'Write: code - subject name - faculty') +
      '<div class="field"><label>Students (register number and name)</label>' +
        '<div class="btn-row">' +
          '<button class="btn btn-outline btn-sm" id="c-add1">Add row</button>' +
          '<button class="btn btn-outline btn-sm" id="c-add10">Add 10 rows</button>' +
          '<button class="btn btn-outline btn-sm" id="c-sort">Sort by register no.</button>' +
          '<button class="btn btn-outline btn-sm" id="c-trim">Remove empty rows</button>' +
        '</div>' +
        '<div id="c-stu-host"></div>' +
        '<small id="c-stu-count"></small>' +
        '<details style="margin-top:6px"><summary style="cursor:pointer;font-weight:600;color:var(--primary)">Paste a list from Excel</summary>' +
          '<textarea class="textarea" id="c-paste" style="margin-top:8px"></textarea>' +
          '<small>One student per line: register number, then name. A tab (Excel), a dash or a comma between them.</small>' +
          '<div class="btn-row" style="margin-top:8px"><button class="btn btn-outline btn-sm" id="c-paste-add">Add pasted students</button></div>' +
        '</details>' +
        '<small>If you change a register number or name after attendance or marks are saved, the old records of that student will not match.</small>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-primary" id="c-save">Save class</button>' +
        '<button class="btn btn-outline" id="c-clear">Clear</button>' +
        '<button class="btn btn-outline btn-sm" id="c-sample">Fill sample</button>' +
      '</div>';
  }

  function setVal(id, v) { document.getElementById(id).value = v || ''; }
  function getVal(id) { return document.getElementById(id).value.trim(); }

  function resetForm() {
    editingId = null;
    ['c-dept', 'c-section', 'c-room', 'c-incharge', 'c-subjects', 'c-paste'].forEach(function (id) { setVal(id, ''); });
    setVal('c-year', 'I');
    setVal('c-sem', 'I');
    stuRows = blankRows(5);
    drawStuRows();
    document.getElementById('c-title').textContent = 'Add a class';
    document.getElementById('c-save').textContent = 'Save class';
  }

  function fillForm(c) {
    setVal('c-dept', c.dept);
    setVal('c-section', c.section);
    setVal('c-year', c.year);
    setVal('c-sem', c.sem);
    setVal('c-room', c.room);
    setVal('c-incharge', c.incharge);
    setVal('c-subjects', subjectsToText(c.subjects || []));
    stuRows = (c.students || []).map(function (s) { return { roll: s.roll || '', name: s.name || '' }; }).concat(blankRows(2));
    drawStuRows();
  }

  function fillSample() {
    resetForm();
    setVal('c-dept', 'CSE');
    setVal('c-section', 'A');
    setVal('c-year', 'III');
    setVal('c-sem', 'VI');
    setVal('c-room', 'A - 321 (Third Floor)');
    setVal('c-incharge', 'Mrs.P.Suganthi, AP/CSE');
    setVal('c-subjects', [
      'CCS356 - Object Oriented Software Engineering - Mrs.A.Ramsurya, AP/CSE',
      'CS3691 - Embedded Systems and IoT - Mrs.Uma, AP/ECE',
      'OEE351 - Renewable Energy System - Ms.Priyadharshini, AP/Physics',
      'CCS366 - Software Testing and Automation (PE3) - Mr.Ponmalar Rajan, AP/CSE',
      'CCS341 - Data Warehousing (PE4) - Mrs.P.Srirekha, AP/CSE',
      'CCS354 - Network Security (PE5) - Mr.Siva Sakthivel, AP/CSE'
    ].join('\n'));
  }

  // ===== Student table buttons =====
  function removeEmpty() {
    stuRows = stuRows.filter(function (r) { return String(r.roll).trim() || String(r.name).trim(); });
    if (!stuRows.length) stuRows = blankRows(1);
  }

  function addPasted() {
    const added = parseStudents(document.getElementById('c-paste').value);
    if (!added.length) { EA.toast('Paste the list first'); return; }
    removeEmpty();
    if (stuRows.length === 1 && !String(stuRows[0].roll).trim() && !String(stuRows[0].name).trim()) stuRows = [];
    stuRows = stuRows.concat(added);
    setVal('c-paste', '');
    drawStuRows();
    EA.toast(added.length + ' students added');
  }

  function sortRows() {
    removeEmpty();
    stuRows.sort(function (a, b) {
      return String(a.roll).localeCompare(String(b.roll), undefined, { numeric: true }) ||
        String(a.name).localeCompare(String(b.name));
    });
    drawStuRows();
  }

  // ===== Saving =====
  function syncStats() {
    const list = loadAll();
    const stats = EA.storage.get('stats', { classes: 0, students: 0, circulars: 0, lessons: 0 });
    stats.classes = list.length;
    stats.students = list.reduce(function (n, c) { return n + (c.students ? c.students.length : 0); }, 0);
    EA.storage.set('stats', stats);
  }

  function logActivity(text) {
    const acts = EA.storage.get('activities', []);
    acts.unshift({ icon: 'users', title: text, time: Date.now() });
    EA.storage.set('activities', acts.slice(0, 8));
  }

  function save() {
    const students = stuRows.map(function (r) {
      return { roll: String(r.roll).trim(), name: String(r.name).trim() };
    }).filter(function (r) { return r.roll || r.name; });

    const data = {
      dept: getVal('c-dept'),
      section: getVal('c-section'),
      year: getVal('c-year'),
      sem: getVal('c-sem'),
      room: getVal('c-room'),
      incharge: getVal('c-incharge'),
      subjects: parseSubjects(document.getElementById('c-subjects').value),
      students: students
    };

    if (!data.dept) { EA.toast('Please type the department (example: CSE)'); return; }

    if (students.some(function (s) { return !s.name; })) {
      EA.toast('Some rows have a register number but no name');
      return;
    }
    const seen = {};
    for (let i = 0; i < students.length; i++) {
      const r = students[i].roll;
      if (!r) continue;
      if (seen[r]) { EA.toast('Register number ' + r + ' is typed twice'); return; }
      seen[r] = true;
    }

    const list = loadAll();
    const dup = list.some(function (c) {
      return c.id !== editingId && className(c).toLowerCase() === className(data).toLowerCase();
    });
    if (dup) { EA.toast('This class is already added. Use Edit on it.'); return; }

    if (editingId) {
      const i = list.findIndex(function (c) { return c.id === editingId; });
      if (i >= 0) list[i] = Object.assign({ id: editingId }, data);
    } else {
      list.push(Object.assign({ id: 'cl' + Date.now() }, data));
      logActivity('Class added: ' + className(data));
    }

    EA.storage.set('classes', list);
    syncStats();
    resetForm();
    renderList();
    EA.toast('Class saved');
  }

  // ===== Class cards =====
  function cardHtml(c) {
    const chips = c.subjects.map(function (s) {
      return '<span class="chip">' + EA.esc(s.code || s.name) + '</span>';
    }).join('');

    const subjectRows = c.subjects.map(function (s) {
      return '<div class="list-item"><div><div class="list-title">' +
        EA.esc((s.code ? s.code + ' - ' : '') + s.name) + '</div>' +
        (s.faculty ? '<div class="list-time">' + EA.esc(s.faculty) + '</div>' : '') + '</div></div>';
    }).join('');

    const stuTable = c.students.length
      ? '<div class="stu-scroll"><table class="att-table"><thead><tr><th>#</th><th>Register number</th><th>Student name</th></tr></thead><tbody>' +
        c.students.map(function (s, i) {
          return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(s.roll) + '</td><td>' + EA.esc(s.name) + '</td></tr>';
        }).join('') + '</tbody></table></div>'
      : '';

    const sumStyle = 'style="cursor:pointer;font-weight:600;color:var(--primary);margin-top:4px"';

    return '<div class="card cls-card">' +
      '<div class="cls-top"><div><div class="cls-name">' + EA.esc(className(c)) + '</div>' +
        '<div class="cls-meta">Semester ' + EA.esc(c.sem) +
          (c.room ? ' &middot; Room ' + EA.esc(c.room) : '') +
          (c.incharge ? ' &middot; In-charge: ' + EA.esc(c.incharge) : '') + '</div></div>' +
        '<div class="btn-row">' +
          '<button class="btn btn-outline btn-sm" data-act="edit" data-id="' + EA.esc(c.id) + '">Edit</button>' +
          (c.students.length ? '<button class="btn btn-outline btn-sm" data-act="print" data-id="' + EA.esc(c.id) + '">Print list</button>' : '') +
          '<button class="btn btn-danger btn-sm" data-act="del" data-id="' + EA.esc(c.id) + '">Delete</button>' +
        '</div></div>' +
      '<div class="cls-counts">' +
        '<div class="cls-count"><b>' + c.subjects.length + '</b>Subjects</div>' +
        '<div class="cls-count"><b>' + c.students.length + '</b>Students</div>' +
      '</div>' +
      (chips ? '<div>' + chips + '</div>' : '') +
      (subjectRows ? '<details><summary ' + sumStyle + '>Subjects and faculty</summary>' + subjectRows + '</details>' : '') +
      (stuTable ? '<details><summary ' + sumStyle + '>Student list (' + c.students.length + ')</summary>' + stuTable + '</details>' : '') +
    '</div>';
  }

  function renderList() {
    const host = document.getElementById('cls-list');
    if (!host) return;
    const list = loadAll();
    host.innerHTML = list.length
      ? list.map(cardHtml).join('')
      : '<div class="card cls-empty"><h3>No classes yet</h3>' +
        '<p>Fill the form on the left and press Save class. You only do this once.</p></div>';
  }

  // ===== Printing the student list =====
  function cellStyle(extra) {
    return 'border:1px solid #111;padding:5px 8px;text-align:left;' + (extra || '');
  }

  function printList(c) {
    const rows = c.students.map(function (s, i) {
      return '<tr><td style="' + cellStyle() + '">' + (i + 1) + '</td><td style="' + cellStyle() + '">' + EA.esc(s.roll) +
        '</td><td style="' + cellStyle() + '">' + EA.esc(s.name) + '</td></tr>';
    }).join('');

    document.getElementById('cls-print').innerHTML =
      '<div style="font-family:\'Times New Roman\',Times,serif;color:#111;padding:10mm 14mm">' +
        '<div style="text-align:center;border-bottom:2px solid #111;padding-bottom:8px">' +
          '<div style="font-size:22px;font-weight:700">RENGANAYAGI VARATHARAJ COLLEGE OF ENGINEERING</div>' +
          '<div style="font-size:12.5px">Salvarpatti, Sivakasi - 626128</div></div>' +
        '<div style="text-align:center;font-weight:700;margin:12px 0 2px;text-decoration:underline">STUDENT LIST</div>' +
        '<div style="text-align:center;margin-bottom:10px">' + EA.esc(className(c)) + ' | Semester ' + EA.esc(c.sem) +
          (c.room ? ' | Room ' + EA.esc(c.room) : '') + (c.incharge ? ' | In-charge: ' + EA.esc(c.incharge) : '') + '</div>' +
        '<table style="width:100%;border-collapse:collapse;font-size:14px"><tr>' +
          '<th style="' + cellStyle('width:60px') + '">S.No</th><th style="' + cellStyle('width:30%') + '">Register number</th>' +
          '<th style="' + cellStyle() + '">Student name</th></tr>' + rows + '</table>' +
        '<p style="margin-top:10px">Total students: <b>' + c.students.length + '</b></p>' +
      '</div>';

    const old = document.title;
    document.title = 'Student-List-' + className(c).replace(/[\/\\:*?"<>|\s]+/g, '-');
    window.print();
    setTimeout(function () { document.title = old; }, 600);
  }

  function onListClick(e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const list = loadAll();
    const id = btn.dataset.id;

    if (btn.dataset.act === 'edit') {
      const found = list.find(function (c) { return c.id === id; });
      if (found) {
        editingId = id;
        fillForm(found);
        document.getElementById('c-title').textContent = 'Edit class';
        document.getElementById('c-save').textContent = 'Update class';
        window.scrollTo(0, 0);
      }
    } else if (btn.dataset.act === 'print') {
      const found = list.find(function (c) { return c.id === id; });
      if (found) printList(found);
    } else if (btn.dataset.act === 'del') {
      if (confirm('Delete this class?')) {
        EA.storage.set('classes', list.filter(function (c) { return c.id !== id; }));
        syncStats();
        if (editingId === id) resetForm();
        renderList();
      }
    }
  }

  // ===== Plug into the app =====
  EA.registerModule('classes', {
    render: function (view) {
      editingId = null;
      view.innerHTML =
        '<div class="cls-screen"><div class="cls-layout">' +
          '<div class="card circ-form">' + formHtml() + '</div>' +
          '<div class="cls-list" id="cls-list"></div>' +
        '</div></div><div id="cls-print"></div>';

      document.getElementById('c-subjects').placeholder =
        'CCS356 - Object Oriented Software Engineering - Mrs.A.Ramsurya, AP/CSE\nCS3691 - Embedded Systems and IoT - Mrs.Uma, AP/ECE';
      document.getElementById('c-paste').placeholder = '101\tFirst Student\n102\tSecond Student';

      resetForm();

      document.getElementById('c-save').addEventListener('click', save);
      document.getElementById('c-clear').addEventListener('click', resetForm);
      document.getElementById('c-sample').addEventListener('click', fillSample);
      document.getElementById('c-add1').addEventListener('click', function () { stuRows = stuRows.concat(blankRows(1)); drawStuRows(); });
      document.getElementById('c-add10').addEventListener('click', function () { stuRows = stuRows.concat(blankRows(10)); drawStuRows(); });
      document.getElementById('c-sort').addEventListener('click', sortRows);
      document.getElementById('c-trim').addEventListener('click', function () { removeEmpty(); drawStuRows(); });
      document.getElementById('c-paste-add').addEventListener('click', addPasted);

      const stuHost = document.getElementById('c-stu-host');
      stuHost.addEventListener('input', function (e) {
        const t = e.target;
        if (t.dataset.r === undefined) return;
        stuRows[Number(t.dataset.r)][t.dataset.f] = t.value;
        updateCount();
      });
      stuHost.addEventListener('click', function (e) {
        const b = e.target.closest('button[data-rm]');
        if (!b) return;
        stuRows.splice(Number(b.dataset.rm), 1);
        if (!stuRows.length) stuRows = blankRows(1);
        drawStuRows();
      });

      document.getElementById('cls-list').addEventListener('click', onListClick);
      renderList();
    }
  });
})();