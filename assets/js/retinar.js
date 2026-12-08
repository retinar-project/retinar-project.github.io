/* retinar.js · motion e interacciones del sistema 2026 (docs/architecture.md §3–§4).
   Cada módulo actúa sólo si existe su elemento; el contenido ya está en el HTML. */
(function () {
  'use strict';
  var D = document;
  var H = D.documentElement;
  var RM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STATIC = /(^|[?&])static(=|&|$)/.test(location.search.slice(1)) || location.hash === '#static';
  var R = { D: D, RM: RM, STATIC: STATIC, still: RM || STATIC };
  var scrollers = [];

  R.$ = function (sel, root) { return (root || D).querySelector(sel); };
  R.$$ = function (sel, root) { return Array.prototype.slice.call((root || D).querySelectorAll(sel)); };

  /* Formato según <html lang>: es-AR 9.360 · 98,9; en-US 9,360 · 98.9 (decisión 016). */
  var EN = D.documentElement.lang === 'en', LOC = EN ? 'en-US' : 'es-AR', CUR = EN ? 'ARS ' : '$';
  R.fmt = function (n, dec) {
    dec = dec || 0;
    return Number(n).toLocaleString(LOC, { minimumFractionDigits: dec, maximumFractionDigits: dec });
  };

  /* Un solo listener de scroll, en requestAnimationFrame. */
  R.onScroll = function (fn) { scrollers.push(fn); };
  var ticking = false;
  function runScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset, vh = window.innerHeight;
    for (var i = 0; i < scrollers.length; i++) scrollers[i](y, vh);
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(runScroll); }
  }, { passive: true });
  window.addEventListener('resize', function () { window.requestAnimationFrame(runScroll); });

  /* header · */
  function header() {
    var hd = R.$('[data-header]');
    if (!hd) return;
    R.onScroll(function (y) {
      hd.classList.toggle('s', y > 20);
      // hd-anchor (llegada con #fragmento, ver base.html) deja el header sólido
      // desde la primera pintura; se suelta cuando .s ya lo reemplaza.
      if (y > 20) H.classList.remove('hd-anchor');
    });
  }

  /* menú · móvil */
  function menu() {
    var btn = R.$('[data-menu-toggle]');
    var panel = btn && D.getElementById(btn.getAttribute('aria-controls'));
    if (!btn || !panel) return;
    var label = R.$('.hd-menu-t', btn);
    var hd = btn.closest('[data-header]');
    function set(open, focusBack) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      panel.classList.toggle('open', open);
      if (hd) hd.classList.toggle('menu-open', open);
      if (label) label.textContent = btn.getAttribute(open ? 'data-label-close' : 'data-label-open');
      if (!open && focusBack) btn.focus();
    }
    btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true', false); });
    D.addEventListener('keydown', function (e) {
      if ((e.key === 'Escape' || e.key === 'Esc') && btn.getAttribute('aria-expanded') === 'true') {
        e.preventDefault();
        set(false, true);
      }
    });
    panel.addEventListener('click', function (e) { if (e.target.closest('a')) set(false, false); });
    // Si el foco sale del header (Tab después del último enlace), el menú se
    // cierra para no tapar el elemento que recibe el foco.
    if (hd) hd.addEventListener('focusout', function (e) {
      if (btn.getAttribute('aria-expanded') === 'true' && e.relatedTarget && !hd.contains(e.relatedTarget)) set(false, false);
    });
    var mq = window.matchMedia('(min-width: 981px)');
    var onMq = function () { if (mq.matches) set(false, false); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  }

  /* count · [data-count] cuenta hasta el texto final del HTML (formato por idioma). */
  R.countText = function (el, v) {
    var dec = +el.getAttribute('data-dec') || 0;
    return (el.getAttribute('data-pre') || '') + R.fmt(v, dec) + (el.getAttribute('data-suf') || '');
  };
  R.count = function (el) {
    var to = parseFloat(el.getAttribute('data-count'));
    if (isNaN(to) || el.getAttribute('data-counted')) return;
    el.setAttribute('data-counted', '1');
    if (R.still) { el.textContent = R.countText(el, to); return; }
    var t0 = performance.now(), d = 1600;
    var f = function (t) {
      // El primer timestamp de rAF puede ser anterior a t0: p nunca es negativo.
      var p = Math.min(1, Math.max(0, (t - t0) / d)), e = 1 - Math.pow(1 - p, 4);
      el.textContent = R.countText(el, p < 1 ? to * e : to);
      if (p < 1) window.requestAnimationFrame(f);
    };
    el.textContent = R.countText(el, 0);
    window.requestAnimationFrame(f);
  };

  /* reveal · [data-r] entra al verse; [data-ring]/[data-on-view] reciben .in. */
  R.onView = [];
  function reveal() {
    var els = R.$$('[data-r],[data-count],[data-ring],[data-on-view]');
    if (!els.length) return;
    var show = function (el) {
      if (el.hasAttribute('data-r')) {
        if (!R.still) {
          var sib = Array.prototype.filter.call(el.parentElement.children, function (x) { return x.hasAttribute('data-r'); });
          el.style.transitionDelay = Math.min(sib.indexOf(el), 4) * 90 + 'ms';
        }
        el.classList.add('in');
      }
      if (el.hasAttribute('data-count')) R.count(el);
      if (el.hasAttribute('data-ring') || el.hasAttribute('data-on-view')) el.classList.add('in');
      for (var i = 0; i < R.onView.length; i++) R.onView[i](el);
    };
    if (STATIC || !('IntersectionObserver' in window)) { els.forEach(show); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        show(e.target);
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* marker ·
     .mark[data-mark] se llena de acid a los 200 ms (inmediato si still). */
  function marker() {
    var marks = R.$$('.mark[data-mark]');
    if (!marks.length) return;
    window.setTimeout(function () {
      marks.forEach(function (m) { m.classList.add('on'); });
    }, R.still ? 0 : 200);
  }

  /* hero · al bajar, el texto sube y se desvanece y la retina crece. */
  function hero() {
    var band = R.$('[data-hero]');
    if (!band || R.still) return;
    var text = R.$('[data-hero-text]', band), eye = R.$('[data-hero-eye]', band);
    R.onScroll(function (y, vh) {
      var top = band.getBoundingClientRect().top + y;
      var p = Math.min(1, Math.max(0, (y - top) / vh));
      if (text) {
        text.style.transform = p ? 'translateY(' + (p * -60) + 'px)' : '';
        text.style.opacity = p ? String(1 - p * 0.9) : '';
      }
      if (eye) eye.style.transform = p ? 'translateY(' + (p * 40) + 'px) scale(' + (1 + p * 0.18) + ')' : '';
    });
  }

  /* magnetic ·
     .mag sigue al puntero sólo con mouse (pointer: fine) y sin reduced motion. */
  function magnetic() {
    if (R.still || !window.matchMedia('(pointer: fine)').matches) return;
    R.$$('.mag').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        var r = b.getBoundingClientRect();
        b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.18) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.3) + 'px)';
      });
      b.addEventListener('pointerleave', function () { b.style.transform = ''; });
    });
  }

  /* scrub · las palabras de [data-scrub] h2 se encienden con el avance. */
  function scrub() {
    R.$$('[data-scrub]').forEach(function (box) {
      var words = R.$$('h2 > span', box);
      if (R.still) { words.forEach(function (w) { w.classList.add('on'); }); return; }
      R.onScroll(function (y, vh) {
        var r = box.getBoundingClientRect(), tot = r.height - vh;
        var q = tot > 0 ? Math.min(1, Math.max(0, -r.top / tot)) : 1;
        var n = Math.round(q * 1.25 * words.length);
        words.forEach(function (w, i) { w.classList.toggle('on', i < n); });
      });
    });
  }

  /* marquee ·
     Logos lazy (invariante 10) pasan a eager cuando la banda se acerca: dentro
     de la máscara aparecerían en blanco. */
  function marquee() {
    var bands = R.$$('[data-marquee]');
    if (!bands.length) return;
    var eager = function (band) { R.$$('img', band).forEach(function (img) { img.loading = 'eager'; }); };
    if (!('IntersectionObserver' in window)) { bands.forEach(eager); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); eager(e.target); } });
    }, { rootMargin: '800px 0px' });
    bands.forEach(function (b) { io.observe(b); });
  }

  /* story ·
     El paso en el centro de la ventana se activa; la pantalla fija muestra su
     imagen; el riel crece hasta (i + 1) / n. */
  function story() {
    R.$$('[data-story]').forEach(function (box) {
      var steps = R.$$('.step', box), shots = R.$$('.shot', box);
      var rail = R.$('[data-story-rail]', box);
      if (!steps.length) return;
      var set = function (i) {
        steps.forEach(function (s, k) { s.classList.toggle('on', k === i); });
        shots.forEach(function (s, k) { s.classList.toggle('on', k === i); });
        if (rail) rail.style.height = ((i + 1) / steps.length * 100) + '%';
      };
      set(0);
      if (!('IntersectionObserver' in window)) return;
      var so = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) set(+e.target.getAttribute('data-i')); });
      }, { rootMargin: '-45% 0px -45% 0px' });
      steps.forEach(function (s) { so.observe(s); });
    });
  }

  /* parallax ·
     [data-parallax] (img dentro de .ph-frame): se desplaza entre -16% y 0
     según la posición del marco en la ventana. */
  function parallax() {
    var imgs = R.$$('img[data-parallax]');
    if (!imgs.length || R.still) return;
    R.onScroll(function (y, vh) {
      imgs.forEach(function (img) {
        var b = img.parentElement.getBoundingClientRect();
        if (b.bottom < -vh || b.top > 2 * vh) return;
        var k = Math.min(1, Math.max(-1, (b.top + b.height / 2 - vh / 2) / vh));
        img.style.transform = 'translateY(' + (-8 + k * -8) + '%)';
      });
    });
  }

  /* rail · flechas y ← → mueven una tarjeta; con movimiento, pista fija (decisión 011). */
  function rail() {
    R.$$('[data-rail]').forEach(function (box) {
      var track = R.$('[data-rail-track]', box);
      var prev = R.$('[data-rail-prev]', box), next = R.$('[data-rail-next]', box);
      if (!track) return;
      var step = function () {
        var card = track.firstElementChild;
        if (!card) return 0;
        var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
        return card.getBoundingClientRect().width + gap;
      };
      // Modo fijo: [data-rail-pin] mide lo fijo más el recorrido; lo fijo se pega
      // a TOP. Si no entra, las fotos se achican (--fig-h, mín. 90 px); si ni así,
      // carrusel común. Se recalcula con otro ancho, ±150 px de alto o si deja de entrar.
      var pinEl = R.$('[data-rail-pin]', box), stick = R.$('[data-rail-stick]', box);
      var TOP = 84, pin = null, pinVh = -1, pinW = -1;
      var unpin = function () {
        box.classList.remove('is-pinned', 'fig-fit');
        box.style.removeProperty('--fig-h');
        pinEl.style.height = '';
        track.scrollLeft = 0;
        return null;
      };
      var measure = function (vh) {
        unpin();
        box.classList.add('is-pinned');
        var over = stick.offsetHeight - (vh - TOP - 12);
        if (over > 0) {
          var fig = R.$('.seg figure', track), fh = fig ? fig.offsetHeight - over : 0;
          if (fh < 90) return unpin();
          box.style.setProperty('--fig-h', fh + 'px');
          box.classList.add('fig-fit');
        }
        var travel = track.scrollWidth - track.clientWidth;
        if (travel <= 0) return unpin();
        pinEl.style.height = (stick.offsetHeight + travel) + 'px';
        return { travel: travel };
      };
      var pageY = function (left) { return pinEl.getBoundingClientRect().top + window.scrollY - TOP + left; };
      if (pinEl && stick && !R.still) {
        R.onScroll(function (y, vh) {
          var w = window.innerWidth;
          // También si lo fijo dejó de entrar (ventana de escritorio más baja).
          var tooTall = pin && stick.offsetHeight > vh - TOP - 12;
          if (pinVh < 0 || w !== pinW || Math.abs(vh - pinVh) > 150 || tooTall) { pinVh = vh; pinW = w; pin = measure(vh); }
          if (!pin) return;
          var p = Math.min(1, Math.max(0, (TOP - pinEl.getBoundingClientRect().top) / pin.travel));
          track.scrollLeft = p * pin.travel;
        });
        // Con las fuentes ya cargadas, los altos son los definitivos.
        window.addEventListener('load', function () { pinVh = -1; });
        // Tab hacia una tarjeta oculta: el navegador mueve la pista; la página la sigue.
        track.addEventListener('focusin', function () {
          window.requestAnimationFrame(function () { if (pin) window.scrollTo({ top: pageY(track.scrollLeft), behavior: 'auto' }); });
        });
      }
      var go = function (dir) {
        if (pin) {
          var left = Math.max(0, Math.min(pin.travel, track.scrollLeft + dir * step()));
          window.scrollTo({ top: pageY(left), behavior: RM ? 'auto' : 'smooth' });
          return;
        }
        track.scrollBy({ left: dir * step(), behavior: RM ? 'auto' : 'smooth' });
      };
      // La tarjeta que toca según el avance de la pista se levanta (.lift, decisión 013).
      var cards = Array.prototype.slice.call(track.children);
      var lift = function () {
        var t = track.scrollWidth - track.clientWidth, r = box.getBoundingClientRect();
        var on = R.still || t <= 0 || r.bottom < 0 || r.top > window.innerHeight ? -1 : Math.round(track.scrollLeft / t * (cards.length - 1));
        cards.forEach(function (c, k) { c.classList.toggle('lift', k === on); });
      };
      R.onScroll(lift);
      var sync = function () {
        lift();
        var max = track.scrollWidth - track.clientWidth - 2;
        var atStart = track.scrollLeft <= 2, atEnd = track.scrollLeft >= max;
        // Si el botón con foco se deshabilita, el foco pasa al otro.
        if (prev && next) {
          if (atStart && D.activeElement === prev && !atEnd) next.focus({ preventScroll: true });
          if (atEnd && D.activeElement === next && !atStart) prev.focus({ preventScroll: true });
        }
        if (prev) prev.disabled = atStart;
        if (next) next.disabled = atEnd;
      };
      if (prev) prev.addEventListener('click', function () { go(-1); });
      if (next) next.addEventListener('click', function () { go(1); });
      track.addEventListener('keydown', function (e) {
        if (e.target !== track) return;
        if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      });
      track.addEventListener('scroll', function () { window.requestAnimationFrame(sync); }, { passive: true });
      window.addEventListener('resize', sync);
      sync();
    });
  }

  /* trigger · [data-at] recibe .on al pasar esa fracción de la ventana (decisión 013). */
  function trigger() {
    var els = R.$$('[data-at]');
    R.onScroll(function (y, vh) {
      els.forEach(function (el) {
        var t = el.getBoundingClientRect().top / vh, at = +el.getAttribute('data-at');
        if (R.still || t < at) el.classList.add('on');
        else if (t > at + 0.05 && !el.hasAttribute('data-once')) el.classList.remove('on');
      });
    });
  }

  /* curtain · cierre fijo bajo el header; el footer sube por encima (decisión 015). */
  function curtain() {
    var rets = R.$('.end [data-rets]'), ft = R.$('.ft-b');
    if (!rets || !ft || STATIC) return;
    var end = rets.closest('.end');
    var fit = function () {
      H.style.setProperty('--ft-h', ft.offsetHeight + 'px');
      end.style.setProperty('--lh', R.$('.lead', end).offsetHeight + 'px');
      H.classList.toggle('curtain', end.offsetHeight <= window.innerHeight - 72);
    };
    if (window.ResizeObserver) new ResizeObserver(fit).observe(ft);
    window.addEventListener('resize', fit);
    fit();
    // Lo que tapa el footer (--cov) y su avance (--p): el CSS abre las retinas.
    R.onScroll(function (y, vh) {
      var c = H.classList.contains('curtain') ? Math.max(0, vh - ft.getBoundingClientRect().top) : 0;
      end.style.setProperty('--cov', c + 'px');
      end.style.setProperty('--p', Math.min(1, c / Math.min(ft.offsetHeight, vh * 0.6)).toFixed(3));
      end.classList.toggle('out', c > 0);
    });
  }

  /* calculator · [data-calc-def]: salida = factores / divisores; réplica en
     tests/test_calculator_model.py. */
  R.calcFormat = function (v, x) {
    var f = x.format, M = EN ? 'M' : ' M', dec1 = function (n) { return n.toLocaleString(LOC, { maximumFractionDigits: 1 }); };
    if (x.round) v = Math.round(v / x.round) * x.round;
    if (f === 'pct') return Math.round(v) + '%';
    if (f === 'pct_from') return x.from + '% \u2192 ' + Math.round(v) + '%';
    if (f === 'times') return '\u00d7' + dec1(Math.round(v * 10) / 10);
    if (f === 'money') return CUR + R.fmt(Math.round(v));
    if (f === 'hours') return R.fmt(Math.round(v)) + ' h';
    if (f === 'money_m0') return CUR + R.fmt(Math.round(v / 1e6)) + M;
    if (f === 'money_m') {
      var m = v / 1e6;
      if (Math.round(m) >= 1000) return CUR + dec1(Math.round(v / 1e8) / 10) + (EN ? 'B' : ' MM');
      var r1 = Math.round(m * 10) / 10;
      return CUR + (r1 < 100 ? dec1(r1) : R.fmt(Math.round(m))) + M;
    }
    return R.fmt(Math.round(v));
  };
  R.calcValues = function (def, inputs) {
    var vals = {};
    def.controls.forEach(function (k) { vals[k.id] = inputs[k.id]; });
    def.outputs.forEach(function (o) {
      var v = 1;
      o.factors.forEach(function (f) { v *= typeof f === 'number' ? f : vals[f]; });
      (o.divisors || []).forEach(function (d) { v /= d; });
      vals[o.id] = v + (o.plus || 0);
    });
    return vals;
  };
  function calculator() {
    R.$$('[data-calc]').forEach(function (box) {
      var defEl = R.$('[data-calc-def]', box);
      if (!defEl) return;
      var def = JSON.parse(defEl.textContent);
      var fmtOf = {};
      def.controls.concat(def.outputs).forEach(function (x) { fmtOf[x.id] = x; });
      var ins = R.$$('[data-calc-in]', box);
      var big = R.$('[data-calc-big]', box), bigId = big && big.getAttribute('data-calc-big');
      var live = R.$('[data-calc-live]', box);
      var shown = null, target = 0, raf = 0, liveT = 0;
      var tween = function () {
        shown += (target - shown) * 0.14;
        if (Math.abs(target - shown) < Math.max(1, Math.abs(target) * 0.0005)) shown = target;
        big.textContent = R.calcFormat(shown, fmtOf[bigId]);
        if (shown !== target) raf = window.requestAnimationFrame(tween);
      };
      var labelOf = {};
      def.outputs.forEach(function (o) { labelOf[o.id] = o.label; });
      var calc = function (announce) {
        var inputs = {};
        ins.forEach(function (r) {
          var v = +r.value;
          inputs[r.getAttribute('data-calc-in')] = v;
          r.style.setProperty('--p', ((v - r.min) / (r.max - r.min) * 100) + '%');
        });
        var vals = R.calcValues(def, inputs);
        ins.forEach(function (r) { r.setAttribute('aria-valuetext', R.calcFormat(vals[r.getAttribute('data-calc-in')], fmtOf[r.getAttribute('data-calc-in')])); });
        R.$$('[data-calc-o]', box).forEach(function (el) {
          var id = el.getAttribute('data-calc-o');
          el.textContent = R.calcFormat(vals[id], fmtOf[id]);
        });
        if (big) {
          target = vals[bigId];
          if (shown === null || R.still) { shown = target; big.textContent = R.calcFormat(target, fmtOf[bigId]); }
          else { window.cancelAnimationFrame(raf); tween(); }
        }
        if (announce && live) {
          window.clearTimeout(liveT);
          liveT = window.setTimeout(function () {
            live.textContent = (big ? [bigId] : []).concat(def.minis).map(function (m) { return R.calcFormat(vals[m], fmtOf[m]) + ' ' + labelOf[m]; }).join('; ');
          }, 700);
        }
      };
      ins.forEach(function (r) { r.addEventListener('input', function () { calc(true); }); });
      calc(false);
      // Matriz: ya viene pintada en el HTML; con movimiento se repinta celda por celda al verse.
      var dots = R.$('[data-calc-dots]', box);
      if (dots && !R.still) {
        dots.setAttribute('data-on-view', '');
        R.onView.push(function (el) {
          if (el !== dots) return;
          var cells = Array.prototype.slice.call(dots.children);
          var free = +dots.getAttribute('data-free'), prio = +dots.getAttribute('data-prio');
          cells.forEach(function (c) { c.className = ''; });
          cells.forEach(function (c, k) {
            window.setTimeout(function () { c.className = k < free ? 'f' : (k < prio ? 'w' : ''); }, k * 7);
          });
        });
      }
    });
  }

  /* forms · form[data-validate]: errores debajo de cada campo; corta el submit. */
  R.clearErrors = function (form) {
    R.$$('[aria-invalid]', form).forEach(function (f) { f.removeAttribute('aria-invalid'); });
    R.$$('.f-err', form).forEach(function (p) { p.textContent = ''; p.hidden = true; });
  };
  function forms() {
    R.$$('form[data-validate]').forEach(function (form) {
      form.setAttribute('novalidate', '');
      var fields = R.$$('input[required], select[required], textarea[required]', form);
      var check = function (f) {
        var err = f.getAttribute('aria-describedby') && D.getElementById(f.getAttribute('aria-describedby').split(' ')[0]);
        var ok = f.value.trim() !== '' && f.checkValidity();
        if (err) { err.textContent = ok ? '' : f.getAttribute('data-error'); err.hidden = ok; }
        if (ok) f.removeAttribute('aria-invalid'); else f.setAttribute('aria-invalid', 'true');
        return ok;
      };
      fields.forEach(function (f) {
        var ev = f.tagName === 'SELECT' ? 'change' : 'input';
        f.addEventListener(ev, function () { if (f.getAttribute('aria-invalid')) check(f); });
      });
      form.addEventListener('submit', function (e) {
        var bad = fields.filter(function (f) { return !check(f); });
        if (bad.length) {
          e.preventDefault();
          e.stopPropagation();
          bad[0].focus();
        }
      });
    });
  }

  /* mailwall · estados idle / open / sent (decisión 008). */
  function mailwall() {
    var box = R.$('[data-mailwall]');
    if (!box) return;
    var form = R.$('form', box), title = R.$('[data-mw-title]', box);
    var msg = R.$('[data-mw-message]', box), select = R.$('[data-mw-select]', box);
    var sentTitle = R.$('[data-mw-sent-title]', box), opener = null;
    var docs = {};
    R.$$('a.doc[data-doc]', box).forEach(function (a) { docs[a.getAttribute('data-doc')] = a; });
    var panes = R.$$('[data-mw-state]', box);
    var setState = function (s) {
      box.setAttribute('data-state', s);
      panes.forEach(function (p) { p.hidden = p.getAttribute('data-mw-state') !== s; });
      if (s === 'idle') R.clearErrors(form);
    };
    setState('idle');
    var open = function (id, trigger) {
      var a = docs[id];
      if (!a) return false;
      var t = a.getAttribute('data-doc-title');
      opener = trigger || a;
      title.textContent = t;
      msg.value = msg.getAttribute('data-mw-message') + t;
      if (select) select.value = t;
      setState('open');
      var email = R.$('input[type="email"]', form);
      if (email) email.focus({ preventScroll: true });
      form.parentNode.scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' });
      return true;
    };
    Object.keys(docs).forEach(function (id) {
      docs[id].addEventListener('click', function (e) { e.preventDefault(); open(id, docs[id]); });
    });
    R.$$('[data-mailwall-doc]').forEach(function (el) {
      if (box.contains(el)) return;
      el.addEventListener('click', function (e) {
        if (open(el.getAttribute('data-mailwall-doc'), el)) e.preventDefault();
      });
    });
    if (select) select.addEventListener('change', function () {
      if (select.value) { title.textContent = select.value; msg.value = msg.getAttribute('data-mw-message') + select.value; }
    });
    R.$('[data-mw-cancel]', box).addEventListener('click', function () {
      setState('idle');
      if (opener) opener.focus();
    });
    R.$('[data-mw-reset]', box).addEventListener('click', function () {
      form.reset();
      setState('idle');
      var back = opener && box.contains(opener) ? opener : box.querySelector('a.doc');
      if (back) back.focus();
    });
    form.addEventListener('retinar:lead-sent', function () {
      form.reset();
      setState('sent');
      if (sentTitle) sentTitle.focus();
    });
  }

  /* contact ·
     Formulario de contacto: estado enviado en la página (decisión 008). */
  function contact() {
    R.$$('[data-contact]').forEach(function (box) {
      var form = R.$('[data-contact-form]', box), sent = R.$('[data-contact-sent]', box);
      if (!form || !sent) return;
      form.addEventListener('retinar:lead-sent', function () {
        form.reset();
        form.hidden = true;
        sent.hidden = false;
        var t = R.$('[data-contact-sent-title]', sent);
        if (t) t.focus();
      });
    });
  }

  // calculator va antes de reveal: registra su hook de R.onView y marca la matriz.
  R.modules = [header, menu, calculator, reveal, marker, hero, magnetic, scrub, trigger, curtain, marquee, story, parallax, rail, forms, mailwall, contact];
  window.Retinar = R;

  function start() {
    if (STATIC) {
      H.classList.add('static');
      // Útil para capturas: todas las imágenes cargan sin hacer scroll.
      R.$$('img[loading="lazy"]').forEach(function (img) { img.loading = 'eager'; });
    }
    window.addEventListener('load', function () { if (!RM) H.classList.add('smooth'); });
    for (var i = 0; i < R.modules.length; i++) {
      try { R.modules[i](); } catch (err) { if (window.console) console.warn('retinar.js', err); }
    }
    runScroll();
  }
  if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', start); else start();
})();
