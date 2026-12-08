// Applies the saved theme before the first paint, so dark mode never flashes white.
(function () {
  var pref = 'system';
  try { pref = localStorage.getItem('patra-theme') || 'system'; } catch (e) {}
  var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  var meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#14181B' : '#FAF8F4');
})();
