/* Floating Instagram button, sits next to the chatbot bubble on every page. */
(function () {
  var URL = 'https://www.instagram.com/leaglak.eg?dmpr=azY1emswOHdtYjhk';
  // Tweak these to line it up with the chatbot bubble:
  var SIZE = 60;        // same size as the chatbot bubble (px)
  var RIGHT = 92;       // distance from the right edge (chatbot ≈ 20px + its 60px + 12px gap)
  var BOTTOM = 20;      // distance from the bottom (same as the chatbot)

  function add() {
    if (document.getElementById('ig-fab')) return;
    var css = document.createElement('style');
    css.textContent =
      '#ig-fab{position:fixed;right:' + RIGHT + 'px;bottom:calc(' + BOTTOM + 'px + env(safe-area-inset-bottom,0px));width:' + SIZE + 'px;height:' + SIZE + 'px;border-radius:50%;' +
      'background:radial-gradient(circle at 30% 107%,#fdf497 0%,#fdf497 5%,#fd5949 45%,#d6249f 60%,#285AEB 90%);' +
      'display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.28);z-index:2147483000;' +
      'transition:transform .15s ease,box-shadow .15s ease;text-decoration:none}' +
      '#ig-fab:hover{transform:scale(1.08);box-shadow:0 6px 18px rgba(0,0,0,.35)}' +
      '#ig-fab svg{width:' + Math.round(SIZE * 0.5) + 'px;height:' + Math.round(SIZE * 0.5) + 'px}';
    document.head.appendChild(css);

    var a = document.createElement('a');
    a.id = 'ig-fab';
    a.href = URL;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = 'Instagram';
    a.setAttribute('aria-label', 'Instagram');
    a.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="3" width="18" height="18" rx="5"></rect>' +
      '<circle cx="12" cy="12" r="4"></circle>' +
      '<circle cx="17.5" cy="6.5" r="1" fill="#fff" stroke="none"></circle></svg>';
    document.body.appendChild(a);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add);
  else add();
})();
