// AI Teacher Assistant (smart assistant): Subject Allocation, Timetable, Discipline Activities.
// This file is the frame plus the helpers shared by the three tabs.
(function () {
  const EA = window.EduAssist;
  EA.assistantTabs = EA.assistantTabs || {};

  const TABS = [
    ['allocation', 'Subject Allocation'],
    ['timetable', 'Timetable'],
    ['discipline', 'Discipline Activities']
  ];
  const TAB_HELP = { allocation: 'subject allocation', timetable: 'timetable', discipline: 'discipline activities' };
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const STOP = ['and', 'of', 'the', 'to', 'in', 'for', 'a', 'an', 'with', 'on'];
  let tab = 'allocation';

  // ===== Styles shared by the three tabs =====
  const style = document.createElement('style');
  style.textContent = [
    '.ai-badge{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:12px;font-weight:700}',
    '.ai-badge.demo{background:#FFF7E8;color:#8A5A00}',
    '.ai-note{font-size:12.5px;color:var(--text-muted);line-height:1.5}',
    '.as-head{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}',
    '.as-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}',
    '.as-tbl{width:100%;border-collapse:collapse;font-size:14px}',
    '.as-tbl th,.as-tbl td{padding:8px 10px;border-bottom:1px solid var(--border);text-align:left;vertical-align:middle}',
    '.as-tbl th{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--text-muted)}',
    '.as-scroll{overflow-x:auto}',
    '.as-small{width:84px;text-align:center}',
    '.as-short{width:100px}',
    '.as-warn{background:#FFF7E8;border:1px solid #F6D9A8;color:#8A5A00;border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.5;margin-top:12px}',
    '.as-ok{background:#EAF8F1;border:1px solid #BFE6D2;color:#176B4A;border-radius:12px;padding:10px 12px;font-size:13px;margin-top:12px}',
    '.as-bad{color:var(--danger);font-weight:700}',
    '.as-good{color:var(--success);font-weight:700}',
    '.as-paper-wrap{background:#ECE8F7;border-radius:var(--radius);padding:18px;overflow-x:auto;margin-top:20px}',
    '.as-paper{background:#fff;color:#111;font-family:"Times New Roman",Times,serif;font-size:14px;padding:22px 26px;min-width:760px;margin:0 auto;box-shadow:0 10px 34px rgba(37,33,58,.18)}',
    '.as-paper.tt{min-width:980px;padding:14px 16px}',
    '.as-box{border:2px solid #111;padding:10px}',
    '.as-hd{display:flex;align-items:center;gap:12px;text-align:center}',
    '.as-hd .c{flex:1}',
    '.as-college{font-size:24px;font-weight:700;line-height:1.15}',
    '.as-line{font-size:12.5px}',
    '.as-dept{font-size:16px;font-weight:700;margin-top:4px}',
    '.as-title{font-size:15px;font-weight:700;text-decoration:underline;margin:4px 0}',
    '.as-logo{width:72px;height:72px;object-fit:contain;flex-shrink:0}',
    '.as-sig{display:flex;justify-content:space-between;gap:12px;margin-top:38px;font-weight:700}',
    '.as-pt{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}',
    '.as-pt th,.as-pt td{border:1px solid #111;padding:5px 8px;text-align:left;vertical-align:top}',
    '@media print{.as-noprint{display:none!important}.as-paper-wrap{padding:0;background:none;border-radius:0;overflow:visible;margin:0}.as-paper{box-shadow:none;min-width:0;padding:12mm 14mm}.as-paper.tt{padding:0}}'
  ].join('\n');
  document.head.appendChild(style);

  function pad(n) { return String(n).padStart(2, '0'); }

  // ===== Helpers used by the three tabs: EA.assist.something() =====
  const A = EA.assist = {
    days: DAYS,
    pad: pad,
    todayInput: function () {
      const d = new Date();
      return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
    },
    fmtDate: function (v) {
      if (!v) return '';
      const p = String(v).split('-');
      return p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : v;
    },
    classes: function () {
      return EA.getClasses ? EA.getClasses() : EA.storage.get('classes', []);
    },
    findClass: function (id) {
      return A.classes().find(function (c) { return c.id === id; });
    },
    cname: function (c) {
      return c ? (EA.className ? EA.className(c) : c.year + ' Year ' + c.dept) : 'Deleted class';
    },
    subKey: function (s) { return s.code || s.name; },
    subLabel: function (s) { return (s.code ? s.code + ' - ' : '') + s.name; },
    attr: function (v) {
      return EA.esc(v).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    },
    classOptions: function (selectedId) {
      return A.classes().map(function (c) {
        return '<option value="' + A.attr(c.id) + '"' + (c.id === selectedId ? ' selected' : '') + '>' + EA.esc(A.cname(c)) + '</option>';
      }).join('');
    },
    field: function (id, label, control, extra) {
      return '<div class="field' + (extra ? ' ' + extra : '') + '"><label for="' + id + '">' + label + '</label>' + control + '</div>';
    },
    sel: function (id, html) {
      return '<select class="input" id="' + id + '">' + html + '</select>';
    },
    opts: function (list, selected) {
      return list.map(function (v) {
        return '<option' + (v === selected ? ' selected' : '') + '>' + EA.esc(v) + '</option>';
      }).join('');
    },
    pill: function (css, num, label) {
      return '<div class="att-pill ' + css + '"><b>' + num + '</b>' + label + '</div>';
    },
    printTitle: function (title) {
      const old = document.title;
      document.title = String(title).replace(/[\/\\:*?"<>|\s]+/g, '-').slice(0, 60);
      window.print();
      setTimeout(function () { document.title = old; }, 600);
    },
    // Short name for a subject, example: Object Oriented Software Engineering -> OOSE
    shortName: function (name) {
      const clean = String(name || '').replace(/\([^)]*\)/g, ' ').replace(/[^A-Za-z0-9 ]/g, ' ');
      const words = clean.split(/\s+/).filter(function (w) { return w && STOP.indexOf(w.toLowerCase()) < 0; });
      if (!words.length) return String(name || '').slice(0, 6).toUpperCase();
      if (words.length === 1) return words[0].slice(0, 6).toUpperCase();
      return words.map(function (w) { return w.charAt(0).toUpperCase(); }).join('').slice(0, 6);
    },
    // The saved subject allocation of a class (with starting values for anything new).
    getAlloc: function (cls) {
      const all = EA.storage.get('allocations', {});
      const saved = all[cls.id] || { items: {}, fixed: [] };
      const out = { items: {}, fixed: JSON.parse(JSON.stringify(saved.fixed || [])), saved: !!all[cls.id] };
      (cls.subjects || []).forEach(function (s) {
        const key = A.subKey(s);
        const it = saved.items && saved.items[key];
        out.items[key] = {
          faculty: it && it.faculty !== undefined ? it.faculty : (s.faculty || ''),
          short: it && it.short ? it.short : A.shortName(s.name),
          theory: it ? (Number(it.theory) || 0) : 4,
          lab: it ? (Number(it.lab) || 0) : 0
        };
      });
      return out;
    },
    saveAlloc: function (classId, alloc) {
      const all = EA.storage.get('allocations', {});
      all[classId] = { items: alloc.items, fixed: alloc.fixed };
      EA.storage.set('allocations', all);
    },
    logoHtml: function (key) {
      const logos = EA.storage.get('circularLogos', {});
      return logos[key] ? '<img class="as-logo" src="' + logos[key] + '" alt="" />' : '<div class="as-logo"></div>';
    },
    collegeHead: function (extra) {
      return '<div class="as-hd">' + A.logoHtml('left') + '<div class="c">' +
        '<div class="as-college">RENGANAYAGI VARATHARAJ COLLEGE OF ENGINEERING</div>' +
        '<div class="as-line">Approved by AICTE, New Delhi | Affiliated to Anna University, Chennai</div>' +
        '<div class="as-line">Salvarpatti, Sivakasi - 626128</div>' + (extra || '') + '</div>' + A.logoHtml('right') + '</div>';
    }
  };

  // ===== The frame =====
  function emptyHtml() {
    return '<div class="card cls-empty"><h3>Add your class first</h3>' +
      '<p>The assistant uses the classes, subjects and faculty you enter in My Classes.</p>' +
      '<a class="btn btn-primary" href="#/classes">Go to My Classes</a></div>';
  }

  function renderBody() {
    const host = document.getElementById('as-body');
    if (!host) return;
    host.onclick = host.oninput = host.onchange = null;
    document.querySelectorAll('.as-tabs .tab-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.tab === tab);
    });

    if (!A.classes().length) { host.innerHTML = emptyHtml(); return; }

    const t = EA.assistantTabs[tab];
    if (t && t.render) {
      t.render(host);
    } else {
      host.innerHTML = '<div class="card cls-empty"><h3>This tab is not added yet</h3>' +
        '<p>The ' + TAB_HELP[tab] + ' file is missing. Run the next command.</p></div>';
    }
  }

  EA.registerModule('assistant', {
    render: function (view) {
      view.innerHTML =
        '<div class="as-head as-noprint"><span class="ai-badge demo">Smart assistant</span>' +
          '<span class="ai-note">Works without internet or an AI key. It fills things in using your classes and rules.</span></div>' +
        '<div class="att-tabs as-tabs as-noprint">' +
          TABS.map(function (t) { return '<button class="tab-btn" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') +
        '</div><div id="as-body"></div>';

      view.querySelector('.as-tabs').addEventListener('click', function (e) {
        const b = e.target.closest('.tab-btn');
        if (!b) return;
        tab = b.dataset.tab;
        renderBody();
      });
      renderBody();
    }
  });

  EA.assistantRefresh = renderBody;
})();