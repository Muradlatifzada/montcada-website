/* Layihələr: decking səhifəsində slayder (3 şəkil + oxlar),
   layihələr səhifəsində isə bütün şəkil və videolar. */
(function () {
  var ITEMS = window.MONTCADA_DECKING_PROJECTS || [];
  var PAGE = "decking-layiheler.html";

  function lang() {
    var l = document.documentElement.lang;
    return l === "ru" || l === "en" ? l : "az";
  }
  function txt(v) {
    if (v && typeof v === "object") return v[lang()] || v.az || "";
    return v == null ? "" : String(v);
  }
  function t(key, fallback) {
    var all = window.MONTCADA_TRANSLATIONS || {};
    var data = all[lang()] || all.az || {};
    var v = key.split(".").reduce(function (o, p) { return o == null ? undefined : o[p]; }, data);
    return v == null ? fallback : String(v);
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function thumb(item) { return item.type === "video" ? (item.poster || "") : item.src; }

  // Layihədə istifadə olunan məhsulların linkləri (məhsula, bitibsə bölməsinə).
  function productLinks(item) {
    var list = item.products || [];
    if (!list.length) return "";
    return '<div class="proj-products"><span class="proj-products-label">' + esc(t("products.usedInProject", "İstifadə olunan material")) + ":</span>" +
      list.map(function (p) {
        var name = txt(p.name);
        return '<a class="proj-product' + (p.out ? " out" : "") + '" href="' + esc(p.url) + '">' +
          "<b>" + esc(name) + "</b>" + (p.code ? " · " + esc(p.code) : "") +
          (p.out ? ' <em>' + esc(t("products.stockOut", "Bitib")) + " · " + esc(t("products.seeSeries", "Seriyanın bütün məhsulları")) + " →</em>" : " →") +
          "</a>";
      }).join("") + "</div>";
  }

  // ---- Decking səhifəsi: slayder ----
  function initCarousel(box) {
    var track = box.querySelector(".pc-track");
    var prev = box.querySelector(".pc-arrow.prev");
    var next = box.querySelector(".pc-arrow.next");
    var list = ITEMS.filter(function (i) { return thumb(i); });

    function draw() {
      track.innerHTML = list.map(function (item) {
        return '<div class="pc-cell"><a class="pc-item" href="' + PAGE + '"><img loading="lazy" src="' + esc(thumb(item)) +
          '" alt="' + esc(txt(item.title)) + '">' + (item.type === "video" ? '<span class="pc-play">▶</span>' : "") + "</a>" +
          productLinks(item) + "</div>";
      }).join("");
    }
    draw();
    document.addEventListener("siteLanguageChanged", draw);

    function step() {
      var first = track.querySelector(".pc-cell");
      if (!first) return track.clientWidth;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      return first.getBoundingClientRect().width + gap;
    }
    function update() {
      var max = track.scrollWidth - track.clientWidth - 2;
      prev.hidden = track.scrollLeft <= 2;
      next.hidden = track.scrollLeft >= max;
    }
    prev.addEventListener("click", function () { track.scrollBy({ left: -step(), behavior: "smooth" }); });
    next.addEventListener("click", function () { track.scrollBy({ left: step(), behavior: "smooth" }); });
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    function labels() {
      prev.setAttribute("aria-label", t("decking.prevProject", "Əvvəlki layihə"));
      next.setAttribute("aria-label", t("decking.nextProject", "Növbəti layihə"));
    }
    labels();
    document.addEventListener("siteLanguageChanged", labels);
    update();
    window.addEventListener("load", update);
  }

  // ---- Layihələr səhifəsi: bütün şəkil və videolar ----
  function initGallery(box) {
    var empty = document.querySelector(".projects-empty");
    function render() {
      if (!ITEMS.length) { box.innerHTML = ""; if (empty) empty.hidden = false; return; }
      if (empty) empty.hidden = true;
      box.innerHTML = ITEMS.map(function (item, idx) {
        var title = txt(item.title);
        var media = item.type === "video"
          ? '<video controls preload="metadata"' + (item.poster ? ' poster="' + esc(item.poster) + '"' : "") + ' src="' + esc(item.src) + '"></video>'
          : '<img loading="lazy" src="' + esc(item.src) + '" alt="' + esc(title) + '">';
        return '<figure class="pg-item" id="layihe-' + (idx + 1) + '">' + media + (title ? "<figcaption>" + esc(title) + "</figcaption>" : "") + productLinks(item) + "</figure>";
      }).join("");
    }
    render();
    document.addEventListener("siteLanguageChanged", render);
    // Məhsul pəncərəsindən gələndə (#layihe-3): həmin layihəyə keç və qısa müddət vurğula.
    function focusHash() {
      var m = /^#layihe-(\d+)$/.exec(location.hash);
      var el = m && document.getElementById("layihe-" + m[1]);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("pg-hit");
      setTimeout(function () { el.classList.remove("pg-hit"); }, 2600);
    }
    setTimeout(focusHash, 150);
    window.addEventListener("hashchange", focusHash);
  }

  function init() {
    var carousel = document.querySelector(".project-carousel");
    var gallery = document.querySelector(".projects-gallery");
    if (carousel) initCarousel(carousel);
    if (gallery) initGallery(gallery);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
