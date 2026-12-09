var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Background video ----------
// Phones and tablets get a lighter copy of the video. Some phones refuse to
// autoplay (iPhones in Low Power Mode, for example) and would show a big play
// button: there the still frame stays up instead, and the video starts on the
// first tap anywhere if it can. Visitors who ask for less motion get the still.
(function () {
  var video = document.querySelector(".backdrop");
  if (!video) return;
  if (reduceMotion) { video.removeAttribute("autoplay"); return; }

  var small = window.matchMedia("(max-width: 1024px), (hover: none)").matches;
  video.src = video.getAttribute(small ? "data-src-mobile" : "data-src");
  video.muted = true;

  function tryPlay() {
    var p = video.play();
    if (p && p.catch) p.catch(function () { video.classList.add("is-still"); });
  }

  video.addEventListener("playing", function () { video.classList.remove("is-still"); });
  document.addEventListener("touchstart", function once() {
    document.removeEventListener("touchstart", once);
    if (video.paused) tryPlay();
  }, { passive: true });
  tryPlay();
})();

// ---------- Bouncing logo ----------
// Bounces the logo around the screen like an old DVD screensaver. Hovering
// over it gives it a little jolt forward: it shoots ahead in the direction
// it's already travelling, then eases back to its normal drift.
(function () {
  var logo = document.querySelector(".bouncer");
  if (!logo) return;

  var speed = 1.6; // pixels per frame
  var x = Math.random() * (window.innerWidth - logo.offsetWidth);
  var y = Math.random() * (window.innerHeight - logo.offsetHeight);
  var dx = speed;
  var dy = speed;

  var boost = 1;        // speed multiplier; jumps up on a jolt, then settles back to 1
  var pop = 1;          // brief scale-up that goes with the jolt
  var mouse = null;     // last known pointer position
  var wasOver = false;

  window.addEventListener("mousemove", function (e) { mouse = { x: e.clientX, y: e.clientY }; });
  document.addEventListener("mouseleave", function () { mouse = null; });

  // The logo ignores clicks (so it never blocks links), so hovering is
  // detected by checking whether the pointer is over its visible middle
  function pointerOver() {
    if (!mouse) return false;
    var w = logo.offsetWidth, h = logo.offsetHeight;
    var inside = mouse.x > x + w * 0.08 && mouse.x < x + w * 0.92 && mouse.y > y + h * 0.1 && mouse.y < y + h * 0.9;
    if (!inside) return false;
    var top = document.elementFromPoint(mouse.x, mouse.y);
    return !(top && top.closest(".overlay"));   // not while it's hidden behind a panel
  }

  function step() {
    var maxX = window.innerWidth - logo.offsetWidth;
    var maxY = window.innerHeight - logo.offsetHeight;

    var over = pointerOver();
    if (over && !wasOver) { boost = 9; pop = 1.08; }
    wasOver = over;

    boost += (1 - boost) * 0.06;
    pop += (1 - pop) * 0.12;

    x += dx * boost;
    y += dy * boost;

    if (x <= 0) { x = 0; dx = Math.abs(dx); }
    if (x >= maxX) { x = maxX; dx = -Math.abs(dx); }
    if (y <= 0) { y = 0; dy = Math.abs(dy); }
    if (y >= maxY) { y = maxY; dy = -Math.abs(dy); }

    logo.style.transform = "translate(" + x + "px, " + y + "px) scale(" + pop + ")";
    if (!reduceMotion) requestAnimationFrame(step);
  }

  function start() {
    x = Math.max(0, Math.min(x, window.innerWidth - logo.offsetWidth));
    y = Math.max(0, Math.min(y, window.innerHeight - logo.offsetHeight));
    step();
  }

  if (logo.complete) start();
  else logo.addEventListener("load", start);
})();

