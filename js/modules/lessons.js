// Lesson Planner: plan lessons per class and subject, track syllabus progress.
(function () {
  const EA = window.EduAssist;

  const COLLEGE_NAME = 'RENGANAYAGI VARATHARAJ';
  const COLLEGE_SUB = 'College of Engineering';
  const PERIODS = ['Period 1', 'Period 2', 'Period 3', 'Period 4', 'Period 5', 'Period 6', 'Period 7', 'Period 8'];
  const STATUSES = ['Planned', 'Completed', 'Postponed'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const FIELD_MAP = {
    'l-date': 'date', 'l-period': 'period', 'l-unit': 'unit', 'l-status': 'status',
    'l-topic': 'topic', 'l-outcomes': 'outcomes', 'l-activities': 'activities',
    'l-resources': 'resources', 'l-assessment': 'assessment'
  };

  let tab = 'new';
  let editingId = null;
  let form = blankForm();
  let flt = { classId: 'all', subjectKey: 'all', status: 'all' };
  let progClass = '';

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

  function dayName(v) {
    const p = String(v || '').split('-');
    if (p.length !== 3) return '';
    const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? '' : DAYS[d.getDay()];
  }

  function blankForm() {
    return {
      classId: '', subjectKey: '', date: todayInput(), period: 'Period 1', unit: '', topic: '',
      outcomes: '', activities: '', resources: '', assessment: '', status: 'Planned'
    };
  }

  function classes() { return EA.getClasses ? EA.getClasses() : EA.storage.get('classes', []); }
  function findClass(id) { return classes().find(function (c) { return c.id === id; }); }
  function cname(c) { return c ? (EA.className ? EA.className(c) : c.year + ' Year ' + c.dept) : 'Deleted class'; }
  function subsOf(classId) { const c = findClass(classId); return c && c.subjects ? c.subjects : []; }
  function subKey(s) { return s.code || s.name; }
  function subLabel(s) { return (s.code ? s.code + ' - ' : '') + s.name; }
  function plans() { return EA.storage.get('lessons', []); }

  function pill(css, num, label) {
    return '<div class="att-pill ' + css + '"><b>' + num + '</b>' + label + '</div>';
  }

  function opts(list, selected) {
    return list.map(function (v) {
      return '<option' + (v === selected ? ' selected' : '') + '>' + EA.esc(v) + '</option>';
    }).join('');
  }

  function classOptions(selectedId, withAll) {
    return (withAll ? '<option value="all"' + (selectedId === 'all' ? ' selected' : '') + '>All classes</option>' : '') +
      classes().map(function (c) {
        return '<option value="' + EA.esc(c.id) + '"' + (c.id === selectedId ? ' selected' : '') + '>' + EA.esc(cname(c)) + '</option>';
      }).join('');
  }

  function subjectOptions(classId, selectedKey, withAll) {
    const subs = subsOf(classId);
    if (!subs.length && !withAll) return '<option value="">No subjects. Add them in My Classes</option>';
    const head = withAll ? '<option value="all"' + (selectedKey === 'all' ? ' selected' : '') + '>All subjects</option>' : '';
    return head + subs.map(function (s, i) {
      return '<option value="' + i + '"' + (subKey(s) === selectedKey ? ' selected' : '') + '>' + EA.esc(subLabel(s)) + '</option>';
    }).join('');
  }

  function keyFromIndex(classId, v) {
    if (v === 'all') return 'all';
    const s = subsOf(classId)[Number(v)];
    return s ? subKey(s) : '';
  }

  function ensureSelections() {
    const list = classes();
    if (!list.length) return false;
    if (!list.some(function (c) { return c.id === form.classId; })) { form.classId = list[0].id; form.subjectKey = ''; }
    const subs = subsOf(form.classId);
    if (!subs.some(function (s) { return subKey(s) === form.subjectKey; })) {
      form.subjectKey = subs.length ? subKey(subs[0]) : '';
    }
    if (flt.classId !== 'all' && !list.some(function (c) { return c.id === flt.classId; })) {
      flt.classId = 'all';
      flt.subjectKey = 'all';
    }
    if (!list.some(function (c) { return c.id === progClass; })) progClass = list[0].id;
    return true;
  }

  function logActivity(text) {
    const acts = EA.storage.get('activities', []);
    acts.unshift({ icon: 'book', title: text, time: Date.now() });
    EA.storage.set('activities', acts.slice(0, 8));
  }

  function syncStats() {
    const stats = EA.storage.get('stats', { classes: 0, students: 0, circulars: 0, lessons: 0 });
    stats.lessons = plans().length;
    EA.storage.set('stats', stats);
  }

  // ===== Tab 1: New plan =====
  function field(id, label, control, extra) {
    return '<div class="field' + (extra ? ' ' + extra : '') + '"><label for="' + id + '">' + label + '</label>' + control + '</div>';
  }
  function input(id, type) { return '<input class="input" id="' + id + '" type="' + (type || 'text') + '" />'; }
  function area(id) { return '<textarea class="textarea" id="' + id + '" style="min-height:90px"></textarea>'; }
  function sel(id, html) { return '<select class="input" id="' + id + '">' + html + '</select>'; }

  function newHtml() {
    return '<div class="card"><h3 style="margin-bottom:14px">' + (editingId ? 'Edit lesson plan' : 'Plan a lesson') + '</h3>' +
      '<div class="lp-form-grid">' +
        field('l-class', 'Class', sel('l-class', classOptions(form.classId, false))) +
        field('l-subject', 'Subject', sel('l-subject', subjectOptions(form.classId, form.subjectKey, false))) +
        field('l-date', 'Date', input('l-date', 'date')) +
        field('l-period', 'Period', sel('l-period', opts(PERIODS, form.period))) +
        field('l-unit', 'Unit', input('l-unit')) +
        field('l-status', 'Status', sel('l-status', opts(STATUSES, form.status))) +
        field('l-topic', 'Topic', input('l-topic'), 'wide') +
        field('l-outcomes', 'Learning outcomes', area('l-outcomes'), 'wide') +
        field('l-activities', 'Teaching method and activities', area('l-activities'), 'wide') +
        field('l-resources', 'Resources / teaching aids', area('l-resources'), 'wide') +
        field('l-assessment', 'Assessment / homework', area('l-assessment'), 'wide') +
      '</div>' +
      '<div class="btn-row" style="margin-top:16px">' +
        '<button class="btn btn-primary" id="l-save">' + (editingId ? 'Update plan' : 'Save plan') + '</button>' +
        '<button class="btn btn-outline" id="l-clear">Clear</button>' +
      '</div></div>';
  }

  function fillInputs() {
    Object.keys(FIELD_MAP).forEach(function (id) {
      const el = document.getElementById(id);
      if (el) el.value = form[FIELD_MAP[id]] || '';
    });
  }

  function save() {
    ensureSelections();
    const sub = subsOf(form.classId).find(function (s) { return subKey(s) === form.subjectKey; });
    if (!sub) { EA.toast('Choose a subject. Add subjects in My Classes first.'); return; }
    if (!String(form.topic).trim()) { EA.toast('Please type the topic'); return; }

    const list = plans();
    const plan = Object.assign({}, form, {
      id: editingId || 'lp' + Date.now(), subjectLabel: subLabel(sub), faculty: sub.faculty || '', savedAt: Date.now()
    });
    const i = editingId ? list.findIndex(function (p) { return p.id === editingId; }) : -1;
    if (i >= 0) {
      list[i] = plan;
    } else {
      list.push(plan);
      logActivity('Lesson planned: ' + plan.topic);
    }
    EA.storage.set('lessons', list);
    syncStats();

    form = Object.assign(blankForm(), { classId: form.classId, subjectKey: form.subjectKey, date: form.date });
    editingId = null;
    renderBody();
    EA.toast('Lesson plan saved');
  }

  function clearForm() {
    form = Object.assign(blankForm(), { classId: form.classId, subjectKey: form.subjectKey });
    editingId = null;
    renderBody();
  }

  // ===== Tab 2: All plans =====
  function filtered() {
    return plans().filter(function (p) {
      return (flt.classId === 'all' || p.classId === flt.classId) &&
        (flt.subjectKey === 'all' || p.subjectKey === flt.subjectKey) &&
        (flt.status === 'all' || p.status === flt.status);
    }).sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
  }

  function planCard(p) {
    const toggle = p.status === 'Completed'
      ? '<button class="btn btn-outline btn-sm" data-act="reopen" data-id="' + EA.esc(p.id) + '">Reopen</button>'
      : '<button class="btn btn-outline btn-sm" data-act="done" data-id="' + EA.esc(p.id) + '">Completed</button>';
    return '<div class="lp-item"><div>' +
      '<div class="lp-topic">' + EA.esc(p.topic) + '<span class="st-badge st-' + EA.esc(p.status) + '">' + EA.esc(p.status) + '</span></div>' +
      '<div class="lp-meta">' + EA.esc(fmtDate(p.date)) + (p.date ? ' (' + EA.esc(dayName(p.date)) + ')' : '') +
        ' &middot; ' + EA.esc(p.period) + ' &middot; ' + EA.esc(cname(findClass(p.classId))) +
        '<br>' + EA.esc(p.subjectLabel) + (p.unit ? ' &middot; ' + EA.esc(p.unit) : '') + '</div></div>' +
      '<div class="btn-row">' + toggle +
        '<button class="btn btn-outline btn-sm" data-act="edit" data-id="' + EA.esc(p.id) + '">Edit</button>' +
        '<button class="btn btn-outline btn-sm" data-act="print" data-id="' + EA.esc(p.id) + '">Print</button>' +
        '<button class="btn btn-danger btn-sm" data-act="del" data-id="' + EA.esc(p.id) + '">Delete</button>' +
      '</div></div>';
  }

  function allHtml() {
    const subjectFilter = flt.classId === 'all'
      ? '<select class="input" id="f-subject" disabled><option>All subjects</option></select>'
      : '<select class="input" id="f-subject">' + subjectOptions(flt.classId, flt.subjectKey, true) + '</select>';

    const list = filtered();
    return '<div class="card"><div class="att-controls">' +
      field('f-class', 'Class', sel('f-class', classOptions(flt.classId, true))) +
      field('f-subject', 'Subject', subjectFilter) +
      field('f-status', 'Status', sel('f-status',
        '<option value="all"' + (flt.status === 'all' ? ' selected' : '') + '>All</option>' + opts(STATUSES, flt.status))) +
      '</div></div>' +
      '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Lesson plans</h3><span>' + list.length + ' shown</span></div>' +
      (list.length ? list.map(planCard).join('') : '<p class="lp-meta">No lesson plans here yet. Use the New Plan tab.</p>') +
      '</div>';
  }

  function planAction(act, id) {
    const list = plans();
    const i = list.findIndex(function (p) { return p.id === id; });
    if (i < 0) return;
    const p = list[i];

    if (act === 'done' || act === 'reopen') {
      p.status = act === 'done' ? 'Completed' : 'Planned';
      EA.storage.set('lessons', list);
      renderBody();
    } else if (act === 'edit') {
      form = {
        classId: p.classId, subjectKey: p.subjectKey, date: p.date, period: p.period, unit: p.unit, topic: p.topic,
        outcomes: p.outcomes, activities: p.activities, resources: p.resources, assessment: p.assessment, status: p.status
      };
      editingId = p.id;
      tab = 'new';
      renderBody();
      window.scrollTo(0, 0);
    } else if (act === 'print') {
      printPlan(p);
    } else if (act === 'del') {
      if (confirm('Delete this lesson plan?')) {
        list.splice(i, 1);
        EA.storage.set('lessons', list);
        syncStats();
        renderBody();
      }
    }
  }

  // ===== Printing one lesson plan =====
  function cell(v) { return EA.esc(v || '').replace(/\n/g, '<br>') || '&nbsp;'; }

  function printPlan(p) {
    const rows = [
      ['Class', cname(findClass(p.classId))],
      ['Subject', p.subjectLabel],
      ['Faculty', p.faculty],
      ['Date', fmtDate(p.date) + (p.date ? ' (' + dayName(p.date) + ')' : '')],
      ['Period', p.period],
      ['Unit', p.unit],
      ['Topic', p.topic],
      ['Learning outcomes', p.outcomes],
      ['Teaching method and activities', p.activities],
      ['Resources / teaching aids', p.resources],
      ['Assessment / homework', p.assessment],
      ['Status', p.status]
    ];
    document.getElementById('lp-paper-host').innerHTML =
      '<div class="paper">' +
        '<div style="text-align:center;border-bottom:2px solid #111;padding-bottom:10px">' +
          '<div class="lh-name">' + EA.esc(COLLEGE_NAME) + '</div>' +
          '<div class="lh-sub">' + EA.esc(COLLEGE_SUB) + '</div></div>' +
        '<div class="c-title">LESSON PLAN</div>' +
        '<table class="c-table">' + rows.map(function (r) {
          return '<tr><th style="width:30%">' + EA.esc(r[0]) + '</th><td>' + cell(r[1]) + '</td></tr>';
        }).join('') + '</table>' +
        '<div class="c-sign" style="justify-content:space-between;margin-top:50px">' +
          '<div><div class="sign-space"></div>Faculty</div><div><div class="sign-space"></div>HoD</div></div>' +
      '</div>';

    const old = document.title;
    document.title = 'Lesson-Plan-' + String(p.topic || '').replace(/[\/\\:*?"<>|\s]+/g, '-').slice(0, 40);
    window.print();
    setTimeout(function () { document.title = old; }, 600);
  }

  // ===== Tab 3: Syllabus progress =====
  function progressHtml() {
    const cls = findClass(progClass);
    const subs = cls.subjects || [];
    const all = plans().filter(function (p) { return p.classId === progClass; });
    const count = function (st) { return all.filter(function (p) { return p.status === st; }).length; };

    const top = '<div class="card"><div class="att-controls">' +
      field('p-class', 'Class', sel('p-class', classOptions(progClass, false))) + '</div>' +
      '<div class="att-summary">' + pill('', all.length, 'Total lessons') + pill('p', count('Completed'), 'Completed') +
        pill('od', count('Planned'), 'Planned') + pill('l', count('Postponed'), 'Postponed') + '</div></div>';

    if (!subs.length) {
      return top + '<div class="card cls-empty" style="margin-top:20px"><h3>No subjects in this class</h3>' +
        '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
    }

    const rows = subs.map(function (s) {
      const mine = all.filter(function (p) { return p.subjectKey === subKey(s); });
      const done = mine.filter(function (p) { return p.status === 'Completed'; }).length;
      const pct = mine.length ? Math.round(done / mine.length * 100) : 0;

      const units = {};
      mine.forEach(function (p) {
        const u = String(p.unit || '').trim() || 'No unit';
        const o = units[u] || (units[u] = { t: 0, c: 0 });
        o.t++;
        if (p.status === 'Completed') o.c++;
      });
      const chips = Object.keys(units).sort().map(function (u) {
        return '<span class="chip">' + EA.esc(u) + ': ' + units[u].c + '/' + units[u].t + '</span>';
      }).join('');

      return '<div class="lp-prog-row"><div class="lp-topic">' + EA.esc(subLabel(s)) +
        '<span class="st-badge st-Planned">' + pct + '%</span></div>' +
        (s.faculty ? '<div class="lp-meta">' + EA.esc(s.faculty) + '</div>' : '') +
        '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
        '<div class="lp-meta">' + (mine.length ? done + ' of ' + mine.length + ' planned lessons completed' : 'No lessons planned yet') + '</div>' +
        (chips ? '<div style="margin-top:8px">' + chips + '</div>' : '') + '</div>';
    }).join('');

    return top + '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Subject-wise progress</h3></div>' + rows + '</div>';
  }

  // ===== Page =====
  function emptyHtml() {
    return '<div class="card cls-empty"><h3>Add your class first</h3>' +
      '<p>Lesson Planner uses the subjects you enter in My Classes.</p>' +
      '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
  }

  function renderBody() {
    const body = document.getElementById('lp-body');
    if (!body) return;
    document.querySelectorAll('.lp-screen .tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    if (!ensureSelections()) { body.innerHTML = emptyHtml(); return; }

    if (tab === 'new') {
      body.innerHTML = newHtml();
      fillInputs();
    } else if (tab === 'all') {
      body.innerHTML = allHtml();
    } else {
      body.innerHTML = progressHtml();
    }
  }

  EA.registerModule('lessons', {
    render: function (view) {
      view.innerHTML =
        '<div class="lp-screen">' +
          '<div class="att-tabs">' +
            '<button class="tab-btn" data-tab="new">New Plan</button>' +
            '<button class="tab-btn" data-tab="all">All Plans</button>' +
            '<button class="tab-btn" data-tab="progress">Syllabus Progress</button>' +
          '</div><div id="lp-body"></div></div>' +
        '<div class="lp-paper-wrap" id="lp-paper-host"></div>';

      view.querySelector('.att-tabs').addEventListener('click', function (e) {
        const b = e.target.closest('.tab-btn');
        if (!b) return;
        tab = b.dataset.tab;
        renderBody();
      });

      const body = document.getElementById('lp-body');

      body.addEventListener('input', function (e) {
        const key = FIELD_MAP[e.target.id];
        if (key) form[key] = e.target.value;
      });

      body.addEventListener('change', function (e) {
        const id = e.target.id;
        if (FIELD_MAP[id]) form[FIELD_MAP[id]] = e.target.value;

        if (id === 'l-class') {
          form.classId = e.target.value;
          form.subjectKey = '';
          ensureSelections();
          document.getElementById('l-subject').innerHTML = subjectOptions(form.classId, form.subjectKey, false);
        } else if (id === 'l-subject') {
          form.subjectKey = keyFromIndex(form.classId, e.target.value);
        } else if (id === 'f-class') {
          flt.classId = e.target.value;
          flt.subjectKey = 'all';
          renderBody();
        } else if (id === 'f-subject') {
          flt.subjectKey = keyFromIndex(flt.classId, e.target.value);
          renderBody();
        } else if (id === 'f-status') {
          flt.status = e.target.value;
          renderBody();
        } else if (id === 'p-class') {
          progClass = e.target.value;
          renderBody();
        }
      });

      body.addEventListener('click', function (e) {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.id === 'l-save') save();
        else if (b.id === 'l-clear') clearForm();
        else if (b.dataset.act) planAction(b.dataset.act, b.dataset.id);
      });

      renderBody();
    }
  });
})();