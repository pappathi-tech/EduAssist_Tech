// Demo data tool: one click fills every module with example data.
// On the very first launch (browser version, no data yet) it loads by itself.
// Delete this file (and its line in index.html) when you no longer need it.
(function () {
  const EA = window.EduAssist;
  const DEMO_ID = 'demo-class';
  const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const IN_CHARGE = 'Mrs.P.Suganthi, AP/CSE';

  // Made-up names, only for testing.
  const NAMES = [
    'Abinaya D', 'Arun Kumar S', 'Bharath R', 'Deepak M', 'Divya Bharathi K',
    'Eswari P', 'Gokul Raj', 'Harini S', 'Indhu M', 'Jeevitha R',
    'Karthik V', 'Lavanya T', 'Mohan Raj', 'Nandhini K', 'Pavithra S',
    'Prakash B', 'Priya Dharshini', 'Rahul M', 'Ramya S', 'Sabari Nathan',
    'Sangeetha R', 'Santhosh K', 'Sathya Priya', 'Surya Prakash', 'Swetha M',
    'Tamil Selvi', 'Udhaya Kumar', 'Vignesh P', 'Vimala R', 'Yuvaraj S'
  ];

  const SUBJECTS = [
    { code: 'CCS356', name: 'Object Oriented Software Engineering', faculty: 'Mrs.A.Ramsurya, AP/CSE', short: 'OOSE', theory: 5, lab: 2 },
    { code: 'CS3691', name: 'Embedded Systems and IoT', faculty: 'Mrs.Uma, AP/ECE', short: 'IOT', theory: 5, lab: 2 },
    { code: 'OEE351', name: 'Renewable Energy System', faculty: 'Ms.Priyadharshini, AP/Physics', short: 'RES', theory: 4, lab: 0 },
    { code: 'CCS366', name: 'Software Testing and Automation (PE3)', faculty: 'Mr.Ponmalar Rajan, AP/CSE', short: 'STA', theory: 4, lab: 2 },
    { code: 'CCS341', name: 'Data Warehousing (PE4)', faculty: 'Mrs.P.Srirekha, AP/CSE', short: 'DW', theory: 4, lab: 0 },
    { code: 'CCS354', name: 'Network Security (PE5)', faculty: 'Mr.Siva Sakthivel, AP/CSE', short: 'NS', theory: 4, lab: 2 }
  ];

  function pad(n) { return String(n).padStart(2, '0'); }

  function toInput(d) {
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function addDays(d, n) {
    const x = new Date(d.getTime());
    x.setDate(x.getDate() + n);
    return x;
  }

  function nextMonday(d) {
    let x = new Date(d.getTime());
    while (x.getDay() !== 1) x = addDays(x, 1);
    return x;
  }

  // Same numbers every time you load the demo.
  function makeRandom(seed) {
    let s = seed;
    return function () {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  }

  function lastWorkingDays(n) {
    const out = [];
    const d = new Date();
    while (out.length < n) {
      if (d.getDay() !== 0) out.unshift(toInput(d));
      d.setDate(d.getDate() - 1);
    }
    return out;
  }

  function notDemo(x) {
    return !(x && typeof x.id === 'string' && x.id.indexOf('demo-') === 0);
  }

  function hasDemo() {
    return EA.storage.get('classes', []).some(function (c) { return c.id === DEMO_ID; });
  }

  // Takes out everything the demo added (your own data stays).
  function purge() {
    ['classes', 'marks', 'attendance', 'lessons', 'circulars', 'examTimetables'].forEach(function (k) {
      EA.storage.set(k, EA.storage.get(k, []).filter(notDemo));
    });
    ['allocations', 'timetables'].forEach(function (k) {
      const m = EA.storage.get(k, {});
      delete m[DEMO_ID];
      EA.storage.set(k, m);
    });
    const d = EA.storage.get('discipline', {});
    EA.storage.set('discipline', {
      plans: (d.plans || []).filter(notDemo),
      logs: (d.logs || []).filter(notDemo),
      by: d.by || ''
    });
  }

  function syncStats() {
    const list = EA.storage.get('classes', []);
    const stats = EA.storage.get('stats', { classes: 0, students: 0, circulars: 0, lessons: 0 });
    stats.classes = list.length;
    stats.students = list.reduce(function (n, c) { return n + (c.students ? c.students.length : 0); }, 0);
    stats.circulars = EA.storage.get('circulars', []).length;
    stats.lessons = EA.storage.get('lessons', []).length;
    EA.storage.set('stats', stats);
  }

  function syncDashboard() {
    const recs = EA.storage.get('attendance', []);
    if (!recs.length) {
      EA.storage.set('weeklyAttendance', [
        { day: 'Mon', value: 92 }, { day: 'Tue', value: 88 }, { day: 'Wed', value: 95 },
        { day: 'Thu', value: 90 }, { day: 'Fri', value: 86 }, { day: 'Sat', value: 93 }
      ]);
      EA.storage.set('attendanceSplit', { present: 86, late: 6, absent: 8 });
      return;
    }
    const byDate = {};
    recs.forEach(function (r) {
      const d = byDate[r.date] || (byDate[r.date] = { P: 0, A: 0, OD: 0, L: 0 });
      Object.keys(r.marks).forEach(function (k) {
        const v = r.marks[k];
        if (d[v] !== undefined) d[v]++;
      });
    });
    const dates = Object.keys(byDate).sort();
    EA.storage.set('weeklyAttendance', dates.slice(-6).map(function (ds) {
      const d = byDate[ds];
      const tot = d.P + d.A + d.OD + d.L;
      const p = ds.split('-');
      const day = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
      return { day: DAY_SHORT[day.getDay()] + ' ' + p[2], value: tot ? Math.round((d.P + d.OD + d.L) / tot * 100) : 0 };
    }));
    const last = byDate[dates[dates.length - 1]];
    const total = last.P + last.A + last.OD + last.L;
    const present = total ? Math.round((last.P + last.OD) / total * 100) : 0;
    const late = total ? Math.round(last.L / total * 100) : 0;
    EA.storage.set('attendanceSplit', { present: present, late: late, absent: Math.max(0, 100 - present - late) });
  }

  // Subject allocation, lesson plans, discipline, circulars and an exam timetable.
  function seedExtras(now, today) {
    const days = lastWorkingDays(8);

    const items = {};
    SUBJECTS.forEach(function (s) {
      items[s.code] = { faculty: s.faculty, short: s.short, theory: s.theory, lab: s.lab };
    });
    const alloc = EA.storage.get('allocations', {});
    alloc[DEMO_ID] = { items: items, fixed: [{ id: 'demo-fb1', name: 'Placement', day: 5, from: 1, to: 8 }] };
    EA.storage.set('allocations', alloc);

    const plan = [
      [0, 'Unit I', 'Software process models and the waterfall model', 'Completed'],
      [0, 'Unit I', 'Agile development and Scrum', 'Completed'],
      [1, 'Unit I', 'Introduction to embedded systems and IoT architecture', 'Completed'],
      [1, 'Unit II', 'Sensors, actuators and microcontrollers', 'Planned'],
      [2, 'Unit I', 'Basics of solar energy', 'Postponed'],
      [3, 'Unit I', 'Fundamentals of software testing', 'Completed'],
      [3, 'Unit II', 'Test case design: black box techniques', 'Planned'],
      [4, 'Unit I', 'Data warehouse concepts and architecture', 'Completed'],
      [5, 'Unit I', 'Network security fundamentals and the CIA triad', 'Planned']
    ];
    const lessons = EA.storage.get('lessons', []);
    plan.forEach(function (p, i) {
      const s = SUBJECTS[p[0]];
      lessons.push({
        id: 'demo-lp' + (i + 1), classId: DEMO_ID, subjectKey: s.code, subjectLabel: s.code + ' - ' + s.name, faculty: s.faculty,
        date: days[i % days.length], period: 'Period ' + (1 + (i % 8)), unit: p[1], topic: p[2],
        outcomes: 'Students will be able to explain: ' + p[2] + '.',
        activities: 'Lecture with examples, short discussion and a quick quiz.',
        resources: 'Whiteboard, slides, reference textbook',
        assessment: 'Five short questions in the next class.',
        status: p[3], savedAt: now
      });
    });
    EA.storage.set('lessons', lessons);

    const disc = EA.storage.get('discipline', {});
    const plans = (disc.plans || []).concat([
      { id: 'demo-dp1', activity: 'Dress code check', day: 'Daily', time: '09.00 - 09.10 AM', cls: 'all', by: IN_CHARGE, note: 'At the class entrance' },
      { id: 'demo-dp2', activity: 'ID card check', day: 'Monday', time: '09.10 AM', cls: 'all', by: IN_CHARGE, note: 'At the main gate' },
      { id: 'demo-dp3', activity: 'Late comers record', day: 'Daily', time: '09.30 AM', cls: DEMO_ID, by: IN_CHARGE, note: '' },
      { id: 'demo-dp4', activity: 'Mobile phone check', day: 'Wednesday', time: '11.10 AM', cls: DEMO_ID, by: 'Mrs.Uma, AP/ECE', note: '' },
      { id: 'demo-dp5', activity: 'Classroom cleanliness', day: 'Friday', time: '04.00 PM', cls: 'all', by: 'Class representatives', note: 'Weekly' }
    ]);
    const logs = (disc.logs || []).concat([
      { id: 'demo-dl1', date: days[days.length - 1], cls: DEMO_ID, activity: 'Late comers record', details: '4 students came after 09.30 AM.', action: 'Advised to come on time. Parents informed if repeated.', by: IN_CHARGE, savedAt: now },
      { id: 'demo-dl2', date: days[days.length - 3], cls: DEMO_ID, activity: 'Dress code check', details: '2 students without ID cards.', action: 'Reminded. Asked to bring the ID card the next day.', by: IN_CHARGE, savedAt: now },
      { id: 'demo-dl3', date: days[days.length - 4], cls: DEMO_ID, activity: 'Mobile phone check', details: '1 phone used in class.', action: 'Phone kept with the in-charge until the evening.', by: 'Mrs.Uma, AP/ECE', savedAt: now },
      { id: 'demo-dl4', date: days[days.length - 6], cls: DEMO_ID, activity: 'Classroom cleanliness', details: 'Classroom was clean.', action: 'Appreciated the class.', by: IN_CHARGE, savedAt: now }
    ]);
    EA.storage.set('discipline', { plans: plans, logs: logs, by: disc.by || IN_CHARGE });

    const copyAll = 'All Heads of the Departments (AI&DS, CSE, ECE, EEE & MECH S&H)\nIQAC Office\nOffice File';
    const circulars = EA.storage.get('circulars', []);
    circulars.unshift({
      id: 'demo-c2', ref: 'RVCE/Academics/2026-27/002', date: toInput(today), title: 'Circular',
      subject: 'INTERNAL ASSESSMENT TEST (IAT) SCHEDULE',
      body: 'All students are hereby informed that the Internal Assessment Tests (IAT) will be conducted as per the following schedule.',
      table: [
        'Year of Study | Assessment | Examination Dates | Portion Covered',
        'II Year | IAT - 3 | 13.10.2026, 14.10.2026 & 15.10.2026 | Unit III (Half) & Unit IV, V',
        'III Year | IAT - 4 | 13.10.2026, 14.10.2026 & 15.10.2026 | Unit IV, V',
        'IV Year | IAT - 4 | 13.10.2026, 14.10.2026 & 15.10.2026 | Unit IV, V'
      ].join('\n'),
      after: 'All students are instructed to adhere to the above schedule and attend the Internal Assessment Tests without fail.',
      signer: 'Principal', copyTo: copyAll, savedAt: now
    });
    circulars.unshift({
      id: 'demo-c1', ref: 'RVCE/Academics/2026-27/001', date: toInput(addDays(today, -3)), title: 'Circular', subject: '',
      body: "All the Heads of Departments (HoDs) are hereby instructed to organize **Value-Added Courses (VACs)** for the students of Second Year, Third Year and Final Year during the period from **01.12.2026** to **20.12.2026**.\n\nThe HoDs shall identify suitable courses relevant to the students' respective disciplines, prepare a detailed schedule of the courses, and ensure effective implementation with proper coordination.",
      table: '',
      after: 'All HoDs are instructed to adhere to the above timeline and ensure the successful conduct of the Value-Added Courses.',
      signer: 'Principal', copyTo: copyAll, savedAt: now
    });
    EA.storage.set('circulars', circulars);

    let d = nextMonday(addDays(today, 14));
    const startIso = toInput(d);
    const rows = [];
    SUBJECTS.forEach(function (s) {
      while (d.getDay() === 0) d = addDays(d, 1);
      rows.push({ date: toInput(d), session: 'FN', code: s.code, name: s.name, cls: '', portion: '' });
      d = addDays(d, 1);
    });
    const exams = EA.storage.get('examTimetables', []);
    exams.unshift({
      id: 'demo-t1', ref: 'RVCE/Academics/2026-27/003', date: toInput(today),
      subject: 'INTERNAL ASSESSMENT TEST (IAT) SCHEDULE',
      intro: 'All students are hereby informed that the Internal Assessment Tests (IAT) will be conducted as per the following schedule.',
      classInfo: 'III Year / VI Semester - CSE',
      subjectsText: SUBJECTS.map(function (s) { return s.code + ' - ' + s.name; }).join('\n'),
      startDate: startIso, session: 'FN', gap: 0, skipSat: false,
      fnTime: '10.00 AM - 12.00 Noon', anTime: '02.00 PM - 04.00 PM',
      rows: rows,
      instructions: [
        'Students are advised to prepare thoroughly for the examinations.',
        'All students must report to the examination hall on time and carry their College ID Card.',
        'Any student unable to attend the examination due to valid reasons shall inform the respective HoD in advance.',
        'The rescheduled test for Placement Training students will be conducted only with the approval of the respective department.'
      ].join('\n'),
      closing: 'All students are instructed to adhere to the above schedule and attend the examinations without fail.',
      signer: 'Principal',
      copyTo: 'All Heads of the Departments (AI&DS, CSE, ECE, EEE & MECH S&H)\nController of Examinations\nIQAC Office\nOffice File',
      savedAt: now
    });
    EA.storage.set('examTimetables', exams);

    EA.storage.set('activities', [
      { icon: 'file', title: 'Circular saved: Internal Assessment Test (IAT) Schedule', time: now - 15 * 60000 },
      { icon: 'userCheck', title: 'Attendance marked: III Year CSE - DEMO', time: now - 95 * 60000 },
      { icon: 'award', title: 'Marks entered: IAT 2 - CCS356', time: now - 5 * 3600000 },
      { icon: 'book', title: 'Lesson planned: Agile development and Scrum', time: now - 26 * 3600000 }
    ]);
  }

  function loadDemo() {
    purge();
    const rand = makeRandom(20261220);
    const now = Date.now();
    const today = new Date();
    const students = NAMES.map(function (n, i) { return { roll: 'D' + String(i + 1).padStart(3, '0'), name: n }; });
    const keyOf = function (s) { return s.roll + '|' + s.name; };

    const cls = {
      id: DEMO_ID, dept: 'CSE', section: 'DEMO', year: 'III', sem: 'VI',
      room: 'A - 321 (Third Floor)', incharge: IN_CHARGE,
      subjects: SUBJECTS.map(function (s) { return { code: s.code, name: s.name, faculty: s.faculty }; }),
      students: students
    };
    const classList = EA.storage.get('classes', []);
    classList.unshift(cls);
    EA.storage.set('classes', classList);

    const ability = students.map(function () { return 42 + rand() * 50; });
    const offset = SUBJECTS.map(function () { return -8 + rand() * 14; });
    const exams = [{ name: 'IAT 1', date: toInput(addDays(today, -35)), shift: 0 }, { name: 'IAT 2', date: toInput(addDays(today, -14)), shift: 3 }];
    const marksList = EA.storage.get('marks', []);
    exams.forEach(function (ex) {
      SUBJECTS.forEach(function (sub, si) {
        const marks = {};
        students.forEach(function (stu, i) {
          if (rand() < 0.04) { marks[keyOf(stu)] = 'AB'; return; }
          let m = ability[i] + offset[si] + ex.shift + (rand() * 20 - 10);
          m = Math.max(8, Math.min(98, Math.round(m)));
          marks[keyOf(stu)] = m;
        });
        marksList.push({
          id: DEMO_ID + '|' + sub.code + '|' + ex.name, classId: DEMO_ID, subjectKey: sub.code,
          subjectLabel: sub.code + ' - ' + sub.name, name: ex.name, max: 100, date: ex.date,
          marks: marks, savedAt: now
        });
      });
    });
    EA.storage.set('marks', marksList);

    const absentChance = students.map(function () {
      const r = rand();
      return r < 0.12 ? 0.4 : (r < 0.35 ? 0.15 : 0.05);
    });
    const attList = EA.storage.get('attendance', []);
    lastWorkingDays(8).forEach(function (date) {
      const marks = {};
      students.forEach(function (stu, i) {
        const x = rand();
        let v = 'P';
        if (x < absentChance[i]) v = 'A';
        else if (x < absentChance[i] + 0.03) v = 'OD';
        else if (x < absentChance[i] + 0.07) v = 'L';
        marks[keyOf(stu)] = v;
      });
      attList.push({ id: DEMO_ID + '|' + date + '|Full day', classId: DEMO_ID, date: date, period: 'Full day', marks: marks, savedAt: now });
    });
    EA.storage.set('attendance', attList);

    seedExtras(now, today);
    syncStats();
    syncDashboard();
  }

  function removeDemo() {
    purge();
    syncStats();
    syncDashboard();
  }

  // First launch of the browser version: fill everything by itself (only when there is no data yet).
  const originalSeed = EA.storage.seedDemoData;
  EA.storage.seedDemoData = function () {
    if (originalSeed) originalSeed.call(EA.storage);
    if (EA.mode === 'server') return;
    if (EA.storage.get('demoAuto', false)) return;
    EA.storage.set('demoAuto', true);
    if (!EA.storage.get('classes', []).length) loadDemo();
  };

  document.addEventListener('DOMContentLoaded', function () {
    const card = document.querySelector('.plan-card');
    if (!card) return;

    const btn = document.createElement('button');
    btn.className = 'btn btn-sm';
    btn.style.cssText = 'margin-top:8px;background:#fff;color:#45208F;justify-content:center;width:100%';
    btn.textContent = hasDemo() ? 'Remove demo data' : 'Load demo data (30 students)';
    card.appendChild(btn);

    btn.addEventListener('click', function () {
      if (hasDemo()) {
        if (!confirm('Remove the demo class and all the demo records?')) return;
        removeDemo();
      } else {
        loadDemo();
      }
      location.hash = '#/dashboard';
      location.reload();
    });
  });
})();