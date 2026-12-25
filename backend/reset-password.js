// Set a new password for any account:  node backend\reset-password.js
// What you type for the password is hidden.
const readline = require('readline');
const db = require('./db');
const A = require('./auth');

function ask(q) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(function (resolve) {
    rl.question(q, function (a) { rl.close(); resolve(a); });
  });
}

function askHidden(q) {
  if (!process.stdin.isTTY) return ask(q);
  return new Promise(function (resolve) {
    process.stdout.write(q);
    const stdin = process.stdin;
    let value = '';
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');
    function onData(chunk) {
      for (let i = 0; i < chunk.length; i++) {
        const ch = chunk[i];
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener('data', onData);
          process.stdout.write('\n');
          resolve(value);
          return;
        }
        if (ch === '\u0003') { process.stdout.write('\n'); process.exit(1); }
        if (ch === '\u007f' || ch === '\b') { value = value.slice(0, -1); continue; }
        value += ch;
      }
    }
    stdin.on('data', onData);
  });
}

(async function () {
  const username = String(await ask('Username to reset: ')).trim();
  const u = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!u) { console.log('No account with that username.'); process.exit(1); }

  const p1 = String(await askHidden('New password (hidden): '));
  const p2 = String(await askHidden('Type it again (hidden): '));
  if (p1 !== p2) { console.log('The two passwords are different. Nothing changed.'); process.exit(1); }
  const problem = A.passwordProblem(p1, u.username);
  if (problem) { console.log('Not changed: ' + problem); process.exit(1); }

  const h = A.hashPassword(p1);
  db.prepare('UPDATE users SET pass_salt = ?, pass_hash = ?, must_change = 0, failed = 0, locked_until = 0 WHERE id = ?').run(h.salt, h.hash, u.id);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(u.id);
  console.log('Password changed for ' + u.username + '. All their logins were closed.');
})();