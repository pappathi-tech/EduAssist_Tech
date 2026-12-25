// Result Analysis tab for Academic Management.
(function () {
  const EA = window.EduAssist;

  const COLLEGE_NAME = 'RENGANAYAGI VARATHARAJ College of Engineering';
  const PASS_PCT = 50;
  const GRADES = [[91, 'O'], [81, 'A+'], [71, 'A'], [61, 'B+'], [50, 'B']];
  const GRADE_ORDER = ['O', 'A+', 'A', 'B+', 'B', 'RA'];

  let st = { classId: '', name: '' };

  // ===== Helpers =====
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
  function cname(c) { return c ? (EA.className ? EA.className(c) : c.year + ' Year ' + c.dept) : ''; }
  function subsOf(classId) { const c = findClass(classId); return c && c.subjects ? c.subjects : []; }
  function subKey(s) { return s.code || s.name; }
  function stuKey(s) { return (s.roll || '') + '|' + s.name; }
  function markRecords() { return EA.storage.get('marks', []); }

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

  // ===== The analysis =====
  function analyse(cls, recs) {
    const per = {};
    cls.students.forEach(function (s) { per[stuKey(s)] = { s: s, pcts: [], ra: [] }; });
    const gradeCount = {};
    GRADE_ORDER.forEach(function (g) { gradeCount[g] = 0; });

    const subs = recs.map(function (rec) {
      const o = { rec: rec, appeared: 0, absent: 0, passed: 0, sum: 0, hi: null };
      cls.students.forEach(function (s) {
        const k = stuKey(s);
        const v = rec.marks[k];
        if (v === undefined) return;
        if (v === 'AB') { o.absent++; return; }
        const pct = v / rec.max * 100;
        o.appeared++;
        o.sum += pct;
        o.hi = o.hi === null ? v : Math.max(o.hi, v);
        gradeCount[gradeOf(pct)]++;
        per[k].pcts.push(pct);
        if (pct >= PASS_PCT) o.passed++; else per[k].ra.push(rec.subjectKey);
      });
      return o;
    });
    return { subs: subs, per: per, gradeCount: gradeCount };
  }

  function h4(text) { return '<h4 style="margin:24px 0 8px;font-size:15px">' + text + '</h4>'; }

  EA.analysisHtml = function () {
    const list = classes();
    if (!list.some(function (c) { return c.id === st.classId; })) st.classId = list[0].id;
    const cls = findClass(st.classId);

    const all = markRecords().filter(function (r) { return r.classId === st.classId; })
      .sort(function (a, b) { return (a.date || '').localeCompare(b.date || ''); });
    const names = [];
    all.forEach(function (r) { if (names.indexOf(r.name) < 0) names.push(r.name); });
    if (names.indexOf(st.name) < 0) st.name = names[0] || '';

    const controls = '<div class="card ac-no-print"><div class="att-controls">' +
      field('a-class', 'Class', sel('a-class', classOptions(st.classId))) +
      field('a-name', 'Assessment', sel('a-name', names.length ? opts(names, st.name) : '<option>No marks saved yet</option>')) +
      '</div></div>';

    if (!names.length) {
      return controls + '<div class="card cls-empty" style="margin-top:20px"><h3>No marks saved yet</h3>' +
        '<p>Enter marks first in the Enter Marks tab.</p></div>';
    }

    const recs = all.filter(function (r) { return r.name === st.name; });
    const a = analyse(cls, recs);

    // Subject-wise table
    const subjectRows = a.subs.map(function (o, i) {
      const found = subsOf(st.classId).find(function (s) { return subKey(s) === o.rec.subjectKey; });
      const fac = found ? found.faculty || '' : '';
      const passPct = o.appeared ? o.passed / o.appeared * 100 : null;
      return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(o.rec.subjectLabel) + '</td><td>' + EA.esc(fac) + '</td>' +
        '<td>' + o.appeared + '</td><td>' + o.absent + '</td><td>' + o.passed + '</td><td>' + (o.appeared - o.passed) + '</td>' +
        '<td class="' + (passPct !== null && passPct < 75 ? 'pct-low' : 'pct-ok') + '">' + (passPct === null ? '-' : Math.round(passPct) + '%') + '</td>' +
        '<td>' + (o.appeared ? (o.sum / o.appeared).toFixed(1) + '%' : '-') + '</td>' +
        '<td>' + (o.hi === null ? '-' : o.hi + ' / ' + o.rec.max) + '</td></tr>';
    }).join('');

    // Overall
    const people = Object.keys(a.per).map(function (k) { return a.per[k]; });
    const appeared = people.filter(function (p) { return p.pcts.length > 0; });
    const allClear = appeared.filter(function (p) { return p.ra.length === 0; });
    const withRA = appeared.filter(function (p) { return p.ra.length > 0; });
    const overall = appeared.length ? Math.round(allClear.length / appeared.length * 100) + '%' : '-';

    // Grade distribution
    const totalGrades = GRADE_ORDER.reduce(function (n, g) { return n + a.gradeCount[g]; }, 0);
    const gradeRows = GRADE_ORDER.map(function (g) {
      const n = a.gradeCount[g];
      const w = totalGrades ? Math.round(n / totalGrades * 100) : 0;
      return '<div style="display:flex;align-items:center;gap:12px;margin:8px 0"><div style="width:44px">' + gradeBadge(g) + '</div>' +
        '<div style="flex:1;height:10px;background:var(--primary-soft);border-radius:999px;overflow:hidden">' +
        '<span style="display:block;height:100%;width:' + w + '%;background:linear-gradient(90deg,var(--primary),var(--accent))"></span></div>' +
        '<div class="att-roll" style="width:90px;text-align:right">' + n + ' (' + w + '%)</div></div>';
    }).join('');

    // Toppers
    const toppers = appeared.map(function (p) {
      const avg = p.pcts.reduce(function (x, y) { return x + y; }, 0) / p.pcts.length;
      return { s: p.s, avg: avg, n: p.pcts.length };
    }).sort(function (x, y) { return y.avg - x.avg; }).slice(0, 5);
    const topRows = toppers.map(function (t, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(t.s.roll) + '</td><td>' + EA.esc(t.s.name) + '</td>' +
        '<td>' + t.n + '</td><td><b>' + t.avg.toFixed(1) + '%</b></td></tr>';
    }).join('');

    // RA list
    const raRows = withRA.sort(function (x, y) { return y.ra.length - x.ra.length; }).map(function (p, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(p.s.roll) + '</td><td>' + EA.esc(p.s.name) + '</td>' +
        '<td>' + p.ra.length + '</td><td>' + EA.esc(p.ra.join(', ')) + '</td></tr>';
    }).join('');

    // Comparison across assessments
    const compRows = names.map(function (nm) {
      let tot = 0;
      let pass = 0;
      let sum = 0;
      let subjects = 0;
      all.filter(function (r) { return r.name === nm; }).forEach(function (rec) {
        subjects++;
        cls.students.forEach(function (s) {
          const v = rec.marks[stuKey(s)];
          if (v === undefined || v === 'AB') return;
          const pct = v / rec.max * 100;
          tot++;
          sum += pct;
          if (pct >= PASS_PCT) pass++;
        });
      });
      return '<tr><td>' + EA.esc(nm) + '</td><td>' + subjects + '</td><td>' + (tot ? Math.round(pass / tot * 100) + '%' : '-') +
        '</td><td>' + (tot ? (sum / tot).toFixed(1) + '%' : '-') + '</td></tr>';
    }).join('');

    return controls + '<div class="card" style="margin-top:20px">' +
      '<div style="text-align:center;margin-bottom:16px">' +
        '<div style="font-size:18px;font-weight:800">' + EA.esc(COLLEGE_NAME) + '</div>' +
        '<div style="font-weight:700;margin-top:2px">Result Analysis - ' + EA.esc(st.name) + '</div>' +
        '<div class="att-roll">' + EA.esc(cname(cls)) + ' &middot; ' + cls.students.length + ' students &middot; ' + recs.length + ' subjects</div></div>' +

      '<div class="att-summary">' + pill('', appeared.length, 'Appeared') + pill('p', allClear.length, 'All clear') +
        pill('a', withRA.length, 'With RA') + pill('od', overall, 'Overall pass %') + '</div>' +

      h4('Subject-wise result analysis') +
      '<div class="ac-scroll"><table class="att-table"><thead><tr><th>#</th><th>Subject</th><th>Faculty</th><th>Appeared</th>' +
        '<th>Absent</th><th>Pass</th><th>RA</th><th>Pass %</th><th>Average</th><th>Highest</th></tr></thead><tbody>' + subjectRows + '</tbody></table></div>' +

      h4('Grade distribution (all subjects)') + gradeRows +

      h4('Toppers (average of the subjects)') +
      '<div class="ac-scroll"><table class="att-table"><thead><tr><th>#</th><th>Roll No</th><th>Name</th><th>Subjects</th><th>Average</th></tr></thead><tbody>' + topRows + '</tbody></table></div>' +

      h4('Students with RA') +
      (raRows
        ? '<div class="ac-scroll"><table class="att-table"><thead><tr><th>#</th><th>Roll No</th><th>Name</th><th>RA count</th><th>Subjects</th></tr></thead><tbody>' + raRows + '</tbody></table></div>'
        : '<p class="att-roll">No RA. All students cleared all subjects.</p>') +

      h4('Assessment-wise comparison') +
      '<div class="ac-scroll"><table class="att-table"><thead><tr><th>Assessment</th><th>Subjects entered</th><th>Pass %</th><th>Average</th></tr></thead><tbody>' + compRows + '</tbody></table></div>' +

      '<p class="att-roll" style="margin-top:12px">Pass mark: ' + PASS_PCT + '%. Pass % = students who passed / students who appeared.</p>' +
      '<div class="btn-row ac-no-print" style="margin-top:12px"><button class="btn btn-primary" id="a-print">Print / Save PDF</button></div>' +
    '</div>';
  };

  // ===== Events (the tab is drawn by Academic Management) =====
  function refresh() {
    const host = document.getElementById('ac-body');
    if (host) host.innerHTML = EA.analysisHtml();
  }

  document.addEventListener('change', function (e) {
    if (e.target.id === 'a-class') { st.classId = e.target.value; st.name = ''; refresh(); }
    else if (e.target.id === 'a-name') { st.name = e.target.value; refresh(); }
  });

  document.addEventListener('click', function (e) {
    if (!e.target.closest('#a-print')) return;
    const old = document.title;
    document.title = 'Result-Analysis-' + String(st.name).replace(/[\/\\:*?"<>|\s]+/g, '-');
    window.print();
    setTimeout(function () { document.title = old; }, 600);
  });
})();