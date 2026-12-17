/* ==========================================================================
   SAVANE Residences · Interactions
   INVITÉ Studio, portfolio concept
   Vanilla JS, no build step. Depends on js/config.js, js/i18n.js, js/data.js.
   The 3D explorer (js/explorer3d.js, ES module) connects through
   window.SAVANE_BRIDGE, defined in initExplorer below.
   ========================================================================== */

(function () {
  "use strict";

  var DATA = window.SAVANE_DATA;
  var CONFIG = window.SAVANE_CONFIG || {};
  var I18N = window.SAVANE_I18N;
  var t = I18N.t;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var TOP = DATA.TOP_FLOOR;
  var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  /* ------------------------------------------------------------------------
     Formatting helpers (language-aware)
     ------------------------------------------------------------------------ */
  var currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
  var pad = function (n) { return String(n).padStart(2, "0"); };
  var num = function (n) { return new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 }).format(n); };
  var m2 = function (n) { return num(n) + " " + t("common.m2"); };
  var unitById = function (id) { return DATA.UNITS.find(function (u) { return u.id === id; }); };
  var unitLabel = function (u) { return t("unit.residence", { n: u.apartmentNumber }); };
  var typeName = function (type) { return t("type." + type); };
  var typeNoun = function (type) { return t("typeNoun." + type); };
  var statusLabel = function (s) { return t("status." + s); };
  var priceText = function (u) { return u.price == null ? t("price.request") : currency.format(u.price); };
  var orientLabel = function (o) { var k = "orient." + o; var v = t(k); return v === k ? (o || t("common.onRequest")) : v; };
  var VIEW_KEYS = { "city view": "view.city", "courtyard view": "view.courtyard", "tbilisi skyline": "view.skyline", "garden view": "view.garden" };
  var viewLabel = function (v) {
    if (!v) return t("view.missing");
    var base = v.replace(/\s*\(illustrative\)\s*/i, "").trim().toLowerCase();
    return VIEW_KEYS[base] ? t(VIEW_KEYS[base]) : v;
  };
  var bathsText = function (u) { return t(u.bathrooms === 1 ? "facts.bath" : "facts.baths", { n: u.bathrooms }); };
  var typesInInventory = function () {
    return Object.keys(DATA.TYPES).filter(function (k) { return DATA.UNITS.some(function (u) { return u.type === k; }); });
  };
  var unitsOfType = function (type) { return DATA.UNITS.filter(function (u) { return u.type === type; }); };
  var range = function (values, fmt) {
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    return min === max ? fmt(min) : fmt(min) + "–" + fmt(max);
  };

  function svg(tag, attrs, parent) {
    var el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(el);
    return el;
  }

  function scrollToEl(el, offset) {
    var y = el.getBoundingClientRect().top + window.pageYOffset - (offset == null ? 72 : offset);
    window.scrollTo({ top: y, behavior: reducedMotion.matches ? "auto" : "smooth" });
  }

  function escapeAttr(s) { return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"); }

  var WA_ICON = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 15.5 3 18l2.9-.9A8 8 0 1 0 4 15.5Z"/><path d="M7.7 7.3c.2-.4.5-.5.8-.5h.4c.2 0 .3.1.4.3l.6 1.4c.1.2 0 .4-.1.5l-.4.5c-.1.1-.1.3 0 .4.5.9 1.2 1.6 2.1 2.1.1.1.3.1.4 0l.5-.4c.1-.1.3-.2.5-.1l1.4.6c.2.1.3.2.3.4v.4c0 .3-.1.6-.5.8-.5.3-1.2.4-2 .2-1.9-.5-3.5-2.1-4-4-.2-.8-.1-1.5.1-2Z"/></svg>';

  /* ------------------------------------------------------------------------
     Language change bus, toast, scroll lock, overlay stack
     ------------------------------------------------------------------------ */
  var refreshers = [];
  function onLang(fn) { refreshers.push(fn); }
  I18N.onChange(function () { refreshers.forEach(function (fn) { fn(); }); });

  var toastEl = $("[data-toast]");
  var toastTimer;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("is-visible"); }, 3600);
  }

  var locks = 0;
  function lockScroll() { locks++; document.body.classList.add("is-locked"); }
  function unlockScroll() { locks = Math.max(0, locks - 1); if (!locks) document.body.classList.remove("is-locked"); }

  var overlays = [];
  function pushOverlay(o) { overlays.push(o); lockScroll(); document.body.classList.add("has-overlay"); }
  function popOverlay(o) {
    var i = overlays.indexOf(o);
    if (i > -1) overlays.splice(i, 1);
    unlockScroll();
    if (!overlays.length) document.body.classList.remove("has-overlay");
  }
  function trapFocus(panel, e) {
    var items = $$('button:not([disabled]), [href], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])', panel)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
  // Return focus after an overlay closes. Parts of the explorer re-render while an
  // overlay is open, so when the original element is gone, focus its rebuilt twin.
  var FOCUS_KEYS = ["data-unit", "data-chip", "data-rail-floor", "data-open-unit", "data-book", "data-lightbox", "data-gallery-open"];
  function focusKey(el) {
    if (!el || !el.getAttribute) return null;
    for (var i = 0; i < FOCUS_KEYS.length; i++) if (el.hasAttribute(FOCUS_KEYS[i])) return [FOCUS_KEYS[i], el.getAttribute(FOCUS_KEYS[i])];
    return null;
  }
  function rememberFocus(el) { el = el || document.activeElement; return { el: el, key: focusKey(el) }; }
  function restoreFocus(saved, fallbackSelector) {
    if (!saved) return;
    var target = saved.el && document.contains(saved.el) ? saved.el : null;
    if (!target && saved.key) target = $("[" + saved.key[0] + '="' + String(saved.key[1]).replace(/"/g, '\\"') + '"]');
    if (!target && fallbackSelector) target = $(fallbackSelector);
    if (target && target.focus) target.focus({ preventScroll: true });
  }

  document.addEventListener("keydown", function (e) {
    var top = overlays[overlays.length - 1];
    if (!top) return;
    if (e.key === "Escape") { e.preventDefault(); top.close(); return; }
    if (e.key === "Tab") { trapFocus(top.panel, e); return; }
    if (top.onKey) top.onKey(e);
  });

  /* ------------------------------------------------------------------------
     WhatsApp
     Contexts: general · consult · penthouse · type:2BR · unit:0502 ·
     plan:0502 · contact · booking
     ------------------------------------------------------------------------ */
  var WA_NUMBER = String(CONFIG.WHATSAPP_NUMBER || "");
  var waConfigured = /^\d{8,15}$/.test(WA_NUMBER);
  var contactForm = null;
  var booking = {};

  function subjectFor(value) {
    if (!value || value === "general" || value === "unsure" || value === "consult") return t("subject.general");
    if (value === "penthouse") return t("subject.penthouse");
    var parts = String(value).split(":");
    if (parts[0] === "unit" || parts[0] === "plan") { var u = unitById(parts[1]); return u ? unitLabel(u) : t("subject.general"); }
    var type = parts[0] === "type" ? parts[1] : parts[0];
    return DATA.TYPES[type] ? typeNoun(type) : t("subject.general");
  }

  function messageFor(context) {
    var parts = String(context || "general").split(":");
    var u = parts[1] ? unitById(parts[1]) : null;
    if (parts[0] === "unit" && u) return t("wa.unit", { label: unitLabel(u), type: typeName(u.type) });
    if (parts[0] === "plan" && u) return t("wa.plan", { label: unitLabel(u) });
    if (parts[0] === "type" && DATA.TYPES[parts[1]]) return t("wa.type", { typeNoun: typeNoun(parts[1]) });
    if (parts[0] === "penthouse") return t("wa.penthouse");
    if (parts[0] === "consult") return t("wa.consult");
    if (parts[0] === "contact" && contactForm) return contactForm.waMessage();
    if (parts[0] === "booking" && booking.waMessage) return booking.waMessage();
    return t("wa.general");
  }

  function waUrl(message) {
    var text = encodeURIComponent(message);
    return waConfigured ? "https://wa.me/" + WA_NUMBER + "?text=" + text : "https://wa.me/?text=" + text;
  }

  function linkFor(context) {
    var parts = String(context).split(":");
    var u = parts[0] === "unit" ? unitById(parts[1]) : null;
    return u && u.contactLink ? u.contactLink : waUrl(messageFor(context));
  }

  function refreshWaLinks(root) { $$("a[data-wa]", root).forEach(function (a) { a.href = linkFor(a.getAttribute("data-wa")); }); }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("a[data-wa]");
    if (!a) return;
    a.href = linkFor(a.getAttribute("data-wa"));
    if (!waConfigured) toast(t("wa.placeholder"));
  });

  /* ------------------------------------------------------------------------
     Language switcher, header, mobile navigation
     ------------------------------------------------------------------------ */
  function initLangSwitch() {
    var buttons = $$("[data-lang]");
    function sync() { buttons.forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === I18N.getLang())); }); }
    buttons.forEach(function (b) {
      b.addEventListener("click", function () { if (b.getAttribute("data-lang") !== I18N.getLang()) I18N.setLang(b.getAttribute("data-lang")); });
    });
    onLang(sync);
    sync();
  }

  function initHeader() {
    var header = $("[data-header]");
    var lastY = window.pageYOffset;
    var ticking = false;
    function update() {
      var y = window.pageYOffset;
      header.classList.toggle("is-scrolled", y > 24);
      var blocked = document.body.classList.contains("nav-open") || document.body.classList.contains("has-overlay");
      if (!blocked) {
        if (y > 640 && y - lastY > 6) header.classList.add("is-hidden");
        else if (lastY - y > 6 || y < 640) header.classList.remove("is-hidden");
      }
      lastY = y;
      ticking = false;
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); setTimeout(function () { if (ticking) update(); }, 120); }
    }, { passive: true });
    update();

    var links = $$("[data-nav]");
    var map = {};
    links.forEach(function (a) { map[a.getAttribute("href").slice(1)] = a; });
    var alias = { availability: "explorer" };
    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          links.forEach(function (a) { a.classList.remove("is-active"); });
          var link = map[alias[entry.target.id] || entry.target.id];
          if (link) link.classList.add("is-active");
        });
      }, { rootMargin: "-45% 0px -50% 0px" });
      $$("main > section[id]").forEach(function (s) { io.observe(s); });
    }
  }

  function initMobileNav() {
    var toggle = $("[data-nav-toggle]");
    var label = $("[data-nav-toggle-text]");
    var panel = $("[data-mobile-nav]");
    var focusables = $$("a, button", panel);
    var open = false;
    function syncLabel() { label.textContent = t(open ? "nav.close" : "nav.menu"); }
    function setOpen(next) {
      if (next === open) return;
      open = next;
      toggle.setAttribute("aria-expanded", String(open));
      panel.setAttribute("aria-hidden", String(!open));
      panel.classList.toggle("is-open", open);
      document.body.classList.toggle("nav-open", open);
      syncLabel();
      focusables.forEach(function (a) { a.tabIndex = open ? 0 : -1; });
      if (open) {
        lockScroll();
        $("[data-header]").classList.remove("is-hidden");
        setTimeout(function () { if (open && focusables[0]) focusables[0].focus({ preventScroll: true }); }, 350);
      } else {
        unlockScroll();
      }
    }
    focusables.forEach(function (a) { a.tabIndex = -1; });
    toggle.addEventListener("click", function () { setOpen(!open); });
    focusables.forEach(function (a) { a.addEventListener("click", function () { setOpen(false); }); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && open && !overlays.length) { setOpen(false); toggle.focus(); } });
    window.addEventListener("resize", function () { if (window.innerWidth > 1100 && open) setOpen(false); });
    onLang(syncLabel);
    syncLabel();
  }

  /* ------------------------------------------------------------------------
     Reveals, hero, figures
     ------------------------------------------------------------------------ */
  function initReveals() {
    var items = $$("[data-reveal], [data-reveal-text]");
    if (reducedMotion.matches) { items.forEach(function (el) { el.classList.add("is-revealed", "is-visible"); }); return; }
    var groups = new Map();
    items.forEach(function (el) {
      if (el.closest(".hero") || el.closest("[data-drawer]")) return;
      var watch = el.hasAttribute("data-reveal") ? el.parentElement : el;
      if (!groups.has(watch)) groups.set(watch, []);
      groups.get(watch).push(el);
    });
    var pending = Array.from(groups.entries());
    function check() {
      var trigger = window.innerHeight * 0.94;
      pending = pending.filter(function (pair) {
        var rect = pair[0].getBoundingClientRect();
        if (rect.height && rect.top < trigger) { pair[1].forEach(function (el) { el.classList.add("is-revealed", "is-visible"); }); return false; }
        return true;
      });
      if (!pending.length) { window.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); }
    }
    var timer = null;
    function schedule() { if (!timer) timer = setTimeout(function () { timer = null; check(); }, 60); }
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    check();
  }

  function revealWithin(root) { $$("[data-reveal]", root).forEach(function (el) { void el.offsetWidth; el.classList.add("is-revealed"); }); }

  function initHero() {
    var hero = $(".hero");
    var stats = $("[data-hero-stats]");
    function syncStats() { stats.textContent = t("hero.metaStats", { units: DATA.UNITS.length, floors: TOP }); }
    onLang(syncStats);
    syncStats();
    var started = false;
    function start() {
      if (started) return;
      started = true;
      setTimeout(function () { hero.classList.add("is-loaded"); setTimeout(function () { revealWithin(hero); }, 150); }, 30);
    }
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(start); setTimeout(start, 900); } else start();

    var layers = $$("[data-parallax]");
    var ticking = false;
    function update() {
      ticking = false;
      if (reducedMotion.matches || window.innerWidth < 900) { layers.forEach(function (l) { l.style.transform = ""; }); return; }
      var y = window.pageYOffset;
      if (y > window.innerHeight * 1.3) return;
      layers.forEach(function (l) { l.style.transform = "translate3d(0," + (y * (parseFloat(l.getAttribute("data-parallax")) || 0)).toFixed(1) + "px,0)"; });
    }
    window.addEventListener("scroll", function () { if (!ticking) { requestAnimationFrame(update); ticking = true; } }, { passive: true });
    window.addEventListener("resize", update);
  }


  function setStage(stage, key) {
    $$("[data-stage-item]", stage).forEach(function (item) {
      var active = item.getAttribute("data-stage-item") === String(key);
      item.classList.toggle("is-active", active);
      if (active) item.classList.add("is-revealed");
    });
  }

  /* ------------------------------------------------------------------------
     Residence type cards + plan cards (rendered from data)
     ------------------------------------------------------------------------ */
  var applyTypeFilter;
  var openDrawer = function () {};

  function factsHTML(rows) { return rows.map(function (r) { return "<div><dt>" + r[0] + "</dt><dd>" + r[1] + "</dd></div>"; }).join(""); }

  function initCards() {
    function render() {
      $$("[data-plan-label]").forEach(function (el) { el.textContent = t("plan.type", { p: el.getAttribute("data-plan-label") }); });
      $$("[data-wa-aria]").forEach(function (a) {
        var key = a.getAttribute("data-wa-aria");
        a.setAttribute("aria-label", t("res.waAria", { typeNoun: key === "penthouse" ? t("subject.penthouse") : typeNoun(key) }));
      });

      typesInInventory().forEach(function (type) {
        var units = unitsOfType(type);
        var available = units.filter(function (u) { return u.availability === "available"; }).length;
        var rows = [
          [t("facts.totalArea"), range(units.map(function (u) { return u.area; }), num) + "<small>" + t("common.m2") + "</small>"],
          [t("facts.bedrooms"), DATA.TYPES[type].bedrooms],
          [t("facts.bathrooms"), range(units.map(function (u) { return u.bathrooms; }), String)],
          [t("facts.residences"), units.length]
        ];
        $$('[data-type-facts="' + type + '"]').forEach(function (dl) { dl.innerHTML = factsHTML(rows); });
        $$('[data-type-price="' + type + '"]').forEach(function (p) { p.textContent = t("price.request") + " · " + t("count.available", { n: available }); });
        $$('[data-plan-facts="' + type + '"]').forEach(function (dl) {
          dl.innerHTML = factsHTML([rows[0], [t("facts.bedBath"), DATA.TYPES[type].bedrooms + " · " + rows[2][1]], rows[3]]);
        });
      });

      $$("[data-plan-trigger]").forEach(function (btn) {
        var key = btn.getAttribute("data-plan-trigger");
        var caption = key === "D" ? t("plan.captionPenthouse") : t("plan.caption", { p: key, type: typeName(btn.getAttribute("data-plan-type")) });
        btn.setAttribute("data-lightbox-caption", caption);
        btn.setAttribute("aria-label", t("cta.enlarge") + ": " + caption);
        var img = $("img", btn);
        if (img) img.alt = t("plan.alt", { caption: caption });
      });
    }

    $$("[data-type-details]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var units = unitsOfType(btn.getAttribute("data-type-details"));
        var pick = units.find(function (u) { return u.availability === "available"; }) || units[0];
        if (pick) openDrawer(pick.id);
      });
    });
    $$("[data-plan-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (applyTypeFilter) applyTypeFilter(btn.getAttribute("data-plan-filter"));
        scrollToEl($("#availability"));
      });
    });

    onLang(render);
    render();
  }

  /* ------------------------------------------------------------------------
     Residence list: filters, sorting, rows
     ------------------------------------------------------------------------ */
  function initIndex() {
    var form = $("[data-filters]");
    var list = $("[data-residence-list]");
    var empty = $("[data-residence-empty]");
    var results = $("[data-results]");
    var more = $("[data-show-more]");
    var table = $(".residence-table");
    var prompt = $("[data-residence-prompt]");
    var showAllBtn = $("[data-show-all]");
    var resetBtn = $(".index__meta [data-filters-reset]");
    var PAGE = 6;
    var limit = PAGE;
    var showAll = false; // the list stays hidden until a filter is chosen or "Show all" is pressed

    function isFiltering() {
      var f = new FormData(form);
      return ["beds", "size", "floor", "status"].some(function (k) { return f.get(k) !== "any"; });
    }

    function rng(value) { var p = value.split("-").map(Number); return { min: p[0], max: p[1] }; }

    function getFiltered() {
      var f = new FormData(form);
      var beds = f.get("beds"), size = f.get("size"), floor = f.get("floor"), status = f.get("status"), sort = f.get("sort");
      var result = DATA.UNITS.filter(function (u) {
        if (beds !== "any" && u.bedrooms !== Number(beds)) return false;
        if (size !== "any") { var s = rng(size); if (u.area < s.min || u.area >= s.max) return false; }
        if (floor !== "any") { var fl = rng(floor); if (u.floor < fl.min || u.floor > fl.max) return false; }
        if (status !== "any" && u.availability !== status) return false;
        return true;
      });
      result.sort(function (a, b) {
        if (sort === "area-desc") return b.area - a.area;
        if (sort === "area-asc") return a.area - b.area;
        return a.floor - b.floor || a.id.localeCompare(b.id);
      });
      return result;
    }

    function rowHTML(u) {
      var aria = t("index.rowAria", { label: unitLabel(u), type: typeName(u.type), floor: u.floor, area: num(u.area), status: statusLabel(u.availability) });
      return (
        '<button class="residence-row" type="button" data-open-unit="' + u.id + '" aria-label="' + escapeAttr(aria) + '">' +
          '<span class="residence-row__no">' + u.apartmentNumber + "</span>" +
          '<span class="residence-row__type">' + typeName(u.type) + "</span>" +
          '<span class="residence-row__floor">' + t("floor.label", { n: pad(u.floor) }) + "</span>" +
          '<span class="residence-row__area">' + m2(u.area) + "</span>" +
          '<span class="residence-row__status status status--' + u.availability + '">' + statusLabel(u.availability) + "</span>" +
          '<span class="residence-row__arrow" aria-hidden="true"></span>' +
          '<span class="residence-row__sub">' + t("floor.label", { n: pad(u.floor) }) + " · " + m2(u.area) + "</span>" +
        "</button>"
      );
    }

    function render(animate) {
      var result = getFiltered();
      var filtering = isFiltering();
      var open = filtering || showAll;
      results.innerHTML = t(filtering ? "index.results" : "index.total", { n: result.length });
      resetBtn.parentElement.hidden = !open;
      prompt.hidden = open;
      table.hidden = !open;
      more.parentElement.hidden = !open;
      $("span", showAllBtn).textContent = t("index.showAll", { n: result.length });
      if (!open) { list.innerHTML = ""; return; }
      list.innerHTML = result.slice(0, limit).map(function (u, i) {
        var style = animate ? ' style="animation-delay:' + Math.min(i * 30, 330) + 'ms"' : "";
        return '<li class="residence-item' + (animate ? " is-entering" : "") + '"' + style + ">" + rowHTML(u) + "</li>";
      }).join("");
      empty.hidden = result.length > 0;
      more.hidden = result.length <= limit;
      $("span", more).textContent = t("index.showAll", { n: result.length });
    }

    form.addEventListener("change", function () { limit = PAGE; render(true); });
    $$("[data-filters-reset]").forEach(function (btn) { btn.addEventListener("click", function () { form.reset(); showAll = false; limit = PAGE; render(true); }); });
    showAllBtn.addEventListener("click", function () {
      showAll = true;
      limit = PAGE;
      render(true);
      var first = $(".residence-row", list);
      if (first) first.focus({ preventScroll: true });
    });
    more.addEventListener("click", function () {
      var prev = limit;
      limit = Infinity;
      render(false);
      var next = $$(".residence-row", list)[prev];
      if (next) next.focus({ preventScroll: true });
    });

    applyTypeFilter = function (type) {
      var beds = DATA.TYPES[type] ? DATA.TYPES[type].bedrooms : "any";
      var input = form.querySelector('input[name="beds"][value="' + beds + '"]');
      if (input) input.checked = true;
      limit = PAGE;
      render(true);
    };

    onLang(function () { render(false); });
    render(false);
  }

  /* ------------------------------------------------------------------------
     Conceptual floor plan (explorer + key plan) and 2D fallback elevation
     ------------------------------------------------------------------------ */
  function injectDefs() {
    var defsSvg = svg("svg", { width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
    defsSvg.style.position = "absolute";
    defsSvg.style.overflow = "hidden";
    var defs = svg("defs", {}, defsSvg);
    var pattern = svg("pattern", { id: "hatch", width: 5, height: 5, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    svg("rect", { width: 5, height: 5, fill: "rgba(243,240,232,0.04)" }, pattern);
    svg("line", { x1: 0, y1: 0, x2: 0, y2: 5, stroke: "rgba(243,240,232,0.32)", "stroke-width": 1 }, pattern);
    document.body.insertBefore(defsSvg, document.body.firstChild);
  }

  function buildPlan(floor, opts) {
    opts = opts || {};
    var L = DATA.CONCEPT_LAYOUT;
    var units = DATA.UNITS.filter(function (u) { return u.floor === floor; });
    var root = svg("svg", { viewBox: "0 0 400 292", role: opts.interactive ? "group" : "img", "aria-label": opts.label || t("exp.planAria", { n: floor }) });
    var c = L.core;
    svg("rect", { class: "pl-corridor", x: c[0], y: c[1], width: c[2], height: c[3] }, root);
    L.lifts.forEach(function (l) {
      svg("rect", { class: "pl-lift", x: l[0], y: l[1], width: 14, height: 18 }, root);
      svg("path", { class: "pl-lift", d: "M" + l[0] + " " + l[1] + "l14 18M" + (l[0] + 14) + " " + l[1] + "l-14 18" }, root);
    });
    units.forEach(function (u) {
      var g = L.units[u.layoutSide];
      if (!g) return;
      var tr = g.terrace;
      svg("rect", { class: "pl-terrace", x: tr[0], y: tr[1], width: tr[2], height: tr[3] }, root);
      var group = svg("g", { class: "pl-unit is-" + u.availability, "data-unit": u.id }, root);
      if (opts.interactive) {
        group.setAttribute("tabindex", "0");
        group.setAttribute("role", "button");
        group.setAttribute("aria-label", t("exp.unitAria", { label: unitLabel(u), type: typeName(u.type), area: num(u.area), status: statusLabel(u.availability) }));
      }
      if (opts.highlight === u.id) group.classList.add("is-selected");
      if (opts.dim && opts.dim(u)) group.classList.add("is-dim");
      svg("polygon", { class: "pl-unit__shape", points: g.shape.map(function (p) { return p.join(","); }).join(" ") }, group);
      g.partitions.forEach(function (p) { svg("line", { class: "pl-partition", x1: p[0], y1: p[1], x2: p[2], y2: p[3] }, group); });
      var xs = g.shape.map(function (p) { return p[0]; }), ys = g.shape.map(function (p) { return p[1]; });
      var cx = (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2;
      var cy = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
      svg("text", { class: "pl-unit__no", x: cx, y: cy + 2, "text-anchor": "middle" }, group).textContent = u.apartmentNumber;
      svg("text", { class: "pl-unit__info", x: cx, y: cy + 16, "text-anchor": "middle" }, group).textContent = t("svg.unitInfo", { beds: u.bedrooms, area: num(u.area) });
    });
    var fp = L.footprint;
    svg("rect", { class: "pl-outline", x: fp[0], y: fp[1], width: fp[2] - fp[0], height: fp[3] - fp[1] }, root);
    var sb = svg("g", { class: "pl-north" }, root);
    svg("path", { d: "M20 276h60M20 272v8M50 274v4M80 272v8" }, sb);
    svg("text", { class: "pl-meta", x: 88, y: 279 }, root).textContent = t("svg.notToScale");
    var n = svg("g", { class: "pl-north" }, root);
    svg("circle", { cx: 368, cy: 272, r: 10 }, n);
    svg("path", { d: "M368 264l4 12-4-3-4 3z" }, n);
    svg("text", { class: "pl-meta", x: 350, y: 275, "text-anchor": "end" }, root).textContent = t("svg.north");
    return root;
  }

  function buildElevation(onSelect) {
    var GROUND = 530, LOBBY = 470, H = 44, X0 = 50, X1 = 250;
    var root = svg("svg", { viewBox: "0 0 300 560", role: "group", "aria-label": t("exp.buildingAria") });
    svg("line", { class: "bld-ground", x1: 0, y1: GROUND, x2: 300, y2: GROUND }, root);
    svg("rect", { class: "bld-line bld-line--strong", x: X0, y: LOBBY, width: X1 - X0, height: GROUND - LOBBY }, root);
    for (var gx = X0 + 25; gx < X1; gx += 25) svg("line", { class: "bld-line bld-line--soft", x1: gx, y1: LOBBY + 4, x2: gx, y2: GROUND }, root);
    svg("text", { class: "bld-label", x: 150, y: 482, "text-anchor": "middle" }, root).textContent = t("svg.lobby");
    var top = LOBBY - H * TOP;
    svg("rect", { class: "bld-line bld-line--strong", x: X0, y: top, width: X1 - X0, height: LOBBY - top }, root);
    for (var fx = X0 + 20; fx < X1; fx += 20) svg("line", { class: "bld-line bld-line--soft", x1: fx, y1: top, x2: fx, y2: LOBBY }, root);
    svg("line", { class: "bld-line", x1: 92, y1: top - 14, x2: 208, y2: top - 14 }, root);
    for (var px = 96; px <= 204; px += 12) svg("line", { class: "bld-line bld-line--soft", x1: px, y1: top - 14, x2: px, y2: top }, root);
    var groups = {};
    DATA.FLOORS.forEach(function (f) {
      var y0 = LOBBY - H * f.floor;
      var g = svg("g", { class: "bld-floor", tabindex: "0", role: "button", "data-floor": f.floor, "aria-label": t("exp.floorAria", { n: f.floor, a: f.units.filter(function (u) { return u.availability === "available"; }).length, total: f.units.length }) }, root);
      svg("rect", { x: 14, y: y0, width: 280, height: H, fill: "transparent" }, g);
      svg("rect", { class: "bld-floor__fill", x: X0 + 1, y: y0 + 1, width: X1 - X0 - 2, height: H - 2 }, g);
      svg("line", { class: "bld-line", x1: X0, y1: y0 + H, x2: X1, y2: y0 + H }, g);
      svg("text", { class: "bld-floor__num", x: 36, y: y0 + H / 2 + 3.5, "text-anchor": "end" }, g).textContent = pad(f.floor);
      f.units.forEach(function (u, i) {
        svg("circle", { cx: 262 + i * 8, cy: y0 + H / 2, r: 2.2, fill: u.availability === "available" ? "#CBBBA6" : "none", stroke: "#CBBBA6", "stroke-width": 0.8 }, g);
      });
      g.addEventListener("click", function () { onSelect(f.floor); });
      g.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(f.floor); } });
      groups[f.floor] = g;
    });
    return { svg: root, groups: groups };
  }

  /* ------------------------------------------------------------------------
     Plan figure + lightbox (plans and image galleries)
     ------------------------------------------------------------------------ */
  // Cards show a 1200px JPEG preview of the same uncropped plan; Enlarge opens the original PNG.
  function planPreview(src) { return String(src).replace(/^assets\/images\/([^/]+)\.png$/, "assets/images/plan-previews/$1.jpg"); }

  function planFigure(u, extraClass) {
    var caption = t("plan.caption", { p: u.planLabel, type: typeName(u.type) });
    return (
      '<button type="button" class="plan-figure ' + (extraClass || "") + '" data-lightbox="' + u.floorPlan + '" data-lightbox-kind="plan" ' +
      'data-lightbox-caption="' + escapeAttr(caption) + '" aria-label="' + escapeAttr(t("cta.enlarge") + ": " + caption) + '">' +
        '<img src="' + planPreview(u.floorPlan) + '" width="1536" height="1024" decoding="async" alt="' + escapeAttr(t("plan.alt", { caption: caption })) + '">' +
        '<span class="plan-figure__zoom" aria-hidden="true"><span class="plan-figure__tag">' + t("plan.conceptTag") + '</span><svg viewBox="0 0 16 16"><circle cx="7" cy="7" r="5"/><path d="M11 11l3.5 3.5M7 4.5v5M4.5 7h5"/></svg>' + t("cta.enlarge") + "</span>" +
      "</button>"
    );
  }

  var lightbox = {};
  function initLightbox() {
    var root = $("[data-lightbox-root]");
    var panel = $(".lightbox__panel", root);
    var stage = $("[data-lightbox-stage]", root);
    var img = $("[data-lightbox-img]", root);
    var caption = $("[data-lightbox-title]", root);
    var zoomBtn = $("[data-lightbox-zoom]", root);
    var prevBtn = $("[data-lightbox-prev]", root);
    var nextBtn = $("[data-lightbox-next]", root);
    var lastFocus = null, isOpen = false;
    var items = [], index = 0, kind = "plan";
    var overlay = {
      panel: panel, close: close,
      onKey: function (e) { if (items.length > 1 && e.key === "ArrowLeft") step(-1); if (items.length > 1 && e.key === "ArrowRight") step(1); }
    };

    function syncZoomLabel() {
      var on = stage.classList.contains("is-zoomed");
      zoomBtn.textContent = t(on ? "lb.fit" : "lb.zoomIn");
      zoomBtn.setAttribute("aria-pressed", String(on));
    }
    function setZoom(on) {
      stage.classList.toggle("is-zoomed", on);
      syncZoomLabel();
      if (on) { stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2; stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2; }
    }
    function show() {
      var item = items[index];
      img.classList.remove("is-shown");
      img.onload = function () { img.classList.add("is-shown"); };
      img.src = item.src;
      if (img.complete) img.classList.add("is-shown");
      img.alt = item.alt || "";
      caption.textContent = typeof item.caption === "function" ? item.caption() : (item.caption || t("lb.default"));
      prevBtn.hidden = nextBtn.hidden = items.length < 2;
      root.classList.toggle("is-gallery", kind === "gallery");
      setZoom(false);
    }
    function step(dir) { index = (index + dir + items.length) % items.length; show(); }
    function open(list, i, k, focusEl) {
      items = list; index = i || 0; kind = k || "plan";
      if (!isOpen) lastFocus = rememberFocus(focusEl);
      show();
      if (!isOpen) {
        isOpen = true;
        root.classList.add("is-open");
        root.setAttribute("aria-hidden", "false");
        pushOverlay(overlay);
      }
      setTimeout(function () { panel.focus({ preventScroll: true }); }, 40);
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      root.classList.remove("is-open");
      root.setAttribute("aria-hidden", "true");
      popOverlay(overlay);
      restoreFocus(lastFocus);
    }

    document.addEventListener("click", function (e) {
      var el = e.target.closest("[data-lightbox]");
      if (!el) return;
      e.preventDefault();
      var thumb = $("img", el);
      open([{ src: el.getAttribute("data-lightbox"), alt: thumb ? thumb.alt : "", caption: el.getAttribute("data-lightbox-caption") }], 0, el.getAttribute("data-lightbox-kind") || "plan", el);
    });
    $$("[data-lightbox-close]", root).forEach(function (el) { el.addEventListener("click", close); });
    prevBtn.addEventListener("click", function () { step(-1); });
    nextBtn.addEventListener("click", function () { step(1); });
    zoomBtn.addEventListener("click", function () { setZoom(!stage.classList.contains("is-zoomed")); });
    img.addEventListener("click", function () { setZoom(!stage.classList.contains("is-zoomed")); });
    stage.addEventListener("click", function (e) { if (e.target === stage) close(); });
    onLang(function () { syncZoomLabel(); if (isOpen) show(); });
    syncZoomLabel();
    lightbox.open = open;
  }

  /* ------------------------------------------------------------------------
     Apartment explorer: 3D viewer bridge, floor rail, plan, summary
     ------------------------------------------------------------------------ */
  var selector = {};
  var tour = {};

  function initExplorer() {
    var root = $("[data-selector]");
    var viewer = $("[data-viewer]", root);
    var statusText = $("[data-viewer-status-text]", viewer);
    var fallback = $("[data-viewer-fallback]", viewer);
    var buildingWrap = $("[data-building]", viewer);
    var rail = $("[data-floor-rail]", root);
    var planWrap = $("[data-plan]", root);
    var chooser = $("[data-unit-chooser]", root);
    var summary = $("[data-unit-summary]", root);
    var chips = $$("[data-type-chip]", root);
    var state = { floor: 5, unit: null, type: "all" };
    var viewer3d = null;
    var status = { name: "loading", info: 0 };
    var elevation = null;

    function matchesType(u) { return state.type === "all" || u.bedrooms === Number(state.type); }
    function publish() { if (viewer3d) viewer3d.update(Object.assign({}, state)); }

    function renderStatus() {
      viewer.classList.toggle("is-loading", status.name === "loading");
      viewer.classList.toggle("is-ready", status.name === "ready");
      viewer.classList.toggle("is-error", status.name === "error");
      if (status.name === "loading") statusText.textContent = t("viewer.loading") + (status.info ? " " + status.info + "%" : "");
      else if (status.name === "error") statusText.textContent = t("viewer.error." + (status.info || "model"));
      else statusText.textContent = "";
      fallback.hidden = status.name !== "error";
      if (status.name === "error" && !elevation) buildFallback();
    }

    function buildFallback() {
      buildingWrap.innerHTML = "";
      elevation = buildElevation(function (f) { selectFloor(f); });
      buildingWrap.appendChild(elevation.svg);
      syncFallback();
    }
    function syncFallback() {
      if (!elevation) return;
      Object.keys(elevation.groups).forEach(function (k) { elevation.groups[k].classList.toggle("is-selected", Number(k) === state.floor); });
    }

    function renderRail() {
      rail.innerHTML = DATA.FLOORS.slice().reverse().map(function (f) {
        var a = f.units.filter(function (u) { return u.availability === "available"; }).length;
        var has = f.units.some(matchesType);
        return '<li><button type="button" class="floor-rail__btn' + (f.floor === state.floor ? " is-selected" : "") + (has ? "" : " is-dim") + '" data-rail-floor="' + f.floor + '" aria-pressed="' + (f.floor === state.floor) + '" aria-label="' + escapeAttr(t("exp.floorAria", { n: f.floor, a: a, total: f.units.length })) + '">' +
          '<span class="floor-rail__no">' + pad(f.floor) + "</span>" +
          '<span class="floor-rail__dots" aria-hidden="true">' + f.units.map(function (u) { return '<i class="is-' + u.availability + '"></i>'; }).join("") + "</span>" +
          "</button></li>";
      }).join("");
      $$("[data-rail-floor]", rail).forEach(function (b) {
        b.addEventListener("click", function () { selectFloor(Number(b.getAttribute("data-rail-floor"))); });
        b.addEventListener("keydown", function (e) {
          if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
          e.preventDefault();
          var next = Math.min(TOP, Math.max(1, state.floor + (e.key === "ArrowUp" ? 1 : -1)));
          selectFloor(next);
          var nb = rail.querySelector('[data-rail-floor="' + next + '"]');
          if (nb) nb.focus();
        });
      });
    }

    function renderHead() {
      var f = DATA.FLOORS.find(function (x) { return x.floor === state.floor; });
      var avail = f.units.filter(function (u) { return u.availability === "available"; }).length;
      $("[data-floor-number]", root).textContent = pad(state.floor);
      $("[data-floor-meta]", root).innerHTML = t("exp.floorMeta", { n: f.units.length, a: avail });
    }

    function renderPlan(animate) {
      planWrap.innerHTML = "";
      var plan = buildPlan(state.floor, { interactive: true, highlight: state.unit, dim: function (u) { return !matchesType(u); } });
      planWrap.appendChild(plan);
      if (animate) { planWrap.classList.remove("is-changing"); void planWrap.offsetWidth; planWrap.classList.add("is-changing"); }
      $$(".pl-unit", plan).forEach(function (g) {
        var id = g.getAttribute("data-unit");
        g.addEventListener("click", function () { selectUnit(id); });
        g.addEventListener("dblclick", function () { openDrawer(id); });
        g.addEventListener("keydown", function (e) {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (state.unit === id) openDrawer(id); else selectUnit(id, true); }
        });
      });
    }

    function renderChooser() {
      var f = DATA.FLOORS.find(function (x) { return x.floor === state.floor; });
      chooser.innerHTML = f.units.map(function (u) {
        var cls = "unit-chip is-" + u.availability + (state.unit === u.id ? " is-selected" : "") + (matchesType(u) ? "" : " is-dim");
        return '<button type="button" role="listitem" class="' + cls + '" data-chip="' + u.id + '" aria-pressed="' + (state.unit === u.id) + '">' +
          '<span class="unit-chip__no">' + u.apartmentNumber + "</span>" +
          '<span class="unit-chip__meta">' + typeName(u.type) + " · " + m2(u.area) + "</span>" +
          '<span class="unit-chip__status">' + statusLabel(u.availability) + "</span>" +
          "</button>";
      }).join("");
      $$("[data-chip]", chooser).forEach(function (b) { b.addEventListener("click", function () { selectUnit(b.getAttribute("data-chip")); }); });
    }

    function renderSummary() {
      summary.classList.remove("is-updating");
      void summary.offsetWidth;
      summary.classList.add("is-updating");
      if (!state.unit) {
        summary.classList.remove("has-plan");
        summary.innerHTML = '<p class="unit-summary__empty">' + t("exp.empty") + "</p>";
        return;
      }
      var u = unitById(state.unit);
      summary.classList.add("has-plan");
      summary.innerHTML =
        planFigure(u, "unit-summary__plan") +
        "<div>" +
          '<p class="unit-summary__plan-type">' + typeName(u.type) + "</p>" +
          '<p class="unit-summary__title">' + unitLabel(u) + "</p>" +
          '<p class="unit-summary__facts"><span>' + m2(u.area) + "</span><span>" + bathsText(u) + "</span><span>" + orientLabel(u.orientation) + "</span><span>" + statusLabel(u.availability) + "</span><span>" + priceText(u) + "</span></p>" +
        "</div>" +
        '<div class="unit-summary__actions">' +
          '<button class="btn btn--sand" type="button" data-open-unit="' + u.id + '"><span>' + t("exp.details") + "</span></button>" +
          '<button class="btn btn--outline-light" type="button" data-book="unit:' + u.id + '" data-intent="details"><span>' + t("cta.requestDetails") + "</span></button>" +
        "</div>";
    }

    function selectFloor(floor, keepUnit) {
      floor = Math.min(TOP, Math.max(1, floor));
      var changed = floor !== state.floor;
      state.floor = floor;
      if (!keepUnit || !state.unit || unitById(state.unit).floor !== floor) state.unit = null;
      renderRail(); renderHead(); renderPlan(changed); renderChooser(); renderSummary(); syncFallback(); publish();
    }

    function selectUnit(id, refocus) {
      var u = unitById(id);
      if (!u) return;
      if (u.floor !== state.floor) { state.unit = id; selectFloor(u.floor, true); return; }
      state.unit = id;
      $$(".pl-unit", planWrap).forEach(function (g) { g.classList.toggle("is-selected", g.getAttribute("data-unit") === id); });
      renderChooser(); renderSummary(); publish();
      if (refocus) { var g = planWrap.querySelector('[data-unit="' + id + '"]'); if (g) g.focus(); }
    }

    chips.forEach(function (chip) {
      chip.addEventListener("click", function () {
        state.type = chip.getAttribute("data-type-chip");
        chips.forEach(function (c) { var on = c === chip; c.classList.toggle("is-active", on); c.setAttribute("aria-pressed", String(on)); });
        var floor = DATA.FLOORS.find(function (x) { return x.floor === state.floor; });
        if (state.type !== "all" && !floor.units.some(matchesType)) {
          var target = DATA.FLOORS.find(function (f) { return f.units.some(matchesType); });
          if (target) { selectFloor(target.floor); return; }
        }
        renderRail(); renderPlan(false); renderChooser(); publish();
      });
    });

    $("[data-viewer-reset]", root).addEventListener("click", function () { if (viewer3d) viewer3d.resetView(); });

    window.SAVANE_BRIDGE = {
      getState: function () { return Object.assign({}, state); },
      selectFloor: function (f) { selectFloor(f); },
      selectUnit: function (id) { selectUnit(id); },
      register3D: function (v) { viewer3d = v; publish(); },
      viewerStatus: function (name, info) { status = { name: name, info: info }; renderStatus(); },
      tourStatus: function (name) { if (tour.setStatus) tour.setStatus(name); }
    };

    // If the module never reports (offline, blocked CDN, file://), show the 2D view instead.
    setTimeout(function () {
      if (status.name === "loading" && !viewer3d) { status = { name: "error", info: location.protocol === "file:" ? "file" : "model" }; renderStatus(); }
    }, 15000);

    selector.sync = function (id) { var u = unitById(id); if (u) { state.unit = id; selectFloor(u.floor, true); } };

    onLang(function () {
      if (elevation) { elevation = null; buildFallback(); }
      renderStatus(); renderRail(); renderHead(); renderPlan(false); renderChooser(); renderSummary();
      if (viewer3d) viewer3d.refreshText();
    });

    renderStatus();
    selectFloor(5);
  }

  /* ------------------------------------------------------------------------
     Apartment detail panel
     ------------------------------------------------------------------------ */
  var ORIENT_DEG = { North: 0, East: 90, South: 180, West: 270 };
  function compassHTML(orientation) {
    var deg = ORIENT_DEG[orientation];
    if (deg == null) return "";
    return '<svg class="compass" viewBox="0 0 64 64" aria-hidden="true">' +
      '<circle cx="32" cy="32" r="27"/>' +
      '<path class="compass__ticks" d="M32 5v6M32 53v6M5 32h6M53 32h6"/>' +
      '<text x="32" y="22" text-anchor="middle">' + t("svg.north") + "</text>" +
      '<g transform="rotate(' + deg + ' 32 32)"><path class="compass__needle" d="M32 9l5 16h-10z"/></g>' +
      '<circle class="compass__hub" cx="32" cy="32" r="2.5"/></svg>';
  }

  function initDrawer() {
    var root = $("[data-drawer]");
    var panel = $(".drawer__panel", root);
    var body = $("[data-drawer-body]", root);
    var cta = $("[data-drawer-cta]", root);
    var prevBtn = $("[data-drawer-prev]", root);
    var nextBtn = $("[data-drawer-next]", root);
    var current = null, lastFocus = null, isOpen = false;
    var order = DATA.UNITS.map(function (u) { return u.id; });
    var overlay = {
      panel: panel, close: function () { close(); },
      onKey: function (e) {
        if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }
    };

    function interiorHTML(u) {
      var src = u.interiorImages[0];
      if (!src) return '<div class="rd-interior rd-interior--empty"><p>' + t("drawer.noInterior") + "</p></div>";
      var label = t(u.interiorConfirmed ? "gal.kind.type" : "gal.kind.reference");
      return '<button type="button" class="rd-interior" data-drawer-gallery aria-label="' + escapeAttr(t("cta.enlarge") + ": " + label) + '">' +
        '<div class="visual-placeholder visual-placeholder--interior" data-ratio="4:5" data-reveal style="--vp-delay:.15s">' +
          "<span>INTERIOR_" + u.type + "</span>" +
          '<img src="' + src + '" alt="' + escapeAttr(t("drawer.interiorAlt", { type: typeName(u.type) })) + '">' +
        "</div>" +
        '<span class="rd-interior__tag">' + label + "</span>" +
      "</button>";
    }

    function render(id) {
      var u = unitById(id);
      current = id;
      var idx = order.indexOf(id);
      prevBtn.disabled = idx <= 0;
      nextBtn.disabled = idx >= order.length - 1;

      body.innerHTML =
        '<article class="rd is-entering">' +
          '<header class="rd-head">' +
            "<div>" +
              '<p class="eyebrow">' + t("floor.label", { n: pad(u.floor) }) + "</p>" +
              '<h2 class="rd-head__title" id="drawer-title">' + t("unit.word") + " <em>" + u.apartmentNumber + "</em></h2>" +
              '<p class="rd-head__type">' + t("drawer.typeLine", { type: typeName(u.type) }) + "</p>" +
            "</div>" +
            '<span class="status status--' + u.availability + '">' + statusLabel(u.availability) + "</span>" +
          "</header>" +
          '<div class="rd-media rd-media--plan">' + planFigure(u, "rd-plan") + interiorHTML(u) + "</div>" +
          '<p class="rd-note">' + t("drawer.planNote") + "</p>" +
          '<dl class="rd-facts">' +
            "<div><dt>" + t("facts.floor") + "</dt><dd>" + pad(u.floor) + "</dd></div>" +
            "<div><dt>" + t("facts.type") + "</dt><dd>" + typeName(u.type) + "</dd></div>" +
            "<div><dt>" + t("facts.totalArea") + "</dt><dd>" + num(u.area) + "<small>" + t("common.m2") + "</small></dd></div>" +
            "<div><dt>" + t("facts.bedrooms") + "</dt><dd>" + u.bedrooms + "</dd></div>" +
            "<div><dt>" + t("facts.bathrooms") + "</dt><dd>" + u.bathrooms + "</dd></div>" +
            "<div><dt>" + t("facts.price") + "</dt><dd>" + priceText(u) + "</dd></div>" +
            "<div><dt>" + t("facts.status") + "</dt><dd>" + statusLabel(u.availability) + "</dd></div>" +
            "<div><dt>" + t("facts.orientation") + "</dt><dd>" + orientLabel(u.orientation) + "</dd></div>" +
          "</dl>" +
          '<div class="rd-split">' +
            '<div class="rd-view">' +
              '<div class="rd-view__head">' + compassHTML(u.orientation) + "<div><h3>" + t("drawer.view") + "</h3><p>" + viewLabel(u.view) + "</p></div></div>" +
              '<p class="concept-note">' + t("drawer.viewNote") + "</p>" +
            "</div>" +
            '<div class="rd-keyplan"><p class="eyebrow">' + t("drawer.keyplan", { n: pad(u.floor) }) + "</p><div data-keyplan></div></div>" +
          "</div>" +
          '<p class="rd-cta-note">' + t("drawer.ctaNote") + "</p>" +
          '<p class="rd-data-note">' + t("drawer.dataNote") + "</p>" +
        "</article>";

      cta.hidden = false;
      cta.innerHTML =
        '<div class="drawer__cta-price">' +
          '<p class="eyebrow">' + t("facts.price") + "</p>" +
          '<p class="drawer__cta-value">' + priceText(u) + "</p>" +
        "</div>" +
        '<div class="drawer__cta-actions">' +
          '<button class="btn btn--primary" type="button" data-book="unit:' + u.id + '" data-intent="details"><span>' + t("cta.requestDetails") + "</span></button>" +
          '<button class="btn btn--secondary" type="button" data-book="unit:' + u.id + '" data-intent="plan"><span>' + t("cta.requestPlan") + "</span></button>" +
          '<a class="icon-wa" data-wa="unit:' + u.id + '" href="' + linkFor("unit:" + u.id) + '" target="_blank" rel="noopener" aria-label="' + escapeAttr(t("cta.whatsapp")) + '">' + WA_ICON + "</a>" +
        "</div>";

      var gal = $("[data-drawer-gallery]", body);
      if (gal) gal.addEventListener("click", function () {
        var list = u.interiorImages.map(function (src) {
          return { src: src, alt: t("drawer.interiorAlt", { type: typeName(u.type) }), caption: function () { return typeName(u.type) + " · " + t(u.interiorConfirmed ? "gal.kind.type" : "gal.kind.reference"); } };
        });
        lightbox.open(list, 0, "gallery", gal);
      });

      $("[data-keyplan]", body).appendChild(buildPlan(u.floor, { highlight: u.id, label: t("drawer.keyplan", { n: pad(u.floor) }) }));
      body.scrollTop = 0;
      setTimeout(function () { revealWithin(body); }, isOpen ? 60 : 380);
    }

    function open(id) {
      if (!unitById(id)) return;
      if (!isOpen) lastFocus = rememberFocus();
      render(id);
      if (selector.sync) selector.sync(id);
      if (isOpen) return;
      isOpen = true;
      root.classList.add("is-open");
      root.setAttribute("aria-hidden", "false");
      pushOverlay(overlay);
      setTimeout(function () { panel.focus({ preventScroll: true }); }, 60);
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      root.classList.remove("is-open");
      root.setAttribute("aria-hidden", "true");
      popOverlay(overlay);
      // After stepping through residences, land on the one now shown in the explorer.
      if (lastFocus && lastFocus.key && lastFocus.key[0] === "data-unit") lastFocus.key[1] = current;
      restoreFocus(lastFocus, '[data-selector] .pl-unit[data-unit="' + current + '"]');
    }
    function step(dir) {
      var i = order.indexOf(current) + dir;
      if (i < 0 || i >= order.length) return;
      render(order[i]);
      if (selector.sync) selector.sync(order[i]);
    }

    $$("[data-drawer-close]", root).forEach(function (el) { el.addEventListener("click", close); });
    prevBtn.addEventListener("click", function () { step(-1); });
    nextBtn.addEventListener("click", function () { step(1); });
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-open-unit]");
      if (trigger) open(trigger.getAttribute("data-open-unit"));
    });
    onLang(function () { if (isOpen && current) render(current); });
    openDrawer = open;
  }

  /* ------------------------------------------------------------------------
     Form validation (contact form + booking modal)
     ------------------------------------------------------------------------ */
  function dateRule(v) {
    if (!v) return "err.dateRequired";
    var p = v.split("-").map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var limit = new Date(); limit.setFullYear(limit.getFullYear() + 1);
    if (isNaN(d.getTime()) || d <= today) return "err.datePast";
    if (d > limit) return "err.dateFar";
    if (d.getDay() === 0) return "err.dateSunday";
    return "";
  }
  var RULES = {
    name: function (v) { return !v.trim() ? "err.nameRequired" : v.trim().length < 2 ? "err.nameShort" : ""; },
    email: function (v) { return !v.trim() ? "err.emailRequired" : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "err.emailInvalid" : ""; },
    phone: function (v) {
      if (!v.trim()) return "err.phoneRequired";
      var digits = v.replace(/\D/g, "");
      return !/^[+\d\s().-]+$/.test(v.trim()) || digits.length < 7 || digits.length > 15 ? "err.phoneInvalid" : "";
    },
    type: function (v) { return v ? "" : "err.typeRequired"; },
    request: function (v) { return v ? "" : "err.requestRequired"; },
    apartment: function (v) { return v ? "" : "err.apartmentRequired"; },
    date: dateRule,
    time: function (v) { return v ? "" : "err.timeRequired"; }
  };

  function createValidator(form, names) {
    var touched = {};
    var alertBox = $("[data-form-alert]", form);
    var lastInvalid = 0;
    function validate(name) {
      var input = form.elements[name];
      var field = input.closest(".field");
      var key = RULES[name](input.value);
      field.classList.toggle("is-invalid", !!key);
      field.classList.toggle("is-valid", !key && !!input.value);
      input.setAttribute("aria-invalid", String(!!key));
      $(".field__error", field).textContent = key ? t(key) : "";
      return !key;
    }
    function showAlert(n) {
      lastInvalid = n;
      alertBox.hidden = !n;
      if (n) alertBox.textContent = n === 1 ? t("err.one") : t("err.many", { n: n });
    }
    names.forEach(function (name) {
      var input = form.elements[name];
      input.addEventListener("blur", function () { if (input.value) touched[name] = true; if (touched[name]) validate(name); });
      input.addEventListener("input", function () { if (touched[name]) validate(name); });
      input.addEventListener("change", function () { touched[name] = true; validate(name); });
    });
    onLang(function () { Object.keys(touched).forEach(function (n) { if (touched[n]) validate(n); }); if (lastInvalid) showAlert(lastInvalid); });
    return {
      validateAll: function () {
        var invalid = names.filter(function (n) { touched[n] = true; return !validate(n); });
        showAlert(invalid.length);
        if (invalid.length) form.elements[invalid[0]].focus();
        return !invalid.length;
      },
      reset: function () {
        touched = {};
        showAlert(0);
        $$(".field", form).forEach(function (f) { f.classList.remove("is-invalid", "is-valid"); });
        $$("[aria-invalid]", form).forEach(function (i) { i.removeAttribute("aria-invalid"); });
        $$(".field__error", form).forEach(function (e) { e.textContent = ""; });
      }
    };
  }

  function dateBounds(input) {
    var iso = function (d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
    var tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    var limit = new Date(); limit.setFullYear(limit.getFullYear() + 1);
    input.min = iso(tomorrow);
    input.max = iso(limit);
  }

  function formatDate(value) {
    var p = value.split("-").map(Number);
    var d = new Date(p[0], p[1] - 1, p[2]);
    return t("date.format", { weekday: t("date.weekdays").split(",")[d.getDay()], day: d.getDate(), month: t("date.months").split(",")[d.getMonth()] });
  }

  function fakeSubmit(btn, done) {
    var label = $("[data-submit-text]", btn);
    var text = label.textContent;
    btn.disabled = true;
    label.textContent = t("form.composing");
    setTimeout(function () { btn.disabled = false; label.textContent = text; done(); }, 900);
  }

  /* ------------------------------------------------------------------------
     Booking modal: consultation · details · floor plan
     ------------------------------------------------------------------------ */
  function initBooking() {
    var root = $("[data-booking]");
    var panel = $(".modal__panel", root);
    var form = $("[data-booking-form]", root);
    var success = $("[data-booking-success]", root);
    var select = $("[data-booking-apartment]", root);
    var lastFocus = null, isOpen = false, last = null, intent = "consult";
    var overlay = { panel: panel, close: function () { close(); } };
    var validator = createValidator(form, ["name", "phone", "email", "apartment", "date", "time"]);
    dateBounds(form.elements.date);

    function syncIntent() {
      $("[data-booking-eyebrow]", root).textContent = t("book." + intent + ".eyebrow");
      $("[data-booking-title]", root).innerHTML = t("book." + intent + ".title");
      $("[data-booking-text]", root).textContent = t("book." + intent + ".text");
      $("[data-booking-submit]", root).textContent = t("book." + intent + ".submit");
    }

    function buildOptions() {
      var value = select.value;
      var html = '<option value="general">' + t("book.general") + "</option>";
      html += '<optgroup label="' + escapeAttr(t("book.groupTypes")) + '">' + typesInInventory().map(function (k) {
        return '<option value="type:' + k + '">' + typeName(k) + "</option>";
      }).join("") + '<option value="penthouse">' + t("subject.penthouse") + "</option></optgroup>";
      html += '<optgroup label="' + escapeAttr(t("book.groupUnits")) + '">' + DATA.UNITS.filter(function (u) { return u.availability !== "sold"; }).map(function (u) {
        return '<option value="unit:' + u.id + '">' + unitLabel(u) + ", " + typeName(u.type) + ", " + m2(u.area) + "</option>";
      }).join("") + "</optgroup>";
      select.innerHTML = html;
      select.value = value || "general";
      if (!select.value) select.value = "general";
    }

    function timeLabel(v) { return t("book.time" + v); }
    function renderSuccess() {
      if (!last) return;
      $("[data-booking-success-title]", root).textContent = t("form.thanks", { name: last.first });
      $("[data-booking-success-summary]", root).textContent = t("book.summary." + last.intent, { date: formatDate(last.date), time: timeLabel(last.time), subject: subjectFor(last.apartment) });
    }

    booking.waMessage = function () {
      var f = form.elements;
      var data = last && !success.hidden ? last : { name: f.name.value.trim(), apartment: f.apartment.value, date: f.date.value, time: f.time.value, intent: intent };
      if (data.name && data.date && data.time) {
        return t("wa.booking." + data.intent, { name: data.name, subject: subjectFor(data.apartment), date: formatDate(data.date), time: timeLabel(data.time) });
      }
      var ap = data.apartment || "general";
      if (data.intent === "plan" && ap.indexOf("unit:") === 0) return messageFor("plan:" + ap.split(":")[1]);
      return messageFor(ap === "general" ? "consult" : ap);
    };

    function open(context, newIntent) {
      if (!success.hidden) { success.hidden = true; form.hidden = false; form.reset(); validator.reset(); last = null; }
      intent = newIntent || "consult";
      syncIntent();
      buildOptions();
      select.value = context && context !== "general" ? context : "general";
      if (!select.value) select.value = "general";
      if (!isOpen) lastFocus = rememberFocus();
      if (!isOpen) {
        isOpen = true;
        root.classList.add("is-open");
        root.setAttribute("aria-hidden", "false");
        pushOverlay(overlay);
      }
      setTimeout(function () { form.elements.name.focus({ preventScroll: true }); }, 80);
    }
    function close() {
      if (!isOpen) return;
      isOpen = false;
      root.classList.remove("is-open");
      root.setAttribute("aria-hidden", "true");
      popOverlay(overlay);
      restoreFocus(lastFocus);
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validator.validateAll()) return;
      var f = form.elements;
      last = { name: f.name.value.trim(), first: f.name.value.trim().split(/\s+/)[0], apartment: f.apartment.value, date: f.date.value, time: f.time.value, intent: intent };
      fakeSubmit($("[data-submit]", form), function () {
        renderSuccess();
        form.hidden = true;
        success.hidden = false;
        success.focus({ preventScroll: true });
      });
    });

    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-book]");
      if (trigger) { e.preventDefault(); open(trigger.getAttribute("data-book"), trigger.getAttribute("data-intent")); }
    });
    $$("[data-booking-close]", root).forEach(function (el) { el.addEventListener("click", close); });
    onLang(function () { syncIntent(); buildOptions(); renderSuccess(); });
    syncIntent();
    buildOptions();
  }

  /* ------------------------------------------------------------------------
     Contact form (demo only: nothing is sent or stored)
     ------------------------------------------------------------------------ */
  function initContact() {
    var form = $("[data-inquiry]");
    var success = $("[data-inquiry-success]");
    var message = form.elements.message;
    var counter = $("[data-message-count]");
    var validator = createValidator(form, ["name", "phone", "email", "type", "request"]);
    var last = null;

    message.addEventListener("input", function () { counter.textContent = message.value.length; });

    function renderSuccess() {
      if (!last) return;
      $("[data-success-title]").textContent = t("form.thanks", { name: last.first });
      $("[data-success-summary]").textContent = t("form.contactSummary", { request: t("form.requestWa." + last.request), subject: subjectFor(last.type) });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validator.validateAll()) return;
      last = { first: form.elements.name.value.trim().split(/\s+/)[0], type: form.elements.type.value, request: form.elements.request.value };
      fakeSubmit($("[data-submit]", form), function () {
        renderSuccess();
        form.hidden = true;
        success.hidden = false;
        success.focus({ preventScroll: true });
      });
    });

    $("[data-inquiry-reset]").addEventListener("click", function () {
      form.reset(); validator.reset(); counter.textContent = "0"; last = null;
      success.hidden = true; form.hidden = false; form.elements.name.focus();
    });

    onLang(renderSuccess);

    contactForm = {
      waMessage: function () {
        var name = form.elements.name.value.trim();
        var type = form.elements.type.value;
        var request = form.elements.request.value || "details";
        if (name) return t("wa.contact", { name: name, request: t("form.requestWa." + request), subject: subjectFor(type) });
        return type && type !== "unsure" ? messageFor(type === "penthouse" ? "penthouse" : "type:" + type) : t("wa.general");
      }
    };
  }

  /* ------------------------------------------------------------------------
     Interiors gallery
     ------------------------------------------------------------------------ */
  function initGallery() {
    var root = $("[data-gallery]");
    if (!root) return;
    var tabs = $$("[data-gallery-tab]", root);
    var img = $("[data-gallery-img]", root);
    var caption = $("[data-gallery-caption]", root);
    var kindEl = $("[data-gallery-kind]", root);
    var thumbs = $("[data-gallery-thumbs]", root);
    var counter = $("[data-gallery-count]", root);
    var group = tabs[0].getAttribute("data-gallery-tab");
    var index = 0;

    function items() { return DATA.GALLERY.filter(function (g) { return g.group === group; }); }
    function show(animate) {
      var list = items();
      var item = list[index];
      if (!item) return;
      if (animate) img.classList.remove("is-shown");
      img.onload = function () { img.classList.add("is-shown"); };
      img.src = item.src;
      img.alt = t(item.caption);
      if (img.complete) img.classList.add("is-shown");
      caption.textContent = t(item.caption);
      kindEl.textContent = t("gal.kind." + item.kind);
      counter.textContent = list.length > 1 ? (index + 1) + " / " + list.length : "";
      $$("[data-gallery-step]", root).forEach(function (b) { b.hidden = list.length < 2; });
      thumbs.innerHTML = list.length > 1 ? list.map(function (it, i) {
        return '<button type="button" class="gallery__thumb' + (i === index ? " is-active" : "") + '" data-gallery-thumb="' + i + '" aria-label="' + escapeAttr(t(it.caption)) + '" aria-pressed="' + (i === index) + '"><img src="' + it.src + '" alt="" loading="lazy"></button>';
      }).join("") : "";
      $$("[data-gallery-thumb]", thumbs).forEach(function (b) { b.addEventListener("click", function () { index = Number(b.getAttribute("data-gallery-thumb")); show(true); }); });
    }
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        group = tab.getAttribute("data-gallery-tab");
        index = 0;
        tabs.forEach(function (x) { var on = x === tab; x.classList.toggle("is-active", on); x.setAttribute("aria-selected", String(on)); });
        show(true);
      });
    });
    $$("[data-gallery-step]", root).forEach(function (b) {
      b.addEventListener("click", function () { var n = items().length; index = (index + Number(b.getAttribute("data-gallery-step")) + n) % n; show(true); });
    });
    $("[data-gallery-open]", root).addEventListener("click", function (e) {
      var list = items().map(function (it) { return { src: it.src, alt: t(it.caption), caption: function () { return t(it.caption) + " · " + t("gal.kind." + it.kind); } }; });
      lightbox.open(list, index, "gallery", e.currentTarget);
    });
    onLang(function () { show(false); });
    show(false);
  }

  /* ------------------------------------------------------------------------
     360° tour status (the viewer itself lives in js/explorer3d.js)
     ------------------------------------------------------------------------ */
  function initTour() {
    var root = $("[data-tour]");
    if (!root) return;
    var cfg = CONFIG.TOUR_360 || {};
    var placeholder = $("[data-tour-placeholder]", root);
    var canvas = $("[data-tour-canvas]", root);
    var hasAsset = !!cfg.src;
    root.classList.toggle("has-tour", hasAsset);
    placeholder.hidden = hasAsset;
    canvas.hidden = !hasAsset;
    tour.setStatus = function (name) {
      root.setAttribute("data-tour-status", name);
      if (name === "error") { placeholder.hidden = false; canvas.hidden = true; }
    };
  }

  /* ------------------------------------------------------------------------
     Amenities, location, mobile bar, misc
     ------------------------------------------------------------------------ */
  function initAmenities() {
    var root = $("[data-amenities]");
    var stage = $(".stage", root);
    var caption = $("[data-stage-caption]", root);
    var items = $$("[data-amenity]", root);
    var activeKey = "lounge";
    function syncCaption() { caption.textContent = t("am." + activeKey); }
    items.forEach(function (item) {
      var btn = $(".amenity__btn", item);
      var key = item.getAttribute("data-amenity");
      function activate() {
        activeKey = key;
        items.forEach(function (i) { var on = i === item; i.classList.toggle("is-active", on); $(".amenity__btn", i).setAttribute("aria-expanded", String(on)); });
        setStage(stage, key);
        syncCaption();
      }
      btn.addEventListener("click", activate);
      btn.addEventListener("mouseenter", function () { if (window.matchMedia("(hover: hover)").matches) activate(); });
    });
    onLang(syncCaption);
    syncCaption();
  }

  function initLocation() {
    var btn = $("[data-location-toggle]");
    var text = $("[data-location-toggle-text]");
    var more = $("[data-location-more]");
    var timer;
    function syncText() { text.textContent = t(btn.getAttribute("aria-expanded") === "true" ? "loc.close" : "loc.explore"); }
    btn.addEventListener("click", function () {
      var opening = btn.getAttribute("aria-expanded") !== "true";
      btn.setAttribute("aria-expanded", String(opening));
      syncText();
      clearTimeout(timer);
      if (opening) { more.hidden = false; void more.offsetHeight; more.classList.add("is-open"); timer = setTimeout(function () { scrollToEl(more, 40); }, 260); }
      else { more.classList.remove("is-open"); timer = setTimeout(function () { more.hidden = true; }, reducedMotion.matches ? 0 : 900); }
    });
    onLang(syncText);
    syncText();
  }

  function initMobileBar() {
    var bar = $("[data-mobile-bar]");
    var hero = $(".hero");
    var contact = $("#contact");
    if (!bar) return;
    var timer = null;
    function update() {
      timer = null;
      var pastHero = hero.getBoundingClientRect().bottom < window.innerHeight * 0.35;
      var c = contact.getBoundingClientRect();
      bar.classList.toggle("is-visible", pastHero && !(c.top < window.innerHeight * 0.8 && c.bottom > 0));
    }
    window.addEventListener("scroll", function () { if (!timer) timer = setTimeout(update, 80); }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  function softWrapLabels(root) {
    $$(".visual-placeholder > span", root).forEach(function (span) {
      if (span.dataset.wrapped || span.children.length) return;
      span.innerHTML = span.textContent.replace(/_/g, "_<wbr>");
      span.dataset.wrapped = "1";
    });
  }

  /* ------------------------------------------------------------------------
     Developer section: company name, key figures (count up once), profile
     ------------------------------------------------------------------------ */
  function initCompany() {
    var root = $("#developer");
    if (!root) return;
    var company = CONFIG.COMPANY || {};
    var stats = company.stats || {};
    var counted = false;

    function locale() { return I18N.getLang() === "ge" ? "ka-GE" : "en-GB"; }
    function isNum(v) { return typeof v === "number" && isFinite(v); }
    function fmt(n) { return Math.round(n).toLocaleString(locale()); }

    function render() {
      var nameEl = $("[data-company-name]", root);
      nameEl.textContent = company.name || t("company.namePlaceholder");
      nameEl.classList.toggle("is-placeholder", !company.name);
      $$("[data-company-stat]", root).forEach(function (el) {
        var v = stats[el.getAttribute("data-company-stat")];
        var real = isNum(v);
        el.classList.toggle("is-placeholder", !real);
        if (!real) { el.textContent = "—"; el.setAttribute("title", t("company.statPlaceholder")); return; }
        el.removeAttribute("title");
        if (counted || reducedMotion.matches) el.textContent = fmt(v);
      });
      $(".company__stats-note", root).hidden = Object.keys(stats).length > 0 && Object.keys(stats).every(function (k) { return isNum(stats[k]); });
    }

    function countUp() {
      counted = true;
      var els = $$("[data-company-stat]", root).filter(function (el) { return isNum(stats[el.getAttribute("data-company-stat")]); });
      if (!els.length || reducedMotion.matches) { render(); return; }
      var start = null, dur = 1400;
      function step(ts) {
        if (start === null) start = ts;
        var p = Math.min(1, (ts - start) / dur), e = 1 - Math.pow(1 - p, 3);
        els.forEach(function (el) { el.textContent = fmt(stats[el.getAttribute("data-company-stat")] * e); });
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    render();
    onLang(render);

    var statsEl = $(".company-stats", root);
    if ("IntersectionObserver" in window && !reducedMotion.matches) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { io.disconnect(); countUp(); }
      }, { threshold: 0.4 });
      io.observe(statsEl);
    } else { countUp(); }

    var profile = $("[data-company-profile]", root);
    if (company.profilePdf) {
      profile.href = company.profilePdf;
      profile.setAttribute("download", "");
    } else {
      profile.addEventListener("click", function (e) { e.preventDefault(); toast(t("company.profileToast")); });
    }
  }

  function initMisc() {
    softWrapLabels(document);
    $$("[data-config]").forEach(function (el) { el.textContent = CONFIG[el.getAttribute("data-config")] || ""; });
    $$("[data-placeholder-link]").forEach(function (a) { a.addEventListener("click", function (e) { e.preventDefault(); toast(t("toast.social")); }); });
    var legal = $("[data-footer-legal]");
    function syncLegal() { legal.textContent = t("footer.legal", { year: new Date().getFullYear() }); }
    onLang(syncLegal);
    syncLegal();
    onLang(function () { refreshWaLinks(document); });
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  I18N.setLang(I18N.getLang());
  injectDefs();
  initLangSwitch();
  initHeader();
  initMobileNav();
  initHero();
  initIndex();
  initCards();
  initLightbox();
  initTour();
  initExplorer();
  initDrawer();
  initBooking();
  initContact();
  initGallery();
  initAmenities();
  initLocation();
  initCompany();
  initMobileBar();
  initMisc();
  refreshWaLinks(document);
  initReveals();
})();
