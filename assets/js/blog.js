/* blog.js · buscador y chips del índice del blog (F-042). Sólo en /blog/ y /en/blog/
   (blog_filter: true). Sin mayúsculas ni tildes; varias palabras deben estar todas;
   combina con la categoría activa. Sin JS la barra queda oculta y se ven todas. */
(function () {
  'use strict';
  var root = document.querySelector('[data-blog]');
  if (!root) return;
  var $$ = function (s) { return Array.prototype.slice.call(root.querySelectorAll(s)); };
  var bar = root.querySelector('[data-blog-bar]'), input = root.querySelector('[data-blog-q]');
  var count = root.querySelector('[data-blog-count]'), empty = root.querySelector('[data-blog-empty]');
  var chips = $$('[data-blog-cat]'), items = $$('[data-post]'), cat = '';
  function norm(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function run() {
    var words = norm(input.value).split(' ').filter(Boolean), n = 0;
    items.forEach(function (it) {
      var q = it.getAttribute('data-q'), ok = !cat || it.getAttribute('data-cat') === cat;
      for (var i = 0; ok && i < words.length; i++) ok = q.indexOf(words[i]) > -1;
      it.hidden = !ok;
      if (ok) n++;
    });
    count.textContent = count.getAttribute(n === 1 ? 'data-one' : 'data-many').replace('%n', n);
    empty.hidden = n > 0;
    root.classList.toggle('bl-f', n !== items.length);
  }
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      cat = b.getAttribute('data-blog-cat');
      chips.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      run();
    });
  });
  input.addEventListener('input', run);
  bar.hidden = false;
  if (input.value) run();
})();
