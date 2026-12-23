/* Header birbaşa JS-in içindədir: yükləmə gözləmədən dərhal görünür. */
const MONTCADA_HEADER_HTML = `
<header>
  <a class="brand" href="index.html#home" aria-label="MONTCADA ana səhifə">
    <img src="montcada-logo.webp" alt="MONTCADA">
  </a>

  <button class="menu-toggle" id="menuToggle"
    type="button" aria-label="Menyunu aç" aria-expanded="false">☰</button>

 <nav id="mainNav">
  <a href="index.html#home" data-i18n="nav.home">Ana səhifə</a>
  <a href="mebel.html" data-i18n="nav.furniture">Mebel</a>
  <a href="decking.html" data-i18n="nav.decking">Decking</a>
  <a href="spc.html" data-i18n="nav.spc">SPC</a>
  <a href="divar-panelleri.html" data-i18n="nav.panels">Divar panelləri</a>
  <a href="parket.html" data-i18n="nav.parquet">Parket</a>
  <a href="laminat.html" data-i18n="nav.laminate">Laminat</a>
  <a href="index.html#projects" data-i18n="nav.projects">Layihələr</a>
  <a href="index.html#about" data-i18n="nav.about">Haqqımızda</a>
  <a href="index.html#contact" data-i18n="nav.contact">Əlaqə</a>
</nav>
<div class="lang-switch" id="langSwitch">
  <button type="button" class="lang-current" aria-haspopup="true" aria-expanded="false" aria-label="Dil / Language">
    <svg class="globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9M12 3C9.5 5.6 8.2 8.6 8.2 12s1.3 6.4 3.8 9"/></svg>
    <span class="lang-code">AZ</span>
    <svg class="chev" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>
  </button>
  <div class="lang-menu" role="menu">
    <a href="#" data-lang="az" role="menuitem">AZ</a>
    <a href="#" data-lang="ru" role="menuitem">RU</a>
    <a href="#" data-lang="en" role="menuitem">EN</a>
  </div>
</div>
</header>
`;

