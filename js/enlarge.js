/* "Enlarge" for every figure, except the animated rep (js/technique.js).
   Opens the figure full screen in a dialog, scaled to fit, with its caption underneath.
   - Opens from the Enlarge button (keyboard users) or a click/tap on the image or diagram itself.
     Links inside a figure still just follow the link.
   - Closes with the Close button, the Esc key, or a tap outside the figure. With a mouse, clicking
     the enlarged figure also closes it; on touch screens tapping it does nothing, so people can pinch to zoom.
   - Focus moves into the dialog when it opens and back to the Enlarge button when it closes.
   No libraries. If JavaScript is off, none of this appears. */
(function () {
  'use strict';
  var figs = document.querySelectorAll('main figure.fig:not(.fig--player)');
  if (!figs.length || typeof HTMLDialogElement !== 'function') return;

  var dlg = document.createElement('dialog');
  dlg.className = 'zoom';
  dlg.setAttribute('role', 'dialog');
  dlg.setAttribute('aria-modal', 'true');
  dlg.setAttribute('aria-labelledby', 'zoom-title');
  dlg.setAttribute('aria-describedby', 'zoom-cap');
  dlg.innerHTML =
    '<div class="zoom-inner">' +
      '<div class="zoom-bar">' +
        '<p class="zoom-title mono" id="zoom-title"></p>' +
        '<button type="button" class="zoom-close">Close <span aria-hidden="true">×</span></button>' +
      '</div>' +
      '<div class="zoom-stage"></div>' +
      '<p class="zoom-hint" hidden>Rotate your phone or pinch to zoom.</p>' +
      '<p class="zoom-cap" id="zoom-cap"></p>' +
    '</div>';
  document.body.appendChild(dlg);

  var inner = dlg.querySelector('.zoom-inner');
  var stage = dlg.querySelector('.zoom-stage');
  var hint = dlg.querySelector('.zoom-hint');
  var cap = dlg.querySelector('.zoom-cap');
  var title = dlg.querySelector('.zoom-title');
  var closeBtn = dlg.querySelector('.zoom-close');
  var opener = null;

  function close() { if (dlg.open) dlg.close(); }
  function isMouse(e) {
    // Click events carry pointerType in current browsers; older ones fall back to "is there a mouse?".
    if (typeof e.pointerType === 'string' && e.pointerType) return e.pointerType === 'mouse';
    return e.pointerType === undefined && window.matchMedia('(pointer: fine)').matches;
  }

  closeBtn.addEventListener('click', close);
  // Esc fires the dialog's own "cancel" then "close" events.
  dlg.addEventListener('close', function () {
    if (dlg.open) return;   // already reopened with another figure
    stage.textContent = '';
    cap.textContent = '';
    document.documentElement.classList.remove('zoom-open');
    if (opener) opener.focus();
  });
  dlg.addEventListener('click', function (e) {
    // A tap on the empty space around the figure closes it.
    if (e.target === dlg || e.target === inner || e.target === stage) { close(); return; }
    // A mouse click on the enlarged figure closes it (but not a link inside it, and never a touch tap).
    var onFigure = stage.firstElementChild && stage.firstElementChild.contains(e.target);
    if (onFigure && !e.target.closest('a') && isMouse(e)) close();
  });

  var icon = '<svg class="enlarge-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">' +
    '<circle cx="6.5" cy="6.5" r="4.75" fill="none" stroke="currentColor" stroke-width="1.75"/>' +
    '<path d="M10 10l4.25 4.25" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/></svg>';

  Array.prototype.forEach.call(figs, function (fig) {
    // What gets clicked: the image, or the diagram box. What gets enlarged: the image, or the diagram
    // that is showing right now (the MLA diagram on Sources has a phone version and a wide version).
    var clickable = fig.querySelector('img') || fig.querySelector('.diagram');
    if (!clickable) return;
    function visibleVisual() {
      var c = fig.querySelectorAll('img, svg.dg');
      for (var i = 0; i < c.length; i++) if (c[i].getClientRects().length) return c[i];
      return fig.querySelector('.diagram');
    }
    var caption = fig.querySelector('figcaption');
    var no = fig.querySelector('.fig-no');
    var label = no ? no.textContent.trim() : 'figure';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'enlarge';
    btn.innerHTML = icon + 'Enlarge<span class="visually-hidden"> ' + label + '</span>';
    fig.insertBefore(btn, caption);
    fig.classList.add('fig--zoomable');   // turns on the zoom-in cursor (css/style.css)

    function open() {
      opener = btn;
      var copy = visibleVisual().cloneNode(true);
      var isImg = copy.tagName === 'IMG';
      if (isImg) copy.removeAttribute('loading');
      stage.className = 'zoom-stage ' + (isImg
        ? (fig.classList.contains('fig--photo') ? 'is-photo' : 'is-img')
        : (copy.tagName.toLowerCase() === 'svg' ? 'is-svg' : 'is-html'));
      stage.appendChild(copy);
      hint.hidden = !isImg;   // only under real images, and only on small screens (CSS)
      title.textContent = label;
      if (caption) {
        cap.innerHTML = caption.innerHTML;
        var n = cap.querySelector('.fig-no');
        if (n) n.remove();   // already shown as the dialog's title
      }
      document.documentElement.classList.add('zoom-open');
      dlg.showModal();
      closeBtn.focus();
    }

    btn.addEventListener('click', open);
    // Clicking the image or diagram itself opens it too; links inside it keep working as links.
    // (The figure isn't made focusable: keyboard users have the Enlarge button.)
    clickable.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      open();
    });
  });
})();
