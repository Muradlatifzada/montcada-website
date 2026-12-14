/* Decking rəng seçimi.
   - Heç bir rəng seçilməyibsə: səhifə adi qaydada görünür (ümumi şəkil və göstəricilər).
   - Rəngə basanda: ortadakı şəkildə o rəngdəki məhsullar açılır, sağdakı
     göstəricilər seçilən məhsula görə dəyişir. Şəkli sürüşdürəndə (oxlar və ya
     barmaqla) məhsul və göstəricilər də dəyişir.
   - Seçilmiş rəngə yenidən basanda ilkin görünüşə qayıdır.
   Məhsullar decking-products.js faylındadır. Başqa səhifədə (məs. divar panelləri)
   .colors elementinə data-products="MONTCADA_WALL_PRODUCTS" yazılır. */
(function () {
  var PRODUCTS = [];
  var buttons, image, specs, defaultSpecs, slider, sliderImg, caption, counter, dots;
  var currentColor = null, list = [], index = 0;

  function lang() {
    var l = document.documentElement.lang;
    return l === "ru" || l === "en" ? l : "az";
  }

  function t(key, fallback) {
    var all = window.MONTCADA_TRANSLATIONS || {};
    var data = all[lang()] || all.az || {};
    var value = key.split(".").reduce(function (v, p) { return v == null ? undefined : v[p]; }, data);
    return value == null ? fallback : String(value);
  }

  function val(v) {
    if (v && typeof v === "object") return v[lang()] || v.az || "";
    return v == null ? "" : String(v);
  }

  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  function buildSlider() {
    slider = document.createElement("div");
    slider.className = "deck-slider";
    slider.hidden = true;
    slider.innerHTML =
      '<img class="detail-image deck-slide-img" alt="">' +
      '<span class="mc-new" hidden></span>' +
      '<button type="button" class="deck-arrow prev">‹</button>' +
      '<button type="button" class="deck-arrow next">›</button>' +
      '<div class="deck-caption"><strong></strong><span></span></div>' +
      '<div class="deck-dots"></div>' +
      '<p class="deck-empty" hidden></p>';
    image.parentNode.insertBefore(slider, image.nextSibling);
    sliderImg = slider.querySelector(".deck-slide-img");
    caption = slider.querySelector(".deck-caption strong");
    counter = slider.querySelector(".deck-caption span");
    dots = slider.querySelector(".deck-dots");

    slider.querySelector(".prev").addEventListener("click", function () { go(index - 1); });
    slider.querySelector(".next").addEventListener("click", function () { go(index + 1); });

    var startX = null;
    slider.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener("touchend", function (e) {
      if (startX === null) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
      startX = null;
    });
  }

  function renderSpecs(product) {
    var title = '<h3>' + esc(t("decking.specsTitle", "Texniki göstəricilər")) + '</h3>';
    var rows = Object.keys(product.params || {}).map(function (key) {
      return '<div class="spec-row"><span>' + esc(t("decking." + key, key)) + '</span><span>' +
        esc(val(product.params[key])) + '</span></div>';
    }).join("");
    specs.innerHTML = title + rows;
  }

  function render() {
    var empty = slider.querySelector(".deck-empty");
    var showNav = list.length > 1;
    slider.querySelector(".prev").hidden = !showNav;
    slider.querySelector(".next").hidden = !showNav;
    slider.querySelector(".prev").setAttribute("aria-label", t("decking.prevProduct", "Əvvəlki məhsul"));
    slider.querySelector(".next").setAttribute("aria-label", t("decking.nextProduct", "Növbəti məhsul"));

    if (!list.length) {
      sliderImg.hidden = true;
      slider.querySelector(".deck-caption").hidden = true;
      dots.innerHTML = "";
      empty.hidden = false;
      empty.textContent = t("decking.noProducts", "Bu rəngdə məhsul tezliklə əlavə olunacaq");
      specs.innerHTML = defaultSpecs;
      return;
    }

    var p = list[index];
    empty.hidden = true;
    sliderImg.hidden = false;
    slider.querySelector(".deck-caption").hidden = false;
    sliderImg.classList.remove("show");
    sliderImg.src = p.image;
    sliderImg.alt = val(p.name);
    requestAnimationFrame(function () { sliderImg.classList.add("show"); });
    caption.textContent = val(p.name) + (p.code ? " · " + t("products.code", "Məhsul kodu") + ": " + p.code : "");
    var nb = slider.querySelector(".mc-new");
    nb.hidden = !p.isNew;
    nb.textContent = t("products.new", "Yeni");
    counter.textContent = showNav ? (index + 1) + " / " + list.length : "";
    dots.innerHTML = showNav ? list.map(function (_, i) {
      return '<button type="button" class="' + (i === index ? "on" : "") + '" data-i="' + i + '" aria-label="' + (i + 1) + '"></button>';
    }).join("") : "";
    dots.querySelectorAll("button").forEach(function (b) {
      b.addEventListener("click", function () { go(Number(b.dataset.i)); });
    });
    renderSpecs(p);
  }

  function go(i) {
    if (!list.length) return;
    index = (i + list.length) % list.length;
    render();
  }

  function selectColor(color) {
    currentColor = color;
    buttons.forEach(function (b) {
      var on = b.dataset.color === color;
      b.classList.toggle("selected", on);
      b.setAttribute("aria-pressed", String(on));
    });

    if (!color) {               // ilkin görünüş
      slider.hidden = true;
      image.hidden = false;
      specs.innerHTML = defaultSpecs;
      if (window.applySiteLanguage) window.applySiteLanguage(lang());
      return;
    }

    list = PRODUCTS.filter(function (p) { return p.color === color; });
    index = 0;
    image.hidden = true;
    slider.hidden = false;
    render();
  }

  function init() {
    var box = document.querySelector(".colors");
    PRODUCTS = window[(box && box.dataset.products) || "MONTCADA_DECKING_PRODUCTS"] || [];
    buttons = Array.prototype.slice.call(document.querySelectorAll(".color-option[data-color]"));
    image = document.querySelector(".details .detail-image");
    specs = document.querySelector(".details .specs");
    if (!buttons.length || !image || !specs) return;

    defaultSpecs = specs.innerHTML;
    buildSlider();
    buttons.forEach(function (b) {
      b.classList.remove("selected");
      b.addEventListener("click", function () {
        selectColor(currentColor === b.dataset.color ? null : b.dataset.color);
      });
    });

    // Dil dəyişəndə məhsul göstəricilərini yeni dildə yenidən yaz
    document.addEventListener("siteLanguageChanged", function () {
      if (currentColor) render();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