(function () {
const container = document.getElementById("siteHeader");
if (container) {
container.innerHTML = MONTCADA_HEADER_HTML;

// Mərkəzi əlaqə məlumatlarını header-ə tətbiq et
if (window.applyMontcadaContacts) {
  window.applyMontcadaContacts(container);
}

const currentPage = location.pathname.split("/").pop() || "index.html";
const nav = container.querySelector("#mainNav");
const links = nav.querySelectorAll("a");

// Alt səhifələr və məhsul səhifəsi menyuda öz bölməsini qızılı göstərsin.
const SECTION_OF = {
  "qonaq-otagi.html": "mebel.html", "yataq-otagi.html": "mebel.html", "yemek-otagi.html": "mebel.html",
  "ofis-mebeli.html": "mebel.html", "dekorativ-mebel.html": "mebel.html", "bag-mebeli.html": "mebel.html",
  "decking-classic.html": "decking.html", "decking-natural.html": "decking.html", "decking-elite.html": "decking.html",
  "decking-layiheler.html": "decking.html",
  "dekorativ-paneller.html": "divar-panelleri.html", "taxta-paneller.html": "divar-panelleri.html", "reyka-paneller.html": "divar-panelleri.html",
  "parket-plank.html": "parket.html", "parket-herringbone.html": "parket.html", "parket-french-herringbone.html": "parket.html", "parket-curved-leaf.html": "parket.html",
  "laminat-plank.html": "laminat.html", "laminat-herringbone.html": "laminat.html", "laminat-fishbone.html": "laminat.html", "laminat-modular.html": "laminat.html"
};
function productSectionPage() {
  const slug = new URLSearchParams(location.search).get("p");
  const p = (window.MONTCADA_PRODUCTS || []).filter(x => x.slug === slug)[0];
  if (!p || !p.category) return "";
  const sec = String(p.category).split("/")[0];
  return { mebel: "mebel.html", decking: "decking.html", spc: "spc.html", "divar-panelleri": "divar-panelleri.html", parket: "parket.html", laminat: "laminat.html" }[sec] || "";
}
function markActive() {
  const navPage = currentPage === "mehsul.html" ? productSectionPage() : (SECTION_OF[currentPage] || currentPage);
  links.forEach(link => {
    const url = new URL(link.getAttribute("href"), location.href);
    const targetPage = url.pathname.split("/").pop() || "index.html";
    const on = targetPage === navPage && (!url.hash || (navPage === "index.html" && url.hash === "#home"));
    link.classList.toggle("active", on);
    if (on) link.setAttribute("aria-current", "page"); else link.removeAttribute("aria-current");
  });
}
if (currentPage === "mehsul.html") window.addEventListener("DOMContentLoaded", markActive);

links.forEach(link => {
  const url = new URL(link.getAttribute("href"), location.href);
  const targetPage = url.pathname.split("/").pop() || "index.html";

  if (
    targetPage === currentPage &&
    (!url.hash || (currentPage === "index.html" && url.hash === "#home"))
  ) {
    link.classList.add("active");
    link.setAttribute("aria-current", "page");
  } else {
    link.classList.remove("active");
    link.removeAttribute("aria-current");
  }
});
markActive();

// Seriyalar / kateqoriyalar: menyu bəndinin altında açılan siyahı (bütün səhifələrdə).
const SUBMENU = {
  "mebel.html": [["qonaq-otagi.html","furnitureCategoryNav.living","Qonaq otağı"],["yataq-otagi.html","furnitureCategoryNav.bedroom","Yataq otağı"],["yemek-otagi.html","furnitureCategoryNav.dining","Yemək otağı"],["ofis-mebeli.html","furnitureCategoryNav.office","Ofis mebeli"],["dekorativ-mebel.html","furnitureCategoryNav.decor","Dekorativ mebel"],["bag-mebeli.html","furnitureCategoryNav.garden","Bağ mebeli"]],
  "decking.html": [["decking-classic.html","deckingSeriesNav.classic","Classic"],["decking-natural.html","deckingSeriesNav.natural","Natural"],["decking-elite.html","deckingSeriesNav.elite","Elite"]],
  "divar-panelleri.html": [["dekorativ-paneller.html","wallPanels.decorativeTitle","Dekorativ panellər"],["taxta-paneller.html","wallPanels.woodTitle","Taxta görünüşlü panellər"],["reyka-paneller.html","wallPanels.slatTitle","Reyka panellər"]],
  "parket.html": [["parket-plank.html","parket.plankTitle","Plank Flooring"],["parket-herringbone.html","parket.herringboneTitle","Herringbone"],["parket-french-herringbone.html","parket.frenchTitle","French Herringbone"],["parket-curved-leaf.html","parket.curvedTitle","Curved Leaf Parquet"]],
  "laminat.html": [["laminat-plank.html","laminat.plankTitle","Plank Flooring"],["laminat-herringbone.html","laminat.herringboneTitle","Herringbone"],["laminat-fishbone.html","laminat.fishboneTitle","Fishbone"],["laminat-modular.html","laminat.modularTitle","Modular"]]
};
// Bölmənin səhifələri arasında keçid: menyunun altında zolaq (yalnız həmin bölmənin səhifələrində).
function renderSubbar() {
  const old = document.querySelector(".subbar");
  if (old) old.remove();
  const sec = currentPage === "mehsul.html" ? productSectionPage() : (SECTION_OF[currentPage] || currentPage);
  const items = SUBMENU[sec];
  if (!items) return;
  // Əsas bölmə səhifəsində (məs. mebel.html) göstərmə — yalnız kateqoriya səhifəsinə girəndən sonra.
  if (currentPage === sec) return;
  let activeSub = currentPage;
  if (currentPage === "mehsul.html") {
    const slug = new URLSearchParams(location.search).get("p");
    const pr = (window.MONTCADA_PRODUCTS || []).filter(x => x.slug === slug)[0];
    ((window.MONTCADA_CONFIG && window.MONTCADA_CONFIG.sections) || []).forEach(sc => (sc.categories || []).forEach(c => { if (pr && c.id === pr.category) activeSub = c.page; }));
  }
  if (currentPage === "mehsul.html" && !items.some(it => it[0] === activeSub)) return;
  const bar = document.createElement("div");
  bar.setAttribute("role", "navigation");
  bar.className = "subbar";
  bar.setAttribute("aria-label", "Bölmənin səhifələri");
  bar.innerHTML = '<div class="subbar-in">' + items.map(it => '<a href="' + it[0] + '" data-i18n="' + it[1] + '"' +
    (it[0] === activeSub ? ' class="active" aria-current="page"' : "") + ">" +
    it[2] + "</a>").join("") + "</div>";
  const hdr = container.querySelector("header");
  hdr.parentNode.insertBefore(bar, hdr.nextSibling);
  if (typeof applySiteLanguage === "function" && typeof getSiteLanguage === "function") { try { applySiteLanguage(getSiteLanguage()); } catch (e) {} }
}
renderSubbar();
if (currentPage === "mehsul.html") window.addEventListener("DOMContentLoaded", renderSubbar);

// Dil seçimi: qlobus + cari dil; basanda siyahı açılır.
const ls = container.querySelector("#langSwitch");
if (ls) {
  const btn = ls.querySelector(".lang-current");
  const code = ls.querySelector(".lang-code");
  const setCode = l => { if (l) code.textContent = String(l).toUpperCase(); };
  setCode(window.MC_LANG || document.documentElement.lang || "az");
  document.addEventListener("siteLanguageChanged", e => setCode(e.detail && e.detail.lang));
  const close = () => { ls.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
  btn.addEventListener("click", e => {
    e.stopPropagation();
    const o = ls.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(o));
  });
  document.addEventListener("click", e => { if (!ls.contains(e.target)) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  ls.querySelectorAll("[data-lang]").forEach(a => a.addEventListener("click", close));
}

const menuToggle = container.querySelector("#menuToggle");

menuToggle.addEventListener("click", () => {
  const opened = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(opened));
  menuToggle.textContent = opened ? "×" : "☰";
});

nav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  });
});
}
})();

