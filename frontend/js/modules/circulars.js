// Smart Circular Generator: builds a circular in the college format.
(function () {
  const EA = window.EduAssist;

  // ===== College details. Edit here if anything is wrong. =====
  const COLLEGE = {
    name1: 'RENGANAYAGI VARATHARAJ',
    name2: 'College of Engineering',
    tagline: '(Where Quality and Discipline Matter)',
    address: 'Salvarpatti, Sivakasi - 626128',
    approval: 'Approved by AICTE, New Delhi & Affiliated to Anna University, Chennai',
    refPrefix: 'RVCE/Academics/2026-27/',
    signer: 'Principal',
    copyTo: [
      'All Heads of the Departments (AI&DS, CSE, ECE, EEE & MECH S&H)',
      'IQAC Office',
      'Office File'
    ]
  };

  let state = null;

  function pad(n) { return String(n).padStart(2, '0'); }

  function todayInput() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function fmtDate(v) {
    if (!v) return '';
    const p = v.split('-');
    return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : v;
  }

  function newDraft() {
    const list = EA.storage.get('circulars', []);
    return {
      id: null,
      ref: COLLEGE.refPrefix + String(list.length + 1).padStart(3, '0'),
      date: todayInput(),
      title: 'Circular',
      subject: '',
      body: '',
      table: '',
      after: '',
      signer: COLLEGE.signer,
      copyTo: COLLEGE.copyTo.join('\n')
    };
  }

  // ===== Text helpers =====
  function rich(text) {
    return EA.esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  }

  function paragraphs(text) {
    return String(text || '').split(/\n\s*\n/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean)
      .map(function (p) { return '<p>' + rich(p).replace(/\n/g, '<br>') + '</p>'; })
      .join('');
  }

  function tableHtml(text) {
    const rows = String(text || '').split('\n')
      .map(function (r) { return r.trim(); })
      .filter(Boolean)
      .map(function (r) { return r.split('|').map(function (c) { return c.trim(); }); });
    if (!rows.length) return '';
    const head = '<tr>' + rows[0].map(function (c) { return '<th>' + rich(c) + '</th>'; }).join('') + '</tr>';
    const body = rows.slice(1).map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + rich(c) + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<table class="c-table">' + head + body + '</table>';
  }

  function logoBox(key) {
    const logos = EA.storage.get('circularLogos', {});
    return logos[key]
      ? '<div class="lh-logo"><img src="' + logos[key] + '" alt="logo"></div>'
      : '<div class="lh-logo empty">Logo</div>';
  }

  // ===== The circular paper =====
  function paperHtml(d) {
    const copy = String(d.copyTo || '').split('\n')
      .map(function (s) { return s.trim(); })
      .filter(Boolean);

    return '<div class="paper">' +
      '<div class="lh">' + logoBox('left') +
        '<div class="lh-center">' +
          '<div class="lh-name">' + EA.esc(COLLEGE.name1) + '</div>' +
          '<div class="lh-sub">' + EA.esc(COLLEGE.name2) + '</div>' +
          '<div class="lh-tag">' + EA.esc(COLLEGE.tagline) + '</div>' +
          '<div class="lh-addr">' + EA.esc(COLLEGE.address) + '</div>' +
          '<div class="lh-appr">' + EA.esc(COLLEGE.approval) + '</div>' +
        '</div>' + logoBox('right') +
      '</div>' +
      '<div class="ref-row"><span>Ref. No.: ' + EA.esc(d.ref) + '</span>' +
        '<span>Date: ' + EA.esc(fmtDate(d.date)) + '</span></div>' +
      '<div class="c-title">' + EA.esc(d.title || 'Circular') + '</div>' +
      (d.subject ? '<div class="c-sub">' + rich(d.subject) + '</div>' : '') +
      '<div class="c-body">' + paragraphs(d.body) + tableHtml(d.table) + paragraphs(d.after) + '</div>' +
      '<div class="c-sign"><div><div class="sign-space"></div>' + EA.esc(d.signer) + '</div></div>' +
      (copy.length
        ? '<div class="c-copy">Copy To :<ol>' +
            copy.map(function (c) { return '<li>' + EA.esc(c) + '</li>'; }).join('') + '</ol></div>'
        : '') +
    '</div>';
  }

  function renderPaper() {
    const host = document.getElementById('paper-host');
    if (host) host.innerHTML = paperHtml(state);
  }

  // ===== Form =====
  function field(id, label, tag, hint) {
    const control = tag === 'textarea'
      ? '<textarea class="textarea" id="' + id + '"></textarea>'
      : '<input class="input" id="' + id + '" type="' + (tag === 'date' ? 'date' : 'text') + '" />';
    return '<div class="field"><label for="' + id + '">' + label + '</label>' + control +
      (hint ? '<small>' + hint + '</small>' : '') + '</div>';
  }

  function formHtml() {
    return '<h3>Circular details</h3>' +
      '<div class="row2">' + field('f-ref', 'Ref. No.', 'text') + field('f-date', 'Date', 'date') + '</div>' +
      field('f-title', 'Heading', 'text', 'Usually: Circular') +
      field('f-subject', 'Subject line (optional)', 'text', 'Example: INTERNAL ASSESSMENT TEST (IAT) SCHEDULE') +
      field('f-body', 'Main text', 'textarea', 'Leave a blank line between paragraphs. Put **double stars** around words to make them bold.') +
      field('f-table', 'Table (optional)', 'textarea', 'One row per line, columns separated by |. First line is the heading row.') +
      field('f-after', 'Text after the table (optional)', 'textarea') +
      field('f-signer', 'Signed by', 'text') +
      field('f-copy', 'Copy To (one per line)', 'textarea') +
      '<div class="field"><label>College logos (optional)</label>' +
        '<div class="row2">' +
          '<div><small>Left logo</small><input type="file" id="f-logo-left" accept="image/*" /></div>' +
          '<div><small>Right logo</small><input type="file" id="f-logo-right" accept="image/*" /></div>' +
        '</div>' +
        '<button class="link-btn" id="btn-remove-logos" style="text-align:left">Remove logos</button>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-primary" id="btn-print">Print / Save PDF</button>' +
        '<button class="btn btn-outline" id="btn-save">Save</button>' +
      '</div>' +
      '<div class="btn-row">' +
        '<button class="btn btn-outline btn-sm" id="btn-new">New circular</button>' +
        '<button class="btn btn-outline btn-sm" id="btn-sample">Fill sample</button>' +
      '</div>';
  }

  const FIELD_MAP = {
    'f-ref': 'ref', 'f-date': 'date', 'f-title': 'title', 'f-subject': 'subject',
    'f-body': 'body', 'f-table': 'table', 'f-after': 'after', 'f-signer': 'signer', 'f-copy': 'copyTo'
  };

  function fillForm() {
    Object.keys(FIELD_MAP).forEach(function (id) {
      document.getElementById(id).value = state[FIELD_MAP[id]] || '';
    });
  }

  // ===== Logos: shrink the picture, then store it =====
  function handleLogo(key, file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const img = new Image();
      img.onload = function () {
        const scale = Math.min(1, 240 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const logos = EA.storage.get('circularLogos', {});
        logos[key] = c.toDataURL('image/png');
        EA.storage.set('circularLogos', logos);
        renderPaper();
        EA.toast('Logo saved');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  // ===== Saving, history =====
  function logActivity(text) {
    const acts = EA.storage.get('activities', []);
    acts.unshift({ icon: 'file', title: text, time: Date.now() });
    EA.storage.set('activities', acts.slice(0, 8));
  }

  function save() {
    if (!state.body.trim() && !state.subject.trim()) {
      EA.toast('Please write the circular text first');
      return;
    }
    const list = EA.storage.get('circulars', []);
    const copy = Object.assign({}, state, { savedAt: Date.now() });
    const i = state.id ? list.findIndex(function (c) { return c.id === state.id; }) : -1;

    if (i >= 0) {
      list[i] = copy;
    } else {
      state.id = 'c' + Date.now();
      copy.id = state.id;
      list.unshift(copy);
      const stats = EA.storage.get('stats', { classes: 0, students: 0, circulars: 0, lessons: 0 });
      stats.circulars = (stats.circulars || 0) + 1;
      EA.storage.set('stats', stats);
      logActivity('Circular saved: ' + (state.subject || state.title || state.ref));
    }
    EA.storage.set('circulars', list);
    renderHistory();
    EA.toast('Circular saved');
  }

  function renderHistory() {
    const host = document.getElementById('hist-host');
    if (!host) return;
    const list = EA.storage.get('circulars', []);
    host.innerHTML = '<div class="card-head"><h3>Saved circulars</h3><span>' + list.length + ' saved</span></div>' +
      (list.length ? list.map(function (c) {
        return '<div class="hist-item"><div><div class="hist-title">' +
          EA.esc(c.subject || c.title || 'Circular') + '</div><div class="hist-meta">' +
          EA.esc(c.ref) + ' &middot; ' + EA.esc(fmtDate(c.date)) + '</div></div>' +
          '<div class="btn-row"><button class="btn btn-outline btn-sm" data-act="open" data-id="' + EA.esc(c.id) + '">Open</button>' +
          '<button class="btn btn-danger btn-sm" data-act="del" data-id="' + EA.esc(c.id) + '">Delete</button></div></div>';
      }).join('') : '<p class="hist-meta">Nothing saved yet. Write a circular and press Save.</p>');
  }

  function onHistoryClick(e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const list = EA.storage.get('circulars', []);
    const id = btn.dataset.id;

    if (btn.dataset.act === 'open') {
      const found = list.find(function (c) { return c.id === id; });
      if (found) {
        state = Object.assign({}, found);
        fillForm();
        renderPaper();
        window.scrollTo(0, 0);
      }
    } else if (btn.dataset.act === 'del') {
      if (confirm('Delete this circular?')) {
        EA.storage.set('circulars', list.filter(function (c) { return c.id !== id; }));
        if (state.id === id) state.id = null;
        renderHistory();
      }
    }
  }

  function print() {
    const old = document.title;
    document.title = String(state.ref || 'Circular').replace(/[\/\\:*?"<>|]/g, '-');
    window.print();
    setTimeout(function () { document.title = old; }, 600);
  }

  function fillSample() {
    state.subject = '';
    state.body =
      "All the Heads of Departments (HoDs) are hereby instructed to organize **Value-Added Courses (VACs)** " +
      "for the students of Second Year, Third Year and Final Year during the period from **01.12.2026** to **20.12.2026**.\n\n" +
      "The HoDs shall identify suitable courses relevant to the students' respective disciplines, prepare a detailed " +
      "schedule of the courses, and ensure effective implementation with proper coordination.";
    state.table = '';
    state.after = 'All HoDs are instructed to adhere to the above timeline and ensure the successful conduct of the Value-Added Courses.';
    fillForm();
    renderPaper();
  }

  // ===== Plug into the app =====
  EA.registerModule('circulars', {
    render: function (view) {
      if (!state) state = newDraft();

      view.innerHTML =
        '<div class="circ-layout">' +
          '<div class="card circ-form">' + formHtml() + '</div>' +
          '<div><div class="paper-wrap" id="paper-host"></div>' +
          '<div class="card circ-history" id="hist-host"></div></div>' +
        '</div>';

      fillForm();
      Object.keys(FIELD_MAP).forEach(function (id) {
        document.getElementById(id).addEventListener('input', function (e) {
          state[FIELD_MAP[id]] = e.target.value;
          renderPaper();
        });
      });

      document.getElementById('f-logo-left').addEventListener('change', function (e) { handleLogo('left', e.target.files[0]); });
      document.getElementById('f-logo-right').addEventListener('change', function (e) { handleLogo('right', e.target.files[0]); });
      document.getElementById('btn-remove-logos').addEventListener('click', function () {
        EA.storage.remove('circularLogos');
        renderPaper();
      });
      document.getElementById('btn-print').addEventListener('click', print);
      document.getElementById('btn-save').addEventListener('click', save);
      document.getElementById('btn-sample').addEventListener('click', fillSample);
      document.getElementById('btn-new').addEventListener('click', function () {
        state = newDraft();
        fillForm();
        renderPaper();
      });
      document.getElementById('hist-host').addEventListener('click', onHistoryClick);

      renderPaper();
      renderHistory();
    }
  });
})();