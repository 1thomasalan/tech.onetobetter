/* The Tech Brief: dashboard renderer (Concept A v2, Alan approved 2026-12-02).
   One renderer for three places:
   - the Library home (tech.onetobetter.com/): mounts at the top of #today when <script id="brief-dash"> holds the latest issue;
   - per-issue pages (/brief/<date>/): same JSON, standalone shell;
   - the one-page PDF (brief/dash_brief.py): mode "print", fixed US-letter page.
   Data: issues/<date>.json "dash" (schema in RUNBOOK.md, "Dashboard format"). Nothing renders without its source link.
   Connections graph: force layout with label-box collision, computed here (never hand-placed). */
(function () {
  "use strict";
  var REDUCED = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  function chip(s, cls) {
    if (!s || !s.url) return "";
    return '<a class="tbd-src ' + (cls || "") + '" href="' + esc(s.url) + '" target="_blank" rel="noopener" title="' + esc(s.label || host(s.url)) + '"><span aria-hidden="true">\u2197</span> ' + esc(host(s.url)) + "</a>";
  }
  function chips(a, cls) { return (a || []).map(function (s) { return chip(s, cls); }).join(" "); }
  function nobr(t) { return esc(t).replace(/(\S+-\S+)/g, '<span class="tbd-nw">$1</span>'); }
  var PK = { "Advanced manufacturing": "Adv. manufacturing" };
  function pname(k) { return PK[k] || k; }
  function spark(v, w, h, label) {
    v = v || []; if (v.length < 2) return "";
    var mx = Math.max(3, Math.max.apply(null, v)), st = w / (v.length - 1);
    var pts = v.map(function (y, i) { return (i * st).toFixed(1) + "," + (h - 2 - (y / mx) * (h - 4)).toFixed(1); });
    var last = pts[pts.length - 1].split(",");
    return '<svg class="tbd-spark" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="' + esc(label) + '"><title>' + esc(label) + '</title><polyline points="' + pts.join(" ") + '" fill="none" stroke="currentColor" stroke-width="1.3" pathLength="100"/><circle cx="' + last[0] + '" cy="' + last[1] + '" r="2.2"/></svg>';
  }
  function thumb(src, alt, credit, pos, big) {
    if (src) return '<div class="tbd-thumb' + (pos === "top" ? " is-top" : "") + '"><img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy" decoding="async" onerror="this.parentNode.classList.add(\'is-missing\');this.remove()" /></div>';
    return '<div class="tbd-thumb is-art" aria-hidden="true"><b>' + esc(big || "") + "</b></div>";
  }
  function md(iso) { var d = new Date(iso + "T12:00:00Z"); return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }); }
  function viz(s, big) {
    var v = s.viz || {};
    if (v.type === "bars") {
      return '<div class="tbd-bars' + (big ? " is-big" : "") + '">' + v.rows.map(function (r) {
        return '<div class="tbd-bar' + (r.hot ? " is-hot" : "") + '"><span>' + esc(r.l) + '</span><div class="tbd-track"><i style="--w:' + Math.max(2, Math.round(r.v / v.max * 100)) + '%"></i></div><b>' + esc(r.t) + "</b></div>";
      }).join("") + '</div><p class="tbd-vl">' + esc(v.label) + "</p>";
    }
    if (v.type === "flow") {
      var st = v.steps || [];
      return '<div class="tbd-flow"><span>' + esc(st[0]) + '</span><em aria-hidden="true">+</em><span>' + esc(st[1]) + '</span><em aria-hidden="true">\u2192</em><span class="is-end">' + esc(st[2]) + '</span></div><p class="tbd-vl">' + esc(v.label) + "</p>";
    }
    if (v.type === "funnel") {
      return '<div class="tbd-funnel">' + v.rows.map(function (r) { return "<div><b>" + esc(r.n) + "</b><span>" + esc(r.l) + "</span></div>"; }).join("") + "</div>";
    }
    return "";
  }

  // ---------------------------------------------------------------- page
  function render(root, M, opts) {
    opts = opts || {};
    var D = M.dash, print = opts.mode === "print";
    var C = D.connections || {}, nCo = (C.companies || []).length, nCt = (C.countries || []).length, nP = (C.people || []).length;
    var counts = nCo + " companies \u00b7 " + nCt + " countries \u00b7 " + nP + (nP === 1 ? " person" : " people");
    var h = "";
    if (!print && opts.toolbar !== false) {
      h += '<div class="tbd-bar0"><span class="tbd-ed">Issue ' + esc(M.issue_no) + " \u00b7 " + esc(md(M.date)) + (opts.permalink ? ' \u00b7 <a href="' + esc(opts.permalink) + '">Permalink</a>' : "") + "</span>" +
        '<button type="button" class="tbd-pill" data-tbd="graph" aria-haspopup="dialog"><i aria-hidden="true"></i>Connections</button></div>';
    }
    h += '<header class="tbd-mast"><h1 class="tbd-wm"><a href="' + esc(opts.home || "./") + '">The Tech <i>Brief</i></a></h1>' +
      '<div class="tbd-dl"><span class="l"><span class="tbd-full">A One to Better project \u00b7 Issue No. ' + esc(M.issue_no) + '</span><span class="tbd-short">' + esc(String(M.date_label || "").replace(/^(\w{3})\w*, (\w{3})\w* (\d+), (\d{4})$/, "$1, $2 $3, $4")) + '</span></span><span class="c">' + esc(M.date_label) + '</span><span class="r"><span class="tbd-asof">As of ' + esc(M.date) + "</span></span></div></header>";
    h += '<div class="tbd-title"><h2 class="tbd-h1">' + esc(D.title) + '</h2><span class="tbd-meta">' + esc(D.edition || "Dashboard edition") + " \u00b7 " + D.stories.length + " stories \u00b7 " + esc(D.read || "60-second read") + "</span></div>";
    h += '<section class="tbd-bl" aria-label="Bottom line"><p class="tbd-kick">Bottom <br>line</p><div><p>' + D.bottom_line.html + ' <span class="tbd-chs">' + chips(D.bottom_line.sources) + "</span></p></div></section>";
    // stories
    h += '<div class="tbd-sec"><h2 class="tbd-kick">Today\u2019s three</h2><span class="tbd-rule"></span><span class="tbd-note">Products, tools and AI at work</span></div><div class="tbd-stories">';
    D.stories.forEach(function (s, i) {
      h += '<article class="tbd-card" style="--i:' + i + '" data-story="' + esc(s.id) + '">' + thumb(s.img, s.head, s.img_src, s.img_pos, s.big && s.big.n) +
        '<div class="tbd-cb"><div class="tbd-top"><span class="tbd-kick">0' + (i + 1) + " \u00b7 " + esc(s.tag) + '</span><span class="tbd-kick is-g">' + esc(s.co) + "</span></div>" +
        '<h3 class="tbd-head">' + nobr(s.head) + '</h3><p class="tbd-dek">' + nobr(s.dek) + "</p>" +
        '<div class="tbd-num"><span class="n">' + esc(s.big.n) + '</span><span class="l">' + esc(s.big.l) + "</span></div>" +
        '<div class="tbd-viz">' + viz(s) + "</div>" +
        '<p class="tbd-so"><b>So what </b>' + esc(s.so) + "</p>" +
        '<div class="tbd-srow"><span>' + chips(s.sources) + "</span>" + (print ? "" : '<button type="button" class="tbd-open" data-open="' + esc(s.id) + '" aria-haspopup="dialog">Details<span class="tbd-vh"> on ' + esc(s.head) + "</span></button>") + "</div></div></article>";
    });
    h += "</div>";
    // also today
    function it(x, kind) {
      var img = x.img ? '<div class="tbd-ithumb"><img src="' + esc(x.img) + '" alt="" loading="lazy" decoding="async" onerror="this.parentNode.classList.add(\'is-missing\');this.remove()" /></div>' : "";
      // AI at work plays (Alan approved 2026-12-02): an item with a "play" gets a "Try it" button that opens the play drawer.
      // "Try it" wording is allowed ONLY here, never on products, releases or On the radar.
      var pl = kind === "biz" && x.play, src = chip(x.src);
      if (pl && print) src += '<span class="tbd-tryon">Try it online</span>';
      else if (pl) src = '<div class="pl-tryrow">' + src + '<button type="button" class="pl-trybtn" data-play-open="' + esc(x.id) + '" aria-haspopup="dialog">Try it \u2192<span class="tbd-vh">: ' + esc(x.t) + "</span></button></div>";
      return '<li class="tbd-it' + (img ? "" : " is-nt") + (pl && !print ? " is-play" : "") + '"' + (pl && !print ? ' data-play="' + esc(x.id) + '"' : "") + ">" + img + "<div><b>" + esc(x.t) + "</b><span>" + nobr(x.d) + "</span>" +
        (x.s || x.repeat ? '<span class="tbd-stars">' + esc(x.s || "") + (x.repeat ? ' <em class="tbd-rep">' + esc(x.repeat) + "</em>" : "") + "</span>" : "") + src + "</div></li>";
    }
    h += '<div class="tbd-sec"><h2 class="tbd-kick">Also today</h2><span class="tbd-rule"></span><span class="tbd-note">One line each, a source on every line</span></div><div class="tbd-tiles">' +
      '<section class="tbd-tile" style="--i:0"><h3 class="tbd-kick">Shipped</h3><ul>' + D.shipped.map(function (x) { return it(x); }).join("") + "</ul></section>" +
      '<section class="tbd-tile" style="--i:1"><h3 class="tbd-kick">Trending repos</h3><ul>' + D.repos.map(function (x) { return it(x); }).join("") + "</ul></section>" +
      '<section class="tbd-tile" style="--i:2"><h3 class="tbd-kick">AI at work</h3><ul>' + D.business.map(function (x) { return it(x, "biz"); }).join("") +
      (D.business_note ? '<li class="tbd-it is-nt is-aside"><div><span>' + esc(D.business_note) + "</span></div></li>" : "") + "</ul></section></div>";
    // pillar pulse
    var P = D.pulse, byK = {};
    P.pillars.forEach(function (p) { byK[p.k] = p; });
    var tl = P.trend_dates && P.trend_dates.length ? md(P.trend_dates[0]) + " to " + md(P.trend_dates[P.trend_dates.length - 1]) : "";
    function cell(k) {
      var p = byK[k];
      if (!p || !p.src || !p.big) return '<div class="tbd-pt is-quiet" data-k="' + esc(k) + '"><p class="tbd-pk">' + esc(pname(k)) + '</p><div class="tbd-prow"><span class="tbd-big">Quiet today</span>' + spark(p ? p.trend : [], 46, 15, pname(k) + ": items we tagged per issue, " + tl) + '</div><p class="tbd-pl">No sourced signal in today\u2019s picks.</p></div>';
      return '<div class="tbd-pt" data-k="' + esc(k) + '"><p class="tbd-pk">' + esc(p.short || pname(k)) + '</p><div class="tbd-prow"><span class="tbd-big">' + esc(p.big) + "</span>" + spark(p.trend, 46, 15, pname(k) + ": items we tagged per issue, " + tl + ": " + (p.trend || []).join(", ")) + '</div><p class="tbd-pl">' + esc(p.l) + "</p><div>" + chip(p.src) + "</div>" + (p.link ? '<p class="tbd-lnk"><span aria-hidden="true">\u27f7</span> ' + esc(p.link) + "</p>" : "") + "</div>";
    }
    var order = ["Advanced manufacturing", "Robotics", "AI", "Biotechnology", "Energy"];
    h += '<div class="tbd-sec"><h2 class="tbd-kick">Pillar pulse</h2><span class="tbd-rule"></span><span class="tbd-note">How today\u2019s signals connect the pillars \u00b7 red lines = a sourced link today</span></div>' +
      '<div class="tbd-pulse"><svg class="tbd-links" aria-hidden="true"></svg><div class="tbd-prw" tabindex="0" aria-label="Pillar cards, scroll sideways">' +
      order.map(function (k) { return k === "AI" ? '<div class="tbd-hub" data-k="AI"><b>AI</b><span>' + esc(P.hub.l) + "</span></div>" : cell(k); }).join("") +
      '</div><div class="tbd-swipe" aria-hidden="true"><span>Swipe for all 4 pillars \u2192</span><span class="tbd-dots"><i class="on"></i><i></i><i></i><i></i></span></div>';
    var F = P.foundation;
    h += '<div class="tbd-found" data-k="Semiconductors"><p class="tbd-pk">Semiconductors<span>the foundation under every pillar</span></p><span class="tbd-big">' + esc(F.big) + '</span><p class="tbd-pl">' + esc(F.l) + " " + chip(F.src) + "</p>" + spark(F.trend, 52, 16, "Semiconductors: items we tagged per issue, " + tl + ": " + (F.trend || []).join(", ")) +
      '<p class="tbd-flnk">' + (F.links || []).map(esc).join("<br>") + "</p></div>" +
      '<p class="tbd-legend">' + esc(P.legend) + "</p></div>";
    // one percent + connections
    h += '<section class="tbd-one" aria-label="One percent better"><p class="tbd-kick">One percent <br>better</p><div><p class="t">' + esc(D.one.t) + '</p><p class="x">' + esc(D.one.x) + "</p></div>" +
      '<div class="tbd-conn"><span>' + (print ? "Online: tap <b>Connections</b>" + (D.business.some(function (x) { return x.play; }) ? " \u00b7 <b>Try it</b> on AI at work" : "") + "<br>" : "") + esc(counts) + "</span>" + (print ? "" : '<button type="button" class="tbd-pill is-dark" data-tbd="graph" aria-haspopup="dialog"><i aria-hidden="true"></i>Connections</button>') + "</div></section>";
    h += '<footer class="tbd-foot"><p><b>Sources</b> ' + (D.footer_sources || []).map(esc).join(" \u00b7 ") + '. Company figures are as each company reports. <b>\u2197 = source link.</b></p>' +
      '<p class="tbd-disc">Curated and checked with AI. AI can make mistakes, so check the sources on anything important.</p><p class="tbd-otb">A One to Better project' + (print ? " \u00b7 tech.onetobetter.com" : "") + "</p></footer>";
    root.innerHTML = h;
    root.classList.add("tbd", print ? "tbd--print" : "tbd--web");
    var api = { root: root, M: M, D: D, print: print };
    root._tbd = api;
    if (!print) wire(api);
    requestAnimationFrame(function () { drawLinks(root); if (!print) observeIn(root); });
    if (!print) {
      var t; addEventListener("resize", function () { clearTimeout(t); t = setTimeout(function () { drawLinks(root); }, 120); });
      var pr = root.querySelector(".tbd-prw"), dots = root.querySelectorAll(".tbd-dots i");
      pr.addEventListener("scroll", function () {
        var cards = pr.querySelectorAll(".tbd-pt"), best = 0, bd = 1e9, L = pr.getBoundingClientRect().left;
        [].forEach.call(cards, function (c, i) { var d = Math.abs(c.getBoundingClientRect().left - L - 16); if (d < bd) { bd = d; best = i; } });
        [].forEach.call(dots, function (d, i) { d.classList.toggle("on", i === best); });
      }, { passive: true });
    }
    return api;
  }

  function observeIn(root) {
    var parts = root.querySelectorAll(".tbd-card, .tbd-tile, .tbd-pulse, .tbd-bl, .tbd-mast, .tbd-one");
    if (REDUCED || !("IntersectionObserver" in window)) { [].forEach.call(parts, function (e) { e.classList.add("is-in"); }); return; }
    root.classList.add("tbd-anim");
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    [].forEach.call(parts, function (e) { io.observe(e); });
    setTimeout(function () { [].forEach.call(parts, function (e) { e.classList.add("is-in"); }); }, 4000);
  }

  // red link lines in the pillar pulse (desktop + print; hidden when the row scrolls sideways)
  function drawLinks(root) {
    var pu = root.querySelector(".tbd-pulse"), sv = root.querySelector(".tbd-links");
    if (!pu || !sv) return;
    [].forEach.call(pu.querySelectorAll(".tbd-lk"), function (e) { e.remove(); });
    sv.innerHTML = "";
    var prw = pu.querySelector(".tbd-prw");
    if (prw.scrollWidth > prw.clientWidth + 4) return; // swipe layout: no lines
    var B = pu.getBoundingClientRect(), z = B.width / (pu.offsetWidth || B.width) || 1;
    function box(k) { var e = pu.querySelector('[data-k="' + k + '"]'); if (!e) return null; var r = e.getBoundingClientRect(); return { l: (r.left - B.left) / z, t: (r.top - B.top) / z, w: r.width / z, h: r.height / z, round: e.classList.contains("tbd-hub") }; }
    function edge(b, tx, ty) {
      var cx = b.l + b.w / 2, cy = b.t + b.h / 2, dx = tx - cx, dy = ty - cy;
      if (b.round) { var d = Math.sqrt(dx * dx + dy * dy) || 1, r = b.w / 2; return [cx + dx / d * r, cy + dy / d * r]; }
      var sx = dx ? (b.w / 2) / Math.abs(dx) : 1e9, sy = dy ? (b.h / 2) / Math.abs(dy) : 1e9, s = Math.min(sx, sy);
      return [cx + dx * s, cy + dy * s];
    }
    var p = "", lab = "";
    ((root._tbd && root._tbd.D.pulse.lines) || []).forEach(function (L) {
      var a = box(L[0]), b = box(L[1]);
      if (!a || !b) return;
      var ac = [a.l + a.w / 2, a.t + a.h / 2], bc = [b.l + b.w / 2, b.t + b.h / 2];
      // vertical link when one sits above the other
      if (Math.abs(ac[1] - bc[1]) > Math.max(a.h, b.h) / 2 && !(b.w > 400)) { /* normal */ }
      var bx = b.w > a.w * 2.5 ? [ac[0], b.t] : null; // to the wide foundation bar: drop straight down
      var p1 = bx ? [ac[0], a.t + a.h] : edge(a, bc[0], bc[1]);
      if (bx && a.round) p1 = [ac[0], a.t + a.h];
      var p2 = bx || edge(b, ac[0], ac[1]);
      var len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
      if (len < 6) return;
      p += '<path d="M' + p1[0].toFixed(1) + "," + p1[1].toFixed(1) + " L" + p2[0].toFixed(1) + "," + p2[1].toFixed(1) + '" pathLength="100"/>';
      if (L[2] && len > 18) lab += '<span class="tbd-lk" style="left:' + ((p1[0] + p2[0]) / 2).toFixed(1) + "px;top:" + ((p1[1] + p2[1]) / 2).toFixed(1) + 'px">' + esc(L[2]) + "</span>";
    });
    sv.setAttribute("width", pu.offsetWidth); sv.setAttribute("height", pu.offsetHeight);
    sv.innerHTML = p; pu.insertAdjacentHTML("beforeend", lab);
  }

  // ---------------------------------------------------------------- interactions
  var layer, drawer, lastFocus;
  function wire(api) {
    api.root.addEventListener("click", function (ev) {
      var t = ev.target;
      if (t.closest("a")) return;
      var pl = t.closest("[data-play-open], [data-play]");
      if (pl) { openPlay(api, pl.getAttribute("data-play-open") || pl.getAttribute("data-play")); return; }
      var g = t.closest('[data-tbd="graph"]');
      if (g) { openGraph(api); return; }
      var o = t.closest("[data-open]");
      if (o) { openStory(api, o.getAttribute("data-open")); return; }
      var c = t.closest(".tbd-card");
      if (c) openStory(api, c.getAttribute("data-story"));
    });
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { if (drawer && drawer.classList.contains("is-on")) closeStory(); else if (layer && layer.classList.contains("is-on")) closeGraph(); }
      if (ev.key === "Tab") trap(ev);
    });
    if (/[?&]tbd=graph/.test(location.search) || location.hash === "#connections") setTimeout(function () { openGraph(api); }, 300);
    var m = /[?&]tbd=story-([a-z0-9-]+)/.exec(location.search);
    if (m) setTimeout(function () { openStory(api, m[1]); }, 300);
    // play deep links: ?tbd=play-<id> or #play-<id>
    var mp = /[?&]tbd=play-([a-z0-9-]+)/.exec(location.search) || /^#play-([a-z0-9-]+)$/.exec(location.hash);
    if (mp) setTimeout(function () { openPlay(api, mp[1]); }, 300);
    addEventListener("hashchange", function () { var h = /^#play-([a-z0-9-]+)$/.exec(location.hash); if (h) openPlay(api, h[1]); });
  }
  function trap(ev) {
    var box = drawer && drawer.classList.contains("is-on") ? drawer : layer && layer.classList.contains("is-on") ? layer : null;
    if (!box) return;
    var f = [].filter.call(box.querySelectorAll('a[href], button:not([disabled]), [tabindex="0"]'), function (e) { return e.offsetParent !== null; });
    if (!f.length) return;
    var a = f[0], z = f[f.length - 1];
    if (ev.shiftKey && document.activeElement === a) { ev.preventDefault(); z.focus(); }
    else if (!ev.shiftKey && document.activeElement === z) { ev.preventDefault(); a.focus(); }
  }
  function lockScroll(on) { document.documentElement.classList.toggle("tbd-lock", on); }

  function openStory(api, id) {
    var D = api.D, s = D.stories.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var C = D.connections || {}, cos = (C.companies || []).filter(function (c) { return c.to.indexOf(id) >= 0; });
    var cn = {}; (C.countries || []).forEach(function (c) { cn[c.id] = c.name; });
    var ctry = []; cos.forEach(function (c) { if (c.c && ctry.indexOf(cn[c.c]) < 0) ctry.push(cn[c.c]); });
    if (!(drawer && drawer.classList.contains("is-on"))) lastFocus = document.activeElement;
    ensureDrawer(api);
    drawer.classList.remove("pl-wrap"); drawer._play = null;
    var n = D.stories.indexOf(s) + 1;
    drawer.querySelector(".tbd-dbody").innerHTML =
      '<p class="tbd-kick">0' + n + " \u00b7 " + esc(s.tag) + " \u00b7 " + esc(s.co) + '</p><h2 id="tbd-dh">' + nobr(s.head) + "</h2><div>" + chips(s.sources) + "</div>" +
      (s.img ? '<div class="tbd-dimg"><img src="' + esc(s.img) + '" alt="' + esc(s.head) + '" /></div><p class="tbd-cred">Picture: ' + chip(s.img_src) + "</p>" : "") +
      '<div class="tbd-tart"><b>' + esc(s.big.n) + "</b><span>" + esc(s.big.l) + "</span></div>" +
      "<p>" + nobr(s.dek) + " " + esc(s.more || "") + "</p>" +
      '<h3 class="tbd-dsec">The numbers</h3>' + viz(s, true) +
      '<h3 class="tbd-dsec">Pillars it touches</h3><div class="tbd-ptags">' + (s.pillars || []).map(function (p) { return '<div class="tbd-ptag">' + esc(p.k) + "<span>" + esc(p.why) + "</span></div>"; }).join("") + "</div>" +
      '<h3 class="tbd-dsec">Who\u2019s involved</h3><div>' + cos.map(function (c) { return '<span class="tbd-tagc">' + esc(c.name) + "</span>"; }).join("") + ctry.map(function (c) { return '<span class="tbd-tagc is-ctry">' + esc(c) + "</span>"; }).join("") + "</div>" +
      '<h3 class="tbd-dsec">So what</h3><p>' + esc(s.so) + "</p>" +
      '<h3 class="tbd-dsec">Sources</h3><div class="tbd-slist">' + (s.sources || []).map(function (x) { return '<a href="' + esc(x.url) + '" target="_blank" rel="noopener">\u2197 ' + esc(x.label) + " <span>" + esc(x.url.replace(/^https?:\/\//, "").slice(0, 60)) + (x.url.length > 68 ? "\u2026" : "") + "</span></a>"; }).join("") + "</div>";
    [].forEach.call(api.root.querySelectorAll(".tbd-card"), function (c) { c.classList.toggle("is-sel", c.getAttribute("data-story") === id); });
    drawer.classList.add("is-on"); lockScroll(true);
    var d = drawer.querySelector(".tbd-drawer"); d.style.transform = ""; d.scrollTop = 0;
    requestAnimationFrame(function () { drawer.classList.add("is-shown"); drawer.querySelector(".tbd-x").focus(); });
  }
  function ensureDrawer(api) {
    if (drawer) return;
    drawer = document.createElement("div");
    drawer.className = "tbd-dwrap";
    drawer.innerHTML = '<div class="tbd-scrim" data-close></div><div class="tbd-drawer" role="dialog" aria-modal="true" aria-labelledby="tbd-dh"><div class="tbd-grab" aria-hidden="true"></div><button type="button" class="tbd-x" data-close aria-label="Close">\u2715</button><div class="tbd-dbody"></div></div>';
    document.body.appendChild(drawer);
    drawer.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-close]")) return closeStory();
      var c = ev.target.closest("[data-copy]"); if (c) return copyPrompt(c);
      var g = ev.target.closest("[data-play-go]"); if (g) return openPlay(drawer._api, g.getAttribute("data-play-go"));
    });
    dragToClose(drawer.querySelector(".tbd-drawer"));
  }

  // ---------------------------------------------------------------- AI at work play drawer (Alan approved 2026-12-02)
  // Structure borrowed from aibusinessplays.com "plays"; every word is ours. Data: dash.business[i].play (schema in RUNBOOK.md).
  function mdy(iso) { var d = new Date(iso + "T12:00:00Z"); return isNaN(d) ? esc(iso) : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }); }
  function brk(t) { return esc(t).replace(/\[([^\]]+)\]/g, "<mark>[$1]</mark>"); }
  function plBars(b) {
    if (!b || !b.rows) return "";
    return '<div class="pl-bars">' + b.rows.map(function (r) {
      return '<div class="pl-bar' + (r.hot ? " is-hot" : "") + '"><span>' + esc(r.l) + '</span><div class="pl-track" aria-hidden="true"><i style="--w:' + Math.max(2, Math.round(r.v / (b.max || 1) * 100)) + '%"></i></div><b>' + esc(r.t) + "</b></div>";
    }).join("") + '<p class="pl-vl">' + esc(b.label) + "</p></div>";
  }
  function plHow(h) {
    if (!h) return "";
    if (h.type === "stages") {
      return '<ol class="pl-stages">' + h.steps.map(function (s, i) {
        return '<li><span class="pl-sn">Stage ' + (i + 1) + "</span><b>" + esc(s.t) + "</b><span>" + nobr(s.x) + "</span></li>";
      }).join("") + "</ol>" + (h.span ? '<div class="pl-span"><i aria-hidden="true"></i><span>' + esc(h.span) + "</span></div>" : "");
    }
    return '<ol class="pl-flow" style="--n:' + h.steps.length + '">' + h.steps.map(function (s, i) {
      return '<li class="' + (i === h.steps.length - 1 ? "is-end" : "") + '"><i aria-hidden="true">' + (i + 1) + "</i><span>" + esc(s) + "</span></li>";
    }).join("") + "</ol>";
  }
  function playHtml(D, x) {
    var p = x.play, R = p.result || {}, W = p.who || {};
    var others = D.business.filter(function (y) { return y.id !== x.id && y.play; });
    var h = '<p class="tbd-kick">AI at work \u00b7 <span class="tbd-nw">' + esc(p.cat) + '</span></p><h2 id="tbd-dh">' + nobr(p.head || x.t) + "</h2>" +
      (p.tool ? '<div class="pl-chips"><span class="pl-tool"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5l1.6 4.2 4.4.3-3.4 2.8 1.1 4.3L8 10.7l-3.7 2.4 1.1-4.3L2 6l4.4-.3z"/></svg>' + esc(p.tool) + "</span></div>" : "");
    h += '<h3 class="tbd-dsec">The result</h3><div class="pl-res"><div class="pl-flags">' + (R.flags || []).map(function (f, i) { return '<span class="pl-flag' + (i ? " is-g" : "") + '">' + esc(f) + "</span>"; }).join("") + "</div>" +
      '<b class="pl-n">' + esc(R.n) + '</b><span class="pl-l">' + nobr(R.l) + "</span>" +
      (R.stats ? '<div class="pl-stats">' + R.stats.map(function (s) { return "<div><b>" + esc(s.n) + "</b><span>" + esc(s.l) + "</span></div>"; }).join("") + "</div>" : "") +
      "</div><p>" + nobr(R.said) + "</p>" + plBars(R.bars);
    var av = W.img ? '<img src="' + esc(W.img) + '" alt="' + esc(W.name) + '" loading="lazy" onerror="this.parentNode.innerHTML=\'<span>' + esc(W.initials || "") + '</span>\'">' : "<span>" + esc(W.initials) + "</span>";
    h += '<h3 class="tbd-dsec">Who did it</h3><div class="pl-who"><div class="pl-av">' + av + '</div><div><b>' + esc(W.name) + '</b><span class="o">' + esc(W.org) + '</span><span class="r">' + nobr(W.role) + "</span>" +
      (W.url ? '<a href="' + esc(W.url) + '" target="_blank" rel="noopener">\u2197 ' + esc(W.url_label || host(W.url)) + (W.date ? ' <span class="tbd-nw">\u00b7 ' + mdy(W.date) + "</span>" : "") + "</a>" : "") + "</div></div>" +
      (W.img && W.img_src ? '<p class="tbd-cred">Picture: ' + esc(W.img_src.label) + " " + chip(W.img_src) + "</p>" : "");
    h += '<h3 class="tbd-dsec">How they did it</h3>' + plHow(p.how) + (p.how && p.how.note ? '<p class="pl-note">' + nobr(p.how.note) + "</p>" : "");
    h += '<h3 class="tbd-dsec">Try it yourself</h3><ol class="pl-try">' + (p.try || []).map(function (t, i) { return '<li><i aria-hidden="true">' + (i + 1) + "</i><span>" + nobr(t) + "</span></li>"; }).join("") + '</ol><p class="pl-lab">' + esc(p.try_label) + "</p>";
    h += '<h3 class="tbd-dsec" id="pl-prompt-h">Starter prompt</h3><div class="pl-prompt"><div class="pl-ph"><span>Paste into any AI chat</span><button type="button" class="pl-copy" data-copy>Copy<span class="tbd-vh"> the starter prompt</span></button></div><pre>' + brk(p.prompt) + '</pre></div>' +
      '<p class="pl-cmsg" role="status" aria-live="polite"></p><p class="pl-lab">' + brk(p.prompt_label) + "</p>";
    if (p.routine && p.routine.length) h += '<h3 class="tbd-dsec">Make it a routine</h3><ol class="pl-rt">' + p.routine.map(function (r, i) { return '<li><span class="pl-rk">' + (i + 1) + " of " + p.routine.length + "</span><b>" + esc(r.t) + "</b><span>" + nobr(r.x) + "</span></li>"; }).join("") + "</ol>";
    if (p.watch) h += '<div class="pl-watch"><h3>Watch out</h3><ul>' + p.watch.items.map(function (w) { return "<li>" + nobr(w) + "</li>"; }).join("") + "</ul>" + (p.watch.safer ? '<p><b>Safer version </b>' + nobr(p.watch.safer) + "</p>" : "") + "</div>";
    h += '<h3 class="tbd-dsec">Sources</h3><div class="tbd-slist pl-src">' + (p.sources || []).map(function (s) {
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener"><em class="' + (s.kind === "Primary" ? "is-p" : "") + '">' + esc(s.kind) + "</em>\u2197 " + esc(s.label) + " <span>" + esc(s.note) + " \u00b7 " + esc(host(s.url)) + "</span></a>";
    }).join("") + '</div><p class="pl-chk">' + esc(p.checked || "") + " Figures are as each person reports them. Steps and prompt are One to Better\u2019s.</p>";
    if (others.length) h += '<button type="button" class="pl-next" data-play-go="' + esc(others[0].id) + '"><span>Next in AI at work</span><b>' + esc(others[0].t) + " \u2192</b></button>";
    return h;
  }
  function openPlay(api, id) {
    var D = api.D, x = (D.business || []).filter(function (y) { return y.id === id && y.play; })[0];
    if (!x) return;
    if (layer && layer.classList.contains("is-on")) closeGraph(true);
    if (!(drawer && drawer.classList.contains("is-on"))) lastFocus = document.activeElement;
    ensureDrawer(api);
    drawer._api = api; drawer._play = x;
    drawer.classList.add("pl-wrap");
    drawer.querySelector(".tbd-dbody").innerHTML = playHtml(D, x);
    [].forEach.call(document.querySelectorAll(".tbd-card.is-sel"), function (c) { c.classList.remove("is-sel"); });
    [].forEach.call(api.root.querySelectorAll(".tbd-it[data-play]"), function (e) { e.classList.toggle("is-sel", e.getAttribute("data-play") === id); });
    drawer.classList.add("is-on"); lockScroll(true);
    var d = drawer.querySelector(".tbd-drawer"); d.style.transform = ""; d.scrollTop = 0;
    requestAnimationFrame(function () { drawer.classList.add("is-shown"); drawer.querySelector(".tbd-x").focus({ preventScroll: true }); });
  }
  function copyPrompt(btn) {
    var x = drawer && drawer._play; if (!x) return;
    var t = x.play.prompt, msg = drawer.querySelector(".pl-cmsg");
    function label(txt, ok) {
      btn.firstChild.nodeValue = txt; btn.classList.toggle("is-done", !!ok);
      clearTimeout(btn._t); btn._t = setTimeout(function () { btn.firstChild.nodeValue = "Copy"; btn.classList.remove("is-done"); }, 2400);
    }
    function done() { label("Copied \u2713", true); if (msg) msg.textContent = "Prompt copied. Paste it into any AI chat."; }
    function fail() {
      // last resort: select the prompt so the reader can copy it by hand
      var pre = drawer.querySelector(".pl-prompt pre"), r = document.createRange(); r.selectNodeContents(pre);
      var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      label("Selected", false);
      if (msg) msg.textContent = "Your browser blocked copying. The prompt is selected: press Ctrl+C (\u2318C on a Mac) or use Copy from your phone\u2019s menu.";
    }
    function legacy() {
      var a = document.createElement("textarea"), ok = false; a.value = t; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.top = "0"; a.style.opacity = "0";
      drawer.appendChild(a); a.select();
      try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      a.remove(); btn.focus({ preventScroll: true }); ok ? done() : fail();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, legacy); else legacy();
  }
  function closeStory() {
    if (!drawer) return;
    drawer.classList.remove("is-shown");
    [].forEach.call(document.querySelectorAll(".tbd-it.is-sel"), function (e) { e.classList.remove("is-sel"); });
    if (/^#play-/.test(location.hash) && history.replaceState) history.replaceState(null, "", location.pathname + location.search);
    setTimeout(function () { drawer.classList.remove("is-on"); if (!(layer && layer.classList.contains("is-on"))) lockScroll(false); }, REDUCED ? 0 : 260);
    [].forEach.call(document.querySelectorAll(".tbd-card.is-sel"), function (c) { c.classList.remove("is-sel"); });
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function dragToClose(el) {
    var y0 = null, dy = 0;
    el.addEventListener("pointerdown", function (ev) {
      if (innerWidth > 600 || !ev.target.closest(".tbd-grab, .tbd-dbody > .tbd-kick, h2")) { if (!ev.target.closest(".tbd-grab")) return; }
      if (el.scrollTop > 0) return;
      y0 = ev.clientY; dy = 0; el.setPointerCapture(ev.pointerId); el.style.transition = "none";
    });
    el.addEventListener("pointermove", function (ev) { if (y0 == null) return; dy = Math.max(0, ev.clientY - y0); el.style.transform = "translateY(" + dy + "px)"; });
    function end() { if (y0 == null) return; y0 = null; el.style.transition = ""; if (dy > 90) closeStory(); else el.style.transform = ""; }
    el.addEventListener("pointerup", end); el.addEventListener("pointercancel", end);
  }

  // ---------------------------------------------------------------- connections layer
  function openGraph(api) {
    var D = api.D, C = D.connections, M = api.M;
    lastFocus = document.activeElement;
    if (drawer && drawer.classList.contains("is-on")) closeStory();
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "tbd-glayer";
      layer.setAttribute("role", "dialog"); layer.setAttribute("aria-modal", "true"); layer.setAttribute("aria-labelledby", "tbd-gh");
      document.body.appendChild(layer);
      layer.addEventListener("click", function (ev) {
        var t = ev.target;
        if (t.closest("[data-gclose]")) { closeGraph(); return; }
        var tab = t.closest("[data-gtab]");
        if (tab) { setTab(tab.getAttribute("data-gtab")); return; }
        var lg = t.closest("[data-gtype]");
        if (lg) { var on = lg.getAttribute("aria-pressed") !== "true"; lg.setAttribute("aria-pressed", on ? "true" : "false"); layer.classList.toggle("hide-" + lg.getAttribute("data-gtype"), !on); return; }
        var st = t.closest("[data-gstory]");
        if (st && !t.closest("a")) { var id = st.getAttribute("data-gstory"); closeGraph(true); setTimeout(function () { openStory(layer._api, id); }, REDUCED ? 0 : 200); return; }
        var nd = t.closest("[data-gnode]");
        if (nd && !t.closest("a")) { focusNode(nd.getAttribute("data-gnode")); return; }
        if (t.closest(".tbd-map") && !t.closest("a")) focusNode(null);
      });
    }
    layer._api = api;
    var cn = {}; C.countries.forEach(function (c) { cn[c.id] = c; });
    var items = {}; C.items.forEach(function (x) { items[x.id] = x; });
    var whereRows = C.countries.map(function (c) {
      var cos = C.companies.filter(function (x) { return x.c === c.id; });
      return { c: c, cos: cos };
    }).sort(function (a, b) { return b.cos.length - a.cos.length; });
    var mx = Math.max.apply(null, whereRows.map(function (r) { return r.cos.length; }).concat([1]));
    var nStories = C.items.filter(function (x) { return x.story; }).length;
    layer.innerHTML = '<div class="tbd-gin">' +
      '<div class="tbd-ghd"><div><p class="tbd-kick">Connections \u00b7 ' + esc(M.date) + '</p><h2 id="tbd-gh">Who and where is behind today\u2019s brief</h2><p class="tbd-gsub">' + nStories + " stories, " + (C.items.length - nStories) + " more items, " + C.companies.length + " companies, " + C.countries.length + " countries, " + C.people.length + " people</p></div>" +
      '<div class="tbd-lg" role="group" aria-label="Show or hide">' +
      '<button type="button" data-gtype="s" aria-pressed="true"><i class="s"></i>Stories</button><button type="button" data-gtype="co" aria-pressed="true"><i class="co"></i>Companies</button><button type="button" data-gtype="c" aria-pressed="true"><i class="c"></i>Countries</button><button type="button" data-gtype="p" aria-pressed="true"><i class="p"></i>People</button></div>' +
      '<button type="button" class="tbd-gx" data-gclose aria-label="Close connections">\u2715</button>' +
      '<div class="tbd-gtabs" role="tablist" aria-label="View"><button type="button" role="tab" data-gtab="map" aria-selected="true">Map</button><button type="button" role="tab" data-gtab="where" aria-selected="false">Where</button><button type="button" role="tab" data-gtab="who" aria-selected="false">Who</button></div></div>' +
      '<div class="tbd-gbody"><div class="tbd-map" data-panel="map"><svg aria-hidden="true"></svg><div class="tbd-nodes"></div></div>' +
      '<aside class="tbd-side">' +
      '<section data-panel="where"><h3>Where <span>company headquarters</span></h3>' + whereRows.map(function (r) {
        return '<div class="tbd-ctry" data-gnode="' + esc(r.c.id) + '" tabindex="0"><div class="tx"><b>' + esc(r.c.name) + "</b><span>" + r.cos.length + '</span></div><div class="tr"><i style="--w:' + Math.round(r.cos.length / mx * 100) + '%"></i></div><p class="who">' + r.cos.map(function (x) { return esc(x.name); }).join(", ") + (r.cos.length && r.cos.every(function (x) { return x.csrc; }) ? " " + chip(r.cos[0].csrc) : "") + "</p></div>";
      }).join("") + "</section>" +
      '<section data-panel="who"><h3>Who <span>by story and item</span></h3>' + C.items.map(function (x) {
        var cos = C.companies.filter(function (c) { return c.to.indexOf(x.id) >= 0; });
        return '<div class="tbd-wg"' + (x.story ? ' data-gstory="' + esc(x.id) + '" tabindex="0"' : "") + '><div class="h"><b class="' + (x.story ? "st" : "") + '">' + esc(x.label) + "</b>" + chip(x.src) + '</div><p class="cos">' + cos.map(function (c) { return '<span class="co1">' + esc(c.name) + (c.c ? "<em>" + esc(c.c) + "</em>" : "") + "</span>"; }).join(" \u00b7 ") + "</p></div>";
      }).join("") +
      '<h3>People</h3>' + C.people.map(function (p) { return '<div class="tbd-wg"><div class="h"><b>' + esc(p.name) + "</b>" + chip(p.src) + '</div><p class="cos">' + esc(p.role) + "</p></div>"; }).join("") + "</section></aside></div>" +
      '<p class="tbd-gft">Tap a red story to open it; tap a company or country to light up its links. Every story and item carries its source link. ' + esc(C.note || "") + "</p></div>";
    layer.classList.add("is-on"); lockScroll(true);
    setTab("map");
    requestAnimationFrame(function () { layer.classList.add("is-shown"); layoutGraph(api); layer.querySelector(".tbd-gx").focus(); });
    if (!layer._rs) { layer._rs = 1; var t; addEventListener("resize", function () { if (!layer.classList.contains("is-on")) return; clearTimeout(t); t = setTimeout(function () { layoutGraph(layer._api); }, 150); }); }
  }
  function setTab(name) {
    if (!layer) return;
    [].forEach.call(layer.querySelectorAll("[data-gtab]"), function (b) { b.setAttribute("aria-selected", b.getAttribute("data-gtab") === name ? "true" : "false"); });
    layer.setAttribute("data-tab", name);
    var gin = layer.querySelector(".tbd-gin");
    if (gin && innerWidth <= 600) gin.scrollTop = 0;
    if (name === "map") requestAnimationFrame(function () { layoutGraph(layer._api); });
  }
  function closeGraph(keepLock) {
    if (!layer) return;
    layer.classList.remove("is-shown");
    setTimeout(function () { layer.classList.remove("is-on"); if (!keepLock) lockScroll(false); }, REDUCED ? 0 : 250);
    if (!keepLock && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function focusNode(id) {
    if (!layer) return;
    var map = layer.querySelector(".tbd-map"), g = layer._graph;
    if (!g) return;
    if (!id || layer._focus === id) { layer._focus = null; map.classList.remove("is-focus"); [].forEach.call(map.querySelectorAll(".is-hl"), function (e) { e.classList.remove("is-hl"); }); return; }
    layer._focus = id;
    var keep = {}; keep[id] = 1;
    g.edges.forEach(function (e) { if (e.a === id) keep[e.b] = 1; if (e.b === id) keep[e.a] = 1; });
    map.classList.add("is-focus");
    [].forEach.call(map.querySelectorAll("[data-gnode], [data-gstory]"), function (n) { var k = n.getAttribute("data-gnode") || n.getAttribute("data-gstory"); n.classList.toggle("is-hl", !!keep[k]); });
    [].forEach.call(map.querySelectorAll("line"), function (l) { l.classList.toggle("is-hl", l.getAttribute("data-a") === id || l.getAttribute("data-b") === id); });
    if (innerWidth <= 600) { setTab("map"); }
  }

  // force layout with label boxes: deterministic (seeded by index), fitted to the map box
  var CTX;
  function tw(t, font) { if (!CTX) CTX = document.createElement("canvas").getContext("2d"); CTX.font = font; return CTX.measureText(t).width; }
  function layoutGraph(api) {
    if (!layer || !api) return;
    var map = layer.querySelector(".tbd-map");
    if (!map || !map.offsetWidth) return;
    var W = map.offsetWidth, H = map.offsetHeight, mob = innerWidth <= 600, C = api.D.connections;
    var fs = mob ? 1.18 : 1;
    var FONT = '"Helvetica Neue", Helvetica, Arial, "Nimbus Sans", sans-serif';
    var N = [], idx = {};
    function add(n) { idx[n.id] = N.length; N.push(n); }
    C.items.forEach(function (x) {
      var b = (x.story ? 700 : 600) + " " + Math.round((x.story ? 12.5 : 11.5) * fs) + "px " + FONT, s = "700 " + Math.round(10 * fs) + "px " + FONT;
      var w = Math.max(tw(x.label, b), tw("\u2197 " + host(x.src && x.src.url), s)) + 8;
      add({ id: x.id, t: x.story ? "s" : "i", r: x.story ? 10 : 5.5, w: w, h: (x.story ? 20 : 11) + 30 * fs, x: 0, y: 0, label: x.label, src: x.src });
    });
    C.companies.forEach(function (c) { add({ id: c.id, t: "co", r: 3.6, w: tw(c.name, Math.round(11 * fs) + "px " + FONT) + 8, h: 8 + 16 * fs, label: c.name, c: c.c }); });
    C.countries.forEach(function (c) {
      var n = C.companies.filter(function (x) { return x.c === c.id; }).length;
      add({ id: c.id, t: "c", r: 5 + Math.min(6, n), w: Math.max(tw(c.name, "700 " + Math.round(11.5 * fs) + "px " + FONT), tw(n + " companies", Math.round(10 * fs) + "px " + FONT)) + 8, h: 14 + 30 * fs, label: c.name, n: n });
    });
    C.people.forEach(function (p) { add({ id: p.id, t: "p", r: 5.5, w: Math.max(tw(p.name, "700 " + Math.round(11.5 * fs) + "px " + FONT), tw(p.role, Math.round(10 * fs) + "px " + FONT), tw("\u2197 " + host(p.src.url), "700 " + Math.round(10 * fs) + "px " + FONT)) + 8, h: 12 + 44 * fs, label: p.name, role: p.role, src: p.src }); });
    var E = [];
    C.companies.forEach(function (c) { c.to.forEach(function (t) { if (idx[t] != null) E.push({ a: c.id, b: t, k: N[idx[t]].t === "s" ? "r" : "" }); }); if (c.c && idx[c.c] != null) E.push({ a: c.id, b: c.c, k: "c" }); });
    C.people.forEach(function (p) { p.to.forEach(function (t) { if (idx[t] != null) E.push({ a: p.id, b: t, k: "p" }); }); });
    // seed: stories near the middle, items around them, companies near their first link, countries outside
    var cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2;
    var its = N.filter(function (n) { return n.t === "s" || n.t === "i"; });
    its.forEach(function (n, i) { var a = i / its.length * Math.PI * 2 - Math.PI / 2, rr = n.t === "s" ? R * .28 : R * .55; n.x = cx + Math.cos(a) * rr * (W / Math.min(W, H)); n.y = cy + Math.sin(a) * rr; });
    N.forEach(function (n, i) {
      if (n.t === "s" || n.t === "i") return;
      var e = E.filter(function (e) { return e.a === n.id || e.b === n.id; })[0], o = e ? N[idx[e.a === n.id ? e.b : e.a]] : null;
      var a = i * 2.39996;
      if (n.t === "c") { n.x = cx + Math.cos(a) * R * .9 * (W / Math.min(W, H)) * .9; n.y = cy + Math.sin(a) * R * .9; return; }
      n.x = (o && o.x ? o.x : cx) + Math.cos(a) * 40; n.y = (o && o.y ? o.y : cy) + Math.sin(a) * 40;
    });
    var pad = 10, top = 6;
    function clamp(n) { n.x = Math.max(pad + n.w / 2, Math.min(W - pad - n.w / 2, n.x)); n.y = Math.max(top + n.r, Math.min(H - pad - n.h + n.r, n.y)); }
    var it = 420, REP = Math.max(2600, W * H / N.length * (mob ? .45 : .7));
    for (var k = 0; k < it; k++) {
      var cool = 1 - k / it, i, j;
      for (i = 0; i < N.length; i++) { N[i].vx = 0; N[i].vy = 0; }
      for (i = 0; i < N.length; i++) for (j = i + 1; j < N.length; j++) {
        var a = N[i], b = N[j], dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy + 0.01, d = Math.sqrt(d2);
        var f = REP / d2; a.vx -= dx / d * f; a.vy -= dy / d * f; b.vx += dx / d * f; b.vy += dy / d * f;
      }
      E.forEach(function (e) {
        var a = N[idx[e.a]], b = N[idx[e.b]], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
        var L = e.k === "c" ? R * .55 : e.k === "p" ? 70 : 85, s = e.k === "c" ? .012 : .04, f = (d - L) * s;
        a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f;
      });
      N.forEach(function (n) { var g = n.t === "s" ? .012 : .003; n.vx += (cx - n.x) * g; n.vy += (cy - n.y) * g * (W / H); var m = 14 * cool + 1; n.x += Math.max(-m, Math.min(m, n.vx)); n.y += Math.max(-m, Math.min(m, n.vy)); });
      if (k > it * .3) collide(N, 2);
      N.forEach(clamp);
    }
    for (var q = 0; q < 160; q++) { collide(N, 3); N.forEach(clamp); }
    function collide(N, gap) {
      for (var i = 0; i < N.length; i++) for (var j = i + 1; j < N.length; j++) {
        var a = N[i], b = N[j];
        var ax0 = a.x - a.w / 2 - gap, ax1 = a.x + a.w / 2 + gap, ay0 = a.y - a.r - gap, ay1 = a.y - a.r + a.h + gap;
        var bx0 = b.x - b.w / 2, bx1 = b.x + b.w / 2, by0 = b.y - b.r, by1 = b.y - b.r + b.h;
        var ox = Math.min(ax1, bx1) - Math.max(ax0, bx0), oy = Math.min(ay1, by1) - Math.max(ay0, by0);
        if (ox > 0 && oy > 0) {
          if (ox < oy) { var sx = (a.x < b.x ? -1 : 1) * ox / 2; a.x += sx; b.x -= sx; }
          else { var sy = (a.y < b.y ? -1 : 1) * oy / 2; a.y += sy; b.y -= sy; }
        }
      }
    }
    // overlap score (for QA): count of remaining label-box overlaps
    var ov = 0;
    for (var i2 = 0; i2 < N.length; i2++) for (var j2 = i2 + 1; j2 < N.length; j2++) {
      var A = N[i2], Bn = N[j2];
      if (Math.min(A.x + A.w / 2, Bn.x + Bn.w / 2) - Math.max(A.x - A.w / 2, Bn.x - Bn.w / 2) > 1 && Math.min(A.y - A.r + A.h, Bn.y - Bn.r + Bn.h) - Math.max(A.y - A.r, Bn.y - Bn.r) > 1) ov++;
    }
    layer._graph = { nodes: N, edges: E, overlaps: ov };
    var sv = map.querySelector("svg");
    sv.setAttribute("width", W); sv.setAttribute("height", H); sv.setAttribute("viewBox", "0 0 " + W + " " + H);
    sv.innerHTML = E.map(function (e) { var a = N[idx[e.a]], b = N[idx[e.b]]; return '<line data-a="' + e.a + '" data-b="' + e.b + '" class="' + e.k + '" x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" pathLength="100"/>'; }).join("");
    map.querySelector(".tbd-nodes").innerHTML = N.map(function (n, i) {
      var st = 'style="left:' + n.x.toFixed(1) + "px;top:" + (n.y - n.r).toFixed(1) + "px;--d:" + (i * 18) + 'ms"', dot = '<i style="width:' + n.r * 2 + "px;height:" + n.r * 2 + 'px"></i>';
      if (n.t === "s") return '<button type="button" class="tbd-sn s" data-gstory="' + esc(n.id) + '" ' + st + ">" + dot + "<b>" + esc(n.label) + "</b>" + (n.src ? '<a href="' + esc(n.src.url) + '" target="_blank" rel="noopener">\u2197 ' + esc(host(n.src.url)) + "</a>" : "") + "</button>";
      if (n.t === "i") return '<div class="tbd-sn i" data-gnode="' + esc(n.id) + '" ' + st + ">" + dot + "<b>" + esc(n.label) + "</b>" + (n.src ? '<a href="' + esc(n.src.url) + '" target="_blank" rel="noopener">\u2197 ' + esc(host(n.src.url)) + "</a>" : "") + "</div>";
      if (n.t === "co") return '<button type="button" class="tbd-sn co" data-gnode="' + esc(n.id) + '" ' + st + ">" + dot + "<span>" + esc(n.label) + "</span></button>";
      if (n.t === "c") return '<button type="button" class="tbd-sn c" data-gnode="' + esc(n.id) + '" ' + st + ">" + dot + "<b>" + esc(n.label) + "</b><span>" + n.n + (n.n === 1 ? " company" : " companies") + "</span></button>";
      return '<div class="tbd-sn p" data-gnode="' + esc(n.id) + '" ' + st + ">" + dot + "<b>" + esc(n.label) + "</b><span>" + esc(n.role) + '</span><a href="' + esc(n.src.url) + '" target="_blank" rel="noopener">\u2197 ' + esc(host(n.src.url)) + "</a></div>";
    }).join("");
    map.classList.remove("is-drawn"); void map.offsetWidth; map.classList.add("is-drawn");
  }

  // ---------------------------------------------------------------- mount
  function mount() {
    var tag = document.getElementById("brief-dash");
    if (!tag) return;
    var data; try { data = JSON.parse(tag.textContent); } catch (e) { return; }
    var M = data.issues && data.issues[data.latest];
    if (!M || !M.dash) return;
    var host0 = document.getElementById("tbd-root");
    if (!host0) {
      var sec = document.getElementById("today");
      if (!sec) return;
      host0 = document.createElement("div");
      host0.id = "tbd-root";
      sec.insertBefore(host0, sec.firstChild);
      document.documentElement.classList.add("tbd-home");
    }
    window.TBDash.api = render(host0, M, { mode: "web", permalink: "brief/" + M.date + "/" });
    // keep our block first if the phone layout redraws the Today screen
    if ("MutationObserver" in window && host0.parentNode && host0.parentNode.id === "today") {
      new MutationObserver(function () { var s = document.getElementById("today"); if (s && s.firstChild !== host0) s.insertBefore(host0, s.firstChild); }).observe(host0.parentNode, { childList: true });
    }
  }
  window.TBDash = { render: render, layoutGraph: function () { if (layer) layoutGraph(layer._api); }, graph: function () { return layer && layer._graph; }, openGraph: function () { if (window.TBDash.api) openGraph(window.TBDash.api); }, openStory: function (id) { if (window.TBDash.api) openStory(window.TBDash.api, id); }, openPlay: function (id) { if (window.TBDash.api) openPlay(window.TBDash.api, id); }, close: function () { closeStory(); closeGraph(); } };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
