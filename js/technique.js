/* The animated rep in the Technique section of /bench-press.
   A small stick model in centimetres: x runs from the shoulders towards the feet, y out to the side, z up.
   One pose is worked out in 3D, then drawn twice (from the side and from above), so both views always agree.
   It only moves when someone presses Play. Without JavaScript the drawing stays still, with the bar on the chest. */
(function () {
  'use strict';
  var fig = document.querySelector('.fig--player');
  if (!fig) return;
  var svg = fig.querySelector('svg');
  var step = fig.querySelector('.player-step');
  var btn = fig.querySelector('.player-btn');
  var $ = function (n) { return svg.querySelector('[data-p="' + n + '"]'); };

  var UPPER = 30, FORE = 26, HALF = 20, HAND = 30;   // arm lengths, half shoulder width, half grip width (1.5 x shoulders)
  var K = 1.7;                                       // drawing units per centimetre
  var RACK = [-14, 50], TOP = [0, 55], CHEST = [18, 13.2];
  var POLE = [5.6, 14.8, -19.1];                     // which way the elbow bends: out, down and slightly to the feet

  function elbow(bar) {                              // two-bone reach from the shoulder to the hand
    var v = [bar[0], HAND - HALF, bar[1]];
    var d = Math.hypot(v[0], v[1], v[2]);
    var n = v.map(function (c) { return c / d; });
    var a = (UPPER * UPPER + d * d - FORE * FORE) / (2 * d);
    var r = Math.sqrt(Math.max(0, UPPER * UPPER - a * a));
    var dot = POLE[0] * n[0] + POLE[1] * n[1] + POLE[2] * n[2];
    var p = POLE.map(function (c, i) { return c - dot * n[i]; });
    var l = Math.hypot(p[0], p[1], p[2]);
    return n.map(function (c, i) { return c * a + p[i] / l * r + (i === 1 ? HALF : 0); });
  }
  function sx(x) { return 212 - x * K; }
  function sy(z) { return 170 - z * K; }
  function ay(x) { return 85 + x * K; }
  function pts(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }

  function draw(bar) {
    var e = elbow(bar);
    var bx = sx(bar[0]), bz = sy(bar[1]);
    $('s-upper').setAttribute('points', pts([[sx(0), sy(0)], [sx(e[0]), sy(e[2])]]));
    $('s-fore').setAttribute('points', pts([[sx(e[0]), sy(e[2])], [bx, bz]]));
    ['s-bar', 's-plate'].forEach(function (n) {
      $(n).setAttribute('cx', bx.toFixed(1)); $(n).setAttribute('cy', bz.toFixed(1));
    });
    [['l', -1], ['r', 1]].forEach(function (s) {
      var X = function (y) { return 160 + s[1] * y * K; };
      $('a-upper-' + s[0]).setAttribute('points', pts([[X(HALF), ay(0)], [X(e[1]), ay(e[0])]]));
      $('a-fore-' + s[0]).setAttribute('points', pts([[X(e[1]), ay(e[0])], [X(HAND), ay(bar[0])]]));
    });
    $('a-bar').setAttribute('transform', 'translate(0 ' + ay(bar[0]).toFixed(1) + ')');
  }

  function lower(t) { return [CHEST[0] * Math.pow(t, 0.85), TOP[1] + (CHEST[1] - TOP[1]) * t]; }
  function press(t) { return [CHEST[0] * Math.pow(1 - t, 1.7), CHEST[1] + (TOP[1] - CHEST[1]) * t]; }
  function between(a, b) { return function (t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }; }
  function hold(p) { return function () { return p; }; }
  function path(f) {
    var l = [];
    for (var i = 0; i <= 20; i++) { var p = f(i / 20); l.push([sx(p[0]), sy(p[1])]); }
    return pts(l);
  }

  // [milliseconds, movement, words shown while it happens]
  var steps = [
    [2200, hold(RACK), 'Set up: feet flat, hips down, shoulder blades back.'],
    [1200, between(RACK, TOP), 'Unrack: bring the bar over your shoulders.'],
    [900, hold(TOP), 'Breathe in and brace.'],
    [3000, lower, 'Lower slowly to the middle of your chest.'],
    [1000, hold(CHEST), 'Pause. Don\'t bounce.'],
    [1800, press, 'Press up and back.'],
    [900, hold(TOP), 'Finish with the bar over your shoulders.'],
    [1200, between(TOP, RACK), 'Rack the bar.'],
    [900, hold(RACK), 'Rack the bar.']
  ];
  var total = steps.reduce(function (s, x) { return s + x[0]; }, 0);
  var idle = step.textContent;
  var at = 0, last = 0, raf = 0;

  function show(ms) {
    for (var i = 0; i < steps.length - 1 && ms >= steps[i][0]; i++) ms -= steps[i][0];
    var t = Math.min(1, ms / steps[i][0]);
    draw(steps[i][1](t * t * (3 - 2 * t)));
    if (step.textContent !== steps[i][2]) step.textContent = steps[i][2];
  }
  function label(playing) {
    btn.querySelector('.player-word').textContent = playing ? 'Pause' : at ? 'Continue' : 'Play one rep';
    btn.classList.toggle('is-playing', playing);
  }
  function stop() { cancelAnimationFrame(raf); raf = 0; label(false); }
  function frame(now) {
    at += Math.min(100, now - last); last = now;
    if (at >= total) { at = 0; stop(); draw(CHEST); step.textContent = idle; return; }
    show(at);
    raf = requestAnimationFrame(frame);
  }
  function toggle() {
    if (raf) { stop(); return; }
    last = performance.now();
    raf = requestAnimationFrame(frame);
    label(true);
  }

  // Phones: one view above the other. Wider screens: side by side.
  var wide = window.matchMedia('(min-width: 600px)');
  function layout() {
    svg.setAttribute('viewBox', wide.matches ? '0 0 620 272' : '0 0 320 486');
    $('above').setAttribute('transform', wide.matches ? 'translate(304 8)' : 'translate(0 278)');
  }
  wide.addEventListener('change', layout);
  layout();

  $('s-down').setAttribute('points', path(lower));
  $('s-up').setAttribute('points', path(press));
  draw(CHEST);
  btn.hidden = false;
  btn.addEventListener('click', toggle);
  svg.addEventListener('click', toggle);
})();
