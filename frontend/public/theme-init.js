(function () {
  try {
    var pref = localStorage.getItem('filmlab-theme-v2') || 'dark';
    var isDark =
      pref === 'dark' ||
      (pref === 'system' &&
        window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches);
    var resolved = isDark ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.setAttribute('data-theme-pref', pref);
    document.documentElement.classList.toggle('dark', isDark);
  } catch (e) {}
})();
