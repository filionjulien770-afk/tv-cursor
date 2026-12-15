/*
 * TV Cursor - TizenBrew site module
 * Remote-controlled cursor for ANY website, plus a home menu to pick a site.
 *
 *   Arrows   move the cursor (hold to go faster)
 *   OK / 5   click
 *   Back     previous page
 *   2 / 8    scroll up / down
 *   4 / 6    scroll a row left / right
 *   0        home menu (pick a site or type an address)
 *   1        show / hide help
 *   3        cursor on / off (for sites that already work with the remote)
 *   Play/Pause, FF, Rewind control the video
 *
 * To change the sites in the home menu, edit the SITES list below.
 * Plain ES5 for older Samsung TV browsers.
 */
(function () {
  /* ======== EDIT YOUR SITES HERE ======== */
  var SITES = [
    { name: 'AniWaves',      url: 'https://aniwaves.pro/home',          color: '#ffb800' },
    { name: 'HD Today',  url: 'https://hdtoday.one/home',            color: '#2bd9ff' },
    { name: 'Plex',      url: 'https://watch.plex.tv/',       color: '#e5a00d' },
    { name: 'Google',    url: 'https://www.google.com/',      color: '#4f8cff' },
    { name: 'Wikipédia', url: 'https://fr.wikipedia.org/', color: '#c9c9c9' }
  ];
  /* ====================================== */

  if (window.top !== window) { return; }          // not inside iframes
  if (window.__tvCursor) { return; }
  window.__tvCursor = true;

  var KEY = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, BACK: 10009,
    N0: 48, N1: 49, N2: 50, N3: 51, N4: 52, N5: 53, N6: 54, N8: 56,
    PLAYPAUSE: 10252, PLAY: 415, PAUSE: 19, FF: 417, RW: 412
  };
  var FONT = '"SamsungOne", "Helvetica Neue", Arial, sans-serif';
  var Z = 2147483647;

  var x = window.innerWidth / 2, y = window.innerHeight / 2;
  var speed = 10, lastMove = 0, lastDir = 0;
  var cursorOn = true;
  var cursor, help, toast, menu, tiles = [], sel = 0, cols = 3, addrBox, addrInput;
  var hideTimer, toastTimer;

  function css(el, s) { for (var k in s) { el.style[k] = s[k]; } }
  function div(parent, s, html) {
    var d = document.createElement('div');
    if (s) { css(d, s); }
    if (html) { d.innerHTML = html; }
    if (parent) { parent.appendChild(d); }
    return d;
  }
  function store(k, v) { try { if (v === undefined) { return window.sessionStorage.getItem(k); } window.sessionStorage.setItem(k, v); } catch (e) {} return null; }

  /* ================= UI ================= */
  function buildUI() {
    if (!document.body) { setTimeout(buildUI, 200); return; }

    cursor = div(document.body, {
      position: 'fixed', left: '0px', top: '0px', width: '34px', height: '34px',
      marginLeft: '-17px', marginTop: '-17px', borderRadius: '50%',
      background: 'rgba(255,255,255,0.92)', border: '4px solid #8f6bff',
      boxShadow: '0 0 0 3px rgba(0,0,0,0.35), 0 6px 18px rgba(0,0,0,0.5)',
      zIndex: Z, pointerEvents: 'none', boxSizing: 'border-box',
      webkitTransition: 'opacity 0.3s, -webkit-transform 0.1s', transition: 'opacity 0.3s, transform 0.1s'
    });

    toast = div(document.body, {
      position: 'fixed', left: '50%', bottom: '50px', width: '760px', marginLeft: '-380px',
      textAlign: 'center', padding: '14px 20px', borderRadius: '14px', boxSizing: 'border-box',
      background: 'rgba(10,10,18,0.88)', color: '#fff', fontFamily: FONT, fontSize: '24px',
      zIndex: Z, pointerEvents: 'none', opacity: '0', webkitTransition: 'opacity 0.3s', transition: 'opacity 0.3s'
    });

    help = div(document.body, {
      position: 'fixed', right: '40px', top: '40px', padding: '22px 28px', borderRadius: '18px',
      background: 'rgba(10,10,18,0.92)', color: '#fff', fontFamily: FONT, fontSize: '22px',
      lineHeight: '1.6', zIndex: Z - 1, pointerEvents: 'none', display: 'none',
      border: '1px solid rgba(255,255,255,0.15)'
    },
      '<div style="font-size:30px;font-weight:bold;margin-bottom:14px;">TV Cursor</div>' +
      '<div>Flèches : déplacer le curseur</div>' +
      '<div>OK ou 5 : cliquer &nbsp;&middot;&nbsp; Retour : page précédente</div>' +
      '<div>2 / 8 : monter / descendre</div>' +
      '<div>4 / 6 : faire défiler une rangée</div>' +
      '<div>0 : menu des sites &nbsp;&middot;&nbsp; 3 : curseur on/off</div>' +
      '<div>1 : cacher cette aide</div>');

    buildMenu();
    draw();

    if (!store('tvcursor_started')) {        // first page of this session: open the menu
      store('tvcursor_started', '1');
      openMenu();
    } else {
      showHelp(false);
    }
  }

  function buildMenu() {
    menu = div(document.body, {
      position: 'fixed', left: '0', top: '0', right: '0', bottom: '0', zIndex: Z - 2,
      background: 'rgba(7,7,12,0.96)', fontFamily: FONT, color: '#fff', display: 'none',
      overflow: 'hidden'
    });
    div(menu, { position: 'absolute', width: '900px', height: '900px', left: '-250px', top: '-350px',
      borderRadius: '50%', background: '#5b2bff', opacity: '0.35', webkitFilter: 'blur(120px)', filter: 'blur(120px)' });
    div(menu, { position: 'absolute', width: '800px', height: '800px', right: '-250px', bottom: '-380px',
      borderRadius: '50%', background: '#ff3d7f', opacity: '0.3', webkitFilter: 'blur(120px)', filter: 'blur(120px)' });

    var wrap = div(menu, { position: 'absolute', left: '0', right: '0', top: '120px', textAlign: 'center' });
    div(wrap, { fontSize: '64px', fontWeight: 'bold', letterSpacing: '-1px' }, 'Où aller ?');
    div(wrap, { fontSize: '24px', color: 'rgba(255,255,255,0.55)', marginTop: '10px' },
      'Flèches pour choisir &middot; OK pour ouvrir &middot; 0 ou Retour pour fermer');

    var grid = div(wrap, { width: (cols * 330) + 'px', margin: '60px auto 0', textAlign: 'left', fontSize: '0' });

    var list = SITES.slice();
    list.push({ name: 'Adresse...', url: '', color: '#8f6bff', address: true });

    tiles = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      var t = div(grid, {
        display: 'inline-block', verticalAlign: 'top', width: '300px', height: '190px', margin: '0 30px 30px 0',
        borderRadius: '24px', background: 'rgba(255,255,255,0.07)', border: '3px solid rgba(255,255,255,0.08)',
        boxSizing: 'border-box', padding: '28px', position: 'relative',
        webkitTransition: '-webkit-transform 0.15s, border-color 0.15s, background 0.15s',
        transition: 'transform 0.15s, border-color 0.15s, background 0.15s'
      });
      div(t, {
        width: '70px', height: '70px', borderRadius: '20px', background: s.color, color: '#0b0b12',
        fontSize: '38px', fontWeight: 'bold', textAlign: 'center', lineHeight: '70px'
      }, s.address ? '+' : s.name.charAt(0));
      div(t, { fontSize: '28px', fontWeight: 'bold', marginTop: '22px', whiteSpace: 'nowrap',
        overflow: 'hidden', textOverflow: 'ellipsis' }, s.name);
      t._site = s;
      tiles.push(t);
    }

    addrBox = div(wrap, { display: 'none', width: '900px', margin: '20px auto 0', textAlign: 'left' });
    addrInput = document.createElement('input');
    addrInput.type = 'text';
    addrInput.placeholder = 'Adresse ou recherche, puis OK';
    css(addrInput, {
      width: '100%', boxSizing: 'border-box', fontSize: '34px', padding: '22px 28px', borderRadius: '18px',
      border: '3px solid #8f6bff', background: 'rgba(255,255,255,0.08)', color: '#fff', outline: 'none',
      fontFamily: FONT
    });
    addrBox.appendChild(addrInput);
    addrInput.addEventListener('keydown', function (e) {
      if (e.keyCode === KEY.OK) { e.preventDefault(); go(addrInput.value); }
    });
  }

  function paintTiles() {
    for (var i = 0; i < tiles.length; i++) {
      var on = i === sel;
      css(tiles[i], {
        borderColor: on ? '#ffffff' : 'rgba(255,255,255,0.08)',
        background: on ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.07)',
        webkitTransform: on ? 'scale(1.06)' : 'scale(1)', transform: on ? 'scale(1.06)' : 'scale(1)'
      });
    }
  }

  function menuOpen() { return menu && menu.style.display !== 'none'; }
  function openMenu() {
    showHelp(false);
    addrBox.style.display = 'none';
    menu.style.display = 'block';
    cursor.style.display = 'none';
    paintTiles();
  }
  function closeMenu() {
    if (document.activeElement === addrInput) { addrInput.blur(); }
    menu.style.display = 'none';
    cursor.style.display = cursorOn ? 'block' : 'none';
  }

  function go(text) {
    text = (text || '').replace(/^\s+|\s+$/g, '');
    if (!text) { return; }
    var url;
    if (/^https?:\/\//i.test(text)) { url = text; }
    else if (text.indexOf(' ') === -1 && text.indexOf('.') > 0) { url = 'https://' + text; }
    else { url = 'https://www.google.com/search?q=' + encodeURIComponent(text); }
    say('Ouverture...');
    window.location.href = url;
  }

  function menuKey(k) {
    var n = tiles.length;
    if (k === KEY.LEFT)  { if (sel % cols > 0) { sel--; } }
    else if (k === KEY.RIGHT) { if (sel % cols < cols - 1 && sel + 1 < n) { sel++; } }
    else if (k === KEY.UP)    { if (sel - cols >= 0) { sel -= cols; } }
    else if (k === KEY.DOWN)  { sel = Math.min(sel + cols, n - 1); }
    else if (k === KEY.OK || k === KEY.N5) {
      var s = tiles[sel]._site;
      if (s.address) { addrBox.style.display = 'block'; addrInput.value = ''; addrInput.focus(); }
      else { go(s.url); }
    }
    else if (k === KEY.BACK || k === KEY.N0) { closeMenu(); }
    else { return false; }
    paintTiles();
    return true;
  }

  function draw() {
    if (!cursor) { return; }
    cursor.style.left = x + 'px';
    cursor.style.top = y + 'px';
    cursor.style.opacity = '1';
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { cursor.style.opacity = '0.35'; }, 4000);
  }

  function showHelp(on) { if (help) { help.style.display = on ? 'block' : 'none'; } }

  function say(text) {
    if (!toast) { return; }
    toast.innerHTML = text;
    toast.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.style.opacity = '0'; }, 1500);
  }

  /* ============ page helpers ============ */
  function elAt() { return document.elementFromPoint(x, y); }

  function fire(el, type) {
    var ev;
    try {
      ev = new MouseEvent(type, { bubbles: true, cancelable: true, view: window,
        clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: type === 'mousedown' ? 1 : 0 });
    } catch (e) {
      ev = document.createEvent('MouseEvents');
      ev.initMouseEvent(type, true, true, window, 1, x, y, x, y, false, false, false, false, 0, null);
    }
    el.dispatchEvent(ev);
  }

  function firePointer(el, type) {
    if (typeof PointerEvent === 'undefined') { return; }
    try {
      el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true,
        clientX: x, clientY: y, pointerType: 'mouse', isPrimary: true }));
    } catch (e) {}
  }

  var hovered = null;
  function hover() {
    var el = elAt();
    if (!el || el === hovered) { return; }
    if (hovered) { fire(hovered, 'mouseout'); fire(hovered, 'mouseleave'); }
    hovered = el;
    firePointer(el, 'pointerover');
    fire(el, 'mouseover'); fire(el, 'mouseenter'); fire(el, 'mousemove');
  }

  function click() {
    var el = elAt();
    if (!el) { return; }
    css(cursor, { webkitTransform: 'scale(0.7)', transform: 'scale(0.7)' });
    setTimeout(function () { css(cursor, { webkitTransform: 'scale(1)', transform: 'scale(1)' }); }, 120);

    firePointer(el, 'pointerdown'); fire(el, 'mousedown');
    firePointer(el, 'pointerup');   fire(el, 'mouseup');

    var tag = (el.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable) { el.focus(); return; }
    if (typeof el.click === 'function') { el.click(); } else { fire(el, 'click'); }
  }

  function scrollableParent(el, horizontal) {
    while (el && el !== document.body && el !== document.documentElement) {
      var st = window.getComputedStyle(el);
      var ov = horizontal ? st.overflowX : st.overflowY;
      if ((ov === 'auto' || ov === 'scroll') &&
          (horizontal ? el.scrollWidth > el.clientWidth : el.scrollHeight > el.clientHeight)) { return el; }
      el = el.parentElement;
    }
    return null;
  }
  function scrollRow(dx) {
    var box = scrollableParent(elAt(), true);
    if (box) { box.scrollLeft += dx; return true; }
    return false;
  }
  function scrollPage(dy) {
    var box = scrollableParent(elAt(), false);
    if (box) { box.scrollTop += dy; } else { window.scrollBy(0, dy); }
  }
  function video() { return document.querySelector('video'); }

  function move(dx, dy, dir) {
    var now = Date.now();
    if (dir === lastDir && now - lastMove < 180) { speed = Math.min(speed + 4, 46); } else { speed = 10; }
    lastDir = dir; lastMove = now;

    x += dx * speed; y += dy * speed;
    var w = window.innerWidth, h = window.innerHeight, m = 8;
    if (y < m) { scrollPage(-(m - y) - speed * 2); y = m; }
    if (y > h - m) { scrollPage((y - (h - m)) + speed * 2); y = h - m; }
    if (x < m) { scrollRow(-speed * 3); x = m; }
    if (x > w - m) { scrollRow(speed * 3); x = w - m; }
    draw();
    hover();
  }

  function typing() {
    var a = document.activeElement;
    if (!a) { return false; }
    var t = (a.tagName || '').toLowerCase();
    return t === 'input' || t === 'textarea' || a.isContentEditable;
  }

  /* ================ keys ================ */
  function onKey(e) {
    var k = e.keyCode;

    if (typing()) {                       // let the TV keyboard work; Back leaves the box
      if (k === KEY.BACK) {
        document.activeElement.blur();
        if (menuOpen()) { addrBox.style.display = 'none'; }
        stop(e);
      }
      return;
    }

    if (menuOpen()) { if (menuKey(k)) { stop(e); } return; }

    if (k === KEY.N0) { openMenu(); stop(e); return; }
    if (k === KEY.N3) {
      cursorOn = !cursorOn;
      cursor.style.display = cursorOn ? 'block' : 'none';
      say(cursorOn ? 'Curseur activé' : 'Curseur désactivé (3 pour le remettre)');
      stop(e); return;
    }
    if (k === KEY.N1) { showHelp(help.style.display === 'none'); stop(e); return; }
    if (!cursorOn) { return; }            // site handles the remote itself

    var v;
    switch (k) {
      case KEY.LEFT:  move(-1, 0, 1); break;
      case KEY.RIGHT: move(1, 0, 2); break;
      case KEY.UP:    move(0, -1, 3); break;
      case KEY.DOWN:  move(0, 1, 4); break;
      case KEY.OK:
      case KEY.N5:    click(); break;
      case KEY.BACK:
        if (window.history.length > 1) { window.history.back(); } else { openMenu(); }
        break;
      case KEY.N2: scrollPage(-Math.round(window.innerHeight * 0.6)); say('▲'); break;
      case KEY.N8: scrollPage(Math.round(window.innerHeight * 0.6)); say('▼'); break;
      case KEY.N4: if (!scrollRow(-600)) { say('Pas de rangée à faire défiler ici'); } break;
      case KEY.N6: if (!scrollRow(600)) { say('Pas de rangée à faire défiler ici'); } break;
      case KEY.PLAYPAUSE:
        v = video(); if (v) { if (v.paused) { v.play(); say('Lecture'); } else { v.pause(); say('Pause'); } } break;
      case KEY.PLAY:  v = video(); if (v) { v.play(); say('Lecture'); } break;
      case KEY.PAUSE: v = video(); if (v) { v.pause(); say('Pause'); } break;
      case KEY.FF:    v = video(); if (v) { v.currentTime += 15; say('+15 s'); } break;
      case KEY.RW:    v = video(); if (v) { v.currentTime -= 15; say('-15 s'); } break;
      default: return;
    }
    stop(e);
  }

  function stop(e) {
    e.preventDefault();
    e.stopPropagation();
    if (e.stopImmediatePropagation) { e.stopImmediatePropagation(); }
  }

  window.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', function () {
    x = Math.min(x, window.innerWidth - 8); y = Math.min(y, window.innerHeight - 8); draw();
  });

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', buildUI); }
  else { buildUI(); }
})();
