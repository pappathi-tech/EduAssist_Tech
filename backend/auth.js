// Passwords, sessions (who is logged in) and the checks used by the routes.
const crypto = require('crypto');
const db = require('./db');

const COOKIE = 'sid';
const IDLE_MS = 30 * 60 * 1000;
const MAX_MS = 12 * 60 * 60 * 1000;
const LOCK_AFTER = 5;
const LOCK_MS = 10 * 60 * 1000;

// ----- Passwords: never stored as they are -----
function hashPassword(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64);
  return { salt: salt.toString('hex'), hash: hash.toString('hex') };
}

function checkPassword(password, saltHex, hashHex) {
  const h = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), 64);
  const expected = Buffer.from(hashHex, 'hex');
  return h.length === expected.length && crypto.timingSafeEqual(h, expected);
}

function passwordProblem(password, username) {
  if (typeof password !== 'string' || password.length < 8) return 'Password must be at least 8 characters';
  if (password.length > 100) return 'Password is too long';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Password must have letters and numbers';
  if (username && password.toLowerCase() === String(username).toLowerCase()) return 'Password must not be the same as the username';
  return '';
}

// ----- Cookies and sessions -----
function readCookie(req, name) {
  const parts = String(req.headers.cookie || '').split(';');
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    const at = p.indexOf('=');
    if (at < 0) continue;
    if (p.slice(0, at).trim() === name) {
      try { return decodeURIComponent(p.slice(at + 1).trim()); } catch (e) { return ''; }
    }
  }
  return '';
}

function sha(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}

function setCookie(res, value, maxAgeSec) {
  let c = COOKIE + '=' + encodeURIComponent(value) + '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' + maxAgeSec;
  if (process.env.COOKIE_SECURE === '1') c += '; Secure';
  res.setHeader('Set-Cookie', c);
}

function createSession(res, userId) {
  const now = Date.now();
  db.prepare('DELETE FROM sessions WHERE created_at < ?').run(now - MAX_MS);
  const token = crypto.randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, last_seen) VALUES (?, ?, ?, ?)').run(sha(token), userId, now, now);
  setCookie(res, token, Math.floor(MAX_MS / 1000));
}

function destroySession(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha(token));
  setCookie(res, '', 0);
}

function publicUser(u) {
  return {
    id: u.id, username: u.username, name: u.name, role: u.role,
    mustChange: !!u.must_change, classId: u.class_id || '', studentKey: u.student_key || ''
  };
}

function currentUser(req) {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const row = db.prepare(
    'SELECT s.token_hash AS th, s.created_at AS s_created, s.last_seen AS s_seen, ' +
    'u.id, u.username, u.name, u.role, u.must_change, u.active, u.class_id, u.student_key ' +
    'FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'
  ).get(sha(token));
  if (!row) return null;

  const now = Date.now();
  if (!row.active || now - row.s_seen > IDLE_MS || now - row.s_created > MAX_MS) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(row.th);
    return null;
  }
  if (now - row.s_seen > 60000) {
    db.prepare('UPDATE sessions SET last_seen = ? WHERE token_hash = ?').run(now, row.th);
  }
  return row;
}

// ----- Express helpers -----
function attachUser(req, res, next) {
  req.user = currentUser(req);
  next();
}

function requireLogin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Not logged in' });
  next();
}

function requireRole() {
  const roles = Array.prototype.slice.call(arguments);
  return function (req, res, next) {
    if (!req.user) return res.status(401).json({ error: 'Not logged in' });
    if (roles.indexOf(req.user.role) < 0) return res.status(403).json({ error: 'Not allowed' });
    next();
  };
}

module.exports = {
  COOKIE: COOKIE, LOCK_AFTER: LOCK_AFTER, LOCK_MS: LOCK_MS,
  hashPassword: hashPassword, checkPassword: checkPassword, passwordProblem: passwordProblem,
  readCookie: readCookie, sha: sha, createSession: createSession, destroySession: destroySession,
  publicUser: publicUser, attachUser: attachUser, requireLogin: requireLogin, requireRole: requireRole
};