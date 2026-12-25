// Checks the secure server using a temporary database (your real data is not touched).
//   node backend\selftest.js
const os = require('os');
const path = require('path');
const fs = require('fs');

const tmp = path.join(os.tmpdir(), 'eduassist-selftest-' + Date.now() + '.db');
process.env.EDUASSIST_DB = tmp;

const db = require('./db');
const A = require('./auth');
const app = require('./server');

const PW = 'Test1234pass';
let base = '';
let passed = 0;
let failed = 0;

function check(name, ok) {
  if (ok) { passed++; console.log('  PASS  ' + name); }
  else { failed++; console.log('  FAIL  ' + name); }
}

function addUser(username, role) {
  const h = A.hashPassword(PW);
  db.prepare(
    'INSERT INTO users (username, name, role, pass_salt, pass_hash, must_change, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
  ).run(username, username, role, h.salt, h.hash, Date.now());
}

async function call(cookie, method, url, body) {
  const headers = {};
  if (cookie) headers.Cookie = cookie;
  const opts = { method: method, headers: headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(base + url, opts);
  let json = null;
  try { json = await res.json(); } catch (e) { json = null; }
  let sc = '';
  if (res.headers.getSetCookie) {
    const list = res.headers.getSetCookie();
    sc = list.length ? list[0] : '';
  } else {
    sc = res.headers.get('set-cookie') || '';
  }
  return { status: res.status, json: json, cookie: sc ? sc.split(';')[0] : '' };
}

async function login(username, password) {
  return call('', 'POST', '/api/login', { username: username, password: password });
}

async function run() {
  addUser('t_staff1', 'staff');
  addUser('t_staff2', 'staff');
  addUser('t_admin', 'admin');
  addUser('t_student', 'student');

  let r = await call('', 'GET', '/api/data');
  check('Without login, data is refused (401)', r.status === 401);

  r = await login('t_staff1', 'wrong-password-1');
  check('A wrong password is refused (401)', r.status === 401);

  const s1 = (await login('t_staff1', PW)).cookie;
  const s2 = (await login('t_staff2', PW)).cookie;
  const ad = (await login('t_admin', PW)).cookie;
  const st = (await login('t_student', PW)).cookie;
  check('Staff, admin and student can log in', !!(s1 && s2 && ad && st));

  r = await call(st, 'GET', '/api/data');
  check('A student cannot read the data (403)', r.status === 403);
  r = await call(st, 'PUT', '/api/data/classes', { value: [], baseVersion: 0 });
  check('A student cannot change the data (403)', r.status === 403);

  r = await call(s1, 'PUT', '/api/data/hack', { value: [], baseVersion: 0 });
  check('An unknown data name is refused (400)', r.status === 400);

  r = await call(s1, 'PUT', '/api/data/classes', { value: [{ id: 'a', n: 1 }], baseVersion: 0 });
  check('Staff 1 saves the first version', r.status === 200 && r.json.version === 1);

  r = await call(s2, 'PUT', '/api/data/classes', { value: [{ id: 'a', n: 1 }, { id: 'b', n: 2 }], baseVersion: 1 });
  check('Staff 2 adds a record', r.status === 200 && r.json.version === 2);

  r = await call(s1, 'PUT', '/api/data/classes', { value: [{ id: 'a', n: 1 }, { id: 'c', n: 3 }], baseVersion: 1 });
  const ids = r.json && r.json.value ? r.json.value.map(function (x) { return x.id; }).sort().join(',') : '';
  check('Staff 1 had an old copy: both changes are joined (a,b,c)', r.status === 200 && r.json.merged === true && ids === 'a,b,c');

  r = await call(s1, 'PUT', '/api/data/classes', {
    value: [{ id: 'a', n: 10 }, { id: 'b', n: 2 }, { id: 'c', n: 3 }], baseVersion: r.json.version
  });
  check('Staff 1 changes record a', r.status === 200);

  r = await call(s2, 'PUT', '/api/data/classes', {
    value: [{ id: 'a', n: 20 }, { id: 'b', n: 2 }, { id: 'c', n: 3 }], baseVersion: 3
  });
  check('Both changed record a differently: a warning (409)', r.status === 409);

  r = await call(s1, 'GET', '/api/audit');
  check('Staff cannot open the history (403)', r.status === 403);

  r = await call(ad, 'GET', '/api/audit?key=classes');
  check('Admin sees the history with names', r.status === 200 && r.json.entries.length >= 4 && !!r.json.entries[0].username);

  r = await call(ad, 'POST', '/api/restore', { key: 'classes', version: 1 });
  check('Admin goes back to version 1', r.status === 200);

  r = await call(s1, 'GET', '/api/data');
  const back = r.json && r.json.data && r.json.data.classes ? JSON.stringify(r.json.data.classes.value) : '';
  check('The data is back to what it was', back === JSON.stringify([{ id: 'a', n: 1 }]));
  const cv = r.json.data.classes.version;

  // ----- The student screen -----
  db.prepare('UPDATE users SET class_id = ?, student_key = ?, name = ? WHERE username = ?').run('k1', '101|Asha', 'Asha', 't_student');
  await call(ad, 'PUT', '/api/data/classes', {
    value: [{
      id: 'k1', year: 'III', dept: 'CSE', section: 'A', sem: 'VI', subjects: [],
      students: [{ roll: '101', name: 'Asha' }, { roll: '102', name: 'Ravi' }]
    }],
    baseVersion: cv
  });
  await call(ad, 'PUT', '/api/data/attendance', {
    value: [
      { id: 'r1', classId: 'k1', date: '2026-12-01', period: 'Full day', marks: { '101|Asha': 'P', '102|Ravi': 'A' } },
      { id: 'r2', classId: 'k1', date: '2026-12-02', period: 'Full day', marks: { '101|Asha': 'A', '102|Ravi': 'A' } }
    ],
    baseVersion: 0
  });
  await call(ad, 'PUT', '/api/data/marks', {
    value: [{
      id: 'm1', classId: 'k1', subjectKey: 'X', subjectLabel: 'X - Test', name: 'IAT 1', max: 100, date: '2026-12-03',
      marks: { '101|Asha': 80, '102|Ravi': 35 }
    }],
    baseVersion: 0
  });

  r = await call(st, 'GET', '/api/student/me');
  check('A student sees their own attendance (1 of 2 = 50%)',
    r.status === 200 && r.json.attendance.total === 2 && r.json.attendance.percent === 50);
  check('A student sees their own marks', r.status === 200 && r.json.marks.length === 1 && r.json.marks[0].mark === 80);
  check('A student never gets another student\'s name or marks',
    JSON.stringify(r.json).indexOf('Ravi') < 0 && JSON.stringify(r.json).indexOf('35') < 0);

  r = await call(s1, 'GET', '/api/student/me');
  check('Staff cannot use the student screen data (403)', r.status === 403);

  await call(s1, 'POST', '/api/logout', {});
  r = await call(s1, 'GET', '/api/me');
  check('After logout, the old login stops working (401)', r.status === 401);
}

const server = app.listen(0, '127.0.0.1', async function () {
  base = 'http://127.0.0.1:' + server.address().port;
  console.log('Running checks...');
  try {
    await run();
  } catch (e) {
    failed++;
    console.log('SELFTEST CRASHED:', e);
  }
  server.close();
  try { fs.rmSync(tmp, { force: true }); fs.rmSync(tmp + '-wal', { force: true }); fs.rmSync(tmp + '-shm', { force: true }); } catch (e) { /* fine */ }
  console.log('');
  if (failed === 0) console.log('ALL TESTS PASSED (' + passed + ' checks)');
  else console.log('SOME CHECKS FAILED: ' + failed + ' failed, ' + passed + ' passed');
  process.exit(failed ? 1 : 0);
});