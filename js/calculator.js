/* Bench calculator (calculator.html).
   Estimated max: Epley, weight x (1 + reps / 30), counting the reps you had left (10 - RPE).
   Next session: the guide's own rules, from 1.4 Progression and 2 Bench Press.
   Nothing is saved or sent anywhere. */
(function () {
  'use strict';

  var UNITS = {
    kg: { step: 2.5, min: 10, max: 300, bar: 20, plates: [20, 15, 10, 5, 2.5, 1.25] },
    lb: { step: 5, min: 20, max: 660, bar: 45, plates: [45, 35, 25, 10, 5, 2.5] }
  };

  /* Epley. One rep to failure is the max itself. */
  function epley(weight, reps) {
    return reps <= 1 ? weight : weight * (1 + reps / 30);
  }

  /* The set to do next. kind: 'add', 'jump', 'rep', 'repeat' or 'lower'.
     Close to the target, it follows the guide's rule: add reps, then one small step of weight.
     Far from it, small steps would take months, so the weight comes from the estimated max instead. */
  function nextSet(weight, reps, rpe, target, unit) {
    var u = UNITS[unit];
    var left = 10 - rpe;
    var toFailure = reps + left;
    var max = epley(weight, toFailure);
    /* The guide says to add 2-10%, usually 2.5 kg. */
    var up = u.step * Math.max(1, Math.ceil(weight * 0.02 / u.step));
    var bigJump = up > weight * 0.1;
    /* Above 10 reps the max is a rough guess, so plan for a little more to spare. */
    var spare = Math.max(0, toFailure - 10) / 5;

    function reach(newWeight) { return 30 * (max / newWeight - 1); }
    /* Reps at a new weight: what the estimate allows with one rep left, up to the target. */
    function at(newWeight) {
      return Math.max(1, Math.min(target, Math.floor(reach(newWeight) - 1 + 1e-9)));
    }
    /* The weight that allows the target reps with this many left, rounded down. */
    function fit(repsLeft) {
      return Math.floor(max / (1 + (target + repsLeft + spare) / 30) / u.step + 1e-9) * u.step;
    }
    function result(kind, w, r) { return { kind: kind, weight: w, reps: r }; }

    if (reps < target) {
      var short = target - toFailure;
      if (left < 1 || short >= 2) {
        if (weight - up < u.min) return result('repeat', weight, reps);
        /* The further off the target, the more comes off: one step, then two, then straight to what fits. */
        var most = short > 3 ? weight : up * (short > 2 || reach(weight - up) < 2 ? 2 : 1);
        var down = Math.max(u.min, Math.min(weight - up, Math.max(fit(1), weight - most)));
        return result('lower', down, at(down));
      }
      return result('rep', weight, Math.min(target, reps + Math.max(1, Math.floor(left) - 1)));
    }
    var fitting = fit(2);
    if (fitting >= weight + 2 * up) return result(fitting > weight * 1.1 ? 'jump' : 'add', fitting, target);
    var passed = reps >= target + 2 || (reps === target + 1 && left >= 1 && !bigJump);
    var easy = left >= 3 && !bigJump;
    if ((passed || easy) && reach(weight + up) >= 2) return result('add', weight + up, at(weight + up));
    if (left < 1) return result('repeat', weight, reps);
    return result('rep', weight, reps + 1);
  }

  /* Plates for each side of the bar, or null if the weight can't be loaded exactly. */
  function platesFor(weight, unit) {
    var u = UNITS[unit];
    var side = (weight - u.bar) / 2;
    if (side < 0) return null;
    var out = [];
    u.plates.forEach(function (p) {
      while (side >= p - 1e-9) { out.push(p); side -= p; }
    });
    return side > 1e-9 ? null : out;
  }

  if (typeof module !== 'undefined') {
    module.exports = { epley: epley, nextSet: nextSet, platesFor: platesFor };
    return;
  }

  var form = document.getElementById('calc');
  if (!form) return;
  var el = function (id) { return document.getElementById(id); };
  var weightInput = el('calc-weight');
  var repsInput = el('calc-reps');
  var targetInput = el('calc-target');
  var slider = el('calc-rpe');
  var unit = 'kg';

  function fmt(n) { return String(Math.round(n * 100) / 100); }
  function repsText(n) { return n + (n === 1 ? ' rep' : ' reps'); }

  function why(next, d) {
    var w = fmt(d.weight) + ' ' + unit;
    if (next.kind === 'jump') {
      return 'That was well past your target of ' + d.target + ', so this comes from your estimated max, with 2 or more reps to spare. ' +
        'It’s a big jump: work up to it in your warm-up sets, and go lighter if the first set feels harder than planned.';
    }
    if (next.kind === 'add') {
      return (d.reps > d.target
        ? 'You passed your target of ' + d.target + ', so it’s time to add weight.'
        : 'You hit your target with ' + fmt(10 - d.rpe) + ' reps left, so the weight is too light.') +
        (next.reps < d.target ? ' Work back up to ' + d.target + ' reps at the new weight.' : '');
    }
    if (next.kind === 'lower') {
      return 'That was too heavy for a target of ' + repsText(d.target) + '. ' + (next.reps < d.target
        ? 'Drop the weight and build back up to ' + d.target + '.'
        : 'You should be able to reach it at this weight.');
    }
    if (next.kind === 'repeat') {
      return 'That set was at or close to failure. Do it again at ' + w + ' until you finish with at least 1 rep left.';
    }
    if (d.reps > d.target) return 'You passed your target, but the next jump in weight is big for you. Get another rep first.';
    return (d.reps < d.target
      ? 'Keep the weight and add reps until you pass your target of ' + d.target + '.'
      : 'You hit your target. Keep adding reps, then add weight once you pass it.') +
      (10 - d.rpe < 2 ? ' If it feels like you’d fail, stop at ' + d.reps + ' again.' : '');
  }

  function drawBar(weight) {
    var plates = platesFor(weight, unit);
    var fig = el('calc-bar');
    var was = fig.hidden ? '' : fig.getAttribute('data-plates');
    var now = unit + ' ' + (plates || []).join(' ');
    fig.hidden = !plates;
    if (!plates || was === now) return;   /* same plates: leave the bar alone */
    fig.setAttribute('data-plates', now);
    /* plates that were already on stay put; only new ones slide on */
    var before = was.split(' ');
    var after = now.split(' ');
    var kept = 0;
    while (after[kept] !== undefined && before[kept] === after[kept]) kept++;
    kept -= 1;   /* the first item is the unit */
    var svg = '<line x1="8" y1="50" x2="312" y2="50" class="line-ink"/>';
    var x = 62;   /* inner edge of the left sleeve, drawn outwards and mirrored */
    svg += '<rect x="' + x + '" y="42" width="5" height="16" class="ink"/><rect x="' + (315 - x - 2) + '" y="42" width="5" height="16" class="ink"/>';
    /* long stacks get thinner plates so they stay on the bar */
    var thin = Math.min(1, 50 / (plates.length * 11));
    plates.forEach(function (p, n) {
      var colour = unit + '-' + String(p).replace('.', '-');   /* kg-20, kg-2-5: see style.css */
      var big = p >= (unit === 'kg' ? 10 : 25);
      var small = p < 5;
      var h = big ? 88 : small ? 34 : 50;
      var w = (small ? 7 : 10) * thin;
      x -= w + 1;
      [x, 320 - x - w].forEach(function (left, right) {
        svg += '<rect x="' + left + '" y="' + (50 - h / 2) + '" width="' + w + '" height="' + h + '" class="plate ' + colour + (n < kept ? '' : right ? ' on-right' : ' on-left') + '"/>';
      });
    });
    el('calc-bar-svg').innerHTML = svg;
    el('calc-bar-text').textContent = plates.length
      ? 'Each side of a ' + UNITS[unit].bar + ' ' + unit + ' bar: ' + plates.map(fmt).join(' + ') + ' ' + unit
      : 'Just the ' + UNITS[unit].bar + ' ' + unit + ' bar, no plates';
  }

  /* "Your weight" in the table of other reps, rounded down to a weight you can load. */
  function fillTable(max) {
    var step = UNITS[unit].step;
    document.querySelectorAll('#calc-table [data-reps]').forEach(function (cell) {
      var reps = +cell.getAttribute('data-reps');
      var w = max / (reps === 1 ? 1 : 1 + reps / 30);
      cell.textContent = max ? fmt(Math.floor(w / step + 1e-9) * step) + ' ' + unit : '–';
    });
  }

  /* A whole number of reps from 1 to 100, 0 for an empty field, NaN for anything else. */
  function readReps(input) {
    var typed = input.value.trim();
    if (!typed) return 0;
    var n = /^\d+$/.test(typed) ? +typed : NaN;
    return n >= 1 && n <= 100 ? n : NaN;
  }

  /* done: the person has left the field, so a wrong value can be pointed out. */
  function update(done) {
    var u = UNITS[unit];
    var typed = weightInput.value.trim();
    var weight = parseFloat(typed.replace(',', '.'));
    var ok = weight >= u.min && weight <= u.max;

    /* Every field starts empty. The max needs weight, reps and reps left; the next session also needs a target. */
    var d = { weight: weight, reps: readReps(repsInput), rpe: rating, target: readReps(targetInput) };
    var errors = [];
    function check(input, bad, message) {
      if (bad) errors.push(message);
      if (!bad || done) input.setAttribute('aria-invalid', String(bad));
    }
    check(weightInput, typed !== '' && !ok, 'Enter a weight from ' + u.min + ' to ' + u.max + ' ' + unit + '.');
    check(repsInput, isNaN(d.reps), 'Enter the reps you did as a whole number from 1 to 100.');
    check(targetInput, isNaN(d.target), 'Enter your target reps as a whole number from 1 to 100.');
    if (!errors.length || done) {
      el('calc-error').textContent = errors.join(' ');
      el('calc-error').hidden = !errors.length;
    }

    var hasSet = ok && d.reps > 0 && d.rpe > 0;
    el('calc-max').classList.toggle('is-empty', !hasSet);
    el('calc-next').classList.toggle('is-empty', !(hasSet && d.target));
    if (!hasSet) {
      el('calc-max').textContent = '–';
      el('calc-max-note').textContent = 'The most you could probably lift once.';
    }
    if (!hasSet || !d.target) {
      el('calc-next').textContent = '–';
      el('calc-next-note').textContent = hasSet ? 'Enter your target reps to see this.' : 'The weight and reps to do next time.';
      el('calc-bar').hidden = true;
    }
    fillTable(hasSet ? epley(weight, d.reps + 10 - d.rpe) : 0);
    if (!hasSet) return;

    var toFailure = d.reps + 10 - d.rpe;
    el('calc-max').textContent = epley(weight, toFailure).toFixed(1) + ' ' + unit;
    var note = d.reps === 1 && d.rpe === 10
      ? 'You did 1 rep with none left, so this is your max.'
      : 'The most you could probably lift once. Don’t test it without a spotter.';
    if (toFailure > 10) note += ' This one is rough, because the formula works best up to 10 reps.';
    el('calc-max-note').textContent = note;

    if (!d.target) return;
    var next = nextSet(weight, d.reps, d.rpe, d.target, unit);
    el('calc-next').textContent = fmt(next.weight) + '\u00a0' + unit + ' ×\u00a0' + repsText(next.reps).replace(' ', '\u00a0');
    el('calc-next-note').textContent = why(next, d);
    drawBar(next.weight);
  }

  /* The RPE slider starts unset: no handle and no rating until it is tapped, dragged or used with the keys.
     The handle follows the finger, the rating counts in halves, and the handle settles on it when let go. */
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var ticks = el('calc-ticks').children;
  var settling = 0;
  var rating = 0;   /* 0 until the set is rated */

  function rpeNow() { return Math.round(slider.value * 2) / 2; }
  function place(value) {
    slider.value = value;
    slider.style.setProperty('--fill', (slider.value - 6) / 4);
  }
  function rate(rpe) {
    rating = rpe;
    slider.removeAttribute('data-unset');
    var left = 10 - rpe;
    var words = left === 0 ? 'no reps left'
      : left === 0.5 ? 'maybe 1 rep left'
      : left === 1 ? '1 rep left'
      : left % 1 ? Math.floor(left) + ' or ' + Math.ceil(left) + ' reps left'
      : left + ' reps left';
    var text = 'RPE ' + rpe + ', ' + words;
    slider.setAttribute('aria-valuetext', text);
    el('calc-rated').textContent = text;
    el('calc-rated').classList.add('is-rated');
    for (var i = 0; i < ticks.length; i++) ticks[i].classList.toggle('is-on', +ticks[i].textContent === rpe);
  }
  function settle(value) {
    cancelAnimationFrame(settling);
    var from = +slider.value;
    var start = performance.now();
    var time = calm.matches ? 0 : 140;
    (function step(now) {
      var t = time ? Math.min(1, Math.max(0, now - start) / time) : 1;
      place(from + (value - from) * (1 - Math.pow(1 - t, 3)));
      if (t < 1) settling = requestAnimationFrame(step);
    })(start);
  }
  function choose(value) {
    value = Math.max(6, Math.min(10, value));
    if (slider.hasAttribute('data-unset')) slider.value = value;
    rate(value);
    settle(value);
    update(false);
  }
  slider.addEventListener('pointerdown', function () { cancelAnimationFrame(settling); });
  slider.addEventListener('input', function () { place(slider.value); rate(rpeNow()); });   /* runs before the form's own input handler */
  slider.addEventListener('pointerup', function (e) {
    /* Read the spot itself: a tap where the handle already sits sends no input event, and some phones ignore taps on the line. */
    var box = slider.getBoundingClientRect();
    var handle = 16;   /* same width as in style.css */
    var at = (e.clientX - box.left - handle / 2) / (box.width - handle);
    choose(Math.round(2 * (6 + 4 * Math.max(0, Math.min(1, at)))) / 2);
  });
  slider.addEventListener('change', function () { choose(rpeNow()); });
  slider.addEventListener('keydown', function (e) {
    var by = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, PageUp: 1, PageDown: -1, Enter: 0, ' ': 0 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    choose(rating ? rating + by : rpeNow());
  });
  el('calc-ticks').addEventListener('click', function (e) {
    if (e.target !== e.currentTarget) choose(+e.target.textContent);
  });

  /* The - and + buttons. An empty field starts at the bar, 1 rep or a target of 5. */
  form.addEventListener('click', function (e) {
    var button = e.target.closest('[data-for]');
    if (!button) return;
    var input = el(button.getAttribute('data-for'));
    var u = UNITS[unit];
    var isWeight = input === weightInput;
    var step = isWeight ? u.step : 1;
    var now = parseFloat(input.value.replace(',', '.'));
    var next = now >= 0 ? now + step * button.getAttribute('data-by') : isWeight ? u.bar : input === targetInput ? 5 : 1;
    input.value = fmt(Math.max(isWeight ? u.min : 1, Math.min(isWeight ? u.max : 100, next)));
    update(true);
  });

  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('input', function () { update(false); });
  form.addEventListener('change', function (e) {
    if (e.target.name === 'unit' && e.target.value !== unit) {
      var weight = parseFloat(weightInput.value.replace(',', '.'));
      unit = e.target.value;
      if (weight) {
        var step = UNITS[unit].step;
        weightInput.value = fmt(Math.round(weight * (unit === 'lb' ? 2.20462 : 1 / 2.20462) / step) * step);
      }
    }
    update(true);
  });
  form.hidden = false;   /* only shown when JavaScript works */
  update(false);
})();
