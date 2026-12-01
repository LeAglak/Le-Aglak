/* Dark mode. Loaded in <head>, so the saved theme is applied before the page shows (no white flash).
   It only sets data-theme="dark" or "light" on <html>. The colors for each theme are in style.css / auth.css.
   First visit: follows the phone / computer setting. After the user taps the button: remembers the choice. */
(function () {
  var root = document.documentElement, dark = false;
  try {
    var saved = localStorage.getItem('theme');
    dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  } catch (e) {}
  root.setAttribute('data-theme', dark ? 'dark' : 'light');

  function icon() { return dark ? '\u2600\uFE0F' : '\uD83C\uDF19'; } /* sun when dark, moon when light */

  window.toggleTheme = function () {
    dark = !dark;
    root.setAttribute('data-theme', dark ? 'dark' : 'light');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
    [].forEach.call(document.querySelectorAll('.themebtn'), function (b) { b.textContent = icon(); });
    return false;
  };

  /* the button for the top bar (app.js adds it next to the language button) */
  window.themeButtonHTML = function () {
    return '<a href="#" class="btn white themebtn" role="button" onclick="return toggleTheme()" title="Dark mode" aria-label="Dark mode">' + icon() + '</a>';
  };

  /* pages without a top bar (welcome, login, register...) get a floating button, just under the language button */
  document.addEventListener('DOMContentLoaded', function () {
    if (document.getElementById('nav')) return;
    var s = document.createElement('style');
    s.textContent = '.themefloat{position:fixed;top:54px;inset-inline-end:12px;z-index:60;width:36px;height:36px;display:flex;align-items:center;justify-content:center;background:#fff;color:#0B1F4B;border:1px solid #D9E0F0;border-radius:50%;font-size:16px;text-decoration:none;box-shadow:0 4px 14px rgba(11,31,75,.18)}' +
      '[data-theme=dark] .themefloat,[data-theme=dark] .langfloat{background:#1A2646!important;color:#E8EEFB!important;border-color:#2D3C66!important}';
    document.head.appendChild(s);
    document.body.insertAdjacentHTML('beforeend', themeButtonHTML().replace('btn white themebtn', 'themebtn themefloat'));
  });
})();
