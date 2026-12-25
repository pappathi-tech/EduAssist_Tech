// Run once to make the first admin account:  node backend\create-admin.js
const readline = require('readline');
const db = require('./db');
const A = require('./auth');

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
function ask(q) { return new Promise(function (resolve) { rl.question(q, resolve); }); }

(async function () {
  console.log('Make an admin account (the person who manages staff and student accounts).');
  const username = String(await ask('Admin username (example: admin): ')).trim();
  const name = String(await ask('Full name: ')).trim();
  const password = String(await ask('Password (8 or more characters, letters and numbers): '));
  rl.close();

  if (!username) { console.log('Not created: the username is empty.'); process.exit(1); }
  const problem = A.passwordProblem(password, username);
  if (problem) { console.log('Not created: ' + problem); process.exit(1); }
  if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
    console.log('Not created: that username already exists.');
    process.exit(1);
  }

  const h = A.hashPassword(password);
  db.prepare(
    'INSERT INTO users (username, name, role, pass_salt, pass_hash, must_change, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)'
  ).run(username, name, 'admin', h.salt, h.hash, Date.now());

  console.log('');
  console.log('Admin account created. Now type  cls  and press Enter to clear this screen.');
})();