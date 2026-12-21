/* ==========================================================================
   ezequielabregu.net: site script (no dependencies)
   - Redirects old portfolio.html#id links to the work's own page
   - Injects the shared header and footer (components/)
   - Translations: data-translate="group:key" and data-translate-aria
   - Mobile menu, image fade-in, audio players (WaveSurfer, loaded on demand)
   Load with <script src="/js/site.js" defer></script>
   ========================================================================== */
(function () {
  'use strict';

  var LANGS = ['en', 'es', 'de'];
  var DEFAULT_LANG = 'en';
  var STORAGE_KEY = 'selectedLanguage';
  var root = document.documentElement;
  var cache = {};       // lang -> translations object
  var dict = null;      // translations currently applied

  /* ---------------------------------------------------------------------
     Old links: /content/portfolio.html#some-work -> /content/works/some-work.html
     Only redirects when the grid contains a link to that page.
     --------------------------------------------------------------------- */
  function redirectOldHash() {
    if (!/\/content\/portfolio(\.html)?$/.test(location.pathname)) return false;
    var id = decodeURIComponent(location.hash.slice(1));
    if (!/^[\w-]+$/.test(id)) return false;
    var link = document.querySelector('a[href$="works/' + id + '.html"]');
    if (!link) return false;
    location.replace(link.href);
    return true;
  }

  /* ---------------------------------------------------------------------
     Language
     --------------------------------------------------------------------- */
  function storedLang() {
    var lang = null;
    try {
      var fromUrl = new URLSearchParams(location.search).get('lang');
      if (LANGS.indexOf(fromUrl) !== -1) {
        localStorage.setItem(STORAGE_KEY, fromUrl);
        return fromUrl;
      }
      lang = localStorage.getItem(STORAGE_KEY);
    } catch (e) { /* storage unavailable */ }
    return LANGS.indexOf(lang) !== -1 ? lang : DEFAULT_LANG;
  }

  function loadDict(lang) {
    if (cache[lang]) return Promise.resolve(cache[lang]);
    return fetch('/lang/' + lang + '.json')
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) { cache[lang] = data; return data; });
  }

  function lookup(path) {
    if (!dict || !path) return undefined;
    return path.split(':').reduce(function (node, key) {
      return node == null ? undefined : node[key];
    }, dict);
  }

  // Public helper for other scripts on the page: t('group:key', 'fallback')
  function t(path, fallback) {
    var value = lookup(path);
    return typeof value === 'string' ? value : fallback;
  }

  function applyTranslations(scope) {
    scope = scope || document;
    scope.querySelectorAll('[data-translate]').forEach(function (el) {
      var text = lookup(el.dataset.translate);
      if (typeof text !== 'string') {
        // Keep whatever the HTML already says instead of breaking the page
        console.warn('Missing translation "' + el.dataset.translate + '" in ' + root.lang + '.json');
        return;
      }
      el.innerHTML = text.replace(/\n/g, '<br>');
    });
    scope.querySelectorAll('[data-translate-aria]').forEach(function (el) {
      var text = lookup(el.dataset.translateAria);
      if (typeof text === 'string') el.setAttribute('aria-label', text);
    });
    // Image alt text from a translated title, plus an optional index: "Title (2)"
    scope.querySelectorAll('[data-translate-alt]').forEach(function (el) {
      var text = lookup(el.dataset.translateAlt);
      if (typeof text !== 'string') return;
      el.alt = toPlainText(text) + (el.dataset.altIndex ? ' (' + el.dataset.altIndex + ')' : '');
    });
  }

  function toPlainText(htmlText) {
    var tpl = document.createElement('template');
    tpl.innerHTML = htmlText;
    return tpl.content.textContent.trim();
  }

  function setLang(lang) {
    return loadDict(lang)
      .then(function (data) {
        dict = data;
        root.lang = lang;
        applyTranslations(document);
        updateLangMenu(lang);
        document.dispatchEvent(new CustomEvent('site:translated', { detail: { lang: lang } }));
      })
      .catch(function (err) { console.warn('Could not load translations for ' + lang, err); })
      .then(function () { root.classList.remove('lang-pending'); });
  }

  // Language menu: a disclosure button that shows the list of languages
  function updateLangMenu(lang) {
    var menu = document.querySelector('.lang-menu');
    if (!menu) return;
    var current = menu.querySelector('[data-lang="' + lang + '"]');
    var name = current ? current.textContent : lang;
    var label = menu.querySelector('.lang-menu__current');
    var toggle = menu.querySelector('.lang-menu__toggle');
    if (label) label.textContent = name;
    if (toggle) toggle.setAttribute('aria-label', t('nav:language', 'Language') + ': ' + name);
    menu.querySelectorAll('[data-lang]').forEach(function (btn) {
      if (btn.dataset.lang === lang) btn.setAttribute('aria-current', 'true');
      else btn.removeAttribute('aria-current');
    });
  }

  function setupLangSwitch() {
    var menu = document.querySelector('.lang-menu');
    if (!menu) return;
    var toggle = menu.querySelector('.lang-menu__toggle');
    var list = menu.querySelector('.lang-menu__list');
    if (!toggle || !list) return;

    function setOpen(open, returnFocus) {
      toggle.setAttribute('aria-expanded', String(open));
      list.hidden = !open;
      menu.classList.toggle('is-open', open);
      if (!open && returnFocus) toggle.focus();
    }

    toggle.addEventListener('click', function () {
      setOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    list.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-lang]');
      if (!btn) return;
      try { localStorage.setItem(STORAGE_KEY, btn.dataset.lang); } catch (err) { /* ignore */ }
      setLang(btn.dataset.lang);
      setOpen(false, true);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) {
        e.stopImmediatePropagation();   // close only the language list, not the mobile menu
        setOpen(false, true);
      }
    }, true);
    document.addEventListener('click', function (e) {
      if (menu.classList.contains('is-open') && !menu.contains(e.target)) setOpen(false);
    });
    menu.addEventListener('focusout', function (e) {
      if (menu.classList.contains('is-open') && e.relatedTarget && !menu.contains(e.relatedTarget)) setOpen(false);
    });
  }

  /* ---------------------------------------------------------------------
     Shared components
     --------------------------------------------------------------------- */
  function inject(id, url) {
    var el = document.getElementById(id);
    if (!el) return Promise.resolve();
    return fetch(url)
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (html) { el.innerHTML = html; })
      .catch(function (err) { console.warn('Could not load ' + url, err); });
  }

  function markCurrentSection() {
    var section = document.body.dataset.section;
    if (!section) return;
    document.querySelectorAll('.site-nav a[data-section="' + section + '"]').forEach(function (a) {
      a.setAttribute('aria-current', 'page');
    });
  }

  function setupMenu() {
    var header = document.getElementById('site-header');
    var btn = header && header.querySelector('.menu-toggle');
    if (!btn) return;
    var outside = document.querySelectorAll('main, #site-footer, .skip-link');

    function setOpen(open, returnFocus) {
      btn.setAttribute('aria-expanded', String(open));
      header.classList.toggle('is-open', open);
      root.classList.toggle('menu-open', open);
      // Keep keyboard focus inside the open menu
      outside.forEach(function (el) { el.inert = open; });
      if (!open && returnFocus) btn.focus();
    }

    btn.addEventListener('click', function () {
      setOpen(btn.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && header.classList.contains('is-open')) setOpen(false, true);
    });
    var desktop = window.matchMedia('(min-width: 56em)');
    var onChange = function (e) { if (e.matches) setOpen(false); };
    if (desktop.addEventListener) desktop.addEventListener('change', onChange);
  }

  function setYear() {
    document.querySelectorAll('[data-year]').forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  /* ---------------------------------------------------------------------
     Images: soft fade-in while loading (no effect if already cached)
     --------------------------------------------------------------------- */
  function setupImageFade() {
    document.querySelectorAll('main img').forEach(function (img) {
      if (img.complete) return;
      img.classList.add('is-loading');
      var done = function () { img.classList.remove('is-loading'); };
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
  }

  /* ---------------------------------------------------------------------
     Audio players
     <div class="player" data-src="/audio/x.mp3" data-peaks="/audio/x.json">
       <button type="button" class="player__toggle" aria-label="Play">…</button>
       <div class="player__wave"></div>
       <p class="player__time"><span class="player__current">0:00</span> / <span class="player__duration">0:00</span></p>
     </div>
     --------------------------------------------------------------------- */
  var WAVESURFER_URL = 'https://unpkg.com/wavesurfer.js@7/dist/wavesurfer.esm.js';

  function formatTime(seconds) {
    var m = Math.floor(seconds / 60);
    var s = Math.floor(seconds % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function labelPlayer(btn, playing) {
    btn.setAttribute('aria-label', playing ? t('player:pause', 'Pause') : t('player:play', 'Play'));
    btn.dataset.state = playing ? 'playing' : 'paused';
  }

  function initPlayers() {
    var players = document.querySelectorAll('.player');
    if (!players.length) return;

    import(WAVESURFER_URL).then(function (mod) {
      var WaveSurfer = mod.default;
      var instances = [];

      players.forEach(function (el) {
        var btn = el.querySelector('.player__toggle');
        var current = el.querySelector('.player__current');
        var total = el.querySelector('.player__duration');

        fetch(el.dataset.peaks)
          .then(function (r) { return r.json(); })
          .then(function (peaks) {
            var duration = peaks.length * peaks.samples_per_pixel / peaks.sample_rate;
            // The waveform comes from the pre-computed peaks, so the audio
            // itself is only downloaded when the visitor presses play.
            var media = document.createElement('audio');
            media.preload = 'none';
            var ws = WaveSurfer.create({
              container: el.querySelector('.player__wave'),
              media: media,
              url: el.dataset.src,
              peaks: [peaks.data],
              duration: duration,
              normalize: true,
              height: 56,
              waveColor: '#c8c8c8',
              progressColor: '#111',
              cursorWidth: 0,
              barWidth: 1,
              barGap: 1,
              barRadius: 1
            });
            instances.push(ws);
            if (total) total.textContent = formatTime(duration);

            ws.on('timeupdate', function (time) { if (current) current.textContent = formatTime(time); });
            ws.on('play', function () {
              // Only one player at a time
              instances.forEach(function (other) { if (other !== ws) other.pause(); });
              labelPlayer(btn, true);
            });
            ws.on('pause', function () { labelPlayer(btn, false); });
            ws.on('finish', function () { labelPlayer(btn, false); });

            btn.addEventListener('click', function () { ws.playPause(); });
            btn.addEventListener('keydown', function (e) {
              // Arrow keys seek 5 s while the button has focus
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
              e.preventDefault();
              var step = e.key === 'ArrowRight' ? 5 : -5;
              ws.setTime(Math.max(0, Math.min(duration, ws.getCurrentTime() + step)));
            });
            btn.disabled = false;
          })
          .catch(function (err) { console.warn('Player error', err); });
      });
    }).catch(function (err) { console.warn('Could not load WaveSurfer', err); });

    document.addEventListener('site:translated', function () {
      players.forEach(function (el) {
        var btn = el.querySelector('.player__toggle');
        if (btn) labelPlayer(btn, btn.dataset.state === 'playing');
      });
    });
  }

  /* ---------------------------------------------------------------------
     Boot
     --------------------------------------------------------------------- */
  if (redirectOldHash()) return;

  window.site = { t: t, applyTranslations: applyTranslations, setLang: setLang };

  setupImageFade();
  initPlayers();

  var lang = storedLang();
  Promise.all([
    inject('site-header', '/components/header.html'),
    inject('site-footer', '/components/site-footer.html')
  ]).then(function () {
    // Each step runs on its own: a broken component must never block the translations
    [markCurrentSection, setupMenu, setupLangSwitch, setYear].forEach(function (step) {
      try { step(); } catch (err) { console.warn('Setup step failed: ' + step.name, err); }
    });
    return setLang(lang);
  });
})();
