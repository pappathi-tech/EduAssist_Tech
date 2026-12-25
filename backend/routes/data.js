// Saving and reading the app data. Staff and admin only. Every change is recorded.
const express = require('express');
const db = require('../db');
const A = require('../auth');

const router = express.Router();
const staffOnly = A.requireRole('admin', 'staff');
const KEEP_VERSIONS = 60;

// idlist = a list of records that each have an id (can be merged record by record)
// map    = an object with many parts (merged part by part)
// lww    = last write wins (small summary numbers that the app can rebuild)
const KINDS = {
  classes: 'idlist', attendance: 'idlist', marks: 'idlist', lessons: 'idlist',
  circulars: 'idlist', examTimetables: 'idlist',
  allocations: 'map', timetables: 'map', discipline: 'map', circularLogos: 'map',
  profile: 'lww', stats: 'lww', weeklyAttendance: 'lww', attendanceSplit: 'lww',
  activities: 'lww', notifications: 'lww', seeded: 'lww'
};

function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

function hasIds(list) {
  return Array.isArray(list) && list.every(function (x) { return x && typeof x.id === 'string'; });
}

// Joins two people's changes. base = what both started from.
function mergeIdList(base, mine, theirs) {
  if (!hasIds(base) || !hasIds(mine) || !hasIds(theirs)) return null;
  const toMap = function (arr) {
    const m = new Map();
    arr.forEach(function (x) { m.set(x.id, x); });
    return m;
  };
  const b = toMap(base);
  const m = toMap(mine);
  const t = toMap(theirs);
  const result = new Map(t);
  const conflicts = [];

  m.forEach(function (mv, id) {
    const bv = b.get(id);
    const tv = t.get(id);
    if (bv === undefined) {
      if (tv !== undefined && !same(tv, mv)) conflicts.push(id); else result.set(id, mv);
    } else if (!same(bv, mv)) {
      if (tv === undefined) conflicts.push(id);
      else if (same(tv, bv)) result.set(id, mv);
      else if (!same(tv, mv)) conflicts.push(id);
    }
  });

  b.forEach(function (bv, id) {
    if (m.has(id)) return;
    const tv = t.get(id);
    if (tv === undefined) return;
    if (same(tv, bv)) result.delete(id); else conflicts.push(id);
  });

  return { value: Array.from(result.values()), conflicts: conflicts };
}

function mergeMap(base, mine, theirs) {
  const keys = {};
  [base, mine, theirs].forEach(function (o) { Object.keys(o).forEach(function (k) { keys[k] = true; }); });
  const out = {};
  const conflicts = [];
  Object.keys(keys).forEach(function (k) {
    const bv = base[k];
    const mv = mine[k];
    const tv = theirs[k];
    let v;
    if (same(bv, mv)) v = tv;
    else if (same(bv, tv)) v = mv;
    else if (same(mv, tv)) v = mv;
    else { conflicts.push(k); v = tv; }
    if (v !== undefined) out[k] = v;
  });
  return { value: out, conflicts: conflicts };
}

function cap(label, list) {
  if (!list.length) return '';
  return label + ': ' + list.slice(0, 10).join(', ') + (list.length > 10 ? ' (+' + (list.length - 10) + ' more)' : '') + '. ';
}

function summarise(kind, before, after) {
  if (before === null) return 'created';
  if (kind === 'idlist') {
    const idx = function (list) {
      const m = new Map();
      (list || []).forEach(function (x) { m.set(x && x.id, JSON.stringify(x)); });
      return m;
    };
    const b = idx(before);
    const a = idx(after);
    const added = [];
    const changed = [];
    const removed = [];
    a.forEach(function (v, id) {
      if (!b.has(id)) added.push(id); else if (b.get(id) !== v) changed.push(id);
    });
    b.forEach(function (v, id) { if (!a.has(id)) removed.push(id); });
    return (cap('added', added) + cap('changed', changed) + cap('removed', removed)).trim() || 'no change';
  }
  if (kind === 'map') {
    const names = Object.keys(Object.assign({}, before, after)).filter(function (k) {
      return !same(before[k], after[k]);
    });
    return names.length ? 'changed: ' + names.slice(0, 20).join(', ') : 'no change';
  }
  return 'updated';
}

