(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- scroll reveals ---------- */

  var items = document.querySelectorAll('[data-reveal]');

  document.querySelectorAll('[data-stagger]').forEach(function (group) {
    Array.prototype.forEach.call(
      group.querySelectorAll('[data-reveal]'),
      function (el, i) {
        if (!el.style.getPropertyValue('--d')) {
          el.style.setProperty("--d", (Math.min(i, 3) * 80) + "ms");
        }
      }
    );
  });

  if (!('IntersectionObserver' in window) || reduce) {
    Array.prototype.forEach.call(items, function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.04 });

    Array.prototype.forEach.call(items, function (el) { io.observe(el); });
  }

  /* ---------- tilt on category tiles ---------- */

  if (!reduce) {
    document.querySelectorAll('[data-tilt]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        var r = el.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
        el.style.transform =
          'translateY(-4px) rotateX(' + ((0.5 - py) * 5).toFixed(2) + 'deg) rotateY(' +
          ((px - 0.5) * 6).toFixed(2) + 'deg)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* ---------- horizontal rail: drag to scroll ---------- */

  document.querySelectorAll('[data-rail]').forEach(function (rail) {
    var down = false, startX = 0, startScroll = 0, moved = 0;

    rail.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      down = true;
      moved = 0;
      startX = e.clientX;
      startScroll = rail.scrollLeft;
      rail.classList.add('is-dragging');
    });

    rail.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      moved = Math.abs(dx);
      rail.scrollLeft = startScroll - dx;
    });

    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (type) {
      rail.addEventListener(type, function () {
        down = false;
        rail.classList.remove('is-dragging');
      });
    });

    rail.addEventListener('click', function (e) {
      if (moved > 6) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  });

  /* ---------- recent work viewer (phones) ---------- */

  var phone = window.matchMedia('(max-width: 860px)');
  var railEl = document.querySelector('.rail');
  var shotEl = document.getElementById('shotbox');

  if (railEl && shotEl) {
    var cards = Array.prototype.slice.call(railEl.querySelectorAll('.rail-card'));
    var slides = [];

    cards.forEach(function (card) {
      var img = card.querySelector('img');
      var src = img ? img.getAttribute('src') : '';
      if (!src) return;
      slides.push({ src: src, alt: img.alt || 'Selected design work by Shazmi Naushad', href: card.getAttribute('href') || '', card: card });
    });

    if (slides.length) {
      var shotImg = document.getElementById('shotboxImg');
      var shotCard = document.getElementById('shotboxCard');
      var shotStage = document.getElementById('shotboxStage');
      var shotClose = document.getElementById('shotboxClose');
      var shotCount = document.getElementById('shotboxCount');
      var shotDots = document.getElementById('shotboxDots');
      var index = 0;
      var opened = false;
      var lastFocus = null;

      var dots = slides.map(function (_, n) {
        var dot = document.createElement('span');
        dot.className = 'shotbox-dot' + (n === 0 ? ' on' : '');
        return dot;
      });
      shotDots.replaceChildren.apply(shotDots, dots);

      slides.forEach(function (slide) {
        var ahead = new Image();
        ahead.src = slide.src;
      });

      var render = function (next, dir) {
        index = (next + slides.length) % slides.length;
        var slide = slides[index];
        shotImg.setAttribute('src', slide.src);
        shotImg.setAttribute('alt', slide.alt);
        shotCount.textContent = index + 1 + ' / ' + slides.length;
        dots.forEach(function (dot, n) { dot.classList.toggle('on', n === index); });
        shotCard.style.transform = '';
        shotCard.style.opacity = '';
        shotCard.classList.remove('is-in', 'is-next', 'is-prev');
        if (dir && !reduce) {
          void shotCard.offsetWidth;
          shotCard.classList.add('is-' + dir);
        }
      };

      var openViewer = function (n) {
        if (opened) return;
        opened = true;
        lastFocus = document.activeElement;
        shotEl.hidden = false;
        shotEl.setAttribute('aria-hidden', 'false');
        document.body.classList.add('shotbox-open');
        render(n || 0, 'in');
        window.requestAnimationFrame(function () { shotEl.classList.add('is-open'); });
        shotClose.focus({ preventScroll: true });
      };

      var closeViewer = function () {
        if (!opened) return;
        opened = false;
        shotEl.classList.remove('is-open');
        shotEl.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('shotbox-open');
        window.setTimeout(function () {
          if (!opened) shotEl.hidden = true;
        }, 340);
        if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
      };

      shotClose.addEventListener('click', closeViewer);

      shotEl.addEventListener('click', function (e) {
        if (e.target === shotEl || e.target.classList.contains('shotbox-halo')) closeViewer();
      });

      document.addEventListener('keydown', function (e) {
        if (!opened) return;
        if (e.key === 'Escape') closeViewer();
        else if (e.key === 'ArrowRight') render(index + 1, 'next');
        else if (e.key === 'ArrowLeft') render(index - 1, 'prev');
      });

      /* swipe / drag between panels */

      var startX = 0;
      var startY = 0;
      var dx = 0;
      var dragging = false;
      var swiped = false;

      shotStage.addEventListener('pointerdown', function (e) {
        if (!opened) return;
        dragging = true;
        swiped = false;
        dx = 0;
        startX = e.clientX;
        startY = e.clientY;
        shotCard.style.transition = 'none';
      });

      window.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        dx = e.clientX - startX;
        if (Math.abs(dx) > 10) swiped = true;
        if (Math.abs(e.clientY - startY) > 70 && Math.abs(dx) < 24) return;
        shotCard.style.transform = 'translateX(' + (dx * 0.55).toFixed(1) + 'px)';
        shotCard.style.opacity = String(Math.max(0.4, 1 - Math.abs(dx) / 480));
      });

      var endDrag = function () {
        if (!dragging) return;
        dragging = false;
        shotCard.style.transition = '';
        if (Math.abs(dx) > 55) render(index + (dx < 0 ? 1 : -1), dx < 0 ? 'next' : 'prev');
        else {
          shotCard.style.transform = '';
          shotCard.style.opacity = '';
        }
      };

      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);

      /* tapping the picture opens that category, like the rail card would */

      shotImg.addEventListener('click', function () {
        if (swiped) { swiped = false; return; }
        var href = slides[index].href;
        if (href) window.location.href = href;
      });

      /* hold a rail card: it glows, then the viewer opens on that panel */

      cards.forEach(function (card) {
        var timer = 0;
        var pressX = 0;
        var pressY = 0;
        var held = false;
        var didOpen = false;

        card.addEventListener('pointerdown', function (e) {
          if (!phone.matches) return;
          held = true;
          didOpen = false;
          pressX = e.clientX;
          pressY = e.clientY;
          card.classList.add('is-held');
          timer = window.setTimeout(function () {
            didOpen = true;
            var n = slides.findIndex(function (s) { return s.card === card; });
            openViewer(n < 0 ? 0 : n);
          }, 420);
        });

        var letGo = function () {
          if (!held) return;
          held = false;
          window.clearTimeout(timer);
          card.classList.remove('is-held');
        };

        card.addEventListener('pointerup', letGo);
        card.addEventListener('pointercancel', letGo);
        card.addEventListener('pointerleave', letGo);

        card.addEventListener('pointermove', function (e) {
          if (!held) return;
          if (Math.abs(e.clientX - pressX) > 12 || Math.abs(e.clientY - pressY) > 12) letGo();
        });

        card.addEventListener('click', function (e) {
          if (didOpen) {
            e.preventDefault();
            didOpen = false;
          }
        }, true);

        card.addEventListener('contextmenu', function (e) {
          if (phone.matches) e.preventDefault();
        });
      });

      /* scrolling down to the strip opens the first panel once */

      var autoDone = false;

      var autoOpen = function () {
        if (autoDone || !phone.matches) return;
        autoDone = true;
        window.setTimeout(function () { openViewer(0); }, 500);
      };

      if ('IntersectionObserver' in window) {
        var railWatch = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            railWatch.disconnect();
            autoOpen();
          });
        }, { threshold: 0.55 });
        railWatch.observe(railEl);
      }

      var onViewportChange = function (e) {
        if (!e.matches) {
          closeViewer();
        }
      };

      if (phone.addEventListener) phone.addEventListener('change', onViewportChange);
      else if (phone.addListener) phone.addListener(onViewportChange);
    }
  }

  /* ---------- glow parallax ---------- */

  var glow = document.querySelector('.glow');
  if (glow && !reduce) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        glow.style.transform = 'translate3d(0,' + (window.scrollY * 0.12).toFixed(1) + 'px,0)';
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---------- page transition fallback ---------- */

  if (!('startViewTransition' in document)) {
    document.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target.closest ? e.target.closest('a[href]') : null;
      if (!link || link.target === '_blank') return;

      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(mailto|tel):/.test(href)) return;
      if (link.origin !== window.location.origin) return;

      e.preventDefault();
      document.body.classList.add('is-leaving');
      window.setTimeout(function () { window.location.href = link.href; }, 220);
    });

    window.addEventListener('pageshow', function () {
      document.body.classList.remove('is-leaving');
    });
  }

  /* ---------- footer year ---------- */

  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
