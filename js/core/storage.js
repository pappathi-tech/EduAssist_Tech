// All data goes through this file. It works in two ways:
//   local  - data stays in this browser (used when there is no server, example: Live Server)
//   server - data is kept on the EDUASSIST server (used when the app is opened from the server)
window.EduAssist = window.EduAssist || {};

(function () {
  const EA = window.EduAssist;
  const PREFIX = 'eduassist:';

  // These are saved on the server. profile, notifications and seeded stay in this browser.
  const SERVER_KEYS = [
    'classes', 'attendance', 'marks', 'lessons', 'circulars', 'examTimetables',
    'allocations', 'timetables', 'discipline', 'circularLogos',
    'stats', 'weeklyAttendance', 'attendanceSplit', 'activities'
  ];
  const EMPTY = {
    classes: [], attendance: [], marks: [], lessons: [], circulars: [], examTimetables: [],
    allocations: {}, timetables: {}, discipline: {}, circularLogos: {}
  };

  const srv = { cache: {}, versions: {}, stamp: {}, inflight: {}, again: {}, timers: {}, pending: {} };

  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function onServer(key) { return EA.mode === 'server' && SERVER_KEYS.indexOf(key) >= 0; }

  function localGet(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function localSet(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
      return true;
    } catch (e) {
      console.error('Storage failed', e);
      return false;
    }
  }

  // ===== Saving to the server =====
  function scheduleSave(key) {
    srv.stamp[key] = (srv.stamp[key] || 0) + 1;
    srv.pending[key] = true;
    clearTimeout(srv.timers[key]);
    srv.timers[key] = setTimeout(function () { save(key); }, 300);
  }

  async function save(key) {
    if (srv.inflight[key]) { srv.again[key] = true; return; }
    srv.inflight[key] = true;
    const sentStamp = srv.stamp[key];
    let retry = false;

    try {
      const res = await fetch('/api/data/' + key, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: srv.cache[key] === undefined ? null : srv.cache[key], baseVersion: srv.versions[key] || 0 })
      });

      if (res.status === 401) {
        delete srv.pending[key];
        if (EA.sessionEnded) EA.sessionEnded();
      } else if (res.status === 403) {
        delete srv.pending[key];
        EA.toast('You are not allowed to save this.');
      } else if (res.status === 409) {
        const j = await res.json();
        srv.cache[key] = j.current.value;
        srv.versions[key] = j.current.version;
        delete srv.pending[key];
        EA.toast('Someone else changed this at the same time. Your last change was not saved. Please check and do it again.');
        window.dispatchEvent(new Event('hashchange'));
      } else if (res.ok) {
        const j = await res.json();
        const untouched = srv.stamp[key] === sentStamp && !srv.again[key];
        if (j.merged) {
          // Other people's changes were joined in. Take them only if nothing new was typed meanwhile.
          if (untouched) { srv.cache[key] = j.value; srv.versions[key] = j.version; }
        } else {
          srv.versions[key] = j.version;
        }
        if (untouched) delete srv.pending[key];
      } else {
        EA.toast('Could not save. Trying again...');
        retry = true;
      }
    } catch (e) {
      EA.toast('No connection to the server. Trying again...');
      retry = true;
    }

    srv.inflight[key] = false;
    if (srv.again[key]) {
      srv.again[key] = false;
      save(key);
    } else if (retry) {
      srv.timers[key] = setTimeout(function () { save(key); }, 5000);
    }
  }

  window.addEventListener('beforeunload', function (e) {
    if (Object.keys(srv.pending).length) { e.preventDefault(); e.returnValue = ''; }
  });

  EA.storage = {
    get: function (key, fallback) {
      if (onServer(key)) {
        const v = srv.cache[key];
        return v === undefined || v === null ? fallback : clone(v);
      }
      return localGet(key, fallback);
    },

    set: function (key, value) {
      if (onServer(key)) {
        srv.cache[key] = clone(value);
        scheduleSave(key);
        return true;
      }
      return localSet(key, value);
    },

    remove: function (key) {
      if (onServer(key)) {
        srv.cache[key] = EMPTY[key] !== undefined ? clone(EMPTY[key]) : null;
        scheduleSave(key);
        return;
      }
      localStorage.removeItem(PREFIX + key);
    },

    // How many saves are still waiting
    pending: function () { return Object.keys(srv.pending).length; },

    // After login: bring all data from the server
    loadFromServer: async function () {
      const res = await fetch('/api/data');
      if (!res.ok) throw new Error('Could not load data');
      const j = await res.json();
      srv.cache = {};
      srv.versions = {};
      Object.keys(j.data).forEach(function (k) {
        srv.cache[k] = j.data[k].value;
        srv.versions[k] = j.data[k].version;
      });
    },

    // First launch only, and only without a server: sample data so the dashboard is not empty.
    seedDemoData: function () {
      if (EA.mode === 'server') return;
      const s = EA.storage;
      if (s.get('seeded', false)) return;
      const now = Date.now();
      const min = 60 * 1000;

      s.set('profile', { name: 'Teacher', role: 'Teacher' });
      s.set('stats', { classes: 6, students: 214, circulars: 12, lessons: 28 });
      s.set('weeklyAttendance', [
        { day: 'Mon', value: 92 }, { day: 'Tue', value: 88 }, { day: 'Wed', value: 95 },
        { day: 'Thu', value: 90 }, { day: 'Fri', value: 86 }, { day: 'Sat', value: 93 }
      ]);
      s.set('attendanceSplit', { present: 86, late: 6, absent: 8 });
      s.set('activities', [
        { icon: 'file', title: 'Circular created: Annual Day Notice', time: now - 12 * min },
        { icon: 'userCheck', title: 'Attendance marked for Class 9-B', time: now - 95 * min },
        { icon: 'book', title: 'Lesson plan saved: Algebra Basics', time: now - 5 * 60 * min },
        { icon: 'calendar', title: 'Exam timetable drafted: Term 2', time: now - 26 * 60 * min }
      ]);
      s.set('notifications', [
        { id: 1, title: 'Welcome to EDUASSIST', time: now - 2 * min, read: false },
        { id: 2, title: 'Term 2 exams start in 3 weeks', time: now - 3 * 60 * min, read: false },
        { id: 3, title: 'Tip: add your classes once to unlock all modules', time: now - 24 * 60 * min, read: true }
      ]);
      s.set('seeded', true);
    }
  };
})();