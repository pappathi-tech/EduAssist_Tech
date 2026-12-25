// Login screen, student screen, logout and idle timer. This runs before the app starts.
(function () {
  const EA = window.EduAssist;
  EA.mode = 'local';
  EA._started = false;
  EA._startFn = null;
  EA.whenReady = function (fn) { EA._startFn = fn; };

  function startApp() {
    if (EA._started) return;
    EA._started = true;
    if (EA._startFn) EA._startFn();
    else console.error('EDUASSIST: app.js did not register its start function');
  }

  // ===== Styles =====
  const style = document.createElement('style');
  style.textContent = [
    '.au-wrap{position:fixed;inset:0;z-index:2000;overflow:auto;display:flex;align-items:center;justify-content:center;padding:20px;background:linear-gradient(160deg,#45208F,#6C3CE9 70%,#8B5CF6);font-family:var(--font)}',
    '.au-wrap.light{background:var(--bg);align-items:flex-start}',
    '.au-card{background:#fff;border-radius:22px;padding:30px 28px;width:100%;max-width:400px;box-shadow:0 24px 60px rgba(37,33,58,.35)}',
    '.au-brand{font-size:24px;font-weight:800;letter-spacing:.06em;color:var(--secondary)}',
    '.au-tag{font-size:12.5px;color:var(--text-muted);margin-bottom:18px}',
    '.au-card h2{font-size:20px;margin:0 0 6px}',
    '.au-card label{display:block;font-size:13px;font-weight:600;margin:12px 0 6px}',
    '.au-card input{width:100%;border:1px solid var(--border);border-radius:12px;padding:12px 14px;font-size:15px;font-family:inherit;color:var(--text)}',
    '.au-card input:focus{outline:0;border-color:var(--accent);box-shadow:0 0 0 4px var(--primary-soft)}',
    '.au-go{width:100%;margin-top:18px;border:0;border-radius:12px;padding:13px;font-size:15px;font-weight:700;background:var(--primary);color:#fff;cursor:pointer;font-family:inherit}',
    '.au-go:disabled{opacity:.6}',
    '.au-err{color:var(--danger);font-size:13px;margin-top:12px;min-height:18px;line-height:1.4}',
    '.au-note{font-size:12.5px;color:var(--text-muted);margin-top:14px;line-height:1.5}',
    '.au-link{background:none;border:0;color:var(--primary);font-weight:600;cursor:pointer;padding:0;font-size:13px;font-family:inherit}',
    '.au-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.st-page{width:100%;max-width:980px;margin:0 auto;padding-bottom:40px}',
    '.st-head{background:linear-gradient(120deg,#45208F,#6C3CE9);color:#fff;border-radius:20px;padding:20px 24px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap}',
    '.st-card{margin-top:18px}',
    '.st-scroll{overflow-x:auto}',
    '@media(max-width:700px){#au-who{display:none}}'
  ].join('\n');
  document.head.appendChild(style);

  // ===== Helpers =====
  async function api(method, url, body) {
    const opts = { method: method, headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetch(url, opts);
    let json = null;
    try { json = await res.json(); } catch (e) { json = null; }
    return { status: res.status, ok: res.ok, json: json };
  }

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function overlay(html, light) {
    let o = document.getElementById('au-overlay');
    if (!o) {
      o = document.createElement('div');
      o.id = 'au-overlay';
      document.body.appendChild(o);
    }
    o.className = 'au-wrap' + (light ? ' light' : '');
    o.innerHTML = html;
    return o;
  }

  function hideOverlay() {
    const o = document.getElementById('au-overlay');
    if (o) o.remove();
  }

  async function logout() {
    let waited = 0;
    while (EA.storage.pending() && waited < 4000) { await sleep(200); waited += 200; }
    try { await api('POST', '/api/logout', {}); } catch (e) { /* ignore */ }
    location.reload();
  }

  EA.sessionEnded = function () {
    if (EA._ended) return;
    EA._ended = true;
    showLogin('You were logged out. Please log in again.');
  };

  // ===== Login =====
  function showLogin(message) {
    const o = overlay(
      '<div class="au-card"><div class="au-brand">EDUASSIST</div><div class="au-tag">AI-Powered Teacher Assistant</div>' +
      '<h2>Login</h2>' +
      '<label for="au-user">Username (students: register number)</label><input id="au-user" autocomplete="username" />' +
      '<label for="au-pass">Password</label><input id="au-pass" type="password" autocomplete="current-password" />' +
      '<button class="au-go" id="au-go">Login</button><div class="au-err" id="au-err"></div>' +
      '<div class="au-note">Forgot your password? Ask the admin to reset it.</div></div>', false);

    const user = o.querySelector('#au-user');
    const pass = o.querySelector('#au-pass');
    const btn = o.querySelector('#au-go');
    const err = o.querySelector('#au-err');
    err.textContent = message || '';

    async function go() {
      if (!user.value.trim() || !pass.value) { err.textContent = 'Type your username and password'; return; }
      btn.disabled = true;
      err.textContent = '';
      let r;
      try {
        r = await api('POST', '/api/login', { username: user.value.trim(), password: pass.value });
      } catch (e) {
        btn.disabled = false;
        err.textContent = 'Cannot reach the server';
        return;
      }
      btn.disabled = false;
      if (!r.ok) {
        err.textContent = (r.json && r.json.error) || 'Could not log in';
        pass.value = '';
        return;
      }
      if (EA._started) { location.reload(); return; }
      await enter(r.json.user);
    }

    btn.addEventListener('click', go);
    [user, pass].forEach(function (el) {
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    });
    user.focus();
  }

  // ===== Change password =====
  function showChangePassword(user, cancelable) {
    const o = overlay(
      '<div class="au-card"><div class="au-brand">EDUASSIST</div><div class="au-tag">' + EA.esc(user.name || user.username) + '</div>' +
      '<h2>' + (cancelable ? 'Change password' : 'Set a new password') + '</h2>' +
      (cancelable ? '' : '<div class="au-note" style="margin-top:0">This is your first login. Please choose your own password.</div>') +
      '<label for="cp-old">Current password</label><input id="cp-old" type="password" autocomplete="current-password" />' +
      '<label for="cp-new">New password</label><input id="cp-new" type="password" autocomplete="new-password" />' +
      '<label for="cp-new2">New password again</label><input id="cp-new2" type="password" autocomplete="new-password" />' +
      '<div class="au-note">At least 8 characters, with letters and numbers.</div>' +
      '<button class="au-go" id="cp-go">Save new password</button><div class="au-err" id="cp-err"></div>' +
      '<div style="margin-top:10px">' + (cancelable ? '<button class="au-link" id="cp-cancel">Cancel</button>' : '<button class="au-link" id="cp-out">Logout</button>') + '</div></div>', false);

    const err = o.querySelector('#cp-err');
    o.querySelector('#cp-go').addEventListener('click', async function () {
      const oldP = o.querySelector('#cp-old').value;
      const newP = o.querySelector('#cp-new').value;
      const newP2 = o.querySelector('#cp-new2').value;
      if (!oldP || !newP) { err.textContent = 'Fill all the boxes'; return; }
      if (newP !== newP2) { err.textContent = 'The two new passwords are different'; return; }
      const r = await api('POST', '/api/change-password', { oldPassword: oldP, newPassword: newP });
      if (!r.ok) { err.textContent = (r.json && r.json.error) || 'Could not change the password'; return; }
      if (cancelable) { location.reload(); return; }
      const me = await api('GET', '/api/me');
      if (me.ok) await enter(me.json.user); else showLogin('Please log in with the new password.');
    });
    const cancel = o.querySelector('#cp-cancel');
    if (cancel) cancel.addEventListener('click', function () { if (EA._started) hideOverlay(); else location.reload(); });
    const out = o.querySelector('#cp-out');
    if (out) out.addEventListener('click', logout);
  }

  // ===== Student screen (view only) =====
  function gradeOf(p) {
    if (p >= 91) return 'O';
    if (p >= 81) return 'A+';
    if (p >= 71) return 'A';
    if (p >= 61) return 'B+';
    if (p >= 50) return 'B';
    return 'RA';
  }

  function gradeBadge(g) {
    return '<span class="grade grade-' + g.replace('+', 'plus') + '">' + EA.esc(g) + '</span>';
  }

  function fmt(v) {
    const p = String(v || '').split('-');
    return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : (v || '');
  }

  function studentHtml(d) {
    const esc = EA.esc;
    const att = d.attendance || {};
    const hasAtt = att.percent !== null && att.percent !== undefined;
    const low = hasAtt && att.percent < 75;

    let h = '<div class="st-page"><div class="st-head"><div>' +
      '<div class="au-brand" style="color:#fff">EDUASSIST</div>' +
      '<div style="font-size:18px;font-weight:700;margin-top:4px">' + esc(d.student.name) + '</div>' +
      '<div style="opacity:.85;font-size:13px">' + esc(d.student.roll) + (d.className ? ' &middot; ' + esc(d.className) : '') + '</div></div>' +
      '<div class="au-top"><button class="btn btn-light btn-sm" id="st-pw">Change password</button>' +
      '<button class="btn btn-light btn-sm" id="st-out">Logout</button></div></div>';

    if (d.note) h += '<div class="card st-card">' + esc(d.note) + '</div>';

    h += '<div class="card st-card"><div class="card-head"><h3>My attendance</h3><span>' + (att.total || 0) + ' sessions</span></div>';
    if (hasAtt) {
      h += '<div class="att-summary">' +
        '<div class="att-pill ' + (low ? 'a' : 'p') + '"><b>' + att.percent + '%</b>Attendance</div>' +
        '<div class="att-pill p"><b>' + att.present + '</b>Present</div>' +
        '<div class="att-pill a"><b>' + att.absent + '</b>Absent</div>' +
        '<div class="att-pill od"><b>' + att.od + '</b>On Duty</div>' +
        '<div class="att-pill l"><b>' + att.late + '</b>Late</div></div>';
      if (low) h += '<p style="color:var(--danger);font-weight:600;margin-top:10px">Your attendance is below 75%.</p>';
      if (att.absentDates && att.absentDates.length) {
        h += '<p class="hist-meta" style="margin-top:10px">Absent on: ' + att.absentDates.map(fmt).map(esc).join(', ') + '</p>';
      }
    } else {
      h += '<p class="hist-meta">No attendance recorded yet.</p>';
    }
    h += '</div>';

    h += '<div class="card st-card"><div class="card-head"><h3>My marks</h3></div>';
    if (d.marks && d.marks.length) {
      h += '<div class="st-scroll"><table class="att-table"><thead><tr><th>Subject</th><th>Test</th><th>Date</th><th>Marks</th><th>%</th><th>Grade</th></tr></thead><tbody>' +
        d.marks.map(function (m) {
          if (m.mark === 'AB') {
            return '<tr><td>' + esc(m.subject) + '</td><td>' + esc(m.name) + '</td><td>' + esc(fmt(m.date)) + '</td><td>AB</td><td>-</td><td>' + gradeBadge('RA') + '</td></tr>';
          }
          const pct = m.mark / m.max * 100;
          return '<tr><td>' + esc(m.subject) + '</td><td>' + esc(m.name) + '</td><td>' + esc(fmt(m.date)) + '</td><td>' + esc(m.mark) + ' / ' + esc(m.max) +
            '</td><td class="' + (pct < 50 ? 'pct-low' : 'pct-ok') + '">' + pct.toFixed(1) + '%</td><td>' + gradeBadge(gradeOf(pct)) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      h += '<p class="hist-meta">No marks entered yet.</p>';
    }
    h += '</div>';

    h += '<div class="card st-card"><div class="card-head"><h3>Class timetable</h3></div>';
    if (d.timetable) {
      h += '<div class="st-scroll"><table class="att-table"><thead><tr><th>Day</th>' +
        d.timetable.times.map(function (t, i) { return '<th>P' + (i + 1) + '<br><span style="font-weight:400;text-transform:none;letter-spacing:0">' + esc(t) + '</span></th>'; }).join('') +
        '</tr></thead><tbody>' +
        d.timetable.rows.map(function (r) {
          return '<tr><td><b>' + esc(r.day) + '</b></td>' + r.periods.map(function (p) { return '<td>' + esc(p) + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      h += '<p class="hist-meta">The timetable is not ready yet.</p>';
    }
    h += '</div></div>';
    return h;
  }

  async function showStudent(user) {
    const r = await api('GET', '/api/student/me');
    if (!r.ok) { showLogin('Could not load your details.'); return; }
    const o = overlay(studentHtml(r.json), true);
    o.querySelector('#st-out').addEventListener('click', logout);
    o.querySelector('#st-pw').addEventListener('click', function () { showChangePassword(user, true); });
  }

  // ===== Staff header (name, password, logout) =====
  function decorateHeader(user) {
    const actions = document.querySelector('.topbar-actions');
    const avatar = document.getElementById('avatar');
    if (!actions || !avatar || document.getElementById('au-who')) return;

    const who = document.createElement('span');
    who.id = 'au-who';
    who.style.cssText = 'text-align:right;line-height:1.3;font-size:12.5px;color:var(--text-muted)';
    who.innerHTML = '<b style="color:var(--text)">' + EA.esc(user.name || user.username) + '</b><br>' + EA.esc(user.role);

    const pw = document.createElement('button');
    pw.className = 'btn btn-outline btn-sm';
    pw.textContent = 'Password';
    pw.addEventListener('click', function () { showChangePassword(user, true); });

    const out = document.createElement('button');
    out.className = 'btn btn-outline btn-sm';
    out.textContent = 'Logout';
    out.addEventListener('click', logout);

    actions.insertBefore(who, avatar);
    actions.insertBefore(pw, avatar);
    actions.insertBefore(out, avatar);
    avatar.title = (user.name || user.username) + ' (' + user.role + ')';

    // Demo button and the old browser-only note do not belong on the server version
    document.querySelectorAll('.plan-card button').forEach(function (b) { b.remove(); });
    const note = document.querySelector('.plan-card span');
    if (note) note.textContent = 'Data is saved on the college server.';
  }

  // ===== Idle timer =====
  function watchIdle() {
    let last = Date.now();
    let lastPing = Date.now();
    ['mousemove', 'keydown', 'click', 'touchstart', 'scroll'].forEach(function (ev) {
      window.addEventListener(ev, function () { last = Date.now(); }, { passive: true });
    });
    setInterval(async function () {
      const now = Date.now();
      if (now - last > 29 * 60 * 1000) { logout(); return; }
      if (now - last < 5 * 60 * 1000 && now - lastPing > 4 * 60 * 1000) {
        lastPing = now;
        try {
          const r = await api('GET', '/api/me');
          if (r.status === 401) EA.sessionEnded();
        } catch (e) { /* ignore */ }
      }
    }, 60 * 1000);
  }

  // ===== After a successful login =====
  async function enter(user) {
    EA.user = user;
    if (user.mustChange) { showChangePassword(user, false); return; }
    if (user.role === 'student') { await showStudent(user); return; }

    try {
      await EA.storage.loadFromServer();
    } catch (e) {
      showLogin('Could not load the data from the server.');
      return;
    }
    EA.storage.set('profile', { name: user.name || user.username, role: user.role });
    hideOverlay();
    startApp();
    if (user.role === 'admin' && EA.addAdminNav) EA.addAdminNav();
    decorateHeader(user);
    watchIdle();
  }

  async function detectServer() {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) return false;
      const j = await res.json();
      return !!(j && j.app === 'EDUASSIST');
    } catch (e) {
      return false;
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    if (!(await detectServer())) {
      EA.mode = 'local';
      startApp();
      return;
    }
    EA.mode = 'server';
    let me = null;
    try { me = await api('GET', '/api/me'); } catch (e) { me = null; }
    if (me && me.ok && me.json && me.json.user) await enter(me.json.user);
    else showLogin('');
  });
})();