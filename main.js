(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Ano no rodapé
  document.getElementById('year').textContent = new Date().getFullYear();

  // ---------- Menu mobile ----------
  var toggle = document.getElementById('menuToggle');
  var nav = document.getElementById('nav');
  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  }
  toggle.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  nav.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  // ---------- Cabeçalho: some ao rolar para baixo, volta ao rolar para cima ----------
  var header = document.querySelector('.header');
  var lastY = window.scrollY;
  function onScroll() {
    var y = window.scrollY;
    header.classList.toggle('is-scrolled', y > 10);
    if (nav.classList.contains('is-open')) {
      header.classList.remove('is-hidden');
    } else if (y > lastY && y > header.offsetHeight) {
      header.classList.add('is-hidden');      // descendo
    } else if (y < lastY - 2 || y <= header.offsetHeight) {
      header.classList.remove('is-hidden');   // subindo ou no topo
    }
    lastY = y;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---------- Animação de entrada ----------
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); io.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('is-visible'); });
  }

  // ---------- Avaliações: uma por vez, automático + botões ----------
  var slider = document.getElementById('slider');
  var track = document.getElementById('sliderTrack');
  var slides = track.querySelectorAll('.slide');
  var nowEl = document.getElementById('slideNow');
  var bar = document.getElementById('slideBar');
  var total = slides.length;
  var current = 0;
  var DURATION = 7000;
  var timer = null;
  var paused = false;
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };

  document.getElementById('slideTotal').textContent = pad(total);
  slider.style.setProperty('--dur', DURATION + 'ms');

  function restartBar() {
    bar.classList.remove('run');
    void bar.offsetWidth; // reinicia a animação
    if (!reduceMotion) bar.classList.add('run');
  }

  function go(i) {
    current = (i + total) % total;
    track.style.transform = 'translateX(' + (-current * 100) + '%)';
    slides.forEach(function (s, idx) {
      var active = idx === current;
      s.classList.toggle('is-active', active);
      s.setAttribute('aria-hidden', String(!active));
    });
    nowEl.textContent = pad(current + 1);
    restartBar();
    schedule();
  }

  var remaining = DURATION, startedAt = 0;
  function schedule(ms) {
    clearTimeout(timer);
    if (reduceMotion) return;
    remaining = ms || DURATION;
    startedAt = Date.now();
    if (!paused) timer = setTimeout(function () { go(current + 1); }, remaining);
  }
  function pause() {
    if (paused) return;
    paused = true;
    slider.classList.add('is-paused');
    clearTimeout(timer);
    remaining -= Date.now() - startedAt;
  }
  function resume() {
    if (!paused) return;
    paused = false;
    slider.classList.remove('is-paused');
    schedule(Math.max(remaining, 800));
  }

  document.getElementById('slidePrev').addEventListener('click', function () { go(current - 1); });
  document.getElementById('slideNext').addEventListener('click', function () { go(current + 1); });
  slider.addEventListener('mouseenter', pause);
  slider.addEventListener('mouseleave', resume);
  slider.addEventListener('focusin', pause);
  slider.addEventListener('focusout', resume);
  slider.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') go(current - 1);
    if (e.key === 'ArrowRight') go(current + 1);
  });

  // Arrastar com o dedo no celular
  var touchX = null;
  track.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; pause(); }, { passive: true });
  track.addEventListener('touchend', function (e) {
    if (touchX === null) return;
    var dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    paused = false; slider.classList.remove('is-paused');
    if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1)); else schedule(Math.max(remaining, 800));
  });

  // Só roda enquanto a seção está visível
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) resume(); else pause(); });
    }, { threshold: 0.3 }).observe(slider);
    paused = true; // começa pausado até aparecer na tela
    slider.classList.add('is-paused');
  }
  go(0);

  // ---------- Status "Aberto agora" (horário de Brasília) ----------
  try {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    var get = function (t) { return (parts.find(function (p) { return p.type === t; }) || {}).value; };
    var dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    var day = dayMap[get('weekday')];
    var mins = (parseInt(get('hour'), 10) % 24) * 60 + parseInt(get('minute'), 10);
    var open = day >= 1 && day <= 6 && mins >= 450 && mins < 1080;

    var row = document.querySelector('#hoursTable tr[data-day="' + day + '"]');
    if (row) row.classList.add('today');

    var status = document.getElementById('openStatus');
    status.textContent = open ? 'Aberto agora' : 'Fechado agora';
    status.classList.add(open ? 'open' : 'closed');
  } catch (e) { /* sem suporte a Intl: ignora */ }
})();

// FAQ: mantém apenas uma pergunta aberta por vez
document.querySelectorAll('.faq .qa').forEach(function (item, _, all) {
  item.addEventListener('toggle', function () {
    if (!item.open) return;
    all.forEach(function (other) { if (other !== item) other.open = false; });
  });
});

// Menu mobile: fecha ao tocar fora dele
document.addEventListener('click', function (e) {
  var nav = document.getElementById('nav');
  var toggle = document.getElementById('menuToggle');
  if (!nav.classList.contains('is-open')) return;
  if (nav.contains(e.target) || toggle.contains(e.target)) return;
  nav.classList.remove('is-open');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-label', 'Abrir menu');
});

// Botão flutuante do WhatsApp: aparece depois do topo, some no contato/rodapé
(function () {
  var btn = document.querySelector('.whats-float');
  var hero = document.querySelector('.hero');
  var zones = [document.getElementById('local'), document.querySelector('.cta'), document.querySelector('.footer')];
  if (!btn || !hero || !('IntersectionObserver' in window)) { if (btn) btn.classList.add('is-shown'); return; }

  var heroVisible = true;
  var inZone = new Set();
  function update() { btn.classList.toggle('is-shown', !heroVisible && inZone.size === 0); }

  new IntersectionObserver(function (entries) {
    heroVisible = entries[0].isIntersecting;
    update();
  }, { rootMargin: '-35% 0px 0px 0px' }).observe(hero);

  var zoneObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) inZone.add(en.target); else inZone.delete(en.target); });
    update();
  }, { rootMargin: '0px 0px -25% 0px' });
  zones.forEach(function (z) { if (z) zoneObserver.observe(z); });
})();
