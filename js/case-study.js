/* Case Study page. Builds three things from the two CSV files in data/:
     Fig. 1  the project timeline      (data/1rm-checks.csv + data/session-log.csv)
     Fig. 2  the 1RM graph             (data/1rm-checks.csv + injury dates from data/session-log.csv)
     Table 1 the training log          (data/session-log.csv)
   To update the page, edit the CSV files only; nothing here needs to change.
   - 1rm-checks.csv: a row with an empty "1RM (kg)" is a check that hasn't happened yet (not drawn).
     "Type" Tested = filled point, Estimated = hollow point.
     A last row with an empty "1RM (kg)" and "Type" Not done is a final test that never happened:
     the timeline marks it with a cross, and the injury period runs up to it.
   - session-log.csv: a row with no weight is an injury note. The injury period runs from the
     first such row to the last one.
   The files are loaded with fetch(), which works on GitHub Pages and a local server
   (not when the HTML file is opened straight from the computer). */
(function () {
  'use strict';
  var timelineBox = document.getElementById('timeline');
  var graphBox = document.getElementById('rm-graph');
  var tableBody = document.getElementById('log-body');
  if (!timelineBox && !graphBox && !tableBody) return;

  /* ---------- reading the CSV files ---------- */
  function parseCSV(text) {
    var rows = [], row = [], field = '', q = false;
    text = text.replace(/^﻿/, '');
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) {
        if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (c === '"') q = false;
        else field += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = ''; rows.push(row); row = [];
      } else field += c;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    rows = rows.filter(function (r) { return r.join('').trim() !== ''; });
    var head = rows.shift().map(function (h) { return h.trim(); });
    return rows.map(function (r) {
      var o = {};
      head.forEach(function (h, k) { o[h] = (r[k] || '').trim(); });
      return o;
    });
  }
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function day(s) {   // "18 Sep 2026" -> days since 1970
    var m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/.exec(s);
    return m ? Date.UTC(+m[3], MONTHS.indexOf(m[2].slice(0, 3)), +m[1]) / 864e5 : NaN;
  }
  function short(s) { return s.replace(/ \d{4}$/, ''); }   // "18 Sep 2026" -> "18 Sep"
  function num(s) { return s === '' || s == null ? null : parseFloat(s); }
  function load(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(url);
      return r.text();
    }).then(parseCSV);
  }

  /* ---------- drawing SVG (same classes as the other diagrams; fill/stroke attributes are
     light-mode fallbacks in case css/style.css doesn't load) ---------- */
  var FB = {
    ink: ' fill="#16181b"', muted: ' fill="#575d65"', red: ' fill="#c4312a"', paper2: ' fill="#e5e7e8"',
    line: ' fill="none" stroke="#16181b" stroke-width="1.5"', thick: ' fill="none" stroke="#16181b" stroke-width="3"',
    grid: ' fill="none" stroke="#16181b" stroke-opacity=".16" stroke-width="1"',
    filled: ' fill="#16181b" stroke="#f3f4f4" stroke-width="1.5"', hollow: ' fill="#f3f4f4" stroke="#16181b" stroke-width="2"'
  };
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function f(n) { return Math.round(n * 10) / 10; }
  function T(x, y, s, cls, anchor) {
    var c = (cls || '').split(' ');
    var fill = c.indexOf('m') >= 0 ? FB.muted : FB.ink;
    return '<text x="' + f(x) + '" y="' + f(y) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') +
      (cls ? ' class="' + cls + '"' : '') + fill + ' font-size="16" font-family="' +
      (c.indexOf('mono') >= 0 ? 'Menlo, Consolas, monospace' : 'Arial, Helvetica, sans-serif') + '"' +
      (c.indexOf('b') >= 0 || c.indexOf('sb') >= 0 ? ' font-weight="700"' : '') + '>' + esc(s) + '</text>';
  }
  function L(x1, y1, x2, y2, cls, fb) {
    return '<line x1="' + f(x1) + '" y1="' + f(y1) + '" x2="' + f(x2) + '" y2="' + f(y2) + '" class="' + cls + '"' + fb + '/>';
  }
  function R(x, y, w, h, cls, fb) {
    return '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" class="' + cls + '"' + fb + '/>';
  }
  function C(x, y, r, cls, fb) {
    return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + r + '" class="' + cls + '"' + fb + '/>';
  }
  function svg(w, h, alt, parts, extra) {
    return '<svg class="dg' + (extra ? ' ' + extra : '') + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' +
      esc(alt) + '">' + parts.join('') + '</svg>';
  }
  function fail(box, file) {
    box.removeAttribute('data-loading');
    box.innerHTML = '<p class="data-msg">This couldn’t load. The data is in <a href="/data/' + file + '">data/' + file + '</a>.</p>';
  }

  /* ---------- the data both figures share ---------- */
  function facts(checks, log) {
    var pts = checks.map(function (r) {
      return { d: day(r.Date), date: r.Date, v: num(r['1RM (kg)']), missed: /^not done/i.test(r.Type), tested: /^tested/i.test(r.Type) };
    }).filter(function (p) { return !isNaN(p.d); });
    var injured = log.filter(function (r) { return r['Weight (kg)'] === '' && !isNaN(day(r.Date)); });
    var lastLog = log.reduce(function (m, r) { var d = day(r.Date); return isNaN(d) ? m : Math.max(m, d); }, -Infinity);
    var end = pts[pts.length - 1];
    return {
      pts: pts, missed: end.missed,
      start: pts[0].d, end: pts[pts.length - 1].d,
      inj: injured.length ? { from: day(injured[0].Date), to: end.missed ? end.d : day(injured[injured.length - 1].Date), date: injured[0].Date } : null,
      today: lastLog
    };
  }

  /* ---------- Fig. 1: timeline ---------- */
  function timelineEvents(F) {
    var ev = [], pts = F.pts, last = pts[pts.length - 1];
    pts.forEach(function (p, i) {
      if (i === 0) ev.push({ d: p.d, date: p.date, kind: 'test', text: ['Baseline 1RM', 'test (' + p.v + ' kg)'] });
      else if (p === last) ev.push({ d: p.d, date: p.date, kind: p.missed ? 'missed' : 'test',
        text: p.missed ? ['Final 1RM test', '(not done)'] : p.v == null ? ['Final 1RM test', '(planned)'] : ['Final 1RM test', '(' + p.v + ' kg)'] });
      else if (p.v != null) ev.push({ d: p.d, date: p.date, kind: 'check', text: ['1RM check'] });
    });
    if (F.inj) ev.push({ d: F.inj.from, date: F.inj.date, kind: 'injury', text: ['Wrist injury,', 'no bench press'] });
    return ev.sort(function (a, b) { return a.d - b.d; });
  }
  function marker(x, y, kind) {
    if (kind === 'test') return C(x, y, 7, 'pt-filled', FB.filled);
    if (kind === 'check') return C(x, y, 6, 'pt-hollow', FB.hollow);
    if (kind === 'missed') return L(x - 6, y - 6, x + 6, y + 6, 'line-ink', FB.thick) + L(x - 6, y + 6, x + 6, y - 6, 'line-ink', FB.thick);
    return C(x, y, 7, 'fill-red', FB.red);
  }
  // Where the solid line stops: the last logged session, or the injury if benching never resumed.
  function solidEnd(F) {
    return F.missed && F.inj ? F.inj.from : Math.min(Math.max(F.today, F.start), F.end);
  }

  // Wide screens: horizontal, labels alternating above and below the line.
  function timelineWide(F, alt) {
    var W = 640, x0 = 44, x1 = 596, ay = 84, p = [], ev = timelineEvents(F);
    var x = function (d) { return x0 + (d - F.start) / (F.end - F.start) * (x1 - x0); };
    if (F.inj) {
      p.push(R(x(F.inj.from), ay - 80, Math.max(4, x(F.inj.to) - x(F.inj.from)), 88, 'fill-2', FB.paper2));
    }
    var now = solidEnd(F);
    p.push(L(x0, ay, x(now), ay, 'line-ink', FB.thick));
    if (now < F.end) p.push(L(x(now), ay, x1, ay, 'line dash', FB.line + ' stroke-dasharray="6 5"'));
    var above = false;   // the first check goes below, so it doesn't collide with the baseline label
    ev.forEach(function (e, i) {
      var ex = x(e.d), anchor = 'middle', lx = ex;
      if (i === 0) { anchor = 'start'; lx = ex - 8; }
      if (i === ev.length - 1) { anchor = 'end'; lx = ex + 8; }
      if (e.kind === 'injury') {
        // date and label inside the shaded band, above the line (below the line is kept for the checks)
        var bx = F.inj ? (x(F.inj.from) + x(F.inj.to)) / 2 : ex;
        p.push(T(bx, ay - 62, short(e.date), 'mono m', 'middle'));
        p.push(T(bx, ay - 43, e.text[0], 'sb', 'middle'), T(bx, ay - 24, e.text[1], 'sb', 'middle'));
      } else {
        var up = i === 0 ? true : (i === ev.length - 1 ? false : above);
        if (up) {
          var y = ay - 20 - 19 * e.text.length;
          p.push(T(lx, y, short(e.date), 'mono m', anchor));
          e.text.forEach(function (t, k) { p.push(T(lx, y + 19 * (k + 1), t, k ? '' : 'sb', anchor)); });
        } else {
          p.push(T(lx, ay + 30, short(e.date), 'mono m', anchor));
          e.text.forEach(function (t, k) { p.push(T(lx, ay + 49 + 19 * k, t, k ? '' : 'sb', anchor)); });
        }
        if (i !== 0 && i !== ev.length - 1) above = !above;
      }
      p.push(marker(ex, ay, e.kind));
    });
    return svg(W, ay + 98, alt, p, 'dg-wide');
  }

  // Phones: vertical, labels to the right of the line, pushed down if two dates are close.
  function timelineNarrow(F, alt) {
    var W = 320, ax = 28, top = 14, s = 3.7, p = [], ev = timelineEvents(F);
    var y = function (d) { return top + (d - F.start) * s; };
    var labels = [], bottom = 0;
    ev.forEach(function (e) {
      var lines = [short(e.date)].concat(e.text);
      var ly = Math.max(y(e.d) + 6, bottom + 22);
      labels.push({ e: e, y: ly, lines: lines });
      bottom = ly + 19 * (lines.length - 1) + 6;
    });
    var H = Math.max(y(F.end), bottom) + 16;
    if (F.inj) p.push(R(ax - 10, y(F.inj.from), W - ax - 2, Math.max(4, y(F.inj.to) - y(F.inj.from)), 'fill-2', FB.paper2));
    var now = solidEnd(F);
    p.push(L(ax, top, ax, y(now), 'line-ink', FB.thick));
    if (now < F.end) p.push(L(ax, y(now), ax, y(F.end), 'line dash', FB.line + ' stroke-dasharray="6 5"'));
    labels.forEach(function (l) {
      var my = y(l.e.d);
      if (Math.abs(l.y - 6 - my) > 2) p.push(L(ax + 8, my, 46, l.y - 6, 'line', FB.line));
      else p.push(L(ax + 8, my, 46, my, 'line', FB.line));
      l.lines.forEach(function (t, k) { p.push(T(52, l.y + 19 * k, t, k === 0 ? 'mono m' : (k === 1 ? 'sb' : ''))); });
      p.push(marker(ax, my, l.e.kind));
    });
    return svg(W, H, alt, p, 'dg-narrow');
  }

  /* ---------- Fig. 2: 1RM graph ---------- */
  function graph(F, alt) {
    var W = 320, px0 = 44, px1 = 304, top = 46, bot = 226, vmin = 65, vmax = 90, goal = 85, p = [];
    var x = function (d) { return px0 + (d - F.start) / (F.end - F.start) * (px1 - px0); };
    var y = function (v) { return bot - (v - vmin) / (vmax - vmin) * (bot - top); };
    // legend
    p.push(C(22, 16, 6, 'pt-filled', FB.filled), T(34, 21, 'Tested', ''));
    p.push(C(112, 16, 5.5, 'pt-hollow', FB.hollow), T(124, 21, 'Estimated', ''));
    p.push(T(304, 21, '1RM (kg)', 'm', 'end'));
    // injury shading
    if (F.inj) {
      var ix = x(F.inj.from), iw = Math.max(4, Math.min(x(F.inj.to), px1) - ix);
      p.push(R(ix, top, iw, bot - top, 'fill-2', FB.paper2), T(ix + iw / 2, top + 18, 'Injury', 'sb', 'middle'));
    }
    // y grid and labels
    for (var v = vmin; v <= vmax; v += 5) {
      p.push(L(px0, y(v), px1, y(v), 'grid', FB.grid), T(px0 - 6, y(v) + 5, String(v), 'mono m', 'end'));
    }
    // goal line
    p.push(L(px0, y(goal), px1, y(goal), 'line dash', FB.line + ' stroke-dasharray="6 5"'));
    p.push(T(px0 + 4, y(goal) - 7, 'Goal: ' + goal + ' kg', 'sb'));
    // months along the bottom
    var d0 = new Date(F.start * 864e5), dEnd = F.end;
    var m = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1));
    while (m.getTime() / 864e5 <= dEnd) {
      var ms = m.getTime() / 864e5;
      var next = new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1)).getTime() / 864e5;
      var a = Math.max(ms, F.start), b = Math.min(next, dEnd);
      if (ms > F.start) p.push(L(x(ms), bot, x(ms), bot + 6, 'line', FB.line));
      if (b - a >= 8) p.push(T((x(a) + x(b)) / 2, bot + 24, MONTHS[m.getUTCMonth()], 'mono m', 'middle'));
      m = new Date(next * 864e5);
    }
    p.push(L(px0, bot, px1, bot, 'line', FB.line));
    // the line: joins neighbouring rows only when both have a value (an empty row leaves a gap)
    var path = '', prev = null;
    F.pts.forEach(function (pt) {
      if (pt.v == null) { prev = null; return; }
      path += (prev ? ' L' : ' M') + f(x(pt.d)) + ',' + f(y(pt.v));
      prev = pt;
    });
    if (path) p.push('<path d="' + path.trim() + '" class="line-ink"' + FB.thick + ' stroke-linejoin="round"/>');
    F.pts.forEach(function (pt) {
      if (pt.v == null) return;
      p.push(pt.tested ? C(x(pt.d), y(pt.v), 6, 'pt-filled', FB.filled) : C(x(pt.d), y(pt.v), 5.5, 'pt-hollow', FB.hollow));
      // a point right at the left edge gets its label below-right, clear of the axis numbers and the line
      if (x(pt.d) - px0 < 16) p.push(T(x(pt.d) + 9, y(pt.v) + 19, String(pt.v), 'sb halo'));
      else p.push(T(x(pt.d), y(pt.v) - 12, String(pt.v), 'sb halo', 'middle'));   // halo: readable over the goal line
    });
    return svg(W, bot + 34, alt, p);
  }

  /* ---------- Table 1: training log ---------- */
  function table(log) {
    var cols = ['Weight (kg)', 'Reps', 'RPE', 'RIR', 'Est. 1RM (kg)', 'Source', 'Notes'];
    var numeric = { 'Weight (kg)': 1, 'Reps': 1, 'RPE': 1, 'RIR': 1, 'Est. 1RM (kg)': 1 };
    tableBody.innerHTML = log.map(function (r) {
      var injury = r['Weight (kg)'] === '';
      return '<tr' + (injury ? ' class="injury"' : '') + '><th scope="row">' + esc(r.Date) + '</th>' +
        cols.map(function (c) {
          var cls = numeric[c] ? 'num' : (c === 'Notes' ? 'notes' : (c === 'Source' ? 'src' : ''));
          return '<td' + (cls ? ' class="' + cls + '"' : '') + '>' + esc(r[c] || '') + '</td>';
        }).join('') + '</tr>';
    }).join('');
  }

  Promise.all([load('/data/1rm-checks.csv'), load('/data/session-log.csv')]).then(function (res) {
    var checks = res[0], log = res[1];
    if (tableBody) table(log);
    var F = facts(checks, log);
    if (timelineBox) {
      var alt1 = timelineBox.getAttribute('data-alt');
      timelineBox.innerHTML = timelineNarrow(F, alt1) + timelineWide(F, alt1);
      timelineBox.removeAttribute('data-loading');
    }
    if (graphBox) {
      graphBox.innerHTML = graph(F, graphBox.getAttribute('data-alt'));
      graphBox.removeAttribute('data-loading');
    }
  }).catch(function () {
    if (timelineBox) fail(timelineBox, '1rm-checks.csv');
    if (graphBox) fail(graphBox, '1rm-checks.csv');
    if (tableBody) tableBody.innerHTML = '<tr><td colspan="8" class="data-msg">The training log couldn’t load. ' +
      'The data is in <a href="/data/session-log.csv">data/session-log.csv</a>.</td></tr>';
  });
})();
