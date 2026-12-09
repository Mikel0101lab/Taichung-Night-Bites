/* Runs before the page paints, so there is no flash of the wrong theme.
   Order: the visitor's saved choice, otherwise the operating-system setting. */
(function () {
  var theme = 'light';
  try {
    var saved = localStorage.getItem('tnb-theme');
    if (saved === 'light' || saved === 'dark') theme = saved;
    else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) theme = 'dark';
  } catch (e) {
    /* storage blocked: keep the default */
  }
  var root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.style.colorScheme = theme;
})();
