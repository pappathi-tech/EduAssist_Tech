// Shared helpers and the list of classes used by all modules.
window.EduAssist = window.EduAssist || {};

(function () {
  const EA = window.EduAssist;
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  EA.util = {
    uid: function (p) {
      return (p || 'id') + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    },
    pad: function (n) { return String(n).padStart(2, '0'); },
    today: function () {
      const d = new Date();
      return d.getFullYear() + '-' + EA.util.pad(d.getMonth() + 1) + '-' + EA.util.pad(d.getDate());
    },
    fmtDate: function (v) {
      if (!v) return '';
      const p = String(v).split('-');
      return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : v;
    },
    dayName: function (iso) {
      if (!iso) return '';
      const p = iso.split('-');
      return DAYS[new Date(+p[0], +p[1] - 1, +p[2]).getDay()];
    },
    addDays: function (iso, n) {
      const p = iso.split('-');
      const d = new Date(+p[0], +p[1] - 1, +p[2] + n);
      return d.getFullYear() + '-' + EA.util.pad(d.getMonth() + 1) + '-' + EA.util.pad(d.getDate());
    },
    logActivity: function (icon, text) {
      const acts = EA.storage.get('activities', []);
      acts.unshift({ icon: icon, title: text, time: Date.now() });
      EA.storage.set('activities', acts.slice(0, 8));
    }
  };

  EA.classes = {
    all: function () { return EA.storage.get('classes', []); },
    save: function (list) {
      EA.storage.set('classes', list);
      const stats = EA.storage.get('stats', { classes: 0, students: 0, circulars: 0, lessons: 0 });
      stats.classes = list.length;
      stats.students = list.reduce(function (n, c) { return n + c.students.length; }, 0);
      EA.storage.set('stats', stats);
    },
    get: function (id) {
      return this.all().find(function (c) { return c.id === id; });
    },
    options: function (selected) {
      const list = this.all();
      if (!list.length) return '<option value="">No classes yet</option>';
      return list.map(function (c) {
        return '<option value="' + EA.esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' +
          EA.esc(c.name) + '</option>';
      }).join('');
    }
  };
})();