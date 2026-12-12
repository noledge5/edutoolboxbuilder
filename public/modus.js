// Applies Hell / Dunkel before the first paint, so the Baukasten never flashes the wrong mode. Same rule as
// src/ui/modus.ts (a file of its own because the page's CSP allows no inline script).
(function () {
  var dark = false;
  try {
    var m = localStorage.getItem('baukasten-modus');
    dark = m === 'dunkel' || (m !== 'hell' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  } catch (e) {}
  document.documentElement.dataset.mode = dark ? 'dark' : 'light';
  var paper = 'gedimmt';
  try {
    var p = localStorage.getItem('baukasten-blatt-dunkel');
    if (p === 'warm' || p === 'hell') paper = p;
  } catch (e) {}
  document.documentElement.dataset.paper = paper;
})();
