/* SHINARI official site.
 * Loaded synchronously right after the two language radios at the start of <body>,
 * so the language is chosen before the page is painted.
 * Does four things only: remember the language, keep the two film versions in step,
 * add copy buttons, and let Esc or a tap outside close the narrow-screen menu.
 * Without this file the page still works (Japanese by default; the header labels switch
 * the language through the radios and CSS; the menu opens and closes on its own button). */
(function () {
  'use strict';

  var KEY = 'shinari-lang';
  var radioJa = document.getElementById('lang-ja');
  var radioEn = document.getElementById('lang-en');
  if (!radioJa || !radioEn) { return; }

  function readStored() {
    try {
      var v = window.localStorage.getItem(KEY);
      return v === 'ja' || v === 'en' ? v : null;
    } catch (e) { return null; }
  }

  function writeStored(lang) {
    try { window.localStorage.setItem(KEY, lang); } catch (e) { /* storage blocked */ }
  }

  function fromQuery() {
    var m = /[?&]lang=(ja|en)(?:&|#|$)/.exec(window.location.search);
    return m ? m[1] : null;
  }

  function fromNavigator() {
    var l = (navigator.language || '').toLowerCase();
    return l.indexOf('ja') === 0 ? 'ja' : 'en';
  }

  function currentLang() { return radioEn.checked ? 'en' : 'ja'; }

  // (1) First choice: stored choice, then ?lang=, then the browser language.
  var initial = readStored() || fromQuery() || fromNavigator();
  (initial === 'en' ? radioEn : radioJa).checked = true;
  document.documentElement.lang = initial;
  var lastLang = initial;

  function seek(video, t) {
    if (video.readyState >= 1) {
      try { video.currentTime = t; } catch (e) { /* ignore */ }
      return;
    }
    var onMeta = function () {
      video.removeEventListener('loadedmetadata', onMeta);
      try { video.currentTime = t; } catch (e) { /* ignore */ }
    };
    video.addEventListener('loadedmetadata', onMeta);
    try { video.currentTime = t; } catch (e) { /* set again on loadedmetadata */ }
  }

  // Japanese and English films have the same timing; continue from the same second.
  function syncFilms(from, to) {
    var groups = document.querySelectorAll('[data-film]');
    for (var i = 0; i < groups.length; i++) {
      var a = groups[i].querySelector('video[data-lang="' + from + '"]');
      var b = groups[i].querySelector('video[data-lang="' + to + '"]');
      if (!a || !b) { continue; }
      var playing = !a.paused && !a.ended;
      var t = a.currentTime || 0;
      if (playing) { a.pause(); }
      if (t > 0) { seek(b, t); }
      if (playing) {
        var p = b.play();
        if (p && typeof p.catch === 'function') { p.catch(function () { /* user can press play */ }); }
      }
    }
  }

  // (2) After a switch: update <html lang> and remember the choice.
  function onLangChange() {
    var lang = currentLang();
    if (lang === lastLang) { return; }
    syncFilms(lastLang, lang);
    document.documentElement.lang = lang;
    writeStored(lang);
    lastLang = lang;
  }
  radioJa.addEventListener('change', onLangChange);
  radioEn.addEventListener('change', onLangChange);

  // ---- Copy buttons (only when JS runs; without JS the text can be selected) ----

  var live = null;

  function announce(lang) {
    if (!live) { return; }
    live.textContent = '';
    window.setTimeout(function () {
      live.textContent = lang === 'en' ? 'Copied' : 'コピーしました';
    }, 30);
  }

  function fallbackCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '0';
    area.style.left = '0';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; },
        function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  var LABEL = '<span data-lang="ja" lang="ja">コピー</span><span data-lang="en" lang="en">Copy</span>';
  var DONE = '<span data-lang="ja" lang="ja">コピーしました</span><span data-lang="en" lang="en">Copied</span>';

  function addCopyButtons() {
    var boxes = document.querySelectorAll('[data-copy]');
    if (!boxes.length) { return; }
    live = document.createElement('span');
    live.className = 'sr-only';
    live.setAttribute('role', 'status');
    live.setAttribute('aria-live', 'polite');
    document.body.appendChild(live);

    Array.prototype.forEach.call(boxes, function (box) {
      var source = box.querySelector('code') || box.querySelector('pre');
      if (!source) { return; }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'copy-btn';
      btn.innerHTML = LABEL;
      var timer = null;
      btn.addEventListener('click', function () {
        var text = source.textContent.replace(/^\s+|\s+$/g, '');
        copyText(text).then(function (ok) {
          if (!ok) { return; }
          btn.innerHTML = DONE;
          announce(currentLang());
          window.clearTimeout(timer);
          timer = window.setTimeout(function () { btn.innerHTML = LABEL; }, 2000);
        });
      });
      box.appendChild(btn);
      box.classList.add('has-copy');
    });
  }

  // ---- Narrow-screen menu (<details>): Esc or a tap outside closes it ----

  function setupMenu() {
    var menus = document.querySelectorAll('details.menu');
    if (!menus.length) { return; }
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' && e.key !== 'Esc') { return; }
      Array.prototype.forEach.call(menus, function (menu) {
        if (!menu.open) { return; }
        menu.open = false;
        var summary = menu.querySelector('summary');
        if (summary && menu.contains(document.activeElement)) { summary.focus(); }
      });
    });
    document.addEventListener('click', function (e) {
      Array.prototype.forEach.call(menus, function (menu) {
        if (menu.open && !menu.contains(e.target)) { menu.open = false; }
      });
    });
  }

  function init() {
    addCopyButtons();
    setupMenu();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}());
