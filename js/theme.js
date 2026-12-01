/* Dark mode switch. The page is light by default; the reader's choice is
   remembered on their device. (A tiny script in each page's <head> applies
   a saved choice before the page draws, so it never flashes light first.) */
(function () {
  'use strict';
  var root = document.documentElement;
  var btn = document.querySelector('.theme-toggle');
  if (!btn) return;
  var meta = document.querySelector('meta[name="theme-color"]');

  function apply(dark, remember) {
    if (dark) root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
    btn.setAttribute('aria-checked', String(dark));
    if (meta) meta.setAttribute('content', dark ? '#121315' : '#f3f4f4');
    if (remember) {
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) { /* private mode */ }
    }
  }

  apply(root.getAttribute('data-theme') === 'dark', false);
  btn.hidden = false; // only shown when JavaScript works
  btn.addEventListener('click', function () {
    apply(root.getAttribute('data-theme') !== 'dark', true);
  });
})();

/* Phones: the nav is one row that scrolls sideways.
   1. Scroll it so the current section's link is in view (e.g. "Sources" on the Sources page).
   2. Show a fade on the right edge while there are more links off-screen (class "has-more"). */
(function () {
  'use strict';
  var nav = document.querySelector('.site-nav');
  var list = nav && nav.querySelector('ul');
  if (!list) return;
  var cur = nav.querySelector('[aria-current]');
  if (cur && list.scrollWidth > list.clientWidth) {
    var offset = cur.getBoundingClientRect().left - list.getBoundingClientRect().left + list.scrollLeft;
    list.scrollLeft = offset - (list.clientWidth - cur.offsetWidth) / 2;
  }
  function update() {
    nav.classList.toggle('has-more', list.scrollWidth - list.clientWidth - list.scrollLeft > 2);
  }
  list.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
})();
