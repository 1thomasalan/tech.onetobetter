/* The Tech Brief: Patterns (formerly Explore), approved by Alan 2026-12-06 (mockups/patterns-tabs-2026-12-06).
   Patterns is its own view with five tabs, one shown at a time:
     Trends (Pulse + Five pillars) · Companies (Story arcs) · Repos (Star race) · Connections (Graph) · Map (Map).
   Today / Library / Saved no longer scroll through these sections. Who and where (#directory) stays in Library.
   Links: #patterns, #patterns/<tab>, #patterns/<tab>/<section-id>. Old links still work and are rewritten in place:
     #explore -> #patterns/trends, #pulse/#pillars -> trends, #arcs -> companies, #star-race -> repos,
     #graph -> connections, #map -> map. ?graph=<date> (the issue's "Connections map") opens Connections filtered to that date
     (otb-dash.js goGraph scrolls #graph into view; the scrollIntoView hook below opens its tab first).
   Desktop (>=1024): underline tab row, sticky under the top nav. Phone/tablet app (<1024, otb-app.js): sticky pill row.
   The static header + tab bar + section attributes are written by publish_github.py; if they are missing (e.g. the Hark
   preview), this file builds them. Needs nothing else; works with or without otb-app.js. */
(function () {
  "use strict";
  var H = document.documentElement;
  var TABS = [
    { id: "trends", label: "Trends", secs: ["pulse", "pillars"], line: "What the brief covers more, or less, week by week." },
    { id: "companies", label: "Companies", secs: ["arcs"], line: "The companies the brief keeps coming back to, story by story." },
    { id: "repos", label: "Repos", secs: ["star-race"], line: "Which AI repos lead on GitHub stars, brief by brief." },
    { id: "connections", label: "Connections", secs: ["graph"], line: "How every story, repo and paper links to the names in it." },
    { id: "map", label: "Map", secs: ["map"], line: "Where the companies in the brief are based." }
  ];
  var OLD = { explore: "trends", connections: null };
  TABS.forEach(function (t) { t.secs.forEach(function (s) { OLD[s] = t.id; }); });
  delete OLD.connections; // #connections belongs to the issue page (otb-dash.js handles it)
  function $(id) { return document.getElementById(id); }
  function tabById(id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].id === id) return TABS[i]; return null; }
  function tabOfSec(id) { for (var i = 0; i < TABS.length; i++) if (TABS[i].secs.indexOf(id) >= 0) return TABS[i].id; return ""; }
  if (!$("arcs") && !$("graph")) return; // not the home page (e.g. /brief/<date>/)
  H.classList.add("pt");

  // ---------- DOM (fallback when the page was not prepared by publish_github.py) ----------
  function ensureDom() {
    var first = $("arcs") || $("pulse");
    if (!$("patterns") && first) {
      var sec = document.createElement("section");
      sec.className = "section pt-head";
      sec.id = "patterns";
      sec.setAttribute("data-nav", "Patterns");
      sec.setAttribute("aria-labelledby", "pt-h");
      sec.innerHTML = '<div class="head pt-top"><h2 id="pt-h" class="pt-title">Patterns</h2>' +
        '<p class="head__sub pt-intro">What keeps showing up across every brief, one view at a time.</p></div>' +
        '<p class="x-sr" id="pt-live" role="status" aria-live="polite"></p>';
      first.parentNode.insertBefore(sec, first);
    }
    if (!$("pt-bar") && first) {
      var bar = document.createElement("div");
      bar.className = "pt-bar";
      bar.id = "pt-bar";
      bar.innerHTML = '<nav class="pt-tabs" role="tablist" aria-label="Patterns">' + TABS.map(function (t) {
        return '<a role="tab" class="pt-tab" id="pt-tab-' + t.id + '" href="#patterns/' + t.id + '" data-pt="' + t.id + '" aria-selected="false">' + t.label + "</a>";
      }).join("") + "</nav>";
      first.parentNode.insertBefore(bar, first);
    }
    TABS.forEach(function (t) {
      t.secs.forEach(function (id) {
        var s = $(id);
        if (!s) return;
        s.setAttribute("data-pt-tab", t.id);
        s.setAttribute("role", "tabpanel");
        s.setAttribute("aria-labelledby", "pt-tab-" + t.id);
        var e = s.querySelector(".head__eyebrow");
        if (e && /Explore/.test(e.textContent)) {
          if (t.secs.length > 1) e.textContent = t.label + " \u00b7 " + (id === "pillars" ? "Five pillars" : s.getAttribute("data-nav"));
          else e.setAttribute("data-pt-hide", "1");
        }
      });
    });
    var arcs = $("arcs");
    if (arcs && !arcs.querySelector(".pt-more-link")) {
      var p = document.createElement("p");
      p.className = "pt-more-link";
      p.innerHTML = 'Looking for one company or person? <a href="#directory">Open Who and where in Library</a>';
      arcs.appendChild(p);
    }
  }
  // Desktop top nav: Explore -> Patterns (publish_github.py does this statically; this covers the fallback)
  function patchNav() {
    var g = document.querySelector('.x-nav__g[data-group="explore"]');
    if (g) { g.textContent = "Patterns"; g.setAttribute("href", "#patterns"); }
    var sub = document.querySelector('.x-nav__sub[data-group="explore"]');
    if (sub && sub.getAttribute("aria-label") !== "Patterns") {
      sub.setAttribute("aria-label", "Patterns");
      [].forEach.call(sub.querySelectorAll("a"), function (a, i) {
        var t = TABS[i];
        if (t) { a.setAttribute("href", "#patterns/" + t.id); a.setAttribute("data-pt", t.id); a.textContent = t.label; }
        else a.hidden = true;
      });
    }
  }

  // ---------- State ----------
  var view = H.getAttribute("data-pt-view") === "patterns", cur = H.getAttribute("data-pt-tab") || "trends";
  if (!tabById(cur)) cur = "trends";
  function isApp() { return H.classList.contains("x-app"); }
  function parse(hash) {
    var h = String(hash || "").replace(/^#/, "");
    var m = /^patterns(?:\/([a-z-]+))?(?:\/([a-z-]+))?\/?$/.exec(h);
    if (m) return { tab: tabById(m[1]) ? m[1] : "trends", sec: m[2] && tabOfSec(m[2]) ? m[2] : "" };
    if (OLD[h]) return { tab: OLD[h], sec: h === "explore" ? "" : h, old: true };
    return null;
  }
  function hashFor(r) { return "#patterns/" + r.tab + (r.sec && r.sec !== tabById(r.tab).secs[0] ? "/" + r.sec : ""); }
  function navH() {
    var app = $("otb-apphead");
    if (app && isApp() && getComputedStyle(app).display !== "none") return app.offsetHeight;
    var n = $("x-nav");
    if (!n) return 0;
    var cs = getComputedStyle(n);
    return cs.position === "sticky" || cs.position === "fixed" ? n.getBoundingClientRect().height : 0;
  }
  function setTop() { H.style.setProperty("--pt-top", Math.round(navH()) + "px"); }
  function mark() {
    [].forEach.call(document.querySelectorAll("[data-pt]"), function (a) {
      var on = a.getAttribute("data-pt") === cur;
      if (a.classList.contains("pt-tab")) {
        a.setAttribute("aria-selected", on ? "true" : "false");
        a.tabIndex = on ? 0 : -1;
        if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      } else if (on && view) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current");
    });
    // desktop top nav: Patterns underlined while open (the page's scroll spy would otherwise mark Today)
    var g = document.querySelector('.x-nav__g[data-group="explore"]');
    if (g && view && !isApp()) {
      [].forEach.call(document.querySelectorAll(".x-nav__g"), function (x) { x.setAttribute("aria-expanded", x === g ? "true" : "false"); });
    }
    if (g) { if (view) g.setAttribute("aria-current", "page"); else g.removeAttribute("aria-current"); }
    var on = document.querySelector(".pt-tab[aria-selected='true']");
    if (on) {
      var row = on.parentNode;
      if (row.scrollWidth > row.clientWidth + 1) row.scrollLeft = Math.max(0, on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2);
    }
  }
  function announce() {
    var t = tabById(cur), l = $("pt-live");
    if (l && t && view) l.textContent = t.label + " tab: " + t.line;
  }
  function apply() {
    H.setAttribute("data-pt-view", view ? "patterns" : "page");
    H.setAttribute("data-pt-tab", cur);
    mark();
    setTop();
  }
  function kick() {
    // charts that measure on render (pulse, star race, map, graph canvas) redraw when their tab opens
    try { window.dispatchEvent(new Event("resize")); } catch (e) {}
    if (view && cur === "connections" && window.XLazy && XLazy.now) { try { XLazy.now("graph"); } catch (e) {} }
    if (view) { requestAnimationFrame(newest); setTimeout(newest, 450); }
  }
  // A hidden box loses its sideways scroll, and the pulse calendar and story arcs were built while hidden: put them back
  // on the newest brief (what their own code does when they are drawn on screen)
  function newest() {
    if (!view) return;
    if (cur === "trends") { var pu = $("pu-scroll"); if (pu && pu.scrollWidth > pu.clientWidth && pu.scrollLeft === 0) pu.scrollLeft = pu.scrollWidth; }
    if (cur === "companies") {
      var sc = $("arc-scroll"), n = sc && (sc.querySelector('[data-arc-n][aria-pressed="true"]') || sc.querySelector("[data-arc-n]:last-of-type"));
      if (sc && n && sc.scrollWidth > sc.clientWidth && sc.scrollLeft === 0) sc.scrollLeft = Math.max(0, n.offsetLeft - sc.clientWidth + 90);
    }
  }
  function top(r) {
    var target = r && r.sec && $(r.sec), first = $(tabById(cur).secs[0]);
    var y = 0;
    if (target && target !== first) {
      var bar = $("pt-bar");
      y = target.getBoundingClientRect().top + (window.scrollY || H.scrollTop) - navH() - (bar ? bar.offsetHeight : 0) - 8;
    }
    var sb = H.style.scrollBehavior;
    H.style.scrollBehavior = "auto";
    window.scrollTo(0, Math.max(0, y));
    H.style.scrollBehavior = sb;
  }
  // Open Patterns on a tab (r = {tab, sec}) or leave it (r = null)
  function show(r, opts) {
    opts = opts || {};
    var was = view, wasTab = cur;
    view = !!r;
    if (r) cur = r.tab;
    if (view && isApp() && window.XApp && XApp.tab() !== "patterns") XApp.tab("patterns");
    apply();
    if (view && (!was || wasTab !== cur)) announce();
    if (view !== was || wasTab !== cur) kick();
    if (view && !opts.keep) requestAnimationFrame(function () { top(r); });
    if (!view && was) { try { window.dispatchEvent(new Event("scroll")); } catch (e) {} }
  }
  // Leaving Patterns from a nav tap: keep a history entry so Back returns to the tab you were on
  function leave() {
    if (!view) return;
    show(null, { keep: true });
    if (/^#patterns/.test(location.hash) && history.pushState) { try { history.pushState(null, "", location.pathname + location.search); } catch (e) {} }
  }
  // hashchange and popstate both fire for one Back; route once per URL within a moment (pushState by others, e.g. the
  // issue's Connections map link, fires only popstate on Back)
  var lastHref = "", lastT = 0;
  function route() {
    if (location.href === lastHref && Date.now() - lastT < 300) return;
    lastT = Date.now();
    var r = parse(location.hash);
    if (r && r.old && history.replaceState) { try { history.replaceState(history.state, "", location.pathname + location.search + hashFor(r)); } catch (e) {} }
    lastHref = location.href;
    if (r) { show(r); return; }
    if (!view) return;
    if (isApp()) {
      // the app's own hashchange handler may have switched tab already (then the observer turned the view off)
      if (window.XApp && XApp.tab() === "patterns") XApp.tab("today");
      view = false; apply();
    } else show(null, { keep: !!location.hash && !!$(location.hash.slice(1)) });
  }

  // ---------- Events ----------
  document.addEventListener("click", function (ev) {
    if (ev.defaultPrevented && !ev.target.closest) return;
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return;
    var a = ev.target.closest ? ev.target.closest("a[href^='#'], a[data-otba-tab]") : null;
    if (!a) return;
    var href = a.getAttribute("href") || "", r = parse(href);
    if (a.getAttribute("data-otba-tab") === "patterns") r = { tab: cur, sec: "" };
    if (r) {
      ev.preventDefault();
      ev.stopImmediatePropagation(); // the desktop nav's own link handlers would scroll-spy to a missing id
      var nh = hashFor(r);
      if (location.hash !== nh) location.hash = nh;
      else show(r);
      return;
    }
    if (view && !isApp() && (a.closest(".x-nav") || href === "#directory" || a.classList.contains("otba-brand"))) leave();
  }, true);
  document.addEventListener("keydown", function (ev) {
    var t = ev.target;
    if (!t || !t.classList || !t.classList.contains("pt-tab")) return;
    var ids = TABS.map(function (x) { return x.id; }), i = ids.indexOf(t.getAttribute("data-pt"));
    if (ev.key === "ArrowRight") i = (i + 1) % ids.length;
    else if (ev.key === "ArrowLeft") i = (i + ids.length - 1) % ids.length;
    else if (ev.key === "Home") i = 0;
    else if (ev.key === "End") i = ids.length - 1;
    else return;
    ev.preventDefault();
    location.hash = "#patterns/" + ids[i];
    setTimeout(function () { var n = $("pt-tab-" + ids[i]); if (n) n.focus(); }, 0);
  });
  window.addEventListener("hashchange", route);
  window.addEventListener("popstate", function () { setTimeout(route, 0); });
  window.addEventListener("resize", setTop);
  // The desktop scroll spy marks a group on every scroll; keep Patterns marked while it is open
  window.addEventListener("scroll", function () { if (view && !isApp()) requestAnimationFrame(mark); }, { passive: true });
  // Phone app: the bottom tab bar decides whether Patterns is open
  if (window.MutationObserver) new MutationObserver(function () {
    if (!isApp()) return;
    var v = H.getAttribute("data-otba-tab") === "patterns";
    if (v === view) return;
    view = v;
    apply();
    if (v) { announce(); kick(); }
    else if (/^#patterns/.test(location.hash) && history.pushState) { try { history.pushState(null, "", location.pathname + location.search); } catch (e) {} }
  }).observe(H, { attributes: true, attributeFilter: ["data-otba-tab", "class"] });

  // Anything that scrolls a Patterns section into view (the issue's Connections map, "What's this?" on the pillar pulse)
  // opens its tab first; anything that scrolls another section into view while Patterns is open (map "Show in
  // directory", nav links) leaves Patterns first. otb-app.js wraps scrollIntoView the same way for its tabs.
  var origSIV = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function () {
    try {
      var n = this, sec = null;
      while (n && n !== document.body) { if (n.tagName === "SECTION" && n.parentNode && n.parentNode.classList && n.parentNode.classList.contains("main")) { sec = n; break; } n = n.parentNode; }
      if (sec) {
        var t = sec.getAttribute("data-pt-tab");
        if (t && (!view || cur !== t)) show({ tab: t, sec: "" }, { keep: true });
        else if (!t && sec.id !== "patterns" && view && !isApp()) leave();
      }
    } catch (e) {}
    return origSIV.apply(this, arguments);
  };

  // ---------- Trends: week by week folds behind a button ----------
  function foldWeeks() {
    var f = document.querySelector("#pillars .otbt");
    if (!f) return false;
    if (f.getAttribute("data-pt-fold")) return true;
    f.setAttribute("data-pt-fold", "1");
    f.classList.add("pt-folded");
    if (!f.id) f.id = "pt-weeks";
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pt-show";
    b.setAttribute("aria-expanded", "false");
    b.setAttribute("aria-controls", f.id);
    b.innerHTML = "<span>Show week by week</span>";
    b.addEventListener("click", function () {
      var open = f.classList.toggle("pt-folded") === false;
      b.setAttribute("aria-expanded", open ? "true" : "false");
      b.firstChild.textContent = open ? "Hide week by week" : "Show week by week";
      if (open) try { window.dispatchEvent(new Event("resize")); } catch (e) {}
    });
    f.parentNode.insertBefore(b, f);
    return true;
  }
  // ---------- Five pillars story list: 3 at a time on phones ----------
  var PHONE = window.matchMedia ? matchMedia("(max-width: 599px)") : { matches: false };
  function trimList() {
    var panel = $("pl-panel");
    if (!panel) return;
    var ol = panel.querySelector("ol.x-pulse__list");
    if (!ol || ol.getAttribute("data-pt-trim")) return;
    ol.setAttribute("data-pt-trim", "1");
    var li = ol.children, n = li.length;
    if (!PHONE.matches || n <= 3) return;
    var shown = 3;
    for (var i = 3; i < n; i++) li[i].classList.add("pt-more-hide");
    var b = document.createElement("button");
    b.type = "button";
    b.className = "pt-show pt-show--more";
    function label() { var left = n - shown; b.textContent = "Show " + Math.min(3, left) + " more"; b.setAttribute("aria-label", "Show " + Math.min(3, left) + " more of " + left + " stories"); }
    label();
    b.addEventListener("click", function () {
      var next = Math.min(n, shown + 3);
      for (var i = shown; i < next; i++) li[i].classList.remove("pt-more-hide");
      var a = li[shown] && li[shown].querySelector("a");
      shown = next;
      if (shown >= n) b.parentNode.removeChild(b); else label();
      if (a) try { a.focus({ preventScroll: true }); } catch (e) {}
    });
    ol.parentNode.insertBefore(b, ol.nextSibling);
  }

  function init() {
    ensureDom();
    patchNav();
    route();
    if (!view) apply(); else { kick(); setTimeout(newest, 1500); }
    var tries = 0, iv = setInterval(function () { if (foldWeeks() || ++tries > 60) clearInterval(iv); }, 200);
    var panel = $("pl-panel");
    function watchPanel() {
      panel = $("pl-panel");
      if (!panel || panel._pt) return !!panel;
      panel._pt = 1;
      trimList();
      if (window.MutationObserver) new MutationObserver(trimList).observe(panel, { childList: true });
      return true;
    }
    if (!watchPanel()) { var t2 = 0, iv2 = setInterval(function () { if (watchPanel() || ++t2 > 60) clearInterval(iv2); }, 250); }
    setTimeout(function () { patchNav(); mark(); setTop(); }, 800);
  }
  window.XPatterns = { open: function (tab, sec) { location.hash = hashFor({ tab: tabById(tab) ? tab : "trends", sec: sec || "" }); }, tab: function () { return view ? cur : ""; }, tabs: TABS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