// The one place where data is written. It also writes the history line.
function writeValue(key, kind, value, user, action) {
  const cur = db.prepare('SELECT value, version FROM kv WHERE key = ?').get(key);
  const version = (cur ? cur.version : 0) + 1;
  const now = Date.now();
  const text = JSON.stringify(value);
  const summary = summarise(kind, cur ? JSON.parse(cur.value) : null, value);

  db.exec('BEGIN');
  try {
    db.prepare(
      'INSERT INTO kv (key, value, version, updated_at, updated_by) VALUES (?, ?, ?, ?, ?) ' +
      'ON CONFLICT(key) DO UPDATE SET value = excluded.value, version = excluded.version, ' +
      'updated_at = excluded.updated_at, updated_by = excluded.updated_by'
    ).run(key, text, version, now, user.username);
    db.prepare(
      'INSERT INTO audit (ts, user_id, username, key, version, action, summary, snapshot) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(now, user.id, user.username, key, version, action, summary, text);
    db.prepare('DELETE FROM audit WHERE key = ? AND version <= ?').run(key, version - KEEP_VERSIONS);
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  return version;
}

function validShape(kind, value) {
  if (value === undefined) return false;
  if (kind === 'idlist') return Array.isArray(value);
  if (kind === 'map') return typeof value === 'object' && value !== null && !Array.isArray(value);
  return true;
}

// Everything the staff screen needs after login.
router.get('/data', staffOnly, function (req, res) {
  const out = {};
  db.prepare('SELECT key, value, version FROM kv').all().forEach(function (r) {
    out[r.key] = { value: JSON.parse(r.value), version: r.version };
  });
  res.json({ data: out });
});

router.put('/data/:key', staffOnly, function (req, res) {
  const key = req.params.key;
  const kind = KINDS[key];
  if (!kind) return res.status(400).json({ error: 'Unknown data name' });

  const body = req.body || {};
  const value = body.value;
  if (!validShape(kind, value)) return res.status(400).json({ error: 'Wrong data shape' });
  const baseVersion = Number(body.baseVersion) || 0;

  const cur = db.prepare('SELECT value, version FROM kv WHERE key = ?').get(key);
  let toSave = value;
  let action = 'save';
  let merged = false;

  if (cur && baseVersion !== cur.version && kind !== 'lww') {
    const baseRow = db.prepare('SELECT snapshot FROM audit WHERE key = ? AND version = ?').get(key, baseVersion);
    const theirs = JSON.parse(cur.value);
    let result = null;
    if (baseRow) {
      const base = JSON.parse(baseRow.snapshot);
      result = kind === 'idlist' ? mergeIdList(base, value, theirs) : mergeMap(base, value, theirs);
    }
    if (!result || result.conflicts.length) {
      return res.status(409).json({
        error: 'Someone else changed this at the same time',
        current: { value: theirs, version: cur.version },
        conflicts: result ? result.conflicts : []
      });
    }
    toSave = result.value;
    action = 'merge';
    merged = true;
  }

  const version = writeValue(key, kind, toSave, req.user, action);
  res.json(merged ? { version: version, merged: true, value: toSave } : { version: version });
});

// Admin only: the history of changes (what, who, when).
router.get('/audit', A.requireRole('admin'), function (req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
  const key = req.query.key ? String(req.query.key) : '';
  const sql = 'SELECT id, ts, username, key, version, action, summary FROM audit ' +
    (key ? 'WHERE key = ? ' : '') + 'ORDER BY id DESC LIMIT ?';
  const rows = key ? db.prepare(sql).all(key, limit) : db.prepare(sql).all(limit);
  res.json({ entries: rows });
});

// Admin only: go back to an older version of one data name.
router.post('/restore', A.requireRole('admin'), function (req, res) {
  const body = req.body || {};
  const key = String(body.key || '');
  const version = Number(body.version);
  const kind = KINDS[key];
  if (!kind || !version) return res.status(400).json({ error: 'Give the data name and the version' });

  const row = db.prepare('SELECT snapshot FROM audit WHERE key = ? AND version = ?').get(key, version);
  if (!row) return res.status(404).json({ error: 'That version is not available' });

  const newVersion = writeValue(key, kind, JSON.parse(row.snapshot), req.user, 'restore from v' + version);
  res.json({ ok: true, version: newVersion });
});

module.exports = router;