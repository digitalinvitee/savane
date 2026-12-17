/* ==========================================================================
   SAVANE Residences · Motion layer (GSAP 3 + ScrollTrigger, vendored)
   Runs after main.js. Adds `has-gsap` to <html>; without GSAP, or with
   prefers-reduced-motion, it does nothing and the CSS reveals from main.css
   (or no motion at all) apply instead.
   - Heading word reveals (masked, staggered), re-split on language change
   - Block fade-ups for [data-reveal-text]
   - Section rule draw, image parallax, architecture frame opening
   - Hero scroll-out, scroll-velocity marquee, reading progress
   ========================================================================== */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!window.gsap || !window.ScrollTrigger || reduce.matches) return;

  var gsap = window.gsap;
  var ScrollTrigger = window.ScrollTrigger;
  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add("has-gsap");

  var EASE = "expo.out";
  var DURATION = 1.25;
  var WORD_STAGGER = 0.045;
  var SKIP = ".hero, [data-drawer], .modal, [data-mobile-nav]";

  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function outsideSkip(el) { return !el.closest(SKIP); }

  /* Split text nodes into masked words, keeping inline markup (<em>, <br>, spans) */
  function splitWords(el) {
    if (el.getAttribute("data-split") === el.textContent) return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) {
      var n = walker.currentNode;
      if (n.nodeValue.trim() && !(n.parentNode.classList && n.parentNode.classList.contains("rw__i"))) nodes.push(n);
    }
    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      node.nodeValue.split(/(\s+)/).forEach(function (token) {
        if (!token) return;
        if (/^\s+$/.test(token)) { frag.appendChild(document.createTextNode(token)); return; }
        var outer = document.createElement("span");
        var inner = document.createElement("span");
        outer.className = "rw";
        inner.className = "rw__i";
        inner.textContent = token;
        outer.appendChild(inner);
        frag.appendChild(outer);
      });
      node.parentNode.replaceChild(frag, node);
    });
    el.setAttribute("data-split", el.textContent);
  }

  /* 1. Headings: word reveal ------------------------------------------------ */
  var HEADINGS = "[data-reveal-text].display, [data-reveal-text].h2, [data-reveal-text].h3";
  var headings = $$(HEADINGS).filter(outsideSkip);

  function prepareHeading(el) {
    if (el.__revealed) return;
    splitWords(el);
    gsap.set(el.querySelectorAll(".rw__i"), { yPercent: 115 });
  }

  headings.forEach(function (el) {
    prepareHeading(el);
    ScrollTrigger.create({
      trigger: el,
      start: "top 88%",
      once: true,
      onEnter: function () {
        el.__revealed = true;
        gsap.to(el.querySelectorAll(".rw__i"), { yPercent: 0, duration: DURATION, ease: EASE, stagger: WORD_STAGGER });
      }
    });
  });

  /* The language switch replaces heading HTML: re-split what has not played yet */
  document.addEventListener("click", function (e) {
    if (!e.target.closest("[data-lang]")) return;
    setTimeout(function () { headings.forEach(prepareHeading); ScrollTrigger.refresh(); }, 60);
  });

  /* 2. Blocks: fade up ------------------------------------------------------- */
  var blocks = $$("[data-reveal-text]").filter(function (el) {
    return outsideSkip(el) && headings.indexOf(el) === -1;
  });
  gsap.set(blocks, { opacity: 0, y: 44, transition: "none" });
  ScrollTrigger.batch(blocks, {
    start: "top 90%",
    once: true,
    onEnter: function (batch) {
      gsap.to(batch, {
        opacity: 1, y: 0, duration: 1.1, ease: EASE, stagger: 0.08, overwrite: true,
        onComplete: function () { gsap.set(batch, { clearProps: "opacity,transform,transition" }); }
      });
    }
  });

  /* 3. Section rules draw in ------------------------------------------------- */
  $$(".section-label").filter(outsideSkip).forEach(function (el) {
    gsap.fromTo(el, { "--rule": 0 }, {
      "--rule": 1, duration: 1.6, ease: "expo.inOut",
      scrollTrigger: { trigger: el, start: "top 92%", once: true }
    });
  });

  /* 4. Image parallax: the photo drifts inside its frame ---------------------- */
  var DEPTH = [
    ".philosophy__visual .visual-placeholder",
    ".location .visual-placeholder--landscape",
    ".day__item .visual-placeholder",
    ".company .project-card .visual-placeholder",
    ".type-card__media .visual-placeholder"
  ].join(",");
  $$(DEPTH).forEach(function (el) {
    if (!el.querySelector("img")) return;
    el.setAttribute("data-depth", "");
    gsap.fromTo(el, { "--py": "-6%" }, {
      "--py": "6%", ease: "none",
      scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true }
    });
  });

  /* 5. Architecture: the wide image opens from an inset frame ----------------- */
  $$(".architecture__hero .visual-placeholder").forEach(function (el) {
    gsap.fromTo(el, { "--ci": "9%", "--ci-y": "6%" }, {
      "--ci": "0%", "--ci-y": "0%", ease: "none",
      scrollTrigger: { trigger: el, start: "top 95%", end: "top 25%", scrub: 0.6 }
    });
  });

  /* 6. Hero scroll-out --------------------------------------------------------- */
  var hero = document.querySelector(".hero");
  if (hero) {
    var heroTl = gsap.timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
    heroTl.to(".hero__title", { yPercent: -14, ease: "none" }, 0);
    heroTl.fromTo(".hero .visual-placeholder--hero", { "--hs": 1 }, { "--hs": 1.12, ease: "none" }, 0);
  }

  /* 7. Marquee band: steady loop that speeds up with scroll velocity ------------ */
  var band = document.querySelector(".band__inner");
  if (band) {
    var loop = gsap.to(band, { xPercent: -50, ease: "none", duration: 46, repeat: -1 });
    ScrollTrigger.create({
      trigger: ".band",
      start: "top bottom",
      end: "bottom top",
      onToggle: function (self) { self.isActive ? loop.play() : loop.pause(); },
      onUpdate: function (self) {
        var boost = 1 + Math.min(Math.abs(self.getVelocity()) / 260, 6);
        gsap.to(loop, {
          timeScale: boost, duration: 0.25, overwrite: true,
          onComplete: function () { gsap.to(loop, { timeScale: 1, duration: 1.4, ease: "power2.out" }); }
        });
      }
    });
  }

  /* 8. Reading progress in the header ----------------------------------------- */
  var progress = document.querySelector("[data-progress]");
  if (progress) {
    ScrollTrigger.create({
      start: 0, end: "max",
      onUpdate: function (self) { progress.style.setProperty("--progress", self.progress.toFixed(4)); }
    });
  }

  /* Keep trigger positions true as fonts, images and rendered lists change height */
  var refreshTimer;
  function refreshSoon() { clearTimeout(refreshTimer); refreshTimer = setTimeout(function () { ScrollTrigger.refresh(); }, 180); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refreshSoon);
  window.addEventListener("load", refreshSoon);
  // After an in-page jump, make sure triggers the scroll skipped past have fired.
  function settle() { ScrollTrigger.update(); }
  if ("onscrollend" in window) window.addEventListener("scrollend", settle);
  window.addEventListener("hashchange", function () { setTimeout(settle, 50); });
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) setTimeout(settle, 900);
  });
  if ("ResizeObserver" in window) new ResizeObserver(refreshSoon).observe(document.querySelector("main") || document.body);
})();