// ---------- Panels ----------
// Horizontal tracks (Events, Archive photo strips), the Artists roster, and
// moving between pages without reloading, so the background and the
// bouncing logo carry on uninterrupted.
(function () {
  var smooth = reduceMotion ? "auto" : "smooth";

  // Horizontal tracks: arrow buttons, a counter, and arrow keys
  function setupTrack(track) {
    var items = Array.prototype.slice.call(track.children);
    var nav = track.parentNode.querySelector("[data-nav]");
    if (!items.length) return;

    // Where the track has to scroll to for item i to line up at the start
    function pos(i) {
      var pad = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
      return items[i].offsetLeft - track.offsetLeft - pad;
    }

    function current() {
      var idx = 0;
      items.forEach(function (el, i) { if (pos(i) <= track.scrollLeft + 2) idx = i; });
      if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) idx = items.length - 1;
      return idx;
    }

    function go(i) {
      i = Math.max(0, Math.min(items.length - 1, i));
      track.scrollTo({ left: pos(i), behavior: smooth });
    }

    function update() {
      if (!nav) return;
      nav.hidden = track.scrollWidth <= track.clientWidth + 2;
      // Count the items fully in view, e.g. "01–03 / 05"
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      var seen = items.map(function (el) { return el.offsetLeft - track.offsetLeft; }).reduce(function (acc, left, i) {
        var right = left + items[i].offsetWidth;
        if (left >= track.scrollLeft - 2 && right <= track.scrollLeft + track.clientWidth + 2) acc.push(i + 1);
        return acc;
      }, []);
      if (!seen.length) seen = [current() + 1];
      var first = seen[0], last = seen[seen.length - 1];
      nav.querySelector("[data-count]").textContent = pad(first) + (last > first ? "–" + pad(last) : "") + " / " + pad(items.length);
      nav.querySelector("[data-prev]").disabled = track.scrollLeft <= 2;
      nav.querySelector("[data-next]").disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    }

    if (nav) {
      nav.querySelector("[data-prev]").addEventListener("click", function () { go(current() - 1); });
      nav.querySelector("[data-next]").addEventListener("click", function () { go(current() + 1); });
    }
    track.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); go(current() + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); go(current() - 1); }
    });
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    track.querySelectorAll("img").forEach(function (img) { if (!img.complete) img.addEventListener("load", update); });
    var details = track.closest("details");
    if (details) details.addEventListener("toggle", update);
    update();
  }

  // Artists: show one artist at a time
  // Artists has two modes:
  //  - Wide screens: a roster on the left shows one artist at a time; click a
  //    name or scroll the wheel/trackpad to step through.
  //  - Phones and upright tablets: every artist is stacked in one ordinary
  //    vertical scroll. A sticky bar of names stays on top, highlights who
  //    you're looking at, and jumps to an artist when tapped.
  var stackedQuery = window.matchMedia("(max-width: 700px), (max-width: 1024px) and (orientation: portrait)");

  function setupRoster(roster) {
    var tabs = Array.prototype.slice.call(roster.querySelectorAll('[role="tab"]'));
    var list = roster.querySelector(".roster-list");
    var panelOf = function (tab) { return document.getElementById(tab.getAttribute("aria-controls")); };
    var stacked = false;

    function highlight(tab) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", on ? "true" : "false");
        t.tabIndex = on ? 0 : -1;
      });
      if (stacked && list.scrollWidth > list.clientWidth) {
        list.scrollTo({ left: tab.offsetLeft - list.offsetLeft - 16, behavior: reduceMotion ? "auto" : "smooth" });
      }
    }

    function select(tab, focus) {
      highlight(tab);
      tabs.forEach(function (t) { panelOf(t).hidden = stacked ? false : t !== tab; });
      if (focus) tab.focus();
    }

    function index() {
      return tabs.indexOf(roster.querySelector('[aria-selected="true"]'));
    }

    // Stacked mode: scroll to an artist, leaving room for the sticky bar
    function scrollToArtist(tab) {
      var top = panelOf(tab).getBoundingClientRect().top - roster.getBoundingClientRect().top + roster.scrollTop;
      roster.scrollTo({ top: top - list.offsetHeight - 12, behavior: reduceMotion ? "auto" : "smooth" });
    }

    // Stacked mode: whichever artist sits just under the bar is the current one
    function spy() {
      if (!stacked) return;
      var line = roster.getBoundingClientRect().top + list.offsetHeight + 40;
      var current = tabs[0];
      tabs.forEach(function (t) { if (panelOf(t).getBoundingClientRect().top <= line) current = t; });
      if (roster.scrollTop + roster.clientHeight >= roster.scrollHeight - 2) current = tabs[tabs.length - 1];
      if (current.getAttribute("aria-selected") !== "true") highlight(current);
    }

    function applyMode() {
      stacked = stackedQuery.matches;
      roster.classList.toggle("is-tabbed", !stacked);
      roster.classList.toggle("is-stacked", stacked);
      var current = tabs[Math.max(0, index())];
      select(current);
      if (stacked) { roster.scrollTop = 0; spy(); }
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function (e) {
        e.preventDefault();
        if (stacked) { highlight(tab); scrollToArtist(tab); }
        else select(tab);
      });
      tab.addEventListener("keydown", function (e) {
        var next = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
        if (!next) return;
        e.preventDefault();
        var t = tabs[(i + next + tabs.length) % tabs.length];
        if (stacked) { highlight(t); t.focus(); scrollToArtist(t); }
        else select(t, true);
      });
    });

    // Hand arrows step to the previous/next artist, wrapping around the ends
    roster.querySelectorAll("[data-artist-step]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var step = +btn.getAttribute("data-artist-step");
        var t = tabs[(index() + step + tabs.length) % tabs.length];
        roster.dataset.dir = step > 0 ? "down" : "up";
        if (stacked) { highlight(t); scrollToArtist(t); }
        else select(t);
      });
    });

    roster.addEventListener("scroll", spy, { passive: true });
    if (stackedQuery.addEventListener) stackedQuery.addEventListener("change", applyMode);
    else stackedQuery.addListener(applyMode);
    applyMode();

    // Wide screens: the mouse wheel or trackpad steps through the artists.
    // One gesture moves one artist: after a switch we wait for the wheel to
    // go quiet, so a trackpad's coasting doesn't skip ahead.
    var panel = roster.closest(".overlay") || roster;
    var pending = 0, locked = false, quiet;

    panel.addEventListener("wheel", function (e) {
      if (stacked) return;                                     // stacked mode just scrolls normally
      if (Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      var dir = e.deltaY > 0 ? 1 : -1;

      // If the artist's text is taller than the panel, scroll it first and
      // only switch once it reaches the top or bottom
      var canScroll = dir > 0
        ? roster.scrollTop + roster.clientHeight < roster.scrollHeight - 1
        : roster.scrollTop > 0;
      if (canScroll && !locked) { pending = 0; return; }

      var target = index() + dir;
      if (target < 0 || target >= tabs.length) return;
      e.preventDefault();

      clearTimeout(quiet);
      quiet = setTimeout(function () { locked = false; pending = 0; }, 220);
      if (locked) return;

      pending += e.deltaY;
      if (Math.abs(pending) < 30) return;
      locked = true;
      pending = 0;
      roster.dataset.dir = dir > 0 ? "down" : "up";
      select(tabs[target]);
      roster.scrollTop = 0;
    }, { passive: false });
  }

  // Archive: count the days since the first show, and hide photos (crowd
  // shots first, from the end of the list) that would run past the names
  function setupArchive(archive) {
    archive.querySelectorAll("[data-days-since]").forEach(function (el) {
      var p = el.getAttribute("data-days-since").split("-");
      var start = Date.UTC(+p[0], p[1] - 1, +p[2]);
      var now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      el.textContent = Math.floor((today - start) / 864e5).toLocaleString("en-US");
    });

    var photos = archive.querySelector(".archive-photos");
    if (!photos) return;
    var imgs = Array.prototype.slice.call(photos.querySelectorAll("img"));
    var names = archive.querySelector(".archive-names");

    // Two staggered columns: the left opens with an ornament, a pair of stars
    // sits partway down; photos go to whichever column is shorter, then each
    // column's photos are scaled (cropped a little if needed) so both columns
    // end exactly on the last artist name
    var orn = function (cls, html) { var d = document.createElement("div"); d.className = "orn " + cls; d.setAttribute("aria-hidden", "true"); d.innerHTML = html; return d; };
    var topOrn = orn("orn--center", '<img class="o-frame" src="assets/orn/frame-b-lime.png" alt="">');
    var midOrn = orn("orn--end", '<img class="o-star" src="assets/orn/star-lilac.png" alt=""><img class="o-star" src="assets/orn/star-pink.png" alt="">');
    var colA = document.createElement("div"), colB = document.createElement("div");
    colA.className = colB.className = "photo-col";
    photos.innerHTML = "";
    photos.appendChild(colA); photos.appendChild(colB);
    var ratio = function (img) { return img.getAttribute("height") / img.getAttribute("width"); };
    var hA = 0.35 / 0.46, hB = 0;                    // the top ornament counts as some height in A
    imgs.forEach(function (img) {
      var r = ratio(img);
      if (hA <= hB) { colA.appendChild(img); hA += r / 0.46; } else { colB.appendChild(img); hB += r / 0.54; }
    });
    colA.insertBefore(topOrn, colA.firstChild);
    var bImgs = colB.querySelectorAll("img");
    if (bImgs.length > 1) colB.insertBefore(midOrn, bImgs[Math.ceil(bImgs.length / 2)]);
    var aImgs = colA.querySelectorAll(":scope > img");
    if (aImgs.length > 1) colA.insertBefore(orn("", '<img class="o-star" src="assets/orn/star-pink.png" alt=""><img class="o-frame" src="assets/orn/frame-a-lilac.png" alt="">'), aImgs[aImgs.length - 1]);

    function fit() {
      var stacked = window.matchMedia("(max-width: 700px), (max-width: 1024px) and (orientation: portrait)").matches;
      photos.style.display = "";
      [colA, colB].forEach(function (col) {
        col.style.height = "";
        col.querySelectorAll("img:not(.o-frame):not(.o-star)").forEach(function (img) { img.style.height = ""; });
      });
      if (stacked || !names) return;
      var target = names.getBoundingClientRect().bottom - photos.getBoundingClientRect().top;
      [colA, colB].forEach(function (col) {
        var pics = Array.prototype.slice.call(col.querySelectorAll(":scope > img"));
        if (!pics.length) return;
        var gap = parseFloat(getComputedStyle(col).rowGap) || 0;
        var fixed = 0;
        Array.prototype.forEach.call(col.children, function (el) { if (el.tagName !== "IMG") fixed += el.offsetHeight; });
        var avail = target - fixed - gap * (col.children.length - 1);
        var w = col.clientWidth, natural = pics.reduce(function (t, p) { return t + w * ratio(p); }, 0);
        // photos grow at most 30% (a light crop); any space left is spread
        // between the items, so the column still lands exactly on the last name
        var k = Math.max(0.75, Math.min(1.3, avail / natural));
        pics.forEach(function (p) { p.style.height = (w * ratio(p) * k) + "px"; });
        col.style.height = target + "px";
      });
    }
    window.addEventListener("resize", fit);
    if (document.fonts) document.fonts.ready.then(fit);
    fit();

    imgs.forEach(function (img, n) {
      img.tabIndex = 0;
      img.setAttribute("role", "button");
      img.setAttribute("aria-label", "View photo " + (n + 1) + " of " + imgs.length);
      img.addEventListener("click", function () { openViewer(imgs, n); });
      img.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openViewer(imgs, n); }
      });
    });
  }

  // Full-screen photo viewer for the archive: arrows or swipe to move,
  // Esc, × or a click outside the photo to close
  function openViewer(imgs, start) {
    var index = start;
    var box = document.createElement("div");
    box.className = "viewer";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Photo viewer");
    box.innerHTML =
      '<img class="viewer-img" alt="">' +
      '<button class="viewer-close close-x" type="button" aria-label="Close"><img src="assets/ui/close.png" alt="" width="75" height="75"></button>' +
      '<div class="viewer-nav">' +
        '<button class="label" type="button" data-step="-1" aria-label="Previous photo"><svg class="arr" viewBox="0 0 12 12" aria-hidden="true"><path d="M11 6H2M5.5 2.5 2 6l3.5 3.5"/></svg></button>' +
        '<span class="label viewer-count" aria-live="polite"></span>' +
        '<button class="label" type="button" data-step="1" aria-label="Next photo"><svg class="arr" viewBox="0 0 12 12" aria-hidden="true"><path d="M1 6h9M6.5 2.5 10 6l-3.5 3.5"/></svg></button>' +
      '</div>';
    var big = box.querySelector(".viewer-img");
    var count = box.querySelector(".viewer-count");
    var opener = document.activeElement;

    function show(i) {
      index = (i + imgs.length) % imgs.length;
      big.src = imgs[index].getAttribute("src");
      var pad = function (n) { return (n < 10 ? "0" : "") + n; };
      count.textContent = pad(index + 1) + " / " + pad(imgs.length);
    }

    function close() {
      document.removeEventListener("keydown", onKey, true);
      box.remove();
      if (opener && opener.focus) opener.focus({ preventScroll: true });
    }

    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(); }
      if (e.key === "ArrowRight") { e.preventDefault(); show(index + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); show(index - 1); }
    }

    box.addEventListener("click", function (e) {
      var step = e.target.closest("[data-step]");
      if (step) { show(index + +step.getAttribute("data-step")); return; }
      if (e.target === box || e.target.closest(".viewer-close")) close();
    });

    var touchX = null;
    box.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    box.addEventListener("touchend", function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      touchX = null;
      if (Math.abs(dx) > 50) show(index + (dx < 0 ? 1 : -1));
    }, { passive: true });

    document.addEventListener("keydown", onKey, true);
    document.body.appendChild(box);
    show(start);
    box.querySelector(".viewer-close").focus({ preventScroll: true });
  }

  function setup(scope) {
    // Each poster's own shape, so its frame always fits it exactly
    scope.querySelectorAll(".event-poster").forEach(function (img) {
      var w = +img.getAttribute("width"), h = +img.getAttribute("height");
      if (w && h) img.style.setProperty("--ar", (w / h).toFixed(4));
    });
    scope.querySelectorAll("[data-track]").forEach(setupTrack);
    scope.querySelectorAll(".roster").forEach(setupRoster);
    scope.querySelectorAll(".archive").forEach(setupArchive);
  }

  // On phones the panel stops just above the menu, so it needs the menu's size
  var menu = document.querySelector(".menu");
  var info = document.querySelector(".info");
  // Width of the intro's last line as a share of the full measure
  function lastLineFill(p) {
    var walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), node, rects = [];
    while ((node = walker.nextNode())) {
      if (!node.textContent.trim()) continue;
      var r = document.createRange(); r.selectNodeContents(node);
      Array.prototype.push.apply(rects, Array.prototype.filter.call(r.getClientRects(), function (x) { return x.width > 1; }));
    }
    if (!rects.length) return 1;
    var bottom = Math.max.apply(null, rects.map(function (x) { return x.bottom; }));
    var line = rects.filter(function (x) { return bottom - x.bottom < 3; });
    var left = Math.min.apply(null, line.map(function (x) { return x.left; }));
    var right = Math.max.apply(null, line.map(function (x) { return x.right; }));
    return (right - left) / p.getBoundingClientRect().width;
  }

  function fitIntro(p) {
    p.classList.remove("is-full");
    p.style.fontSize = ""; p.style.letterSpacing = "";
    var base = parseFloat(getComputedStyle(p).fontSize);
    var best = { size: base, track: "", fill: -1 };
    // Try sizes from -6% to +3% and three trackings; keep the setting whose
    // last line comes closest to filling the measure
    outer:
    for (var t = 0; t < 3; t++) {
      var track = ["-0.015em", "-0.025em", "-0.005em"][t];
      p.style.letterSpacing = track;
      for (var k = -24; k <= 12; k++) {
        var size = base * (1 + k * 0.0025);
        p.style.fontSize = size + "px";
        var fill = lastLineFill(p);
        if (fill > best.fill && fill <= 1.001) best = { size: size, track: track, fill: fill };
        if (best.fill > 0.97) break outer;
      }
    }
    p.style.fontSize = best.size + "px";
    p.style.letterSpacing = best.track;
    p.classList.toggle("is-full", best.fill > 0.8);
  }

  function measureMenu() {
    if (!menu) return;
    var root = document.documentElement.style;
    root.setProperty("--menu-h", menu.offsetHeight + "px");
    root.setProperty("--menu-w", menu.offsetWidth + "px");
    // The menu sits just under the intro box, whatever its height
    // Typeset the intro: nudge its size within a few percent until the last
    // line fills (nearly) the full measure, then justify that line too, so the
    // block is a clean rectangle with no short widow line
    var intro = info && info.querySelector(".intro");
    if (intro) fitIntro(intro);
    if (info && info.offsetHeight) root.setProperty("--info-h", info.offsetHeight + "px");

    // Where each menu label starts and ends inside its bar, and which side has
    // more empty room: that's where the open page's pink fade goes
    menu.querySelectorAll(":scope > a").forEach(function (bar) {
      var text = Array.prototype.find.call(bar.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
      if (!text) return;
      var range = document.createRange();
      range.selectNodeContents(text);
      var t = range.getBoundingClientRect(), b = bar.getBoundingClientRect();
      var ls = t.left - b.left, le = t.right - b.left;
      bar.style.setProperty("--ls", ls + "px");
      bar.style.setProperty("--le", le + "px");
      bar.setAttribute("data-fade", ls > b.width - le ? "left" : "right");
    });
  }
  window.addEventListener("resize", measureMenu);
  if (document.fonts) document.fonts.ready.then(measureMenu);
  measureMenu();

  // ----- moving between pages without a reload -----
  var PAGES = /(^|\/)(index|events|archive|artists)\.html$/;

  function swapTo(url, push) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (text) {
      var doc = new DOMParser().parseFromString(text, "text/html");
      var oldPanel = document.querySelector(".overlay");
      var oldCatcher = document.querySelector(".overlay-close");
      var newPanel = doc.querySelector(".overlay");
      var newCatcher = doc.querySelector(".overlay-close");

      function place() {
        if (oldPanel) oldPanel.remove();
        if (oldCatcher) oldCatcher.remove();
        var main = document.querySelector("main");
        if (newCatcher) document.body.insertBefore(document.importNode(newCatcher, true), main);
        if (newPanel) {
          var panel = document.importNode(newPanel, true);
          document.body.insertBefore(panel, main);
          setup(panel);
          var heading = panel.querySelector("h1");
          if (heading) heading.focus({ preventScroll: true });
        }
        document.body.classList.toggle("has-overlay", !!newPanel);
        document.title = doc.title;
        var current = doc.querySelector(".menu [aria-current]");
        document.querySelectorAll(".menu a").forEach(function (a) {
          if (current && a.getAttribute("href") === current.getAttribute("href")) a.setAttribute("aria-current", "page");
          else a.removeAttribute("aria-current");
        });
        if (push) history.pushState({}, "", url);
        measureMenu();
      }

      // Let the old panel fade out first when closing
      if (oldPanel && !newPanel && !reduceMotion) {
        oldPanel.classList.add("is-leaving");
        setTimeout(place, 140);
      } else {
        place();
      }
    });
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[href]");
    if (e.defaultPrevented || !a || a.target || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    if (a.getAttribute("href").charAt(0) === "#") return;
    var url = new URL(a.getAttribute("href"), location.href);
    if (url.origin !== location.origin || !PAGES.test(url.pathname)) return;
    e.preventDefault();
    if (url.href === location.href && document.querySelector(".overlay")) return;
    swapTo(url.href, true).catch(function () { location.href = url.href; });
  });

  window.addEventListener("popstate", function () {
    swapTo(location.href, false).catch(function () { location.reload(); });
  });

  // Escape closes an open panel
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    var close = document.querySelector("[data-close]");
    if (close) close.click();
  });

  setup(document);
})();

// ---------- Inquiry buttons ----------
// Not everyone has a mail app set up, so the first tap shows the address and
// copies it; tapping the address after that opens the mail app as usual.
(function () {
  document.querySelectorAll("a[data-email]").forEach(function (link) {
    var original = link.innerHTML;
    var timer;

    link.addEventListener("click", function (e) {
      if (link.classList.contains("is-revealed")) return;   // second tap: open the mail app
      e.preventDefault();
      var email = link.getAttribute("data-email");
      link.classList.add("is-revealed");
      link.innerHTML = email + ' <span class="copied">copied</span>';
      if (navigator.clipboard) navigator.clipboard.writeText(email).catch(function () {});

      // Go back to the short label after a few seconds
      clearTimeout(timer);
      timer = setTimeout(function () {
        link.classList.remove("is-revealed");
        link.innerHTML = original;
      }, 3000);
    });
  });
})();
