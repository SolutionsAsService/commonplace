// Commonplace site: the mobile menu, the gallery lightbox and the click-to-load game frame. No dependencies.
(function () {
  var menu = document.querySelector('.nav .menu'), list = document.querySelector('.nav ul');
  if (menu && list) {
    menu.addEventListener('click', function () { var open = list.classList.toggle('open'); menu.setAttribute('aria-expanded', open ? 'true' : 'false'); });
    list.addEventListener('click', function (e) { if (e.target.tagName === 'A') { list.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); } });
  }

  // gallery lightbox
  var lb = document.querySelector('.lightbox');
  if (lb) {
    var img = lb.querySelector('img'), cap = lb.querySelector('figcaption'), close = lb.querySelector('.x'), last = null, items = [].slice.call(document.querySelectorAll('.gallery button')), at = -1;
    var show = function (i) { at = (i + items.length) % items.length; var b = items[at]; img.src = b.getAttribute('data-full'); img.alt = b.getAttribute('data-alt') || ''; cap.textContent = b.getAttribute('data-cap') || ''; };
    var open = function (b) { last = b; show(items.indexOf(b)); lb.classList.add('open'); document.body.style.overflow = 'hidden'; close.focus(); };
    var shut = function () { lb.classList.remove('open'); document.body.style.overflow = ''; if (last) last.focus(); };
    items.forEach(function (b) { b.addEventListener('click', function () { open(b); }); });
    close.addEventListener('click', shut); lb.addEventListener('click', function (e) { if (e.target === lb) shut(); });
    document.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('open')) return;
      if (e.key === 'Escape') shut(); else if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'ArrowLeft') show(at - 1);
    });
  }

  // the game: loaded only when asked for (it is a single 1 MB page and starts a simulation)
  var go = document.getElementById('load-game'), screen = document.getElementById('screen');
  if (go && screen) {
    go.addEventListener('click', function () {
      var f = document.createElement('iframe'); f.src = 'play/'; f.title = 'Commonplace, playable'; f.setAttribute('allow', 'fullscreen'); f.setAttribute('loading', 'eager');
      var poster = screen.querySelector('.poster'); screen.appendChild(f); if (poster) poster.remove(); f.addEventListener('load', function () { try { f.contentWindow.focus(); } catch (e) {} });
    });
  }
  var full = document.getElementById('full-game'); if (full) full.addEventListener('click', function (e) { var f = screen && screen.querySelector('iframe'); if (f && f.requestFullscreen) { e.preventDefault(); f.requestFullscreen(); } });
})();
