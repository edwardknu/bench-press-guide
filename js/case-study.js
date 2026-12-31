/* Case Study page. Builds two things from data/session-log.csv:
     Fig. 2  the 1RM graph
     Table 1 the training log
   To update them, edit the CSV file only.
   - Each row is the heaviest set of one session. Its "Est. 1RM (kg)" is a yellow point on the graph.
   - A row with no weight is an injury note. Rows like that in a row become one line in the table,
     and the injury period on the graph runs from the first to the last one.
   - The trend curve is worked out from all the points and carried on to the last date in the file.
     If the log changes, update the numbers in the text under Fig. 2 as well.
   The tested starting 1RM isn't in the log, so it is set in BASELINE below.
   Fig. 1 (the timeline) is a fixed drawing in case-study.html.
   The file is loaded with fetch(), which works on the live site and a local server
   (not when the HTML file is opened straight from the computer). */
(function () {
  'use strict';
  var graphBox = document.getElementById('rm-graph');
  var tableBody = document.getElementById('log-body');
  if (!graphBox && !tableBody) return;
  var BASELINE = { date: '18 Sep 2026', v: 70 };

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
    est: ' fill="#e2b322" stroke="#16181b" stroke-width="1.5"', blue: ' fill="none" stroke="#2451a6" stroke-width="2"', proj: ' fill="#f3f4f4" stroke="#2451a6" stroke-width="2"',
    red2: ' fill="none" stroke="#c4312a" stroke-width="2"',
    line: ' fill="none" stroke="#16181b" stroke-width="1.5"', thick: ' fill="none" stroke="#16181b" stroke-width="3"',
    grid: ' fill="none" stroke="#16181b" stroke-opacity=".16" stroke-width="1"',
    filled: ' fill="#16181b" stroke="#f3f4f4" stroke-width="1.5"'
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
    return '<svg class="dg ' + extra + '" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' +
      esc(alt) + '">' + parts.join('') + '</svg>';
  }
  function fail(box, file) {
    box.removeAttribute('data-loading');
    box.innerHTML = '<p class="data-msg">This couldn’t load. The data is in <a href="/data/' + file + '">data/' + file + '</a>.</p>';
  }

  /* ---------- the data for the graph ---------- */
  function facts(log) {
    var rows = log.filter(function (r) { return !isNaN(day(r.Date)); });
    var pts = rows.filter(function (r) { return r['Weight (kg)'] !== ''; }).map(function (r) {
      return { d: day(r.Date), v: num(r['Est. 1RM (kg)']), tested: false,
        tip: short(r.Date) + ': ' + r['Weight (kg)'] + ' kg × ' + r.Reps + ' at RPE ' + r.RPE, est: num(r['Est. 1RM (kg)']).toFixed(1) };
    });
    pts.unshift({ d: day(BASELINE.date), v: BASELINE.v, tested: true, tip: short(BASELINE.date) + ': tested 1RM', est: String(BASELINE.v) });
    var injured = rows.filter(function (r) { return r['Weight (kg)'] === ''; });
    // trend: 1RM = a + b * ln(1 + days / c), a curve that rises fast and then slows down. Every c from
    // 0.5 to 60 days is tried; for each, a and b come from least squares, and the closest curve is kept.
    var n = pts.length, d0 = pts[0].d, best = null;
    for (var c = 0.5; c <= 60; c += 0.1) {
      var t = pts.map(function (p) { return Math.log(1 + (p.d - d0) / c); }), mt = 0, mv = 0, top = 0, under = 0, err = 0;
      pts.forEach(function (p, i) { mt += t[i] / n; mv += p.v / n; });
      pts.forEach(function (p, i) { top += (t[i] - mt) * (p.v - mv); under += (t[i] - mt) * (t[i] - mt); });
      var b = top / under, a = mv - b * mt;
      pts.forEach(function (p, i) { err += Math.pow(p.v - a - b * t[i], 2); });
      if (!best || err < best.err) best = { a: a, b: b, c: c, err: err };
    }
    return {
      pts: pts,
      last: pts[n - 1].d, trend: function (d) { return best.a + best.b * Math.log(1 + (d - d0) / best.c); },
      start: pts[0].d, end: day(rows[rows.length - 1].Date),
      inj: injured.length ? { from: day(injured[0].Date), to: day(injured[injured.length - 1].Date) } : null
    };
  }

  /* ---------- Fig. 2: 1RM graph ---------- */
  // Two versions, like Fig. 1: a wide one, and a narrow one for phones (css/style.css shows the right one).
  var WIDE = { w: 640, x0: 44, x1: 628, top: 48, bot: 312, r: 5, cls: 'dg-wide rm' };
  var NARROW = { w: 320, x0: 36, x1: 312, top: 72, bot: 296, r: 4, cls: 'dg-narrow rm' };
  function graph(F, alt, G) {
    var px0 = G.x0, px1 = G.x1, top = G.top, bot = G.bot, vmin = 65, vmax = 90, goal = 85, p = [];
    var x = function (d) { return px0 + (d - F.start) / (F.end - F.start) * (px1 - px0); };
    var y = function (v) { return bot - (v - vmin) / (vmax - vmin) * (bot - top); };
    // legend
    p.push(T(0, 21, '1RM (kg)', 'm'));
    var wide = G === WIDE, kx = px1 - (wide ? 396 : 184), k2 = wide ? px1 - 200 : kx - 12, ky = wide ? 16 : 40;
    p.push(C(kx, 16, 6, 'pt-filled', FB.filled), T(kx + 11, 21, 'Tested', ''));
    p.push(C(kx + 90, 16, 5, 'pt-est', FB.est), T(kx + 101, 21, 'Estimated', ''));
    p.push(L(k2, ky, k2 + 18, ky, 'line-blue', FB.blue), T(k2 + 24, ky + 5, 'Trend', ''));
    p.push(L(k2 + 85, ky, k2 + 107, ky, 'line-blue dash', FB.blue + ' stroke-dasharray="6 5"'), T(k2 + 113, ky + 5, 'Projected', ''));
    // injury: shaded, with a red line on the day of the fall (red dot in Fig. 1)
    if (F.inj) {
      var ix = x(F.inj.from);
      p.push(R(ix, top, px1 - ix, bot - top, 'fill-2', FB.paper2));
    }
    // y grid and labels
    for (var v = vmin; v <= vmax; v += 5) {
      if (v > vmin) p.push(L(px0, y(v), px1, y(v), 'grid', FB.grid));
      p.push(T(px0 - 10, y(v) + 5, String(v), 'mono m', 'end'));
    }
    if (F.inj) {
      p.push(L(ix, top, ix, bot, 'line-red', FB.red2));
      p.push(T((ix + px1) / 2, y(72) - 4, 'Wrist injury,', 'sb', 'middle'), T((ix + px1) / 2, y(72) + 15, 'no benching', '', 'middle'));
    }
    // goal line
    p.push(L(px0, y(goal), px1, y(goal), 'line dash', FB.line + ' stroke-dasharray="6 5"'));
    p.push(T(px0 + 4, y(goal) - 8, 'Goal: ' + goal + ' kg', 'sb'));
    // months along the bottom
    var d0 = new Date(F.start * 864e5);
    var m = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1));
    while (m.getTime() / 864e5 <= F.end) {
      var ms = m.getTime() / 864e5;
      var next = Date.UTC(m.getUTCFullYear(), m.getUTCMonth() + 1, 1) / 864e5;
      var a = Math.max(ms, F.start), b = Math.min(next, F.end);
      if (ms > F.start) p.push(L(x(ms), bot, x(ms), bot + 6, 'line', FB.line));
      if (b - a >= 8) p.push(T((x(a) + x(b)) / 2, bot + 24, MONTHS[m.getUTCMonth()], 'mono m', 'middle'));
      m = new Date(next * 864e5);
    }
    p.push(L(px0, bot, px1, bot, 'line', FB.line));
    // trend: solid through the logged points, dashed where it is only a projection
    var curve = function (from, to) {
      var s = '';
      for (var d = from; d <= to; d++) s += (s ? ' L' : 'M') + f(x(d)) + ',' + f(y(F.trend(d)));
      return '<path d="' + s + '" class="line-blue';
    };
    p.push(curve(F.start, F.last) + '"' + FB.blue + '/>');
    p.push(curve(F.last, F.end) + ' dash"' + FB.blue + ' stroke-dasharray="6 5"/>');
    var endV = 'about ' + Math.round(F.trend(F.end));   // no decimals: it is only a projection
    p.push('<g class="rm-pt" data-tip="18 Dec: projected, not lifted" data-est="' + endV + '">' + C(px1, y(F.trend(F.end)), 5, 'pt-proj', FB.proj) + '</g>');
    p.push(T(px1 + 2, y(F.trend(F.end)) + 25, endV, 'sb', 'end'));
    // the line and its points
    p.push('<path d="' + F.pts.map(function (pt, i) { return (i ? 'L' : 'M') + f(x(pt.d)) + ',' + f(y(pt.v)); }).join(' ') +
      '" class="line"' + FB.line + ' stroke-linejoin="round"/>');
    F.pts.forEach(function (pt, i) {
      var px = x(pt.d), py = y(pt.v);
      p.push('<g class="rm-pt" data-tip="' + esc(pt.tip) + '" data-est="' + esc(pt.est) + '">' +
        (pt.tested ? C(px, py, 6, 'pt-filled', FB.filled) : C(px, py, G.r, 'pt-est', FB.est)) + '</g>');
      // only the first and last points get a number; the table has the rest
      if (i === 0) p.push(T(px + 12, py + 9, pt.est, 'sb'));
      else if (i === F.pts.length - 1) p.push(T(px + 6, py - 11, pt.est, 'sb', 'end'));
    });
    return svg(G.w, bot + 32, alt, p, G.cls);
  }

  // Pointing at the graph shows the set behind the nearest point. Works in the enlarged copy too.
  // It is an extra for mouse users: Table 1 has the same numbers for everyone.
  function tooltips() {
    var tip = document.createElement('div');
    tip.className = 'rm-tip';
    tip.setAttribute('aria-hidden', 'true');
    tip.hidden = true;
    var on = null;
    function hide() { tip.hidden = true; if (on) on.classList.remove('on'); on = null; }
    document.addEventListener('pointermove', function (e) {
      var chart = e.pointerType === 'mouse' && e.target.closest ? e.target.closest('svg.rm') : null;
      if (!chart) { if (on) hide(); return; }
      var best = null, dist = 40;
      Array.prototype.forEach.call(chart.querySelectorAll('.rm-pt'), function (g) {
        var b = g.getBoundingClientRect(), dd = Math.hypot(b.left + b.width / 2 - e.clientX, b.top + b.height / 2 - e.clientY);
        if (dd < dist) { dist = dd; best = g; }
      });
      if (best === on) return;
      hide();
      if (!best) return;
      on = best;
      on.classList.add('on');
      tip.innerHTML = '<strong>' + esc(on.getAttribute('data-est')) + ' kg</strong><span>' + esc(on.getAttribute('data-tip')) + '</span>';
      (chart.closest('dialog') || document.body).appendChild(tip);
      tip.hidden = false;
      var r = on.getBoundingClientRect(), w = tip.offsetWidth;
      tip.style.left = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, document.documentElement.clientWidth - w - 8)) + 'px';
      tip.style.top = (r.top - tip.offsetHeight - 8) + 'px';
    });
    document.addEventListener('scroll', hide, true);
    document.addEventListener('click', hide);
  }

  /* ---------- Table 1: training log ---------- */
  function table(log) {
    var cols = ['Weight (kg)', 'Reps', 'RPE', 'RIR', 'Est. 1RM (kg)'];
    var rows = [], open = null;
    log.forEach(function (r) {
      if (r['Weight (kg)'] !== '') { open = null; rows.push(r); }
      else if (open) open.to = r.Date;            // another injury day: extend the line above
      else { open = Object.assign({}, r); rows.push(open); }
    });
    // Whole numbers get an invisible ".0" where other rows have decimals, so the digits line up.
    function cell(r, c) {
      var v = r[c];
      if (c === 'Est. 1RM (kg)') return num(v).toFixed(1);
      return esc(v) + (c === 'Reps' || v.indexOf('.') >= 0 ? '' : '<span class="pad" aria-hidden="true">.0</span>');
    }
    tableBody.innerHTML = rows.map(function (r) {
      if (r['Weight (kg)'] === '') {
        return '<tr class="injury"><th scope="row" colspan="2">' + esc(short(r.Date)) + (r.to ? ' to ' + esc(short(r.to)) : '') + '</th>' +
          '<td colspan="' + (cols.length - 1) + '">' + esc(r.Notes) + '</td></tr>';
      }
      return '<tr' + (r.Notes ? ' class="has-note"' : '') + '><th scope="row">' + esc(short(r.Date)) + '</th>' +
        cols.map(function (c) { return '<td class="num">' + cell(r, c) + '</td>'; }).join('') + '</tr>' +
        (r.Notes ? '<tr class="note"><td colspan="' + (cols.length + 1) + '">' + esc(r.Notes) + '</td></tr>' : '');
    }).join('');
  }

  load('/data/session-log.csv').then(function (log) {
    if (tableBody) table(log);
    if (graphBox) {
      var F = facts(log), alt = graphBox.getAttribute('data-alt');
      graphBox.innerHTML = graph(F, alt, NARROW) + graph(F, alt, WIDE);
      tooltips();
      graphBox.removeAttribute('data-loading');
    }
  }).catch(function () {
    if (graphBox) fail(graphBox, 'session-log.csv');
    if (tableBody) tableBody.innerHTML = '<tr><td colspan="6" class="data-msg">The training log couldn’t load. ' +
      'The data is in <a href="/data/session-log.csv">data/session-log.csv</a>.</td></tr>';
  });
})();
