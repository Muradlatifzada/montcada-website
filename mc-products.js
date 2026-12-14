/* Məhsullar: kateqoriya səhifələrində məhsul kartları və mehsul.html-də
   məhsulun öz səhifəsi (şəkillər, məlumat, qiymət, "Bizə yazın"). */
(function () {
  function products() { return window.MONTCADA_PRODUCTS || []; }
  function config() { return window.MONTCADA_CONFIG || { sections: [], colors: [] }; }
  function lang() {
    var l = document.documentElement.lang;
    return l === "ru" || l === "en" ? l : "az";
  }
  function t(key, fallback) {
    var all = window.MONTCADA_TRANSLATIONS || {};
    var data = all[lang()] || all.az || {};
    var v = key.split(".").reduce(function (o, p) { return o == null ? undefined : o[p]; }, data);
    return v == null ? fallback : String(v);
  }
  function txt(v) {
    if (v && typeof v === "object") return v[lang()] || v.az || "";
    return v == null ? "" : String(v);
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function money(n) {
    var num = Number(n);
    if (!n && n !== 0 || isNaN(num)) return "";
    return num.toLocaleString("ru-RU").replace(/,/g, ".") + " " + (config().currency || "₼");
  }
  function findCategory(id) {
    var found = null;
    config().sections.forEach(function (s) {
      s.categories.forEach(function (c) { if (c.id === id) found = { section: s, category: c }; });
    });
    return found;
  }
  function colorOf(id) {
    return (config().colors || []).filter(function (c) { return c.id === id; })[0];
  }
  function colorLabel(c) { return c.labelKey ? t(c.labelKey, c.id) : txt(c.label); }
  function productUrl(p) { return "mehsul.html?p=" + encodeURIComponent(p.slug); }
  function priceHtml(p, big) {
    if (!p.price) return big ? '<span class="mc-price-ask">' + esc(t("products.askPrice", "Qiymət üçün bizə yazın")) + "</span>" : "";
    if (p.salePrice && Number(p.salePrice) < Number(p.price)) {
      var pct = Math.round((1 - p.salePrice / p.price) * 100);
      return '<span class="mc-price-now">' + esc(money(p.salePrice)) + '</span><span class="mc-price-old">' +
        esc(money(p.price)) + "</span>" + (big ? '<span class="mc-badge">−' + pct + "% " + esc(t("products.discount", "endirim")) + "</span>" : "");
    }
    return '<span class="mc-price-now">' + esc(money(p.price)) + "</span>";
  }

  // "Yeni" nişanı (admin paneldə işarələnən məhsullar).
  function newBadge(p) {
    return (p.isNew ? '<span class="mc-new">' + esc(t("products.new", "Yeni")) + "</span>" : "") + stockBadge(p);
  }
  // Stok nişanı: az qalıb / bitib.
  function stockBadge(p) {
    if (p.stock === "low") return '<span class="mc-stock low">' + esc(t("products.stockLow", "Az qalıb")) + "</span>";
    if (p.stock === "out") return '<span class="mc-stock out">' + esc(t("products.stockOut", "Bitib")) + "</span>";
    return "";
  }
  // Bu məhsulun istifadə olunduğu layihələr: kiçik şəkillər, basanda layihələr səhifəsində həmin layihə açılır.
  function projectsBlock(p) {
    var list = p.projects || [];
    if (!list.length) return "";
    return '<div class="mc-used"><a class="mc-used-head" href="decking-layiheler.html#layihe-' + list[0].n + '">' +
        esc(t("products.seenInProjects", "Bu məhsulu layihələrimizdə görün")) + " (" + list.length + ") →</a>" +
      '<div class="mc-used-list">' + list.slice(0, 6).map(function (pr) {
        return '<a href="decking-layiheler.html#layihe-' + pr.n + '" title="' + esc(txt(pr.title)) + '">' +
          (pr.thumb ? '<img loading="lazy" src="' + esc(pr.thumb) + '" alt="' + esc(txt(pr.title)) + '">' : "<span></span>") + "</a>";
      }).join("") + "</div></div>";
  }

  function stockLine(p) {
    var st = p.stock === "low" ? "low" : p.stock === "out" ? "out" : "in";
    var txt = st === "low" ? t("products.stockLow", "Az qalıb") : st === "out" ? t("products.stockSoon", "Bitib — tezliklə gələcək") : t("products.stockIn", "Stokda var");
    return '<div class="mc-stock-line ' + st + '"><i></i>' + esc(txt) + "</div>";
  }

  // Kartda rəng və məhsul kodu (məhsulları bir-birindən ayırmaq üçün).
  function cardMeta(p) {
    var c = colorOf(p.color), parts = [];
    if (c) parts.push('<span class="mc-card-color"><i style="background:' + esc(c.hex) + '"></i>' + esc(colorLabel(c)) + "</span>");
    if (txt(p.material)) parts.push('<span class="mc-card-material">' + esc(t("products.material", "Material")) + ": " + esc(txt(p.material)) + "</span>");
    if (p.code) parts.push('<span class="mc-card-code">' + esc(t("products.code", "Məhsul kodu")) + ": " + esc(p.code) + "</span>");
    return parts.length ? '<span class="mc-card-meta">' + parts.join("") + "</span>" : "";
  }

  // ---------- Kateqoriya səhifəsi: məhsul kartları ----------
  function renderCategory(main) {
    // data-mc-prefix olan blok bütün alt kateqoriyaları göstərir (məs. bütün divar panelləri).
    var want = main.dataset.mcCategory, prefix = main.hasAttribute("data-mc-prefix");
    var list = products().filter(function (p) { return prefix ? String(p.category).indexOf(want) === 0 : p.category === want; });
    if (!list.length) {
      main.innerHTML = '<p class="mc-empty">' + esc(t("products.empty", "Məhsullar tezliklə əlavə olunacaq")) + "</p>";
      return;
    }
    main.innerHTML = '<div class="mc-grid">' + list.map(function (p) {
      var img = p.images && p.images[0];
      return '<a class="mc-card" href="' + productUrl(p) + '">' + newBadge(p) +
        (img ? '<img loading="lazy" src="' + esc(img.thumb || img.url) + '" alt="' + esc(txt(p.name)) + '">' : '<span class="mc-noimg"></span>') +
        '<span class="mc-card-body"><strong>' + esc(txt(p.name)) + "</strong>" + cardMeta(p) +
        '<span class="mc-card-price">' + priceHtml(p, false) + "</span></span></a>";
    }).join("") + "</div>";
  }

  // ---------- Məhsul səhifəsi ----------
  var slide = 0;
  function renderProduct(root) {
    var slug = new URLSearchParams(location.search).get("p");
    var p = products().filter(function (x) { return x.slug === slug; })[0];
    if (!p) {
      root.innerHTML = '<div class="mc-notfound"><h1>' + esc(t("products.notFound", "Məhsul tapılmadı")) +
        '</h1><a class="btn gold" href="index.html">' + esc(t("decking.breadcrumbHome", "Ana səhifə")) + "</a></div>";
      return;
    }
    var name = txt(p.name);
    document.title = "MONTCADA | " + name;
    var cat = findCategory(p.category);
    var imgs = p.images || [];
    if (slide >= imgs.length) slide = 0;

    var crumbs = cat ? '<a href="' + cat.section.page + '">' + esc(t(cat.section.labelKey, cat.section.id)) + "</a>" +
      (cat.category.page !== cat.section.page ? ' › <a href="' + cat.category.page + '">' + esc(t(cat.category.labelKey, "")) + "</a>" : "") + " › " : "";

    var rows = [];
    function row(labelKey, fallback, value) {
      if (value === "" || value == null) return;
      rows.push('<div class="mc-row"><span>' + esc(t(labelKey, fallback)) + "</span><span>" + value + "</span></div>");
    }
    row("products.material", "Material", esc(txt(p.material)));
    var unitKey = p.unit === "mm" ? "mm" : p.unit === "m" ? "m" : "cm";
    var unitLabel = t("products." + unitKey, { cm: "sm", mm: "mm", m: "m" }[unitKey]);
    row("products.height", "Hündürlük", p.height ? esc(p.height) + " " + esc(unitLabel) : "");
    row("products.width", "En", p.width ? esc(p.width) + " " + esc(unitLabel) : "");
    row("products.length", "Uzunluq", p.length ? esc(p.length) + " " + esc(unitLabel) : "");
    var c = colorOf(p.color);
    if (c) row("products.color", "Rəng", '<span class="mc-color"><i style="background:' + esc(c.hex) + '"></i>' + esc(colorLabel(c)) + "</span>");
    var notes = txt(p.notes);

    var current = imgs[slide];
    root.innerHTML =
      '<div class="mc-crumbs">' + crumbs + esc(name) + "</div>" +
      '<div class="mc-product">' +
        '<div class="mc-gallery">' +
          '<div class="mc-main">' + newBadge(p) +
            (current ? '<img src="' + esc(current.url) + '" alt="' + esc(name) + '">' : '<span class="mc-noimg"></span>') +
            (imgs.length > 1 ? '<button type="button" class="mc-arrow prev" aria-label="' + esc(t("decking.prevProduct", "Əvvəlki")) + '">‹</button>' +
              '<button type="button" class="mc-arrow next" aria-label="' + esc(t("decking.nextProduct", "Növbəti")) + '">›</button>' +
              '<span class="mc-count">' + (slide + 1) + " / " + imgs.length + "</span>" : "") +
          "</div>" +
          (imgs.length > 1 ? '<div class="mc-thumbs">' + imgs.map(function (im, i) {
            return '<button type="button" data-i="' + i + '" class="' + (i === slide ? "on" : "") + '" aria-label="' + (i + 1) + '"><img src="' + esc(im.thumb || im.url) + '" alt=""></button>';
          }).join("") + "</div>" : "") +
        "</div>" +
        '<div class="mc-info">' +
          (cat ? '<div class="mc-eyebrow">' + esc(t(cat.category.labelKey, "")) + "</div>" : "") +
          "<h1>" + esc(name) + "</h1>" +
          stockLine(p) +
          (p.code ? '<div class="mc-code-line">' + esc(t("products.code", "Məhsul kodu")) + ": <b>" + esc(p.code) + "</b></div>" : "") +
          projectsBlock(p) +
          (txt(p.desc) ? '<p class="mc-desc">' + esc(txt(p.desc)) + "</p>" : "") +
          (rows.length || notes ? '<div class="mc-specs"><h2>' + esc(t("products.info", "Məhsul məlumatı")) + "</h2>" + rows.join("") +
            (notes ? '<div class="mc-notes"><span>' + esc(t("products.notes", "Əlavə qeyd")) + "</span><p>" + esc(notes) + "</p></div>" : "") + "</div>" : "") +
          '<div class="mc-price">' + priceHtml(p, true) + "</div>" +
          '<a class="mc-write" target="_blank" rel="noopener" href="' + esc(whatsappLink(p)) + '">' + esc(t("products.write", "Bizə yazın")) + "</a>" +
        "</div>" +
      "</div>";

    var go = function (i) { slide = (i + imgs.length) % imgs.length; renderProduct(root); };
    var prev = root.querySelector(".mc-arrow.prev"), next = root.querySelector(".mc-arrow.next");
    if (prev) prev.addEventListener("click", function () { go(slide - 1); });
    if (next) next.addEventListener("click", function () { go(slide + 1); });
    root.querySelectorAll(".mc-thumbs button").forEach(function (b) {
      b.addEventListener("click", function () { go(Number(b.dataset.i)); });
    });
    var main = root.querySelector(".mc-main"), startX = null;
    main.addEventListener("touchstart", function (e) { startX = e.touches[0].clientX; }, { passive: true });
    main.addEventListener("touchend", function (e) {
      if (startX === null || imgs.length < 2) return;
      var dx = e.changedTouches[0].clientX - startX;
      if (Math.abs(dx) > 40) go(slide + (dx < 0 ? 1 : -1));
      startX = null;
    });
  }

  function whatsappLink(p, url) {
    var price = p.salePrice && Number(p.salePrice) < Number(p.price) ? money(p.salePrice) : money(p.price);
    var msg = t("products.whatsappMessage", "Salam, bu məhsul barədə məlumat almaq istəyirəm:") + "\n" +
      txt(p.name) + (p.code ? " (" + t("products.code", "Məhsul kodu") + ": " + p.code + ")" : "") + (price ? " — " + price : "") + "\n" + (url || location.href);
    return "https://wa.me/" + String(config().whatsapp || "").replace(/\D/g, "") + "?text=" + encodeURIComponent(msg);
  }

  // ---------- Sürətli baxış: kartlara basanda məhsul pəncərəsi ----------
  var qv = null, qvProduct = null, qvSlide = 0;

  function specRows(p) {
    var rows = [];
    function row(labelKey, fallback, value) {
      if (value === "" || value == null) return;
      rows.push("<div><span>" + esc(t(labelKey, fallback)) + "</span><span>" + value + "</span></div>");
    }
    var c = colorOf(p.color);
    if (c) row("products.color", "Rəng", '<i class="qv-dot" style="background:' + esc(c.hex) + '"></i>' + esc(colorLabel(c)));
    row("products.material", "Material", esc(txt(p.material)));
    var unitKey = p.unit === "mm" ? "mm" : p.unit === "m" ? "m" : "cm";
    var unit = t("products." + unitKey, { cm: "sm", mm: "mm", m: "m" }[unitKey]);
    row("products.height", "Hündürlük", p.height ? esc(p.height) + " " + esc(unit) : "");
    row("products.width", "En", p.width ? esc(p.width) + " " + esc(unit) : "");
    row("products.length", "Uzunluq", p.length ? esc(p.length) + " " + esc(unit) : "");
    return rows.join("");
  }

  function qvRender() {
    var p = qvProduct;
    if (!p) return;
    var imgs = p.images || [];
    if (qvSlide >= imgs.length) qvSlide = 0;
    var cur = imgs[qvSlide];
    var cat = findCategory(p.category);
    var eyebrow = cat ? esc(t(cat.section.labelKey, cat.section.id)) + (cat.category.page !== cat.section.page ? " · " + esc(t(cat.category.labelKey, "")) : "") : "";
    var notes = txt(p.notes);
    var full = new URL(productUrl(p), location.href).href;
    var many = imgs.length > 1;
    qv.querySelector(".qv").innerHTML =
      '<button type="button" class="qv-close" aria-label="' + esc(t("products.close", "Bağla")) + '">×</button>' +
      '<div class="qv-gal"><div class="qv-main">' +
        (cur ? '<img src="' + esc(cur.url) + '" alt="' + esc(txt(p.name)) + '">' : '<span class="mc-noimg"></span>') + newBadge(p) +
        (many ? '<button type="button" class="qv-arrow prev" aria-label="' + esc(t("decking.prevProduct", "Əvvəlki")) + '">‹</button>' +
          '<button type="button" class="qv-arrow next" aria-label="' + esc(t("decking.nextProduct", "Növbəti")) + '">›</button>' +
          '<span class="qv-count">' + (qvSlide + 1) + " / " + imgs.length + "</span>" : "") +
      "</div>" +
      (many ? '<div class="qv-thumbs">' + imgs.map(function (im, i) {
        return '<button type="button" data-qi="' + i + '" class="' + (i === qvSlide ? "on" : "") + '" aria-label="' + (i + 1) + '"><img src="' + esc(im.thumb || im.url) + '" alt=""></button>';
      }).join("") + "</div>" : "") + "</div>" +
      '<div class="qv-info">' +
        (eyebrow ? '<div class="qv-eyebrow">' + eyebrow + "</div>" : "") +
        "<h2>" + esc(txt(p.name)) + "</h2>" +
        (p.code ? '<div class="mc-code-line">' + esc(t("products.code", "Məhsul kodu")) + ": <b>" + esc(p.code) + "</b></div>" : "") +
        stockLine(p) +
        projectsBlock(p) +
        (txt(p.desc) ? '<p class="qv-desc">' + esc(txt(p.desc)) + "</p>" : "") +
        (specRows(p) ? '<div class="qv-specs">' + specRows(p) + "</div>" : "") +
        (notes ? '<div class="qv-notes"><span>' + esc(t("products.notes", "Əlavə qeyd")) + "</span><p>" + esc(notes) + "</p></div>" : "") +
        (p.price ? '<div class="mc-price">' + priceHtml(p, true) + "</div>" : "") +
        '<div class="qv-btns"><a class="qv-wa" target="_blank" rel="noopener" href="' + esc(whatsappLink(p, full)) + '">' + esc(t("products.write", "Bizə yazın")) + "</a>" +
          '<a class="qv-full" href="' + esc(productUrl(p)) + '">' + esc(t("products.fullPage", "Ətraflı səhifə")) + " →</a></div>" +
      "</div>";
  }

  function qvGo(i) {
    var n = (qvProduct.images || []).length;
    if (n < 2) return;
    qvSlide = (i + n) % n;
    qvRender();
  }

  function qvBuild() {
    qv = document.createElement("div");
    qv.className = "qv-back";
    qv.hidden = true;
    qv.innerHTML = '<div class="qv" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(qv);
    qv.addEventListener("click", function (e) {
      if (e.target === qv || e.target.closest(".qv-close")) return qvClose(true);
      if (e.target.closest(".qv-arrow.prev")) return qvGo(qvSlide - 1);
      if (e.target.closest(".qv-arrow.next")) return qvGo(qvSlide + 1);
      var th = e.target.closest("[data-qi]");
      if (th) { qvSlide = Number(th.dataset.qi); qvRender(); }
    });
    // Telefonda barmaqla sürüşdürmə
    var sx = null;
    qv.addEventListener("touchstart", function (e) { if (e.target.closest(".qv-main")) sx = e.touches[0].clientX; }, { passive: true });
    qv.addEventListener("touchend", function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) qvGo(qvSlide + (dx < 0 ? 1 : -1));
      sx = null;
    });
    document.addEventListener("keydown", function (e) {
      if (qv.hidden) return;
      if (e.key === "Escape") qvClose(true);
      else if (e.key === "ArrowLeft") qvGo(qvSlide - 1);
      else if (e.key === "ArrowRight") qvGo(qvSlide + 1);
    });
    window.addEventListener("popstate", function () { if (!qv.hidden) qvClose(false); });
  }

  function qvOpen(p) {
    if (!qv) qvBuild();
    qvProduct = p; qvSlide = 0;
    qvRender();
    qv.hidden = false;
    document.documentElement.classList.add("qv-lock");
    // "Geri" düyməsi pəncərəni bağlasın (telefonda vacibdir)
    try { history.pushState({ mcqv: p.slug }, "", "#" + encodeURIComponent(p.slug)); } catch (e) {}
    var close = qv.querySelector(".qv-close");
    if (close) close.focus();
  }

  function qvClose(fromUser) {
    if (!qv || qv.hidden) return;
    qv.hidden = true;
    qvProduct = null;
    document.documentElement.classList.remove("qv-lock");
    if (fromUser && history.state && history.state.mcqv) { try { history.back(); } catch (e) {} }
  }

  // Kateqoriya kartına basanda: yeni səhifə yox, pəncərə açılır (Ctrl/yeni tab ilə basanda adi link işləyir).
  document.addEventListener("click", function (e) {
    var card = e.target.closest && e.target.closest("a.mc-card");
    if (!card || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    var slug = new URL(card.href, location.href).searchParams.get("p");
    var p = products().filter(function (x) { return x.slug === slug; })[0];
    if (!p) return;
    e.preventDefault();
    qvOpen(p);
  });

  function renderAll() {
    document.querySelectorAll("[data-mc-category]").forEach(renderCategory);
    var root = document.getElementById("mcProduct");
    if (root) renderProduct(root);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderAll);
  else renderAll();
  document.addEventListener("siteLanguageChanged", function () { renderAll(); if (qv && !qv.hidden) qvRender(); });
})();
