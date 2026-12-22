/* აწყობს index.html-სა და bina.html-ს ორ ენაზე: ქართული საწყის საქაღალდეშია, ინგლისური კი en/-ში.
   ტექსტი ყველგან ასე წერია: t("ქართული", "English").
   გაშვება: node tools/build-pages.js */
const fs = require("fs");
const path = require("path");
const SITE = "https://digitalinvitee.github.io/savane/";
fs.mkdirSync(path.join(__dirname, "..", "en"), { recursive: true });

["ka", "en"].forEach((lang) => {
const en = lang === "en", t = (a, b) => (en ? b : a), R = en ? "../" : "";
const out = (name, html) => fs.writeFileSync(path.join(__dirname, "..", en ? "en" : "", name), html);

const mark = '<svg class="logo__m" viewBox="0 0 44 48" aria-hidden="true"><path fill="currentColor" d="M4 0h40v7H11v13h29v28H0v-7h33V27H4z"/><path fill="#A58D6A" d="M18 10h15v10H18z"/></svg>';
const word = '<svg class="logo__w" viewBox="0 0 137 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" d="M14.5 4.6C13 2.4 10.700 1.250 8 1.250 4.400 1.250 1.900 3.200 1.900 6.100c0 3.300 2.800 4.500 6.400 5.500 3.900 1.100 6.900 2.500 6.900 6 0 3.100-2.800 5.150-6.700 5.150-3.100 0-5.700-1.300-7.300-3.750M22.500 24 32 1.500 41.500 24M25.800 16.500h12.400M46 0l9.500 22.500L65 0M69.500 24 79 1.500 88.500 24M72.800 16.500h12.400M97 24V2l16.500 20V0M136 1.250h-13.500v21.500H136M122.500 11.700h11.800"/></svg>';
const logo = `<a class="logo" href="index.html" aria-label="${t("SAVANE, მთავარი გვერდი", "SAVANE, home page")}">${mark}${word}</a>`;
/* მისამართები js/config.js-შია. სანამ ცარიელია, იკონი ჩანს, მაგრამ ბმული არ არის. */
const social = `<div class="social"><a data-social="INSTAGRAM_URL" aria-label="SAVANE Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5.200" fill="none" stroke="currentColor" stroke-width="1.800"/><circle cx="12" cy="12" r="4.200" fill="none" stroke="currentColor" stroke-width="1.800"/><circle cx="17.200" cy="6.800" r="1.250" fill="currentColor"/></svg></a><a data-social="FACEBOOK_URL" aria-label="SAVANE Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.700 21.500v-8.300h2.800l.450-3.300H13.700V7.800c0-.950.270-1.600 1.630-1.600h1.720V3.250A23 23 0 0 0 14.500 3.100c-2.500 0-4.220 1.530-4.220 4.340V9.900H7.450v3.300h2.830v8.300z"/></svg></a></div>`;

const head = (title, d, page) => `<!doctype html>
<html lang="${lang}" data-root="${R}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${d}">
<meta name="theme-color" content="#292D29">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${d}">
<meta property="og:image" content="https://digitalinvitee.github.io/savane/assets/img/share.jpg">
<meta property="og:locale" content="${t("ka_GE", "en_GB")}">
<link rel="canonical" href="${SITE}${en ? "en/" : ""}${page}">
<link rel="alternate" hreflang="ka" href="${SITE}${page}">
<link rel="alternate" hreflang="en" href="${SITE}en/${page}">
<link rel="icon" href="${R}assets/brand/favicon.svg" type="image/svg+xml">
<link rel="preload" href="${R}assets/fonts/noto-serif-georgian.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${R}assets/fonts/google-sans-georgian.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${R}css/site.css">`;

const header = (plain) => `<a class="skip" href="#main">${t("გადასვლა შინაარსზე", "Skip to content")}</a>
<header data-head class="head${plain ? " head--plain" : ""}">
  <div class="wrap head__in">
    ${logo}
    <nav id="nav" class="nav" aria-label="${t("მთავარი მენიუ", "Main menu")}">
      <a href="index.html#binebi"${t(">ბინები</a>", ">Apartments</a>")}
      <a href="index.html#gegmebi"${t(">გეგმები</a>", ">Floor plans</a>")}
      <a href="index.html#gadaxda"${t(">გადახდა</a>", ">Payment</a>")}
      <a href="index.html#sivrceebi"${t(">ეზო და ტერასა</a>", ">Garden and terrace</a>")}
    </nav>
    <div class="seg seg--cur" role="group" ${t("aria-label=\"ვალუტა\"", "aria-label=\"Currency\"")}><button type="button" data-cur="usd" aria-pressed="true" ${t("aria-label=\"დოლარი\"", "aria-label=\"US dollar\"")}>$</button><button type="button" data-cur="gel" aria-pressed="false" ${t("aria-label=\"ლარი\"", "aria-label=\"Georgian lari\"")}>₾</button></div>
    <a class="btn btn--night head__cta" ${t("href=\"#viziti\">დაჯავშნეთ ვიზიტი</a>", "href=\"#viziti\">Book a visit</a>")}
    <a class="lang" data-lang href="${en ? "../" : "en/"}${plain ? "bina.html" : "index.html"}" hreflang="${t("en", "ka")}" lang="${t("en", "ka")}" aria-label="${t("English version", "ქართული ვერსია")}">${t("EN", "ქარ")}</a>
    <button type="button" class="menu" data-menu aria-expanded="false" aria-controls="nav"${t(">მენიუ</button>", ">Menu</button>")}
  </div>
</header>`;

/* widths: პატარადან დიდისკენ. sizes ითვალისწინებს, რომ მოჭრილი ფოტო კადრზე ფართოდ იხატება */
const SIZE = { living: [1600, 901], bedroom: [1600, 901], garden: [1671, 941], terrace: [1400, 788], lounge: [1200, 960] };
const BIG = { living: 2800, bedroom: 2800, terrace: 2200, lounge: 2200 };
const pic = (img, big, small, alt, sizes, widths) => `<img src="${R}assets/img/${img}-${small}.webp" srcset="${(widths || [small, big, BIG[img]]).map((w) => `${R}assets/img/${img}-${w}.webp ${w}w`).join(", ")}" sizes="${sizes || "(min-width:900px) 60vw, 100vw"}" width="${SIZE[img][0]}" height="${SIZE[img][1]}" alt="${alt}" loading="lazy">`;

/* გადახდის სამი კადრი: ფასადი, ლობი და ბინა. წყარო: assets/images */
const PAY = [[1700, 1478], [1700, 1478], [1700, 1479]];
const payPic = (n) => `<img src="${R}assets/img/pay-${n}-l.webp" srcset="${R}assets/img/pay-${n}-s.webp 700w, ${R}assets/img/pay-${n}-l.webp ${PAY[n - 1][0]}w" sizes="(min-width:900px) 46vw, 100vw" width="${PAY[n - 1][0]}" height="${PAY[n - 1][1]}" alt="" loading="lazy">`;

const form = (title, text, btn, unit) => `<section class="visit" id="viziti">
  <div class="visit__pic">${pic(unit ? "lounge" : "bedroom", unit ? 1200 : 1600, unit ? 700 : 900, "", unit ? "(min-width:900px) 1100px, 100vw" : "(min-width:900px) 1540px, 135vw")}</div>
  <div class="wrap visit__in">
    <div class="visit__copy">
      <h2${unit ? " data-u-form-title" : ""}>${title}</h2>
      <p class="lead"${unit ? " data-u-form-text" : ""}>${text}</p>
      <div class="visit__contacts" data-contacts></div>
    </div>
    <form class="form" data-form>
      ${unit ? '<input type="hidden" name="unit">' : ""}
      <div class="field"><label for="f-name"${t(">სახელი</label>", ">Name</label>")}<input id="f-name" name="name" autocomplete="name" required aria-describedby="f-name-e"><p class="err" id="f-name-e"></p></div>
      <div class="field"><label for="f-phone"${t(">ტელეფონი</label>", ">Phone</label>")}<input id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required aria-describedby="f-phone-e"><p class="err" id="f-phone-e"></p></div>
      <div class="field"><label for="f-when">${t("როდის დაგირეკოთ?", "When should we call?")}</label><select id="f-when" name="when">${t("<option>დღესვე</option><option>ხვალ დილით</option><option>ხვალ საღამოს</option><option>შაბათს ან კვირას</option>", "<option>Today</option><option>Tomorrow morning</option><option>Tomorrow evening</option><option>At the weekend</option>")}</select></div>
      <button class="btn btn--lit" type="submit"${unit ? " data-u-cta" : ""}>${btn}</button>
      <p class="form__n">${unit ? t("ჯავშანი უფასოა და ყიდვას არ გავალდებულებთ.", "Reserving is free and does not oblige you to buy.") : t("ვიზიტი უფასოა და ყიდვას არ გავალდებულებთ.", "The visit is free and does not oblige you to buy.")}</p>
      <p class="form__out" data-out role="status"></p>
    </form>
  </div>
</section>
</main>
<footer class="foot"><div class="wrap foot__in">
  <div class="foot__top">${logo}${social}</div>
  <p>${t("SAVANE საკონცეფციო პროექტია. შენობა, ფასები და გადახდის პირობები სადემონსტრაციოა, ვიზუალები კი საილუსტრაციო.", "SAVANE is a concept project. The building, prices and payment terms are for demonstration, and the images are illustrative.")}</p>
  <p><a href=${t("\"https://invitee.ge/ka/\">საიტის ავტორი INVITÉ", "\"https://invitee.ge/\">Website by INVITÉ")}</a></p>
</div></footer>`;

const scripts = `<script src="${R}js/config.js"></script>
<script src="${R}js/data.js"></script>
<script src="${R}js/app.js"></script>
</body>
</html>
`;

const type = (beds, title, copy) => `<article class="type" data-type="${beds}">
      <div class="type__plan" data-type-plan></div>
      <div class="type__b">
        <h3>${title}</h3>
        <div class="type__x"><div>
        <p>${copy}</p>
        <dl class="type__n"><div>${t("<dt>ფართი</dt><dd data-type-area>", "<dt>Area</dt><dd data-type-area>")}</dd></div><div>${t("<dt>საწყისი ფასი</dt>", "<dt>Prices from</dt>")}<dd data-usd="0" data-type-price></dd></div></dl>
        <button type="button" class="btn btn--line" data-type-go${t(">ნახეთ ბინები</button>", ">See apartments</button>")}
        </div></div>
      </div>
    </article>`;
/* ერთი ფოტო ოთხივე მასალით: --x და --y აჩვენებს, სად დევს ნიმუში */
const AT = { glass: "--x:-21%;--y:-69%", oak: "--x:-62%;--y:-33%", marble: "--x:-36%;--y:-42%", travertine: "--x:-21%;--y:-31%" };
const board = (sizes) => `<img src="${R}assets/img/board-900.webp" srcset="${R}assets/img/board-900.webp 900w, ${R}assets/img/board-1670.webp 1670w, ${R}assets/img/board-2800.webp 2800w" sizes="${sizes}" width="1670" height="942" alt="" loading="lazy">`;
/* მთავარი ხედი ავსებს ეკრანს, ამიტომ მისი სიგანე სიმაღლეზეცაა დამოკიდებული */
const PHONE = `${R}assets/img/view-phone.webp 850w, ${R}assets/img/view-phone-1600.webp 1600w`, PHONE_AT = "max(100vw, 72svh)";
const VIEW = `${R}assets/img/view-1670.webp 1670w, ${R}assets/img/view-2800.webp 2800w`, VIEW_AT = "max(100vw, 178svh)";
const mat = (img, title, copy) => `<li style="${AT[img]}"><span class="board">${board("120px")}</span><h3>${title}</h3><p>${copy}</p></li>`;
const bedsButtons = (suffix) => `<button type="button" data-beds="0" ${t("aria-pressed=\"true\">ყველა</button>", "aria-pressed=\"true\">All</button>")}` + [1, 2, 3].map((n) => `<button type="button" data-beds="${n}" aria-pressed="false">${n}${suffix}</button>`).join("");

out("index.html", head(t("SAVANE | ახალი ბინები თბილისში უპროცენტო განვადებით", "SAVANE | New apartments in Tbilisi with interest free payments"), t("გადაიხადეთ 20%, დანარჩენი კი 30 თვეზე გაანაწილეთ ბანკისა და პროცენტის გარეშე. აირჩიეთ ბინა და ნახეთ ფასი, გეგმა და თვიური გადასახადი.", "Pay 20% now and spread the rest over 30 months, with no bank and no interest. Choose an apartment and see its price, floor plan and monthly payment."), "index.html") + `
<link rel="preload" as="image" href="${R}assets/img/view-phone.webp" imagesrcset="${PHONE}" imagesizes="${PHONE_AT}" media="(max-width:699px)">
<link rel="preload" as="image" href="${R}assets/img/view-1670.webp" imagesrcset="${VIEW}" imagesizes="${VIEW_AT}" media="(min-width:700px)">
<script type="importmap">{"imports":{"three":"${R || "./"}assets/vendor/three/three.module.min.js","three/addons/controls/":"${R || "./"}assets/vendor/three/"}}</script>
</head>
<body>
${header()}
<main id="main">
<section class="hero" data-bar-after>
  <picture class="hero__pic"><source media="(max-width:699px)" srcset="${PHONE}" sizes="${PHONE_AT}"><img src="${R}assets/img/view-1670.webp" srcset="${VIEW}" sizes="${VIEW_AT}" width="1670" height="941" alt="${t("ხედი აივნიდან საღამოს თბილისზე: ნარიყალა, მტკვარი და მთაწმინდა", "Evening view of Tbilisi from a balcony: Narikala fortress, the Mtkvari river and Mtatsminda")}" fetchpriority="high"></picture>
  <div class="wrap hero__in">
    <h1>${t("ახალი სახლი თბილისის ხედით", "A new home with a view of Tbilisi")}</h1>
    <div class="offer">
      <p class="offer__t">${t("გადაიხადეთ 20%, დანარჩენი კი 30 თვეზე გაანაწილეთ ბანკისა და პროცენტის გარეშე.", "Pay 20% now and spread the rest over 30 months, with no bank and no interest.")}</p>
      <p class="offer__p"><span>${t("საწყისი ფასი", "Prices from")}</span><b data-usd="0" data-from></b></p>
    </div>
    <div class="finder">
      <div class="finder__f"><span class="finder__l" ${t("id=\"l-beds\">საძინებელი<", "id=\"l-beds\">Bedrooms<")}/span><div class="seg" role="group" aria-labelledby="l-beds">${bedsButtons("")}</div></div>
      <div class="finder__f"><label class="finder__l" ${t("for=\"b1\">ბიუჯეტი<", "for=\"b1\">Budget<")}/label><select id="b1" data-budget></select></div>
      <button type="button" class="btn btn--night" ${t("data-go>ნახეთ ბინები<", "data-go>See apartments<")}/button>
    </div>
  </div>
</section>

<section class="night" id="binebi">
  <div class="wrap night__in">
    <div class="night__t"><h2>${t("აირჩიეთ თქვენი ფანჯარა", "Choose your window")}</h2>
    <p class="lead">${t("სადაც შუქი ანთია, ბინა თავისუფალია. დააჭირეთ და მაშინვე ნახავთ, რა ღირს და რამდენს გადაიხდით თვეში.", "If the light is on, the apartment is available. Tap a window to see its price and your monthly payment.")}</p></div>
    <div class="tools" data-tools>
      <div class="seg seg--dark" role="group" aria-label="${t("საძინებლების რაოდენობა", "Number of bedrooms")}">${bedsButtons(`<span class="wide"> ${t("საძ.", "bed")}</span>`)}</div>
      <label class="${t("tools__b\">ბიუჯეტი ", "tools__b\">Budget ")}<select data-budget></select></label>
      <p class="count" data-count role="status"></p>
      <div class="seg seg--dark tools__m" role="group" aria-label="${t("როგორ ვაჩვენოთ", "View as")}"><button type="button" data-mode="facade" aria-pressed="true"${t(">ფასადი</button>", ">Façade</button>")}<button type="button" data-mode="3d" aria-pressed="false">3D</button><button type="button" data-mode="list" aria-pressed="false"${t(">სია</button>", ">List</button>")}</div>
    </div>
  </div>
  <div class="stage" data-stage>
    <div class="wrap stage__f"><div class="floors" data-floors></div></div>
    <div data-pane="facade" class="scene"><div class="tower" data-tower></div></div>
    <div data-pane="3d" class="viewer" hidden><div class="viewer__c" data-viewer-canvas></div><div class="viewer__l" data-viewer-labels></div><p class="viewer__n" data-viewer-note>${t("შენობა იტვირთება", "Loading the building")}</p><div class="viewer__z"><button type="button" data-cam="in" aria-label="${t("მიახლოება", "Zoom in")}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg></button><button type="button" data-cam="out" aria-label="${t("დაშორება", "Zoom out")}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12"/></svg></button><button type="button" data-cam="left" aria-label="${t("მარცხნივ მოტრიალება", "Turn left")}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6"/></svg></button><button type="button" data-cam="right" aria-label="${t("მარჯვნივ მოტრიალება", "Turn right")}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4l6 6-6 6"/></svg></button><button type="button" data-cam="home" aria-label="${t("საწყისი ხედი", "Reset view")}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3.500 9.500 10 4l6.500 5.500M5.500 8.500V16h9V8.500"/></svg></button></div><p class="viewer__h">${t("მოატრიალეთ შენობა და დააჭირეთ ფანჯარას", "Turn the building and tap a window")}</p></div>
    <div data-pane="list" class="wrap listing" hidden><ul class="rows rows--dark" data-list></ul></div>
    <div class="wrap stage__c"><aside class="card" data-card aria-live="polite"></aside></div>
  </div>
  <div class="wrap night__foot">
    <ul class="legend" data-legend>${[["available", "თავისუფალი", "Available"], ["reserved", "დაჯავშნილი", "Reserved"], ["sold", "გაყიდული", "Sold"]].map(([s, a, b]) => `<li><button type="button" class="is-${s}" data-glow="${s}" aria-pressed="false">${t(a, b)}</button></li>`).join("")}</ul>
    <p class="demo">${t("საკონცეფციო პროექტია, ფასები და სტატუსები სადემონსტრაციოა.", "Concept project. Prices and availability are for demonstration.")}</p>
  </div>
</section>

<section class="types" id="gegmebi"><div class="wrap">
  <h2>${t("რომელი ბინა მოგერგებათ?", "Which home suits you?")}</h2>
  <div class="types__g">
    ${type(1, t("ერთი საძინებელი", "One bedroom"), t("კარგი არჩევანია პირველი საკუთარი ბინისთვის. აივანზე მისაღებიც გადის და საძინებელიც, ამიტომ ორივე ოთახი ნათელია.", "A great first home of your own. The living room and the bedroom both open onto the balcony, so both are full of light."))}
    ${type(2, t("ორი საძინებელი", "Two bedrooms"), t("მეორე ოთახი ბავშვს დაუთმეთ ან კაბინეტად აქციეთ. მისაღებში დიდი მაგიდაც ეტევა, ასე რომ სტუმრებს სახლში დახვდებით.", "Give the second room to a child or turn it into a study. The living room has space for a big table, so dinner with friends can be at your place."))}
    ${type(3, t("სამი საძინებელი", "Three bedrooms"), t("მშობლების საძინებელს საკუთარი აბაზანა და გარდერობი აქვს, ორ ბავშვს კი ცალკე ოთახები. ტერასაზე მთელი ოჯახი ივახშმებს.", "The main bedroom has its own bathroom and dressing room, and two children each get a room. The whole family fits around a table on the terrace."))}
  </div>
</div></section>

<section class="pay" id="gadaxda"><div class="wrap">
  <div class="pay__t">
    <h2>${t("იყიდეთ ბანკისა და პროცენტის გარეშე", "Buy with no bank and no interest")}</h2>
    <div class="pay__ex"><p>${t("მაგალითად, <a", "For example, <a")} data-ex-unit href="index.html#binebi"></a></p><p>${t("სხვა თანხა გირჩევნიათ? გახსენით ნებისმიერი თავისუფალი ბინა და შენატანიც და ვადაც თქვენს ბიუჯეტს მოარგეთ.", "Prefer a different amount? Open any available apartment and set the first payment and the term to suit your budget.")}</p></div>
  </div>
  <ol class="steps">
    <li><div class="steps__pic">${payPic(1)}<dl>${t("<dt>ბინის ფასი</dt>", "<dt>Apartment price</dt>")}<dd data-ex-price></dd></dl></div><div class="steps__b">${t("<h3>აირჩიეთ ბინა</h3><p>7 დღით უფასოდ შეგინახავთ. ამ დროში მშვიდად მოიფიქრებთ და ოჯახსაც მოეთათბირებით.</p>", "<h3>Choose an apartment</h3><p>We hold it for 7 days free of charge, so you have time to think it over and talk to your family.</p>")}</div></li>
    <li><div class="steps__pic">${payPic(2)}<dl>${t("<dt>ახლა იხდით 20%</dt>", "<dt>You pay 20% now</dt>")}<dd data-ex-down></dd></dl></div><div class="steps__b">${t("<h3>გადაიხადეთ 20%</h3><p>შეგიძლიათ მეტიც. რაც მეტია პირველი შენატანი, მით ნაკლებს გადაიხდით ყოველთვიურად.</p>", "<h3>Pay 20%</h3><p>You can pay more if you like. The bigger the first payment, the smaller each monthly one.</p>")}</div></li>
    <li><div class="steps__pic">${payPic(3)}<dl>${t("<dt>შემდეგ 30 თვე</dt>", "<dt>Then for 30 months</dt>")}<dd data-ex-month></dd></dl></div><div class="steps__b">${t("<h3>დანარჩენი 30 თვეზე გაანაწილეთ</h3><p>თანხა ყოველთვე ერთნაირია და აღარ გაიზრდება. თუ უფრო გრძელი ვადა გირჩევნიათ, იპოთეკითაც შეგიძლიათ იყიდოთ.</p>", "<h3>Spread the rest over 30 months</h3><p>The amount is the same every month and will not go up. If you prefer a longer term, you can also buy with a mortgage.</p>")}</div></li>
  </ol>
</div></section>

<section class="incl"><div class="wrap">
  <div class="incl__pic">${pic("living", 1600, 900, t("მისაღები ოთახი იატაკიდან ჭერამდე ფანჯრებით და ხედით მთაწმინდაზე", "Living room with floor to ceiling windows and a view of Mtatsminda"), "100vw")}</div>
  <div class="incl__b">
    <div class="board board--big" data-board>${board("(min-width:900px) 118vw, 10px")}</div>
    <div>
    <h2>${t("რემონტი უკვე ფასშია", "Finished and ready to live in")}</h2>
    <ul class="mats">
      ${mat("glass", t("ფანჯრები ჭერამდე", "Floor to ceiling windows"), t("დღისით შუქის ანთება აღარ დაგჭირდებათ.", "You will not need to switch on a light during the day."))}
      ${mat("oak", t("მუხის იატაკი და კარი", "Oak floors and doors"), t("მთელ ბინაში ერთი ხე და ერთი ფერი. ხელოსნის ძებნა აღარ მოგიწევთ.", "One wood and one tone in every room. No need to look for a builder."))}
      ${mat("marble", t("ბუნებრივი მარმარილო", "Natural marble"), t("ყოველი ფილის ნახატი განსხვავებულია, ამიტომ თქვენი სამზარეულო სხვისას არ ემგვანება.", "Every slab has its own pattern, so your kitchen will look like nobody else's."))}
      ${mat("travertine", t("ქვის ფასადი", "Stone façade"), t("ტრავერტინი წლებთან ერთად ლამაზდება და გადაღებვა არ სჭირდება.", "Travertine grows more beautiful with age and never needs repainting."))}
    </ul>
    </div>
  </div>
</div></section>

<section class="life" id="sivrceebi"><div class="wrap">
  <h2>${t("რაც ბინასთან ერთად მოგყვებათ", "What comes with your apartment")}</h2>
  <div class="life__g">
    <figure class="life__a">${pic("garden", 2400, 1100, t("განათებული ბაღი ბილიკებითა და დასაჯდომებით", "Garden at dusk with lit paths and seating"), "(min-width:1280px) 1240px, (min-width:900px) 98vw, 120vw", [1100, 1671, 2400])}<figcaption>${t("<h3>ეზო მანქანების გარეშე</h3><p>პარკინგი მიწის ქვეშაა. ბავშვები ეზოში თამაშობენ, თქვენ კი მშვიდად ხართ.</p>", "<h3>A garden without cars</h3><p>Parking is underground. The children play outside and you can relax.</p>")}</figcaption></figure>
    <figure>${pic("terrace", 1400, 800, t("სახურავის ტერასა დივნებით და ქალაქის ხედით", "Rooftop terrace with sofas and a city view"), "(min-width:900px) 62vw, 120vw")}<figcaption>${t("<h3>ტერასა სახურავზე</h3><p>დაპატიჟეთ მეგობრები და სუფრა ქალაქის თავზე გაშალეთ.</p>", "<h3>A rooftop terrace</h3><p>Invite your friends and set the table above the city.</p>")}</figcaption></figure>
    <figure>${pic("lounge", 1200, 700, t("ლაუნჯი ბიბლიოთეკით და ბუხრით", "Lounge with a library and a fireplace"), "(min-width:900px) 46vw, 120vw")}<figcaption>${t("<h3>ლაუნჯი და ბიბლიოთეკა</h3><p>იმუშავეთ ბუხართან, როცა შინ ხმაურია.</p>", "<h3>A lounge and library</h3><p>Work by the fireplace when home gets noisy.</p>")}</figcaption></figure>
  </div>
</div></section>

${form(t("ნახეთ საკუთარი თვალით", "Come and see it for yourself"), t("დაგვიტოვეთ ნომერი. დაგირეკავთ, დროს შევათანხმებთ და მხოლოდ იმ ბინებს გაჩვენებთ, რომლებიც თქვენს ბიუჯეტში ჯდება.", "Leave your number. We will call you, agree on a time and show you only the apartments that fit your budget."), t("დაჯავშნეთ ვიზიტი", "Book a visit"))}
<div class="bar" data-bar><a class="btn btn--line-l" href="#binebi"${t(">ბინები</a>", ">Apartments</a>")}<a class="btn btn--lit" ${t("href=\"#viziti\">დაჯავშნეთ ვიზიტი</a>", "href=\"#viziti\">Book a visit</a>")}</div>
${scripts}`);

out("bina.html", head(t("ბინა თბილისში | SAVANE", "Apartment in Tbilisi | SAVANE"), t("ნახეთ ბინის გეგმა და ფასი, მერე კი თვიური გადასახადი თქვენს ბიუჯეტს მოარგეთ.", "See the floor plan and the price, then set a monthly payment that suits your budget."), "bina.html") + `
</head>
<body>
${header(true)}
<main id="main">
<div class="wrap missing" data-missing hidden><h1>${t("ეს ბინა ვერ ვიპოვეთ", "We could not find this apartment")}</h1><p class="lead">${t("შეამოწმეთ ბმული ან აირჩიეთ სხვა ბინა ფასადზე.", "Check the link or choose another apartment on the façade.")}</p><a class="btn btn--night" href="index.html#binebi"${t(">ნახეთ ყველა ბინა</a>", ">See all apartments</a>")}</div>
<div data-unit-page>
<section class="wrap unit" data-bar-after>
  <div class="unit__plan" data-u-plan></div>
  <div class="unit__b">
    <a class="back" href="index.html#binebi"${t(">ყველა ბინა</a>", ">All apartments</a>")}
    <p class="card__s" data-u-status></p>
    <h1 data-u-name></h1>
    <p class="lead" data-u-lead></p>
    <p class="unit__p"><span data-u-price></span><small><span data-u-m2>${t("</span> / მ²</small>", "</span> / m²</small>")}</p>
    <div class="unit__go"><a class="btn btn--lit" href="#viziti" ${t("data-u-cta>დაჯავშნეთ უფასოდ</a>", "data-u-cta>Reserve for free</a>")}<button type="button" class="btn btn--line" data-share>${t("გაუგზავნეთ ოჯახს", "Share with family")}</button></div>
    <dl class="facts"><div>${t("<dt>ფართი</dt><dd data-u-area>", "<dt>Area</dt><dd data-u-area>")}</dd></div><div>${t("<dt>სართული</dt>", "<dt>Floor</dt>")}<dd data-u-floor></dd></div><div>${t("<dt>საძინებელი</dt>", "<dt>Bedrooms</dt>")}<dd data-u-beds></dd></div><div>${t("<dt>აბაზანა</dt>", "<dt>Bathrooms</dt>")}<dd data-u-baths></dd></div></dl>
    <p class="fine">${t("გეგმა ამ ტიპის ბინის ნიმუშია. ფასები და სტატუსები სადემონსტრაციოა.", "The plan is a sample of this apartment type. Prices and availability are for demonstration.")}</p>
  </div>
</section>

<section class="calc" data-calc-section><div class="wrap">
  <h2>${t("რამდენს გადაიხდით თვეში?", "How much will you pay a month?")}</h2>
  <form class="calc__in" data-calc>
    <div class="calc__c">
      <div class="seg" role="group" aria-label="${t("გადახდის გზა", "Payment method")}"><button type="button" data-way="plan" aria-pressed="true"${t(">განვადება</button>", ">Instalments</button>")}<button type="button" data-way="bank" aria-pressed="false"${t(">იპოთეკა</button>", ">Mortgage</button>")}</div>
      <label class="range">${t("<span>პირველი შენატანი <b", "<span>First payment <b")} data-down></b></span><input type="range" name="down" min="20" max="70" step="5"></label>
      <label class="range"><span><i data-term-label></i> <b data-term></b></span><input type="range" name="term"></label>
    </div>
    <div class="calc__r">${t("<p>თვეში</p>", "<p>Per month</p>")}<p class="calc__m" data-month></p><p data-total></p><a class="btn btn--night" ${t("href=\"#viziti\">დაჯავშნეთ უფასოდ</a></div>\n  </form>", "href=\"#viziti\">Reserve for free</a></div>\n  </form>")}
</div></section>

<section class="place"><div class="wrap place__in">
  <div><h2>${t("თქვენი ფანჯარა შენობაში", "Your window in the building")}</h2><div class="tower tower--mini" data-u-tower aria-hidden="true"></div></div>
  <figure><img data-u-inside sizes="(min-width:900px) 60vw, 100vw" alt="${t("ამ ტიპის ბინის ინტერიერი", "Interior of this apartment type")}" loading="lazy"><figcaption>${t("ინტერიერის საილუსტრაციო ვიზუალი", "Illustrative image of the interior")}</figcaption></figure>
</div></section>

<section class="near"><div class="wrap"><h2>${t("ნახეთ მსგავსი ბინებიც", "See similar apartments")}</h2><ul class="homes" data-u-near></ul></div></section>

${form(t("დაჯავშნეთ ბინა", "Reserve this apartment"), t("დაგვიტოვეთ ნომერი და ბინას 7 დღით შეგინახავთ. ამ დროში მას სხვა ვერავინ იყიდის.", "Leave your number and we will hold the apartment for 7 days. Nobody else can buy it in that time."), t("დაჯავშნეთ უფასოდ", "Reserve for free"), true)}
</div>
<div class="bar" data-bar><span class="bar__p" data-u-price></span><a class="btn btn--lit" href="#viziti" ${t("data-u-cta>დაჯავშნეთ უფასოდ</a>", "data-u-cta>Reserve for free</a>")}</div>
${scripts}`.replace("</section>\n</main>", "</section>\n</div>\n</main>").replace("</div></footer>\n</div>", "</div></footer>"));
});
