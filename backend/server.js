// EDUASSIST server: serves the app, the secure login, the staff data API and the student screen data.
const express = require('express');
const path = require('path');
const A = require('./auth');
const authRoutes = require('./routes/auth');
const dataRoutes = require('./routes/data');
const studentRoutes = require('./routes/student');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
// 127.0.0.1 means: only this computer can open it. We change this later, on purpose.
const HOST = process.env.HOST || '127.0.0.1';
const FRONTEND = path.join(__dirname, '..', 'frontend');

app.disable('x-powered-by');

app.use(function (req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'same-origin');
  next();
});

app.use(express.json({ limit: '5mb' }));

// Rules for every /api request
app.use('/api', function (req, res, next) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    const origin = req.headers.origin;
    if (origin) {
      try {
        if (new URL(origin).host !== req.headers.host) return res.status(403).json({ error: 'Blocked' });
      } catch (e) {
        return res.status(403).json({ error: 'Blocked' });
      }
    }
    if (String(req.headers['content-type'] || '').indexOf('application/json') !== 0) {
      return res.status(415).json({ error: 'Send JSON' });
    }
  }
  next();
});

app.use('/api', A.attachUser);

app.get('/api/health', function (req, res) {
  res.json({ ok: true, app: 'EDUASSIST', time: new Date().toISOString() });
});

app.use('/api', authRoutes);
app.use('/api', dataRoutes);
app.use('/api', studentRoutes);

// Old test files are not shown to anyone.
app.use('/old', function (req, res) { res.status(404).end(); });

app.use(express.static(FRONTEND));

app.use('/api', function (req, res) {
  res.status(404).json({ error: 'Not found' });
});

app.use(function (err, req, res, next) {
  if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Bad request' });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

if (require.main === module) {
  app.listen(PORT, HOST, function () {
    console.log('EDUASSIST server is running: http://localhost:' + PORT);
    console.log('Press Ctrl + C to stop it.');
  });
}

module.exports = app;