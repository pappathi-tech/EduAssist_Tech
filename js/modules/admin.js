// Admin screen: staff accounts, student accounts and the change history. Only an admin sees it.
(function () {
  const EA = window.EduAssist;
  const KEYS = ['classes', 'attendance', 'marks', 'lessons', 'circulars', 'examTimetables', 'allocations', 'timetables', 'discipline', 'circularLogos'];

  let tab = 'staff';
  let note = null;
  let made = null;
  let sel = { classId: '', key: 'all' };

  const style = document.createElement('style');
  style.textContent = [
    '.adm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}',
    '.adm-pw{background:#EAF8F1;border:1px solid #BFE6D2;border-radius:12px;padding:14px;margin-bottom:18px}',
    '.adm-code{font-family:Consolas,monospace;font-size:22px;font-weight:700;letter-spacing:.08em;margin:6px 0}',
    '.adm-scroll{overflow-x:auto}',
    '.adm-print{display:none}',
    '@media print{.adm-screen{display:none!important}.adm-print{display:block!important}}'
  ].join('\n');
  document.head.appendChild(style);

  const esc = EA.esc;

  async function api(method, url, body) {
    const opts = { method: method, headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    let json = null;
    try { json = await res.json(); } catch (e) { json = null; }
    return { ok: res.ok, status: res.status, json: json };
  }

  function errText(r, fallback) { return (r.json && r.json.error) || fallback; }
  function when(ts) { return new Date(ts).toLocaleString(); }
  function classes() { return EA.getClasses ? EA.getClasses() : []; }

  function classOptions(id) {
    return classes().map(function (c) {
      return '<option value="' + esc(c.id) + '"' + (c.id === id ? ' selected' : '') + '>' + esc(EA.className(c)) + '</option>';
    }).join('');
  }

  function pwBox() {
    if (!note) return '';
    return '<div class="adm-pw"><b>' + esc(note.title) + '</b><div class="adm-code">' + esc(note.pw) + '</div>' +
      '<div class="hist-meta">Username: <b>' + esc(note.username) + '</b>. Write this password down now. It is shown only this once. ' +
      'The person must choose a new password at the first login.</div></div>';
  }

  function field(id, label, control) {
    return '<div class="field"><label for="' + id + '">' + label + '</label>' + control + '</div>';
  }

  // ===== Staff =====
  async function staffView(body) {
    const r = await api('GET', '/api/admin/users?role=staff');
    if (!r.ok) { body.innerHTML = '<div class="card">Could not load the accounts.</div>'; return; }

    const rows = r.json.users.map(function (u) {
      return '<tr><td><b>' + esc(u.username) + '</b></td><td>' + esc(u.name) + '</td><td>' + esc(u.role) + '</td><td>' +
        (u.active ? 'On' : '<span style="color:var(--danger)">Off</span>') + (u.locked ? ' (locked)' : '') +
        (u.mustChange ? ' (new password pending)' : '') + '</td><td><div class="btn-row">' +
        '<button class="btn btn-outline btn-sm" data-act="reset" data-id="' + u.id + '">Reset password</button>' +
        '<button class="btn btn-outline btn-sm" data-act="toggle" data-id="' + u.id + '" data-to="' + (u.active ? 0 : 1) + '">' +
        (u.active ? 'Switch off' : 'Switch on') + '</button></div></td></tr>';
    }).join('');

    body.innerHTML = pwBox() +
      '<div class="card"><div class="card-head"><h3>Add a staff account</h3></div><div class="adm-grid">' +
        field('n-user', 'Username', '<input class="input" id="n-user" autocomplete="off" />') +
        field('n-name', 'Full name', '<input class="input" id="n-name" autocomplete="off" />') +
        field('n-role', 'Role', '<select class="input" id="n-role"><option value="staff">Staff</option><option value="admin">Admin</option></select>') +
        field('n-pass', 'Password (leave empty to make one)', '<input class="input" id="n-pass" autocomplete="off" />') +
      '</div><div class="btn-row" style="margin-top:14px"><button class="btn btn-primary" data-act="create-staff">Create account</button></div></div>' +
      '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Staff and admin accounts</h3><span>' + r.json.users.length + '</span></div>' +
      '<div class="adm-scroll"><table class="att-table"><thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>' +
      rows + '</tbody></table></div></div>';
  }

  // ===== Students =====
  async function studentView(body) {
    const list = classes();
    if (!list.length) {
      body.innerHTML = '<div class="card cls-empty"><h3>Add a class first</h3><p>Student accounts are made from the students in My Classes.</p></div>';
      return;
    }
    if (!list.some(function (c) { return c.id === sel.classId; })) sel.classId = list[0].id;
    const cls = list.find(function (c) { return c.id === sel.classId; });
    const r = await api('GET', '/api/admin/users?role=student&classId=' + encodeURIComponent(sel.classId));
    const users = r.ok ? r.json.users : [];
    const withRoll = (cls.students || []).filter(function (s) { return String(s.roll || '').trim(); }).length;

    let html = '<div class="card"><div class="att-controls"><div class="field"><label for="s-class">Class</label>' +
      '<select class="input" id="s-class">' + classOptions(sel.classId) + '</select></div></div>' +
      '<p class="hist-meta" style="margin-top:10px">' + (cls.students || []).length + ' students, ' + withRoll +
      ' with a register number. Accounts made: ' + users.length + '.</p>' +
      '<div class="btn-row" style="margin-top:12px"><button class="btn btn-primary" data-act="gen">Create student accounts</button></div>' +
      '<p class="hist-meta" style="margin-top:8px">Username = register number. Each student gets a different temporary password. ' +
      'Students already having an account are skipped.</p></div>';

    if (made && made.classId === sel.classId) {
      html += '<div class="adm-pw" style="margin-top:20px"><b>' + made.list.length + ' accounts created. Print this list now. The passwords are shown only this once.</b>' +
        '<div class="adm-scroll" style="margin-top:10px"><table class="att-table"><thead><tr><th>#</th><th>Register number</th><th>Name</th><th>Temporary password</th></tr></thead><tbody>' +
        made.list.map(function (s, i) {
          return '<tr><td>' + (i + 1) + '</td><td>' + esc(s.roll) + '</td><td>' + esc(s.name) + '</td><td><span class="adm-code" style="font-size:16px">' + esc(s.password) + '</span></td></tr>';
        }).join('') + '</tbody></table></div>' +
        (made.skipped.length
          ? '<p class="hist-meta" style="margin-top:10px">Skipped: ' + made.skipped.map(function (s) { return esc((s.roll || s.name) + ' (' + s.reason + ')'); }).join(', ') + '</p>'
          : '') +
        (made.list.length ? '<div class="btn-row" style="margin-top:10px"><button class="btn btn-primary" data-act="print-made">Print this list</button></div>' : '') +
      '</div>';
    }

    html += '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Student accounts of this class</h3><span>' + users.length + '</span></div>';
    if (users.length) {
      html += '<div class="adm-scroll"><table class="att-table"><thead><tr><th>Register number</th><th>Name</th><th>Status</th><th></th></tr></thead><tbody>' +
        users.map(function (u) {
          return '<tr><td><b>' + esc(u.username) + '</b></td><td>' + esc(u.name) + '</td><td>' +
            (u.active ? 'On' : '<span style="color:var(--danger)">Off</span>') + (u.locked ? ' (locked)' : '') +
            (u.mustChange ? ' (new password pending)' : '') + '</td><td><div class="btn-row">' +
            '<button class="btn btn-outline btn-sm" data-act="reset" data-id="' + u.id + '">Reset password</button>' +
            '<button class="btn btn-outline btn-sm" data-act="toggle" data-id="' + u.id + '" data-to="' + (u.active ? 0 : 1) + '">' +
            (u.active ? 'Switch off' : 'Switch on') + '</button></div></td></tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      html += '<p class="hist-meta">No student accounts yet.</p>';
    }
    body.innerHTML = pwBox() + html + '</div>';
  }

  function printMade() {
    if (!made) return;
    const cls = classes().find(function (c) { return c.id === made.classId; });
    const cell = 'border:1px solid #111;padding:5px 8px;text-align:left;';
    const rows = made.list.map(function (s, i) {
      return '<tr><td style="' + cell + '">' + (i + 1) + '</td><td style="' + cell + '">' + esc(s.roll) + '</td><td style="' + cell + '">' +
        esc(s.name) + '</td><td style="' + cell + 'font-family:Consolas,monospace;font-size:15px">' + esc(s.password) + '</td></tr>';
    }).join('');
    document.getElementById('adm-print').innerHTML =
      '<div style="font-family:Times New Roman,Times,serif;color:#111;padding:10mm 14mm">' +
        '<div style="text-align:center;border-bottom:2px solid #111;padding-bottom:8px"><div style="font-size:22px;font-weight:700">RENGANAYAGI VARATHARAJ COLLEGE OF ENGINEERING</div></div>' +
        '<div style="text-align:center;font-weight:700;margin:12px 0 2px;text-decoration:underline">EDUASSIST STUDENT LOGIN DETAILS</div>' +
        '<div style="text-align:center;margin-bottom:10px">' + esc(cls ? EA.className(cls) : '') + '</div>' +
        '<p style="font-size:13px">Open <b>' + esc(location.origin) + '</b>. Username is your register number. ' +
        'Use the temporary password below. You must choose your own password at the first login. Keep it secret.</p>' +
        '<table style="width:100%;border-collapse:collapse;font-size:14px"><tr><th style="' + cell + '">S.No</th><th style="' + cell + '">Register number</th>' +
        '<th style="' + cell + '">Name</th><th style="' + cell + '">Temporary password</th></tr>' + rows + '</table></div>';
    window.print();
  }

  // ===== History =====
  async function historyView(body) {
    const q = sel.key === 'all' ? '' : '&key=' + encodeURIComponent(sel.key);
    const res = await Promise.all([api('GET', '/api/audit?limit=150' + q), api('GET', '/api/admin/events')]);
    const a = res[0];
    const e = res[1];

    const rows = a.ok ? a.json.entries.map(function (x) {
      return '<tr><td>' + esc(when(x.ts)) + '</td><td><b>' + esc(x.username) + '</b></td><td>' + esc(x.key) + ' v' + x.version +
        '</td><td>' + esc(x.action) + '</td><td>' + esc(x.summary) + '</td>' +
        '<td><button class="btn btn-outline btn-sm" data-act="restore" data-key="' + esc(x.key) + '" data-version="' + x.version + '">Restore</button></td></tr>';
    }).join('') : '';

    const ev = e.ok ? e.json.events.map(function (x) {
      return '<tr><td>' + esc(when(x.ts)) + '</td><td><b>' + esc(x.username) + '</b></td><td>' + esc(x.action) + '</td><td>' + esc(x.detail) + '</td></tr>';
    }).join('') : '';

    body.innerHTML = '<div class="card"><div class="att-controls"><div class="field"><label for="h-key">Show changes of</label>' +
      '<select class="input" id="h-key"><option value="all"' + (sel.key === 'all' ? ' selected' : '') + '>Everything</option>' +
      KEYS.map(function (k) { return '<option value="' + k + '"' + (sel.key === k ? ' selected' : '') + '>' + k + '</option>'; }).join('') +
      '</select></div></div>' +
      '<p class="hist-meta" style="margin-top:10px">Restore puts the data of that part back to how it was in that version. ' +
      'Nothing is lost: the current version also stays in this list.</p></div>' +
      '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Data changes</h3><span>latest first</span></div>' +
      '<div class="adm-scroll"><table class="att-table"><thead><tr><th>When</th><th>Who</th><th>What</th><th>How</th><th>Details</th><th></th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="6">No changes yet.</td></tr>') + '</tbody></table></div></div>' +
      '<div class="card" style="margin-top:20px"><div class="card-head"><h3>Account activity</h3></div>' +
      '<div class="adm-scroll"><table class="att-table"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Account</th></tr></thead><tbody>' +
      (ev || '<tr><td colspan="4">Nothing yet.</td></tr>') + '</tbody></table></div></div>';
  }

  async function restore(key, version) {
    if (EA.storage.pending()) { EA.toast('Saving is still going on. Try again in a moment.'); return; }
    if (!confirm('Put "' + key + '" back to version ' + version + '? The current data of this part will be replaced.')) return;
    const r = await api('POST', '/api/restore', { key: key, version: Number(version) });
    if (!r.ok) { EA.toast(errText(r, 'Could not restore')); return; }
    await EA.storage.loadFromServer();
    EA.toast('Restored. The app data was reloaded.');
    draw();
  }

  // ===== Page =====
  async function draw() {
    const body = document.getElementById('adm-body');
    if (!body) return;
    document.querySelectorAll('.adm-tabs .tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    body.innerHTML = '<p class="hist-meta">Loading...</p>';
    try {
      if (tab === 'staff') await staffView(body);
      else if (tab === 'students') await studentView(body);
      else await historyView(body);
    } catch (e) {
      console.error(e);
      body.innerHTML = '<div class="card">Something went wrong. Please reload the page.</div>';
    }
  }

  async function onClick(e) {
    const t = e.target.closest('.tab-btn');
    if (t && t.closest('.adm-tabs')) { tab = t.dataset.tab; note = null; draw(); return; }

    const b = e.target.closest('button[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    let r;

    if (act === 'create-staff') {
      const username = document.getElementById('n-user').value.trim();
      r = await api('POST', '/api/admin/users', {
        username: username, name: document.getElementById('n-name').value.trim(),
        role: document.getElementById('n-role').value, password: document.getElementById('n-pass').value
      });
      if (!r.ok) { EA.toast(errText(r, 'Could not create')); return; }
      note = { title: 'Account created', username: r.json.user.username, pw: r.json.tempPassword };
      draw();
    } else if (act === 'reset') {
      if (!confirm('Make a new temporary password for this account?')) return;
      r = await api('POST', '/api/admin/users/' + b.dataset.id + '/reset', {});
      if (!r.ok) { EA.toast(errText(r, 'Could not reset')); return; }
      note = { title: 'New temporary password', username: r.json.username, pw: r.json.tempPassword };
      draw();
    } else if (act === 'toggle') {
      r = await api('POST', '/api/admin/users/' + b.dataset.id + '/active', { active: b.dataset.to === '1' });
      if (!r.ok) { EA.toast(errText(r, 'Could not change')); return; }
      note = null;
      draw();
    } else if (act === 'gen') {
      if (!confirm('Create accounts for the students of this class?')) return;
      r = await api('POST', '/api/admin/students/create', { classId: sel.classId });
      if (!r.ok) { EA.toast(errText(r, 'Could not create')); return; }
      made = { classId: sel.classId, list: r.json.created, skipped: r.json.skipped };
      note = null;
      draw();
    } else if (act === 'print-made') {
      printMade();
    } else if (act === 'restore') {
      restore(b.dataset.key, b.dataset.version);
    }
  }

  function onChange(e) {
    if (e.target.id === 's-class') { sel.classId = e.target.value; note = null; draw(); }
    else if (e.target.id === 'h-key') { sel.key = e.target.value; draw(); }
  }

  EA.registerModule('admin', {
    render: function (view) {
      if (!EA.user || EA.user.role !== 'admin') {
        view.innerHTML = '<div class="card cls-empty"><h3>Admin only</h3><p>This page is for the admin.</p></div>';
        return;
      }
      view.innerHTML =
        '<div class="adm-screen"><div class="att-tabs adm-tabs">' +
          '<button class="tab-btn" data-tab="staff">Staff accounts</button>' +
          '<button class="tab-btn" data-tab="students">Student accounts</button>' +
          '<button class="tab-btn" data-tab="history">Change history</button>' +
        '</div><div id="adm-body"></div></div><div class="adm-print" id="adm-print"></div>';
      view.querySelector('.adm-screen').addEventListener('click', onClick);
      view.querySelector('.adm-screen').addEventListener('change', onChange);
      draw();
    }
  });

  // auth-ui.js calls this for an admin after login: adds the Admin menu item.
  EA.addAdminNav = function () {
    if (!EA.NAV.some(function (n) { return n.id === 'admin'; })) {
      EA.NAV.push({ id: 'admin', label: 'Admin', icon: 'award', subtitle: 'Staff and student accounts, change history', group: 'setup' });
    }
    const nav = document.getElementById('nav-list');
    if (nav && !nav.querySelector('[data-route="admin"]')) {
      nav.insertAdjacentHTML('beforeend', '<a class="nav-item" href="#/admin" data-route="admin">' + EA.icon('award', 20) + '<span>Admin</span></a>');
    }
  };
})();