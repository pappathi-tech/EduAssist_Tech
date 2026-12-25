// Login, logout, who am I, change password.
const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const A = require('../auth');

const router = express.Router();
const WRONG = 'Wrong username or password';

router.post('/login', function (req, res) {
  const body = req.body || {};
  const username = String(body.username || '').trim();
  const password = String(body.password || '');
  if (!username || !password) return res.status(400).json({ error: WRONG });

  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!u) {
    crypto.scryptSync(password, 'unknown-user', 64); // same waiting time as a real check
    return res.status(401).json({ error: WRONG });
  }
  if (!u.active) return res.status(403).json({ error: 'This account is switched off. Ask the admin.' });

  const now = Date.now();
  if (u.locked_until > now) {
    return res.status(429).json({ error: 'Too many wrong attempts. Try again after a few minutes.' });
  }

  if (!A.checkPassword(password, u.pass_salt, u.pass_hash)) {
    let failed = u.failed + 1;
    let lockedUntil = 0;
    if (failed >= A.LOCK_AFTER) { lockedUntil = now + A.LOCK_MS; failed = 0; }
    db.prepare('UPDATE users SET failed = ?, locked_until = ? WHERE id = ?').run(failed, lockedUntil, u.id);
    return res.status(401).json({ error: WRONG });
  }

  db.prepare('UPDATE users SET failed = 0, locked_until = 0 WHERE id = ?').run(u.id);
  A.createSession(res, u.id);
  res.json({ user: A.publicUser(u) });
});

router.post('/logout', function (req, res) {
  A.destroySession(req, res);
  res.json({ ok: true });
});

router.get('/me', A.requireLogin, function (req, res) {
  res.json({ user: A.publicUser(req.user) });
});

router.post('/change-password', A.requireLogin, function (req, res) {
  const body = req.body || {};
  const oldPassword = String(body.oldPassword || '');
  const newPassword = String(body.newPassword || '');

  const u = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!A.checkPassword(oldPassword, u.pass_salt, u.pass_hash)) {
    return res.status(400).json({ error: 'The old password is wrong' });
  }
  const problem = A.passwordProblem(newPassword, u.username);
  if (problem) return res.status(400).json({ error: problem });

  const h = A.hashPassword(newPassword);
  db.prepare('UPDATE users SET pass_salt = ?, pass_hash = ?, must_change = 0 WHERE id = ?').run(h.salt, h.hash, u.id);

  // log out every other device of this user
  const mine = A.sha(A.readCookie(req, A.COOKIE));
  db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(u.id, mine);
  res.json({ ok: true });
});

module.exports = router;