/* Fon naxışı: səhifə ilə birlikdə sürüşür, bölmələrin sərhədində naxış kəsilmir */
(function () {
  var SEL = "section:not(.hero):not(.hp-about):not(.quote),main>div:not(.hero)";
  function align() {
    if (!document.documentElement.classList.contains("theme-light")) return;
    var sy = window.scrollY || 0, sx = window.scrollX || 0;
    document.querySelectorAll(SEL).forEach(function (el) {
      var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;
      el.style.backgroundPosition = (-(r.left + sx + bl)) + "px " + (-(r.top + sy + bt)) + "px";
    });
  }
  var t;
  function later() { clearTimeout(t); t = setTimeout(align, 120); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", align); else align();
  window.addEventListener("load", align);
  window.addEventListener("resize", later);
  if (window.ResizeObserver) new ResizeObserver(later).observe(document.body);
})();

/* Aşağı sürüşdürəndə menyu (və kateqoriya zolağı) yuxarıda qalır, kənarlardan yığılıb yumru olur */
(function () {
  const box = document.getElementById("siteHeader");
  if (!box) return;
  let on = false, ticking = false;
  function check() {
    ticking = false;
    const y = window.scrollY || 0;
    if (!on && y > 90) { on = true; box.classList.add("scrolled"); }
    else if (on && y < 20) { on = false; box.classList.remove("scrolled"); }
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
  check();
})();

/* Menyu ekran enindən və dildən asılı olmayaraq bir sətrə sığsın:
   sığmırsa, yazı ölçüsü və aralıq addım-addım kiçildilir. */
(function () {
  const hdr = document.querySelector("#siteHeader header");
  const nav = document.getElementById("mainNav");
  const ls = document.getElementById("langSwitch");
  if (!hdr || !nav) return;
  function overflows() {
    const cs = getComputedStyle(hdr);
    const limit = hdr.getBoundingClientRect().right - (parseFloat(cs.paddingRight) || 0) + 1;
    const last = ls || nav.lastElementChild;
    return last.getBoundingClientRect().right > limit || nav.scrollWidth > nav.clientWidth + 1;
  }
  let busy = false;
  function fit() {
    if (busy) return;
    busy = true;
    hdr.classList.remove("fitted");
    hdr.style.removeProperty("--nav-fs");
    hdr.style.removeProperty("--nav-gap");
    if (window.innerWidth > 850 && overflows()) {
      const first = nav.querySelector("a");
      let fs = parseFloat(getComputedStyle(first).fontSize) || 16;
      hdr.classList.add("fitted");
      while (fs > 11) {
        fs -= 0.5;
        hdr.style.setProperty("--nav-fs", fs + "px");
        hdr.style.setProperty("--nav-gap", Math.max(6, Math.round(fs * 0.9)) + "px");
        if (!overflows()) break;
      }
    }
    busy = false;
  }
  let t;
  function later(ms) { clearTimeout(t); t = setTimeout(fit, ms || 60); }
  fit();
  window.addEventListener("load", function () { later(0); });
  window.addEventListener("resize", function () { later(80); });
  document.addEventListener("siteLanguageChanged", function () { later(0); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { later(0); });
  // Kapsul açılıb-yığılanda (sürüşdürmə) yenidən ölç
  const box = document.getElementById("siteHeader");
  if (box && window.MutationObserver) new MutationObserver(function () { later(450); }).observe(box, { attributes: true, attributeFilter: ["class"] });
})();
