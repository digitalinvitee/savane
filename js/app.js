/* SAVANE: საერთო ლოგიკა ორივე გვერდისთვის. მონაცემები: js/data.js, პირობები: js/config.js */
(function () {
  "use strict";
  var C = window.SAVANE_CONFIG, D = window.SAVANE_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var EN = document.documentElement.lang === "en", ROOT = document.documentElement.getAttribute("data-root") || "", IMG = ROOT + "assets/img/";
  var t = function (ka, en) { return EN ? en : ka; };
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  var VIEW = { East: t("ქალაქის ხედი", "city view"), South: t("ეზოს ხედი", "courtyard view"), West: t("პანორამული ხედი", "panoramic view"), North: t("ბაღის ხედი", "garden view") };
  var STATUS = { available: t("თავისუფალია", "Available"), reserved: t("დაჯავშნილია", "Reserved"), sold: t("გაყიდულია", "Sold") };
  var ROOMS = { 1: t("ერთსაძინებლიანი", "One bedroom"), 2: t("ორსაძინებლიანი", "Two bedrooms"), 3: t("სამსაძინებლიანი", "Three bedrooms") };
  var PLANS = {
    1: { src: IMG + "plan-1br.webp", w: 819, h: 928, rooms: [[t("აივანი", "Balcony"), 46.6, 13.1], [t("მისაღები", "Living room"), 32.2, 59.3], [t("სამზარეულო", "Kitchen"), 27.5, 82.8], [t("საძინებელი", "Bedroom"), 72.3, 60.8], [t("აბაზანა", "Bathroom"), 75.2, 84]] },
    2: { src: IMG + "plan-2br.webp", w: 1024, h: 873, rooms: [[t("აივანი", "Balcony"), 51.4, 13.5], [t("მისაღები", "Living room"), 24.8, 62], [t("საძინებელი", "Bedroom"), 54.6, 57.6], [t("საძინებელი", "Bedroom"), 80.6, 60.7], [t("სამზარეულო", "Kitchen"), 20.4, 83.8], [t("აბაზანა", "Bathroom"), 56.1, 84.6], [t("აბაზანა", "Bathroom"), 79.1, 83.7]] },
    3: { src: IMG + "plan-3br.webp", w: 1075, h: 751, rooms: [[t("ტერასა", "Terrace"), 69.8, 12.4], [t("მთავარი<br>საძინებელი", "Main<br>bedroom"), 17.5, 51.5], [t("საძ<s>ინებელი</s><u>.</u>", "Bedroom"), 34.8, 47.1], [t("საძ<s>ინებელი</s><u>.</u>", "Bedroom"), 52.4, 47.1], [t("მისაღები", "Living room"), 72, 57.5], [t("აბაზანა", "Bathroom"), 10.4, 68.2, 1], [t("გარდერობი", "Dressing"), 22, 73.1, 1], [t("აბაზანა", "Bathroom"), 37, 74.2, 1], [t("სამზარეულო", "Kitchen"), 81.2, 85.9], [t("შესასვლელი", "Hallway"), 42.3, 89.1, 1]] }
  };
  var INSIDE = { 1: ["bedroom", 1600, 900, 2800], 2: ["living", 1600, 900, 2800], 3: ["living-3", 1100, 700, 1900] };

  var units = D.UNITS;
  units.forEach(function (u) {
    if (u.availability === "on_request") u.availability = "sold";
    var m2 = C.PRICE.BASE + u.floor * C.PRICE.PER_FLOOR + (C.PRICE.VIEW[u.orientation] || 0);
    if (u.price == null) u.price = Math.round(u.area * m2 / 100) * 100;
  });
  var byId = function (id) { return units.filter(function (u) { return u.id === id; })[0]; };
  var free = function (u) { return u.availability === "available"; };
  var cheapest = function (list) { return list.slice().sort(function (a, b) { return a.price - b.price; })[0]; };

  /* ---- ფული და რიცხვები ---- */
  var cur = "usd";
  try { cur = localStorage.getItem("savane.cur") || "usd"; } catch (e) {}
  var spaced = function (n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, EN ? "," : " "); };
  function money(usd) {
    var gel = spaced(Math.round(usd * C.GEL_RATE / 10) * 10);
    return cur !== "gel" ? "$" + spaced(usd) : EN ? "₾" + gel : gel + " ₾";
  }
  var area = function (a) { return EN ? a + " m²" : String(a).replace(".", ",") + " მ²"; };
  var FLOOR = EN ? ["", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth"]
    : ["", "პირველი", "მეორე", "მესამე", "მეოთხე", "მეხუთე", "მეექვსე", "მეშვიდე", "მერვე"];
  var flat = function (u) { return t("ბინა ", "Apartment ") + u.id; };
  var homes = function (n) { return n + (n === 1 ? " apartment" : " apartments"); };
  var floorName = function (f) { return FLOOR[f] + t(" სართული", " floor"); };
  var link = function (u) { return "bina.html?n=" + u.id; };
  var listeners = [];
  function paintMoney() {
    $$("[data-usd]").forEach(function (el) { el.textContent = money(+el.getAttribute("data-usd")); });
    $$("[data-cur]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-cur") === cur)); });
    listeners.forEach(function (f) { f(); });
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-cur]");
    if (!b) return;
    cur = b.getAttribute("data-cur");
    try { localStorage.setItem("savane.cur", cur); } catch (err) {}
    paintMoney();
  });

  /* ---- გეგმა ქართული წარწერებით ---- */
  var PLAN_AT = "(min-width:900px) 700px, 100vw";
  function planHTML(beds, eager) {
    var p = PLANS[beds];
    return '<div class="plan plan--' + beds + '"><img src="' + p.src + '" srcset="' + p.src + " " + p.w + "w, " + p.src.replace(".webp", "-2x.webp") + " " + p.w * 2 + 'w" sizes="' + PLAN_AT + '" width="' + p.w + '" height="' + p.h + '" alt="' + ROOMS[beds] + t(" ბინის გეგმა", " apartment floor plan") + '"' + (eager ? "" : ' loading="lazy"') + ">" +
      p.rooms.map(function (r) { return '<span class="plan__room' + (r[3] ? " plan__room--minor" : "") + '" style="left:' + r[1] + "%;top:" + r[2] + '%">' + r[0] + "</span>"; }).join("") + "</div>";
  }

  /* ---- ფასადი: ფოტოზე თითო ღიობი ერთი ბინაა ----
     ქვედა ფენა ჩამქრალი შენობაა (tower-off), თითო ღილაკზე კი ანთებული ფოტოს იგივე ნაჭერი დევს (tower-on).
     რიცხვები ფოტოს პიქსელებია, ფოტო 1536 x 1132. */
  var PHOTO = [1536, 1132], BAYS = [[221, 352], [411, 667], [727, 1041], [1100, 1315]];
  var SLABS = [970, 862, 754, 647, 539, 431, 322, 213, 99];
  function facade(host, opts) {
    var pc = function (v, all) { return (v / all * 100).toFixed(3) + "%"; };
    var html = '<div class="photo"><img src="' + IMG + 'facade-off-1000.webp" srcset="' + IMG + 'facade-off-1000.webp 1000w, ' + IMG + 'facade-off-1536.webp 1536w, ' + IMG + 'facade-off-3072.webp 3072w" sizes="' + (opts.at || "(min-width:700px) 1100px, 125vw") + '" width="1536" height="1132" alt=""' + (opts.mini ? ' loading="lazy"' : "") + ">";
    D.FLOORS.slice().reverse().forEach(function (f) {
      var top = SLABS[f.floor], h = SLABS[f.floor - 1] - top;
      html += '<div role="group" aria-label="' + floorName(f.floor) + '"><span class="photo__n" aria-hidden="true" style="top:' + pc(top + h / 2, PHOTO[1]) + '">' + f.floor + "</span>" + f.units.map(function (u, i) {
        var x = BAYS[i][0], w = BAYS[i][1] - x;
        var box = "left:" + pc(x, PHOTO[0]) + ";top:" + pc(top, PHOTO[1]) + ";width:" + pc(w, PHOTO[0]) + ";height:" + pc(h, PHOTO[1]);
        var lit = '<i class="win__l" style="background-size:' + pc(PHOTO[0], w) + " " + pc(PHOTO[1], h) + ";background-position:" + pc(x, PHOTO[0] - w) + " " + pc(top, PHOTO[1] - h) + '"></i>';
        var cls = "win is-" + u.availability;
        if (opts.mini) return '<span class="' + (u.id === opts.mini ? "win is-available is-picked" : "win") + '" style="' + box + '">' + lit + "</span>";
        return '<button type="button" class="' + cls + '" style="' + box + '" data-unit="' + u.id + '" aria-label="' + flat(u) + ", " + ROOMS[u.bedrooms] + ", " + area(u.area) + ", " + STATUS[u.availability] + '" aria-pressed="false">' + lit + '<span class="win__t" aria-hidden="true">' + u.id + "<b>" + area(u.area) + "</b></span></button>";
      }).join("") + "</div>";
    });
    host.innerHTML = html + "</div>";
    if (opts.mini) { host.classList.add("is-lit"); return; }
    $$(".win", host).forEach(function (w) { w.style.setProperty("--d", (Math.random() * 1.3).toFixed(2) + "s"); });
    if (calm || !("IntersectionObserver" in window)) { host.classList.add("is-lit"); return; }
    var io = new IntersectionObserver(function (en) {
      if (!en[0].isIntersecting) return;
      host.classList.add("is-lit"); io.disconnect();
      setTimeout(function () { host.classList.add("is-done"); }, 2200);
    }, { threshold: 0.25 });
    io.observe(host);
  }

  function rowHTML(u) {
    return '<li><a class="row" href="' + link(u) + '"><span class="row__n">' + u.id + '</span><span class="row__m">' + ROOMS[u.bedrooms] + "<small>" + floorName(u.floor) + ", " + VIEW[u.orientation] + '</small></span><span class="row__a">' + area(u.area) + '</span><span class="row__p" data-usd="' + u.price + '">' + money(u.price) + "</span></a></li>";
  }

  /* მსგავსი ბინა: ფასადის ახლო კადრი, სადაც მხოლოდ მისი ფანჯარაა განათებული */
  function homeHTML(u) {
    return '<li><a class="home" href="' + link(u) + '"><span class="home__pic" data-near-pic="' + u.id + '" aria-hidden="true"></span><span class="row__n">' + u.id + '</span><span class="row__p" data-usd="' + u.price + '">' + money(u.price) + '</span><span class="row__m">' + ROOMS[u.bedrooms] + "<small>" + floorName(u.floor) + ", " + VIEW[u.orientation] + '</small></span><span class="row__a">' + area(u.area) + "</span></a></li>";
  }
  function closeUp(host, id) {
    var W = 470, H = W * 3 / 4, i = 0, u = byId(id);
    D.FLOORS.forEach(function (f) { f.units.forEach(function (x, k) { if (x.id === id) i = k; }); });
    var x = (BAYS[i][0] + BAYS[i][1]) / 2 - W / 2, y = (SLABS[u.floor] + SLABS[u.floor - 1]) / 2 - H / 2;
    facade(host, { mini: id, at: "(min-width:700px) 100vw, 300vw" });
    var p = $(".photo", host);
    p.style.width = PHOTO[0] / W * 100 + "%";
    p.style.marginLeft = -Math.max(0, Math.min(PHOTO[0] - W, x)) / W * 100 + "%";
    p.style.marginTop = -Math.max(0, Math.min(PHOTO[1] - H, y)) / W * 100 + "%";
  }

  /* ---- მთავარი გვერდი ---- */
  function home() {
    var st = { beds: 0, max: 0, floor: 0, unit: null, mode: "facade" };
    var match = function (u) { return (!st.beds || u.bedrooms === st.beds) && (!st.max || u.price <= st.max); };
    var found = function () { return units.filter(function (u) { return free(u) && match(u); }); };
    var tower = $("[data-tower]"), card = $("[data-card]"), api3d = null, ready3d = null, requested = false, entered = false, chosen = false;

    facade(tower, {});
    $$("[data-type]").forEach(function (box) {
      var b = +box.getAttribute("data-type"), all = units.filter(function (u) { return u.bedrooms === b; }), f = all.filter(free);
      var sizes = all.map(function (u) { return u.area; });
      $("[data-type-plan]", box).innerHTML = planHTML(b);
      $("[data-type-area]", box).textContent = t("", "From ") + area(Math.min.apply(0, sizes)) + t(" და მეტი", "");
      $("[data-type-price]", box).setAttribute("data-usd", cheapest(f).price);
      $("[data-type-go]", box).textContent = t("ნახეთ " + f.length + " თავისუფალი ბინა", "See " + f.length + " available " + (f.length === 1 ? "home" : "homes"));
      $("[data-type-go]", box).addEventListener("click", function () { st.beds = b; st.max = 0; apply(true); });
    });
    var low = cheapest(units.filter(free));
    $$("[data-from]").forEach(function (el) { el.setAttribute("data-usd", low.price); });
    var down = low.price * C.PLAN.MIN_DOWN / 100;
    $("[data-ex-unit]").textContent = flat(low) + ", " + area(low.area);
    $("[data-ex-unit]").href = link(low);
    $("[data-ex-price]").setAttribute("data-usd", low.price);
    $("[data-ex-down]").setAttribute("data-usd", down);
    $("[data-ex-month]").setAttribute("data-usd", (low.price - down) / C.PLAN.MAX_MONTHS);

    function cardHTML(u) {
      var head = '<p class="card__s is-' + u.availability + '">' + STATUS[u.availability] + '</p><h3 class="card__t">' + flat(u) + "</h3><p>" + ROOMS[u.bedrooms] + ", " + area(u.area) + "<br>" + floorName(u.floor) + ", " + VIEW[u.orientation] + "</p>" + '<div class="card__plan">' + planHTML(u.bedrooms) + "</div>";
      if (!free(u)) {
        var alt = cheapest(units.filter(function (x) { return free(x) && x.bedrooms === u.bedrooms; }));
        return head + '<p class="card__alt">' + t("მსგავსი თავისუფალი ბინა: ", "A similar apartment is available: ") + '<button type="button" class="link" data-pick="' + alt.id + '">' + alt.id + ", " + area(alt.area) + "</button></p>";
      }
      var d = u.price * C.PLAN.MIN_DOWN / 100;
      return head + '<p class="card__p" data-usd="' + u.price + '">' + money(u.price) + '</p><p class="card__m">' + t("ან ", "or ") + '<b data-usd="' + (u.price - d) / C.PLAN.MAX_MONTHS + '">' + money((u.price - d) / C.PLAN.MAX_MONTHS) + "</b>" + t(" თვეში, " + C.PLAN.MIN_DOWN + "% შენატანით", " a month with " + C.PLAN.MIN_DOWN + "% down") + '</p><a class="btn btn--lit" href="' + link(u) + '">' + t("ნახეთ ეს ბინა", "See this apartment") + '</a>';
    }
    function pick(id, user) {
      if (user) { chosen = true; if (st.floor && byId(id).floor !== st.floor) { st.floor = 0; paintFloors(); } }
      st.unit = id;
      $$("[data-unit]", tower).forEach(function (w) { var on = w.getAttribute("data-unit") === id; w.classList.toggle("is-picked", on); w.setAttribute("aria-pressed", String(on)); });
      card.innerHTML = cardHTML(byId(id));
      card.classList.remove("is-new"); void card.offsetWidth; card.classList.add("is-new");
      if (api3d) api3d.update(state3d(user));
      if (user && innerWidth < 900) {
        var r = card.getBoundingClientRect();
        if (r.bottom > innerHeight - 70) window.scrollBy({ top: r.bottom - innerHeight + 90, behavior: calm ? "auto" : "smooth" });
      }
    }
    /* სართულის არჩევა: დანარჩენი შენობა ჩაბნელდება, კამერა კი სართულს უახლოვდება */
    var floors = $("[data-floors]");
    floors.innerHTML = D.FLOORS.slice().reverse().map(function (f) {
      return '<button type="button" data-floor="' + f.floor + '" aria-pressed="false" aria-label="' + floorName(f.floor) + '"><b>' + f.floor + "</b><i>" + f.units.map(function (u) { return '<s class="is-' + u.availability + '" data-dot="' + u.id + '"></s>'; }).join("") + "</i></button>";
    }).join("");
    var hidden = function (u) { return !match(u) || (st.floor && u.floor !== st.floor); };
    function paintFloors() {
      $$("[data-floor]", floors).forEach(function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-floor") === st.floor)); });
      $$("[data-dot]", floors).forEach(function (d) { d.classList.toggle("is-out", !match(byId(d.getAttribute("data-dot")))); });
      $$("[data-unit]", tower).forEach(function (w) { w.classList.toggle("is-out", !!hidden(byId(w.getAttribute("data-unit")))); });
    }
    floors.addEventListener("click", function (e) {
      var b = e.target.closest("[data-floor]"); if (!b) return;
      var f = +b.getAttribute("data-floor"); st.floor = st.floor === f ? 0 : f; chosen = true; paintFloors();
      var here = units.filter(function (u) { return u.floor === f; }), now = byId(st.unit);
      if (st.floor && !(now && now.floor === f)) pick((cheapest(here.filter(function (u) { return free(u) && match(u); })) || here[0]).id);
      else if (api3d) api3d.update(state3d());
    });
    function apply(scroll) {
      st.floor = 0;
      var list = found(), n = list.length;
      $$("[data-beds]").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.getAttribute("data-beds") === st.beds)); });
      $$("[data-budget]").forEach(function (s) { s.value = String(st.max); });
      paintFloors();
      $("[data-go]").textContent = n ? t("ნახეთ " + n + " ბინა", "See " + homes(n)) : t("ნახეთ ყველა ბინა", "See all apartments");
      $("[data-count]").textContent = n ? t("თქვენთვის " + n + " თავისუფალი ბინა გვაქვს", "We have " + homes(n) + " available for you")
        : t("ამ ბიუჯეტში თავისუფალი ბინა ვერ მოიძებნა. სცადეთ მეტი ბიუჯეტი ან ნაკლები საძინებელი.", "No available apartment fits this budget. Try a higher budget or fewer bedrooms.");
      $("[data-list]").innerHTML = list.sort(function (a, b) { return a.price - b.price; }).map(rowHTML).join("");
      var cur_ = st.unit && byId(st.unit);
      if (api3d) api3d.update(state3d());
      if (n && (!cur_ || !free(cur_) || !match(cur_))) pick(list[0].id);
      if (scroll) $("[data-tools]").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
    }
    $$("[data-budget]").forEach(function (s) {
      function fill() {
        s.innerHTML = '<option value="0">' + t("ნებისმიერი", "Any") + '</option>' + [100000, 140000, 170000, 200000].map(function (v) { return '<option value="' + v + '">' + t("მაქსიმუმ ", "Up to ") + money(v) + "</option>"; }).join("");
        s.value = String(st.max);
      }
      fill(); listeners.push(fill);
      s.addEventListener("change", function () { st.max = +s.value; apply(); });
    });
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-beds]"), w = e.target.closest("[data-unit],[data-pick]"), m = e.target.closest("[data-mode]");
      if (b) { st.beds = +b.getAttribute("data-beds"); apply(); }
      if (w) pick(w.getAttribute("data-unit") || w.getAttribute("data-pick"), true);
      if (m) { chosen = true; mode(m.getAttribute("data-mode")); }
    });
    /* ჩამონათვალი: კურსორის მიტანისას ყველა ასეთი ბინა თავის ფერად ინთება, დაჭერით კი ანთებული რჩება */
    var pinned = null, keys = $$("[data-glow]", $("[data-legend]"));
    function glow(s) {
      st.glow = s;
      if (s) tower.setAttribute("data-glow", s); else tower.removeAttribute("data-glow");
      if (api3d) api3d.update(state3d());
    }
    keys.forEach(function (b) {
      var s = b.getAttribute("data-glow");
      b.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") glow(s); });
      b.addEventListener("pointerleave", function (e) { if (e.pointerType === "mouse") glow(pinned); });
      b.addEventListener("click", function () {
        pinned = pinned === s ? null : s; glow(pinned);
        if (pinned && innerWidth < 900) $("[data-stage]").scrollIntoView({ behavior: calm ? "auto" : "smooth" });
        keys.forEach(function (x) { x.setAttribute("aria-pressed", String(x === b && !!pinned)); });
      });
    });
    /* არჩეულ ბინაში შესვლა, როგორც ვიდეოში: შენობა, ფანჯარა, ბინა შიგნიდან და ბოლოს გეგმა, რომელიც ბინის გვერდს ხსნის.
       თუ რამე დროულად ვერ ჩაიტვირთა ან ვიზიტორს მოძრაობა გამორთული აქვს, პირდაპირ ბინის გვერდი იხსნება */
    var stage = $("[data-stage]"), film = null, filmKit = null;
    var webgl = !calm && (function () { try { return !!document.createElement("canvas").getContext("webgl2"); } catch (e) { return false; } })();
    var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    function kit() {
      if (!filmKit) { filmKit = import("./enter3d.js"); filmKit.catch(function () { filmKit = null; }); }
      return filmKit;
    }
    /* შენობა ტელეფონზეც იტვირთება, მაგრამ მხოლოდ მაშინ, როცა ვიზიტორი ბინას ირჩევს */
    var light3d = !(navigator.connection && navigator.connection.saveData);
    function building() {
      if (!webgl || !light3d) return Promise.resolve(false);
      boot();
      return new Promise(function (r) { (function look(n) { if (ready3d) r(true); else if (ready3d === false || n > 80) r(false); else setTimeout(look, 100, n + 1); })(0); });
    }
    function flyIn(id, near) {
      var view = $("[data-pane=\"3d\"]"), r = view.getBoundingClientRect();
      view.classList.add("is-wide");
      film.wide = view.animate([{ clipPath: "inset(" + [r.top, innerWidth - r.right, innerHeight - r.bottom, r.left].map(function (v) { return Math.max(0, v) + "px"; }).join(" ") + ")" }, { clipPath: "inset(0px)" }], { duration: 800, easing: "cubic-bezier(.6,0,.2,1)" });
      api3d.enterUnit(id, 2.9, near, { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height });
    }
    function zoomIn(id, time, near) {
      var win = $("[data-unit=\"" + id + "\"]", tower), photo = $(".photo", tower), w = win.getBoundingClientRect(), p = photo.getBoundingClientRect(), box = tower.parentNode.getBoundingClientRect();
      var cx = w.left + w.width / 2, cy = w.top + w.height * 0.56, k = Math.max(box.width / w.width, box.height / w.height) * 1.15;
      photo.style.transformOrigin = (cx - p.left) + "px " + (cy - p.top) + "px";
      film.zoom = photo.animate([{ transform: "none" }, { transform: "translate(" + (box.left + box.width / 2 - cx) + "px," + (box.top + box.height / 2 - cy) + "px) scale(" + k + ")" }], { duration: time, easing: "cubic-bezier(.6,0,.75,.5)", fill: "forwards" });
      setTimeout(near, time * 0.8);
    }
    function endFilm() {
      if (!film) return;
      var f = film; film = null;
      if (f.scene) f.scene.stop();
      if (f.zoom) f.zoom.cancel();
      $("[data-pane=\"3d\"]").classList.remove("is-wide");
      f.box.remove(); document.documentElement.classList.remove("is-film");
      if (api3d) api3d.leaveUnit();
    }
    function enterHome(u, href) {
      var box = document.createElement("div"), p = PLANS[u.bedrooms], me = { box: box };
      var leave = function () { if (film === me && !me.gone) { me.gone = true; location.href = href; } };
      film = me;
      box.className = "film";
      box.innerHTML = '<div class="film__c"></div><div class="film__p">' + planHTML(u.bedrooms, true) + '</div><button type="button" class="film__x" aria-label="' + t("გამოტოვება", "Skip") + '"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button>';
      document.body.appendChild(box);
      $(".film__x", box).addEventListener("click", leave); $(".film__x", box).focus({ preventScroll: true });
      box.addEventListener("wheel", function (e) { e.preventDefault(); }, { passive: false });
      box.addEventListener("keydown", function (e) { if (e.key === "Escape") leave(); });
      var next = document.createElement("link"); next.rel = "prefetch"; next.href = href; document.head.appendChild(next);
      var maxW = innerWidth * (innerWidth < 900 ? 0.92 : 0.8), maxH = innerHeight * 0.8, k = Math.min(maxW / p.w, maxH / p.h), pw = p.w * k, ph = p.h * k;
      var rect = { left: (innerWidth - pw) / 2, top: (innerHeight - ph) / 2, width: pw, height: ph }, plan = $(".film__p", box);
      plan.style.cssText = "left:" + rect.left + "px;top:" + rect.top + "px;width:" + pw + "px";
      document.documentElement.classList.add("is-film");
      if (st.unit !== u.id) pick(u.id);
      if (!light3d) { if (st.mode === "list") mode("facade"); } else if (st.mode !== "3d") mode("3d");
      var shown = building();
      stage.scrollIntoView({ block: innerWidth < 900 ? "center" : "start", behavior: "smooth" });
      var ready = kit().then(function (m) { return m.prepare({ beds: u.bedrooms, img: IMG, host: $(".film__c", box), rect: rect }); });
      ready.then(function (s) { if (film === me) me.scene = s; else s.stop(); }, leave);
      Promise.all([shown, wait(750)]).then(function (v) {
        if (film !== me) return;
        if (!v[0] && st.mode !== "facade") mode("facade");
        return new Promise(function (r) { if (v[0]) flyIn(u.id, r); else zoomIn(u.id, 1700, r); });
      }).then(function () { return Promise.race([ready, wait(5000)]); }).then(function (s) {
        if (film !== me) return;
        if (!s) { leave(); return; }
        box.classList.add("is-in");
        return s.play(4600).then(function () { box.classList.add("is-plan"); return wait(950); }).then(leave);
      }).catch(leave);
    }
    addEventListener("pageshow", function (e) { if (e.persisted) endFilm(); });
    document.addEventListener("click", function (e) {
      var a = e.target.closest("[data-card] a.btn,[data-list] a.row");
      if (!a || !webgl || film || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); enterHome(byId(a.getAttribute("href").split("n=")[1]), a.href);
    });
    card.addEventListener("pointerover", function (e) { if (webgl && e.target.closest("a.btn")) { kit(); building(); } });

    $("[data-go]").addEventListener("click", function () { if (!found().length) { st.beds = 0; st.max = 0; } apply(true); });

    /* 3D: კომპიუტერზე თავისით იტვირთება, როცა ვიზიტორი სექციას უახლოვდება, და ფასადს მზადყოფნისას ანაცვლებს.
       ტელეფონზე, სუსტ მოწყობილობაზე და შემცირებული მოძრაობისას მხოლოდ მაშინ, როცა თვითონ მოითხოვს */
    function state3d(fly) { var u = byId(st.unit); return { unit: u ? u.id : null, glow: st.glow || null, floor: st.floor, fly: !!fly, out: units.filter(function (x) { return !match(x); }).map(function (x) { return x.id; }) }; }
    function mode(m) {
      st.mode = m;
      $$("[data-mode]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === m)); });
      $$("[data-pane]").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== m; });
      $("[data-stage]").classList.toggle("is-list", m === "list"); $("[data-legend]").hidden = m === "list";
      if (m === "3d") { boot(); enter(); }
    }
    function enter() { if (api3d && !entered && st.mode === "3d") { entered = true; api3d.enter(); } }
    function boot() {
      if (requested) return;
      requested = true;
      var note = $("[data-viewer-note]"), view = $("[data-pane=\"3d\"]");
      window.SAVANE_BRIDGE = {
        img: IMG,
        getState: state3d,
        viewerStatus: function (s, v) {
          if (s === "ready") ready3d = true; if (s === "error") ready3d = false;
          note.hidden = s === "ready"; view.classList.toggle("is-ready", s === "ready"); view.style.setProperty("--p", (v || 0) / 100);
          if (s === "loading") note.textContent = t("შენობა იტვირთება", "Loading the building") + (v ? " " + v + "%" : "");
          if (s === "ready") { if (!chosen && st.mode === "facade") mode("3d"); enter(); }
          if (s === "error") note.textContent = t("3D ხედი ამ მოწყობილობაზე ვერ გაიხსნა. აირჩიეთ ბინა ფასადზე ან სიაში.", "The 3D view could not open on this device. Choose an apartment on the façade or in the list.");
        },
        register3D: function (a) { api3d = a; },
        selectUnit: function (id) { pick(id, true); },
        tag: function (id) { return id + "<b>" + area(byId(id).area) + "</b>"; }
      };
      var s = document.createElement("script");
      s.type = "module"; s.src = ROOT + "js/tower3d.js";
      s.onerror = function () { window.SAVANE_BRIDGE.viewerStatus("error"); };
      document.body.appendChild(s);
    }
    var cam = { in: ["zoom", 0.78], out: ["zoom", 1.28], left: ["turn", -0.6], right: ["turn", 0.6], home: ["home"] };
    $$("[data-cam]").forEach(function (b) { b.addEventListener("click", function () { var c = cam[b.getAttribute("data-cam")]; if (api3d) api3d[c[0]](c[1]); }); });
    apply();
    function able() {
      if (calm || innerWidth < 900 || (navigator.connection && navigator.connection.saveData)) return false;
      try { return !!document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true }); } catch (e) { return false; }
    }
    if ("IntersectionObserver" in window) {
      var near = new IntersectionObserver(function (e) { if (!e[0].isIntersecting) return; near.disconnect(); if (able()) boot(); }, { rootMargin: "120px" }), watch = function () { near.observe($("[data-stage]")); };
      if (document.readyState === "complete") watch(); else addEventListener("load", watch);
    }
  }

  /* ---- ბინის გვერდი ---- */
  function unitPage() {
    var id = new URLSearchParams(location.search).get("n"), u = byId(id);
    if (!u) { $("[data-unit-page]").hidden = true; $("[data-missing]").hidden = false; $("[data-bar]").hidden = true; return; }
    var set = function (k, v) { $$("[data-u-" + k + "]").forEach(function (el) { el.textContent = v; }); };
    document.title = flat(u) + ", " + area(u.area) + " | SAVANE";
    set("name", flat(u)); set("lead", ROOMS[u.bedrooms] + ", " + (EN ? floorName(u.floor).toLowerCase() : floorName(u.floor)) + ", " + VIEW[u.orientation]);
    set("status", STATUS[u.availability]); set("area", area(u.area)); set("floor", u.floor + " / 8");
    set("beds", u.bedrooms); set("baths", u.bathrooms);
    $("[data-u-status]").classList.add("is-" + u.availability);
    $$("[data-u-price]").forEach(function (el) { el.setAttribute("data-usd", u.price); });
    $("[data-u-m2]").setAttribute("data-usd", u.price / u.area);
    $("[data-u-plan]").innerHTML = planHTML(u.bedrooms, true);
    facade($("[data-u-tower]"), { mini: u.id });
    var im = INSIDE[u.bedrooms], img = $("[data-u-inside]");
    img.srcset = IMG + im[0] + "-" + im[3] + ".webp " + im[3] + "w, " + IMG + im[0] + "-" + im[2] + ".webp " + im[2] + "w, " + IMG + im[0] + "-" + im[1] + ".webp " + im[1] + "w";
    img.src = IMG + im[0] + "-" + im[2] + ".webp";
    $$("[name=unit]").forEach(function (i) { i.value = u.id; });
    if (!free(u)) {
      $$("[data-u-cta]").forEach(function (b) { b.textContent = t("შემატყობინეთ, თუ გათავისუფლდა", "Tell me if it becomes available"); });
      $("[data-u-form-title]").textContent = flat(u) + t(" ახლა ", " is ") + (u.availability === "sold" ? t("გაყიდულია", "sold") : t("დაჯავშნილია", "reserved right now"));
      $("[data-u-form-text]").textContent = t("დაგვიტოვეთ ნომერი. თუ ბინა გათავისუფლდება, პირველს თქვენ დაგირეკავთ.", "Leave your number. If the apartment becomes available, you will be the first we call.");
      $("[data-calc-section]").hidden = true;
    } else $("[data-u-form-title]").textContent = t("ბინა " + u.id + " თქვენთვის შევინახოთ?", "Shall we hold apartment " + u.id + " for you?");
    var near = units.filter(function (x) { return x.id !== u.id && free(x); }).sort(function (a, b) {
      var s = function (x) { return (x.bedrooms === u.bedrooms ? 0 : 1e6) + Math.abs(x.price - u.price); }; return s(a) - s(b);
    }).slice(0, 3);
    $("[data-u-near]").innerHTML = near.map(homeHTML).join("");
    $$("[data-near-pic]").forEach(function (el) { closeUp(el, el.getAttribute("data-near-pic")); });

    $("[data-share]").addEventListener("click", function () {
      var b = this, data = { title: document.title, text: flat(u) + ", " + area(u.area) + ", " + money(u.price), url: location.href };
      if (navigator.share) { navigator.share(data).catch(function () {}); return; }
      var done = function (msg) { b.textContent = msg; setTimeout(function () { b.textContent = t("გაუგზავნეთ ოჯახს", "Share with family"); }, 2500); };
      (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(function () { done(t("ბმული დაკოპირდა", "Link copied")); }, function () { done(t("დააკოპირეთ ბმული მისამართის ველიდან", "Copy the link from the address bar")); });
    });

    /* კალკულატორი */
    var f = $("[data-calc]"), way = "plan", P = C.PLAN, M = C.MORTGAGE;
    var downEl = f.elements.down, termEl = f.elements.term;
    downEl.min = P.MIN_DOWN; downEl.max = P.MAX_DOWN; downEl.value = 30;
    function setWay(w) {
      way = w;
      $$("[data-way]", f).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-way") === w)); });
      termEl.min = w === "plan" ? P.MIN_MONTHS : M.MIN_YEARS; termEl.max = w === "plan" ? P.MAX_MONTHS : M.MAX_YEARS;
      termEl.step = w === "plan" ? 6 : 1; termEl.value = w === "plan" ? 24 : 15;
      $("[data-term-label]", f).textContent = w === "plan" ? t("რამდენ თვეში", "Over how many months") : t("რამდენ წელში", "Over how many years");
      calc();
    }
    function calc() {
      var d = u.price * downEl.value / 100, rest = u.price - d, term = +termEl.value, month, total = u.price;
      if (way === "plan") month = rest / term;
      else { var r = M.RATE / 1200, n = term * 12; month = rest * r / (1 - Math.pow(1 + r, -n)); total = d + month * n; }
      $("[data-down]", f).textContent = downEl.value + "%, " + money(d);
      $("[data-term]", f).textContent = term + (way === "plan" ? t(" თვე", " months") : t(" წელი", " years"));
      $("[data-month]").textContent = money(month);
      $("[data-total]").textContent = way === "plan" ? t("სულ გადაიხდით " + money(total) + ", ზუსტად იმდენს, რამდენიც ბინა ღირს.", "You pay " + money(total) + " in total, exactly what the apartment costs.")
        : t("სულ გადაიხდით " + money(total) + ", თუ წლიური განაკვეთი " + M.RATE + "% იქნება. ზუსტ პირობას ბანკი გეტყვით.", "You pay " + money(total) + " in total if the annual rate is " + M.RATE + "%. Your bank will confirm the exact terms.");
      [downEl, termEl].forEach(function (i) { i.style.setProperty("--p", (i.value - i.min) / (i.max - i.min) * 100 + "%"); });
    }
    f.addEventListener("input", calc);
    f.addEventListener("submit", function (e) { e.preventDefault(); });
    f.addEventListener("click", function (e) { var b = e.target.closest("[data-way]"); if (b) setWay(b.getAttribute("data-way")); });
    listeners.push(calc);
    setWay("plan");
  }

  /* ---- ფორმა ---- */
  $$("[data-form]").forEach(function (f) {
    var out = $("[data-out]", f);
    f.noValidate = true;
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var bad = null;
      [["name", f.elements.name.value.trim().length > 1, t("ჩაწერეთ თქვენი სახელი", "Enter your name")], ["phone", f.elements.phone.value.replace(/\D/g, "").length >= 9, t("ჩაწერეთ ნომერი სრულად, მაგალითად 555 12 34 56", "Enter the full number, for example 555 12 34 56")]].forEach(function (c) {
        var i = f.elements[c[0]], er = $("#" + i.getAttribute("aria-describedby"));
        er.textContent = c[1] ? "" : c[2]; i.setAttribute("aria-invalid", String(!c[1]));
        if (!c[1] && !bad) bad = i;
      });
      if (bad) { bad.focus(); return; }
      if (!C.ENQUIRY_ENDPOINT) { out.textContent = t("ფორმა სწორად არის შევსებული. SAVANE საკონცეფციო პროექტია, ამიტომ მოთხოვნა არსად გაგზავნილა.", "The form is filled in correctly. SAVANE is a concept project, so nothing has been sent."); return; }
      var btn = $("button[type=submit]", f); btn.disabled = true; out.textContent = t("იგზავნება", "Sending");
      fetch(C.ENQUIRY_ENDPOINT, { method: "POST", body: JSON.stringify({ name: f.elements.name.value, phone: f.elements.phone.value, when: f.elements.when.value, unit: f.elements.unit ? f.elements.unit.value : "" }) })
        .then(function (r) { if (!r.ok) throw 0; out.textContent = t("მივიღეთ. დაგირეკავთ არჩეულ დროს.", "Received. We will call you at the time you chose."); f.reset(); })
        .catch(function () { out.textContent = t("მოთხოვნა ვერ გაიგზავნა. შეამოწმეთ ინტერნეტი და სცადეთ კიდევ ერთხელ.", "The request was not sent. Check your connection and try again."); })
        .then(function () { btn.disabled = false; });
    });
  });

  /* ---- კონტაქტი კონფიგურაციიდან, მენიუ, ქვედა ღილაკი ---- */
  var contacts = [C.SALES_PHONE && ["tel:" + C.SALES_PHONE.replace(/[^\d+]/g, ""), C.SALES_PHONE], C.WHATSAPP_NUMBER && ["https://wa.me/" + C.WHATSAPP_NUMBER, "WhatsApp"], C.SALES_EMAIL && ["mailto:" + C.SALES_EMAIL, C.SALES_EMAIL]].filter(Boolean);
  $$("[data-contacts]").forEach(function (el) { el.innerHTML = contacts.map(function (c) { return '<a href="' + c[0] + '">' + c[1] + "</a>"; }).join(""); });
  $$("[data-social]").forEach(function (a) { var url = C[a.getAttribute("data-social")]; if (url) { a.href = url; a.target = "_blank"; a.rel = "noopener"; } else a.setAttribute("role", "img"); });
  var menu = $("[data-menu]"), nav = $("#nav");
  function toggle(open) { menu.setAttribute("aria-expanded", String(open)); menu.textContent = open ? t("დახურვა", "Close") : t("მენიუ", "Menu"); nav.classList.toggle("is-open", open); }
  menu.addEventListener("click", function () { toggle(menu.getAttribute("aria-expanded") !== "true"); });
  nav.addEventListener("click", function (e) { if (e.target.closest("a")) toggle(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("is-open")) { toggle(false); menu.focus(); } });
  var bar = $("[data-bar]"), form = $("#viziti"), top = $("[data-bar-after]");
  if (bar && "IntersectionObserver" in window) {
    var seen = { f: false, t: true };
    var sync = function () { bar.classList.toggle("is-on", !seen.f && !seen.t); };
    new IntersectionObserver(function (e) { seen.f = e[0].isIntersecting; sync(); }).observe(form);
    new IntersectionObserver(function (e) { seen.t = e[0].isIntersecting; sync(); }).observe(top);
  }

  /* თავი გადახვევისას მყარ ფონს იღებს, სექციები კი ერთხელ, რბილად ჩნდება */
  var bare = $("[data-head]"), solid = function () { bare.classList.toggle("is-solid", scrollY > 40); };
  addEventListener("scroll", solid, { passive: true }); solid();

  /* მენიუ აჩვენებს, რომელ სექციაშია ვიზიტორი */
  if ("IntersectionObserver" in window) {
    var links = $$("a[href*='#']", nav), at = new IntersectionObserver(function (en) {
      en.forEach(function (e) { links.forEach(function (a) { if (a.hash === "#" + e.target.id) { if (e.isIntersecting) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); } }); });
    }, { rootMargin: "-45% 0px -54% 0px" });
    links.forEach(function (a) { var s = document.getElementById(a.hash.slice(1)); if (s) at.observe(s); });
  }

  /* ბინის ტიპები: დიდ ეკრანზე სახელი ხსნის აღწერას და ცვლის დიდ გეგმას, ტელეფონზე ყველაფერი გაშლილია */
  var types = $$(".type"), wide = matchMedia("(min-width:900px)");
  function pick(n) {
    types.forEach(function (x, i) {
      x.classList.toggle("is-on", i === n);
      var b = $("h3 button", x); if (b) b.setAttribute("aria-expanded", String(i === n));
    });
  }
  function fold() {
    types.forEach(function (x, i) {
      var h = $("h3", x), name = h.textContent;
      h.textContent = "";
      if (!wide.matches) { h.textContent = name; return; }
      var b = document.createElement("button"); b.type = "button"; b.textContent = name;
      b.addEventListener("click", function () { pick(i); });
      h.appendChild(b);
    });
    pick(Math.max(0, types.findIndex(function (x) { return x.classList.contains("is-on"); })));
  }
  if (types.length) { fold(); wide.addEventListener("change", fold); }

  /* გადახდა: კადრი იშლება მაუსით ან შეხებით */
  var steps = $$(".steps li"), open = function (li) { steps.forEach(function (x) { x.classList.toggle("is-on", x === li); }); };
  steps.forEach(function (li) {
    li.addEventListener("pointerenter", function (e) { if (e.pointerType === "mouse") open(li); });
    li.addEventListener("click", function () { open(li); });
  });
  if (steps.length) open(steps[steps.length - 1]);

  /* მასალები: დიდი ფოტო წაკითხულ მასალას მიჰყვება */
  var big = $("[data-board]"), mats = $$(".mats li"), focus = function (li) {
    mats.forEach(function (x) { x.classList.toggle("is-on", x === li); });
    ["--x", "--y"].forEach(function (k) { big.style.setProperty(k, li.style.getPropertyValue(k)); });
  };
  if (big) {
    focus(mats[0]);
    if ("IntersectionObserver" in window) {
      var read = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) focus(e.target); }); }, { rootMargin: "-50% 0px -49% 0px" });
      mats.forEach(function (li) { read.observe(li); });
    }
  }

  $$("[data-lang]").forEach(function (l) { l.href = l.getAttribute("href") + location.search; });
  if ($("[data-tower]")) home();
  if ($("[data-unit-page]")) unitPage();
  paintMoney();
  if (!calm && "IntersectionObserver" in window) {
    var show = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("is-in"); show.unobserve(e.target); } }); }, { rootMargin: "0px 0px -8% 0px" });
    $$("main h2, .night .lead, .types__g, .pay__ex, .steps li, .incl__pic, .mats li, .life figure, .visit .lead, .form, .place figure, .calc__in, .homes li").forEach(function (el) {
      if (el.getBoundingClientRect().top < innerHeight) return;
      var i = Array.prototype.indexOf.call(el.parentNode.children, el);
      el.classList.add("rv"); el.style.setProperty("--i", el.matches("li,.type,figure") ? i : 0); show.observe(el);
    });
  }
})();
