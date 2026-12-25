// Subject Allocation tab: faculty, theory hours and lab hours for each subject, plus fixed blocks.
(function () {
  const EA = window.EduAssist;
  const A = EA.assist;
  let cur = { classId: '', alloc: null };

  function ensure() {
    const list = A.classes();
    if (!list.some(function (c) { return c.id === cur.classId; })) {
      cur.classId = list[0].id;
      cur.alloc = null;
    }
    if (!cur.alloc) cur.alloc = A.getAlloc(A.findClass(cur.classId));
  }

  function totals() {
    const cls = A.findClass(cur.classId);
    let theory = 0;
    let lab = 0;
    (cls.subjects || []).forEach(function (s) {
      const it = cur.alloc.items[A.subKey(s)];
      theory += Number(it.theory) || 0;
      lab += Number(it.lab) || 0;
    });
    const fixed = cur.alloc.fixed.reduce(function (n, f) { return n + Math.max(0, f.to - f.from + 1); }, 0);
    return { theory: theory, lab: lab, fixed: fixed };
  }

  function summaryHtml() {
    const t = totals();
    const free = 48 - t.theory - t.lab - t.fixed;
    return A.pill('', t.theory, 'Theory hours') + A.pill('od', t.lab, 'Lab hours') + A.pill('l', t.fixed, 'Fixed blocks') +
      A.pill(free < 0 ? 'a' : 'p', free, free < 0 ? 'Over 48 periods' : 'Free periods');
  }

  function rowsHtml(cls) {
    return cls.subjects.map(function (s) {
      const key = A.subKey(s);
      const it = cur.alloc.items[key];
      return '<tr data-key="' + A.attr(key) + '"><td><b>' + EA.esc(A.subLabel(s)) + '</b></td>' +
        '<td><input class="input as-short" data-k="short" value="' + A.attr(it.short) + '" /></td>' +
        '<td><input class="input" data-k="faculty" placeholder="Faculty name" value="' + A.attr(it.faculty) + '" /></td>' +
        '<td><input class="input as-small" type="number" min="0" max="20" data-k="theory" value="' + (Number(it.theory) || 0) + '" /></td>' +
        '<td><input class="input as-small" type="number" min="0" max="20" data-k="lab" value="' + (Number(it.lab) || 0) + '" /></td></tr>';
    }).join('');
  }

  function fixedListHtml() {
    const list = cur.alloc.fixed;
    if (!list.length) return '<p class="ai-note">No fixed blocks yet.</p>';
    return '<div class="as-scroll"><table class="as-tbl"><thead><tr><th>Name</th><th>Day</th><th>Periods</th><th></th></tr></thead><tbody>' +
      list.map(function (f, i) {
        return '<tr><td>' + EA.esc(f.name) + '</td><td>' + EA.esc(A.days[f.day]) + '</td><td>' +
          (f.from === f.to ? 'Period ' + f.from : 'Period ' + f.from + ' to ' + f.to) + '</td>' +
          '<td><button class="btn btn-danger btn-sm" data-del-fixed="' + i + '">Remove</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  // Hours each faculty teaches in all saved classes.
  function workloadHtml() {
    const all = EA.storage.get('allocations', {});
    const map = {};
    A.classes().forEach(function (c) {
      const al = all[c.id];
      if (!al) return;
      (c.subjects || []).forEach(function (s) {
        const it = al.items && al.items[A.subKey(s)];
        if (!it) return;
        const hrs = (Number(it.theory) || 0) + (Number(it.lab) || 0);
        const f = String(it.faculty || '').trim();
        if (!f || !hrs) return;
        const k = f.toLowerCase();
        const o = map[k] || (map[k] = { name: f, total: 0, parts: [] });
        o.total += hrs;
        o.parts.push(A.cname(c) + ' - ' + (it.short || s.name) + ': ' + hrs);
      });
    });
    const rows = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.total - a.total; });
    if (!rows.length) return '<p class="ai-note">Save an allocation to see each faculty workload here.</p>';
    return '<div class="as-scroll"><table class="as-tbl"><thead><tr><th>Faculty</th><th>Hours / week</th><th>Where</th></tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr><td><b>' + EA.esc(r.name) + '</b></td><td>' + r.total + '</td><td>' + EA.esc(r.parts.join(' | ')) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function suggest() {
    const cls = A.findClass(cur.classId);
    const subs = cls.subjects || [];
    if (!subs.length) return;
    const t = totals();
    const avail = Math.max(0, 48 - t.fixed - t.lab - 3);
    const base = Math.floor(avail / subs.length);
    const rest = avail - base * subs.length;
    subs.forEach(function (s, i) {
      cur.alloc.items[A.subKey(s)].theory = Math.min(8, base + (i < rest ? 1 : 0));
    });
    EA.toast('Hours suggested. 3 periods are left free for Library / Mentor.');
  }

  function render(host) {
    ensure();

    host.onchange = function (e) {
      if (e.target.id === 'al-class') {
        cur.classId = e.target.value;
        cur.alloc = null;
        render(host);
      }
    };

    host.oninput = function (e) {
      const tr = e.target.closest('tr[data-key]');
      const k = e.target.dataset.k;
      if (!tr || !k) return;
      const it = cur.alloc.items[tr.dataset.key];
      it[k] = (k === 'theory' || k === 'lab') ? (Number(e.target.value) || 0) : e.target.value;
      const box = document.getElementById('al-summary');
      if (box) box.innerHTML = summaryHtml();
    };

    host.onclick = function (e) {
      const b = e.target.closest('button');
      if (!b) return;

      if (b.id === 'al-suggest') {
        suggest();
        render(host);
      } else if (b.id === 'al-save') {
        A.saveAlloc(cur.classId, cur.alloc);
        cur.alloc = null;
        render(host);
        EA.toast('Allocation saved');
      } else if (b.id === 'fb-add') {
        const name = document.getElementById('fb-name').value.trim();
        const day = Number(document.getElementById('fb-day').value);
        const from = Number(document.getElementById('fb-from').value);
        const to = Number(document.getElementById('fb-to').value);
        if (!name) { EA.toast('Type a name (example: Placement)'); return; }
        if (!(from >= 1 && to <= 8 && from <= to)) { EA.toast('Periods must be 1 to 8, and From must not be after To'); return; }
        cur.alloc.fixed.push({ id: 'fb' + Date.now(), name: name, day: day, from: from, to: to });
        render(host);
      } else if (b.dataset.delFixed !== undefined) {
        cur.alloc.fixed.splice(Number(b.dataset.delFixed), 1);
        render(host);
      }
    };

    const cls = A.findClass(cur.classId);
    const top = '<div class="card as-noprint"><div class="att-controls">' +
      A.field('al-class', 'Class', A.sel('al-class', A.classOptions(cur.classId))) + '</div>' +
      '<p class="ai-note" style="margin-top:10px">One week = 6 days x 8 periods = 48 periods. Lab hours are placed as 2-period blocks. ' +
      'Press Save allocation when you are done. The Timetable tab uses this.</p></div>';

    if (!(cls.subjects || []).length) {
      host.innerHTML = top + '<div class="card cls-empty" style="margin-top:20px"><h3>No subjects in this class</h3>' +
        '<p>Add subjects and faculty in My Classes (use Edit on the class).</p>' +
        '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
      return;
    }

    host.innerHTML = top +
      '<div class="card as-noprint" style="margin-top:20px"><div class="card-head"><h3>Subjects, faculty and hours</h3><span>' + EA.esc(A.cname(cls)) + '</span></div>' +
        '<div class="as-scroll"><table class="as-tbl"><thead><tr><th>Subject</th><th>Short name</th><th>Faculty</th><th>Theory hrs / week</th><th>Lab hrs / week</th></tr></thead>' +
        '<tbody>' + rowsHtml(cls) + '</tbody></table></div>' +
        '<div class="att-summary" id="al-summary">' + summaryHtml() + '</div>' +
        '<div class="btn-row"><button class="btn btn-outline" id="al-suggest">Suggest hours</button>' +
        '<button class="btn btn-primary" id="al-save">Save allocation</button></div>' +
        '<p class="ai-note" style="margin-top:8px">' + (cur.alloc.saved ? 'Saved allocation.' : 'Not saved yet. These are starting values.') + '</p></div>' +

      '<div class="card as-noprint" style="margin-top:20px"><div class="card-head"><h3>Fixed blocks</h3><span>Placement, Library, Mentor...</span></div>' +
        fixedListHtml() +
        '<div class="as-grid2" style="margin-top:14px">' +
          A.field('fb-name', 'Name', '<input class="input" id="fb-name" list="fb-names" placeholder="Example: Placement" />') +
          A.field('fb-day', 'Day', A.sel('fb-day', A.days.map(function (d, i) { return '<option value="' + i + '">' + d + '</option>'; }).join(''))) +
          A.field('fb-from', 'From period', '<input class="input" id="fb-from" type="number" min="1" max="8" value="1" />') +
          A.field('fb-to', 'To period', '<input class="input" id="fb-to" type="number" min="1" max="8" value="8" />') +
        '</div>' +
        '<datalist id="fb-names"><option value="Placement"><option value="Library"><option value="Mentor"><option value="Naan Mudhalvan"><option value="Sports"><option value="Seminar"></datalist>' +
        '<div class="btn-row" style="margin-top:12px"><button class="btn btn-outline" id="fb-add">Add fixed block</button></div>' +
        '<p class="ai-note" style="margin-top:8px">Example: Placement, Saturday, period 1 to 8. Remember to press Save allocation after adding.</p></div>' +

      '<div class="card as-noprint" style="margin-top:20px"><div class="card-head"><h3>Faculty workload</h3><span>All saved classes</span></div>' +
        workloadHtml() + '</div>';
  }

  EA.assistantTabs.allocation = { render: render };
})();