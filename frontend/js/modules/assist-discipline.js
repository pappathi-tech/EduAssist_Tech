// Discipline Activities tab: weekly plan, daily log and printable reports.
(function () {
  const EA = window.EduAssist;
  const A = EA.assist;
  const DAYS = ['Daily', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const ACTS = [
    'Dress code check', 'ID card check', 'Late comers record', 'Mobile phone check', 'Hair and grooming check',
    'Classroom cleanliness', 'Attendance follow-up', 'Parent meeting', 'Anti-ragging awareness', 'Assembly / prayer'
  ];

  const style = document.createElement('style');
  style.textContent = '@media print{#ds-print{display:block!important}.ds-screen{display:none!important}}';
  document.head.appendChild(style);

  let ui = { editId: null, from: '', to: '', cls: 'all' };

  // ===== Data =====
  function load() {
    const d = EA.storage.get('discipline', {});
    return { plans: d.plans || [], logs: d.logs || [], by: d.by || '' };
  }

  function store(d) { EA.storage.set('discipline', d); }

  function clsName(id) { return id === 'all' ? 'All classes' : A.cname(A.findClass(id)); }

  function classOpts(selected) {
    return '<option value="all"' + (selected === 'all' ? ' selected' : '') + '>All classes</option>' + A.classOptions(selected);
  }

  function sortedPlans(list) {
    return list.slice().sort(function (a, b) {
      return DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || String(a.time).localeCompare(String(b.time));
    });
  }

  function filteredLogs(d) {
    return d.logs.filter(function (l) {
      return (!ui.from || l.date >= ui.from) && (!ui.to || l.date <= ui.to) &&
        (ui.cls === 'all' || l.cls === ui.cls || l.cls === 'all');
    }).sort(function (a, b) { return b.date.localeCompare(a.date); });
  }

  function countsOf(list) {
    const c = {};
    list.forEach(function (l) { c[l.activity] = (c[l.activity] || 0) + 1; });
    return c;
  }

  function val(id) { return document.getElementById(id).value.trim(); }
  function setVal(id, v) { document.getElementById(id).value = v || ''; }

  // ===== Lists on the screen =====
  function planListHtml(d) {
    const list = sortedPlans(d.plans);
    if (!list.length) return '<p class="ai-note" style="margin-top:12px">No activities planned yet.</p>';
    return '<div class="as-scroll" style="margin-top:12px"><table class="as-tbl"><thead><tr><th>Day</th><th>Time</th><th>Activity</th><th>Class</th><th>In-charge</th><th>Notes</th><th></th></tr></thead><tbody>' +
      list.map(function (p) {
        return '<tr><td>' + EA.esc(p.day) + '</td><td>' + EA.esc(p.time) + '</td><td><b>' + EA.esc(p.activity) + '</b></td><td>' + EA.esc(clsName(p.cls)) +
          '</td><td>' + EA.esc(p.by) + '</td><td>' + EA.esc(p.note) + '</td><td><div class="btn-row">' +
          '<button class="btn btn-outline btn-sm" data-edit-plan="' + A.attr(p.id) + '">Edit</button>' +
          '<button class="btn btn-danger btn-sm" data-del-plan="' + A.attr(p.id) + '">Delete</button></div></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function logListHtml(d) {
    const list = filteredLogs(d);
    const counts = countsOf(list);
    const chips = Object.keys(counts).map(function (k) {
      return '<span class="chip">' + EA.esc(k) + ': ' + counts[k] + '</span>';
    }).join('');
    if (!list.length) return '<p class="ai-note" style="margin-top:12px">No log entries for these filters.</p>';
    return '<div style="margin-top:12px">' + chips + '</div>' +
      '<div class="as-scroll"><table class="as-tbl"><thead><tr><th>Date</th><th>Class</th><th>Activity</th><th>Details</th><th>Action taken</th><th>By</th><th></th></tr></thead><tbody>' +
      list.map(function (l) {
        return '<tr><td>' + EA.esc(A.fmtDate(l.date)) + '</td><td>' + EA.esc(clsName(l.cls)) + '</td><td><b>' + EA.esc(l.activity) + '</b></td><td>' +
          EA.esc(l.details) + '</td><td>' + EA.esc(l.action) + '</td><td>' + EA.esc(l.by) + '</td>' +
          '<td><button class="btn btn-danger btn-sm" data-del-log="' + A.attr(l.id) + '">Delete</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function refreshLists() {
    const d = load();
    const p = document.getElementById('ds-plans');
    const l = document.getElementById('ds-logs');
    if (p) p.innerHTML = planListHtml(d);
    if (l) l.innerHTML = logListHtml(d);
  }

  // ===== Printing =====
  function printPaper(title, inner) {
    const host = document.getElementById('ds-print');
    host.innerHTML = '<div class="as-paper"><div class="as-box">' +
      A.collegeHead('<div class="as-title">' + title + '</div>') + inner +
      '<div class="as-sig"><span>Discipline In-charge</span><span>HoD</span><span>Principal</span></div></div></div>';
    A.printTitle(title);
  }

  function printPlan() {
    const d = load();
    if (!d.plans.length) { EA.toast('Add some planned activities first'); return; }
    const rows = sortedPlans(d.plans).map(function (p, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(p.day) + '</td><td>' + EA.esc(p.time) + '</td><td>' + EA.esc(p.activity) +
        '</td><td>' + EA.esc(clsName(p.cls)) + '</td><td>' + EA.esc(p.by) + '</td><td>' + EA.esc(p.note) + '</td></tr>';
    }).join('');
    printPaper('WEEKLY DISCIPLINE ACTIVITY PLAN',
      '<table class="as-pt"><tr><th>#</th><th>Day</th><th>Time</th><th>Activity</th><th>Class</th><th>In-charge</th><th>Notes</th></tr>' + rows + '</table>');
  }

  function printLog() {
    const d = load();
    const list = filteredLogs(d).slice().sort(function (a, b) { return a.date.localeCompare(b.date); });
    if (!list.length) { EA.toast('No log entries to print for these filters'); return; }
    let period = 'All dates';
    if (ui.from && ui.to) period = A.fmtDate(ui.from) + ' to ' + A.fmtDate(ui.to);
    else if (ui.from) period = 'From ' + A.fmtDate(ui.from);
    else if (ui.to) period = 'Up to ' + A.fmtDate(ui.to);

    const counts = countsOf(list);
    const summary = Object.keys(counts).map(function (k) { return EA.esc(k) + ': ' + counts[k]; }).join(' | ');
    const rows = list.map(function (l, i) {
      return '<tr><td>' + (i + 1) + '</td><td>' + EA.esc(A.fmtDate(l.date)) + '</td><td>' + EA.esc(clsName(l.cls)) + '</td><td>' + EA.esc(l.activity) +
        '</td><td>' + EA.esc(l.details) + '</td><td>' + EA.esc(l.action) + '</td><td>' + EA.esc(l.by) + '</td></tr>';
    }).join('');
    printPaper('DISCIPLINE ACTIVITY REPORT',
      '<div style="text-align:center;margin-top:4px">' + EA.esc(clsName(ui.cls)) + ' | ' + EA.esc(period) + '</div>' +
      '<table class="as-pt"><tr><th>#</th><th>Date</th><th>Class</th><th>Activity</th><th>Details</th><th>Action taken</th><th>By</th></tr>' + rows + '</table>' +
      '<p style="margin-top:10px"><b>Summary:</b> ' + summary + '</p>');
  }

  // ===== The tab =====
  function render(host) {
    const d = load();
    const editing = ui.editId ? d.plans.find(function (p) { return p.id === ui.editId; }) : null;
    if (!editing) ui.editId = null;

    host.onchange = function (e) {
      const t = e.target;
      if (t.id === 'dl-from') { ui.from = t.value; refreshLists(); }
      else if (t.id === 'dl-to') { ui.to = t.value; refreshLists(); }
      else if (t.id === 'dl-fcls') { ui.cls = t.value; refreshLists(); }
    };
    host.oninput = null;

    host.onclick = function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      const data = load();

      if (b.id === 'dp-save') {
        const activity = val('dp-act');
        if (!activity) { EA.toast('Type the activity'); return; }
        const rec = {
          id: ui.editId || 'dp' + Date.now(), activity: activity, day: document.getElementById('dp-day').value,
          time: val('dp-time'), cls: document.getElementById('dp-cls').value, by: val('dp-by'), note: val('dp-note')
        };
        const i = ui.editId ? data.plans.findIndex(function (p) { return p.id === ui.editId; }) : -1;
        if (i >= 0) data.plans[i] = rec; else data.plans.push(rec);
        store(data);
        ui.editId = null;
        render(host);
        EA.toast('Plan saved');
      } else if (b.id === 'dp-cancel') {
        ui.editId = null;
        render(host);
      } else if (b.dataset.editPlan) {
        ui.editId = b.dataset.editPlan;
        render(host);
        window.scrollTo(0, 0);
      } else if (b.dataset.delPlan) {
        if (confirm('Delete this planned activity?')) {
          data.plans = data.plans.filter(function (p) { return p.id !== b.dataset.delPlan; });
          store(data);
          refreshLists();
        }
      } else if (b.id === 'dl-save') {
        const activity = val('dl-act');
        const date = document.getElementById('dl-date').value;
        if (!activity) { EA.toast('Type the activity'); return; }
        if (!date) { EA.toast('Choose the date'); return; }
        data.logs.push({
          id: 'dl' + Date.now() + Math.floor(Math.random() * 1000), date: date, cls: document.getElementById('dl-cls').value,
          activity: activity, details: val('dl-details'), action: val('dl-action'), by: val('dl-by'), savedAt: Date.now()
        });
        data.by = val('dl-by');
        store(data);
        setVal('dl-details', '');
        setVal('dl-action', '');
        refreshLists();
        EA.toast('Log saved');
      } else if (b.dataset.delLog) {
        if (confirm('Delete this log entry?')) {
          data.logs = data.logs.filter(function (l) { return l.id !== b.dataset.delLog; });
          store(data);
          refreshLists();
        }
      } else if (b.id === 'dl-reset') {
        ui.from = '';
        ui.to = '';
        ui.cls = 'all';
        render(host);
      } else if (b.id === 'pr-plan') {
        printPlan();
      } else if (b.id === 'pr-log') {
        printLog();
      }
    };

    const actList = '<datalist id="ds-acts">' + ACTS.map(function (a) { return '<option value="' + A.attr(a) + '">'; }).join('') + '</datalist>';

    host.innerHTML = '<div class="ds-screen as-noprint">' + actList +
      '<div class="card"><div class="card-head"><h3>' + (editing ? 'Edit planned activity' : 'Weekly discipline plan') + '</h3><span>What happens on which day</span></div>' +
        '<div class="as-grid2">' +
          A.field('dp-act', 'Activity', '<input class="input" id="dp-act" list="ds-acts" placeholder="Example: Dress code check" />') +
          A.field('dp-day', 'Day', A.sel('dp-day', A.opts(DAYS, editing ? editing.day : 'Daily'))) +
          A.field('dp-time', 'Time', '<input class="input" id="dp-time" placeholder="Example: 09.00 - 09.10 AM" />') +
          A.field('dp-cls', 'Class', A.sel('dp-cls', classOpts(editing ? editing.cls : 'all'))) +
          A.field('dp-by', 'In-charge', '<input class="input" id="dp-by" placeholder="Faculty name" />') +
          A.field('dp-note', 'Notes (optional)', '<input class="input" id="dp-note" />') +
        '</div><div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" id="dp-save">' + (editing ? 'Update plan' : 'Add to plan') + '</button>' +
        (editing ? '<button class="btn btn-outline" id="dp-cancel">Cancel</button>' : '') + '</div>' +
        '<div id="ds-plans">' + planListHtml(d) + '</div></div>' +

      '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Daily discipline log</h3><span>Record what happened</span></div>' +
        '<div class="as-grid2">' +
          A.field('dl-date', 'Date', '<input class="input" id="dl-date" type="date" />') +
          A.field('dl-cls', 'Class', A.sel('dl-cls', classOpts('all'))) +
          A.field('dl-act', 'Activity', '<input class="input" id="dl-act" list="ds-acts" placeholder="Example: Late comers record" />') +
          A.field('dl-by', 'Recorded by', '<input class="input" id="dl-by" />') +
        '</div>' +
        '<div class="as-grid2" style="margin-top:14px">' +
          A.field('dl-details', 'Details', '<textarea class="textarea" id="dl-details" style="min-height:80px"></textarea>') +
          A.field('dl-action', 'Action taken', '<textarea class="textarea" id="dl-action" style="min-height:80px"></textarea>') +
        '</div><div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" id="dl-save">Save log</button></div>' +
        '<h4 style="margin:22px 0 8px">Log entries</h4>' +
        '<div class="as-grid2">' +
          A.field('dl-from', 'From', '<input class="input" id="dl-from" type="date" />') +
          A.field('dl-to', 'To', '<input class="input" id="dl-to" type="date" />') +
          A.field('dl-fcls', 'Class', A.sel('dl-fcls', classOpts(ui.cls))) +
        '</div><div class="btn-row" style="margin-top:10px"><button class="btn btn-outline btn-sm" id="dl-reset">Clear filters</button></div>' +
        '<div id="ds-logs">' + logListHtml(d) + '</div></div>' +

      '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Print reports</h3><span>College format</span></div>' +
        '<div class="btn-row"><button class="btn btn-primary" id="pr-plan">Print weekly plan</button>' +
        '<button class="btn btn-primary" id="pr-log">Print log report</button></div>' +
        '<p class="ai-note" style="margin-top:8px">The log report uses the date and class filters above.</p></div>' +
    '</div><div class="as-paper-wrap" id="ds-print" style="display:none"></div>';

    if (editing) {
      setVal('dp-act', editing.activity);
      setVal('dp-time', editing.time);
      setVal('dp-by', editing.by);
      setVal('dp-note', editing.note);
    }
    setVal('dl-date', A.todayInput());
    setVal('dl-by', d.by);
    setVal('dl-from', ui.from);
    setVal('dl-to', ui.to);
  }

  EA.assistantTabs.discipline = { render: render };
})();