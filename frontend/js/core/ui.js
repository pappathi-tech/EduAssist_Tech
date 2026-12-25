window.EduAssist = window.EduAssist || {};

(function () {
  // Makes user text safe to put inside HTML (important for security).
  EduAssist.esc = function (text) {
    const div = document.createElement('div');
    div.textContent = String(text == null ? '' : text);
    return div.innerHTML;
  };

  // "5 min ago", "2 h ago", ...
  EduAssist.timeAgo = function (timestamp) {
    const diff = Math.max(0, Date.now() - timestamp);
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return m + ' min ago';
    const h = Math.floor(m / 60);
    if (h < 24) return h + ' h ago';
    const d = Math.floor(h / 24);
    return d + (d === 1 ? ' day ago' : ' days ago');
  };

  // Small popup message.
  EduAssist.toast = function (message) {
    const host = document.getElementById('toast-host');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = message;
    host.appendChild(el);
    setTimeout(function () { el.remove(); }, 3000);
  };
})();