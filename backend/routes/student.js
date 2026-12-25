// What a logged-in student may see: only their own attendance, marks and class timetable.
const express = require('express');
const db = require('../db');
const A = require('../auth');

const router = express.Router();
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME_INDEX = [0, 1, 3, 4, 6, 7, 9, 10];

function read(key, fallback) {
  const r = db.prepare('SELECT value FROM kv WHERE key = ?').get(key);
  if (!r) return fallback;
  try { return JSON.parse(r.value); } catch (e) { return fallback; }
}

function label(token, alloc) {
  if (!token) return '';
  const kind = token.charAt(0);
  const rest = token.slice(2);
  if (kind === 'F') return rest;
  const item = alloc && alloc.items && alloc.items[rest];
  const short = item && item.short ? item.short : rest;
  return kind === 'L' ? short + ' LAB' : short;
}

router.get('/student/me', A.requireRole('student'), function (req, res) {
  const u = req.user;
  const out = {
    student: { name: u.name, roll: '' }, className: '', note: '',
    attendance: { total: 0, present: 0, absent: 0, late: 0, od: 0, percent: null, absentDates: [] },
    marks: [], timetable: null
  };

  const cls = read('classes', []).find(function (c) { return c && c.id === u.class_id; });
  if (!cls) {
    out.note = 'Your class is not set up yet. Please ask your class in-charge.';
    return res.json(out);
  }

  const key = u.student_key;
  const stu = (cls.students || []).find(function (s) { return (s.roll || '') + '|' + s.name === key; });
  if (stu) out.student = { name: stu.name, roll: stu.roll || '' };
  out.className = cls.year + ' Year ' + cls.dept + (cls.section ? ' - ' + cls.section : '');

  // Attendance: only this student's own marks
  const recs = read('attendance', []).filter(function (r) {
    return r && r.classId === cls.id && r.marks && r.marks[key] !== undefined;
  }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  const c = { P: 0, A: 0, OD: 0, L: 0 };
  recs.forEach(function (r) { if (c[r.marks[key]] !== undefined) c[r.marks[key]]++; });
  const total = c.P + c.A + c.OD + c.L;
  out.attendance = {
    total: total, present: c.P, absent: c.A, late: c.L, od: c.OD,
    percent: total ? Math.round((c.P + c.OD + c.L) / total * 1000) / 10 : null,
    absentDates: recs.filter(function (r) { return r.marks[key] === 'A'; }).map(function (r) { return r.date; }).reverse().slice(0, 40)
  };

  // Marks: only this student's own marks
  out.marks = read('marks', []).filter(function (r) {
    return r && r.classId === cls.id && r.marks && r.marks[key] !== undefined;
  }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }).map(function (r) {
    return { subject: r.subjectLabel, name: r.name, date: r.date, max: r.max, mark: r.marks[key] };
  });

  // Class timetable (same for the whole class)
  const tt = read('timetables', {})[cls.id];
  const alloc = read('allocations', {})[cls.id];
  if (tt && Array.isArray(tt.grid)) {
    const days = tt.days || 6;
    const timings = tt.meta && Array.isArray(tt.meta.timings) ? tt.meta.timings : [];
    out.timetable = {
      times: TIME_INDEX.map(function (i) { return timings[i] || ''; }),
      rows: tt.grid.slice(0, days).map(function (row, i) {
        return { day: DAYS[i], periods: row.map(function (t) { return label(t, alloc); }) };
      })
    };
  }

  res.json(out);
});

module.exports = router;