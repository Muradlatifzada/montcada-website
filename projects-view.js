/* Layihələr: decking səhifəsində slayder (3 şəkil + oxlar),
   layihələr səhifəsində isə bütün şəkil və videolar. */
(function () {
  var ITEMS = window.MONTCADA_DECKING_PROJECTS || [];
  // Ana səhifə: bütün bölmələrin layihələri (qarışıq sırada).
  var LISTS = { decking: ITEMS, all: window.MONTCADA_ALL_PROJECTS || [] };
  var PAGE = "decking-layiheler.html";
  var SPEED = (window.MC_SPEED && Number(window.MC_SPEED.projects)) || 5; // saniyə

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

  // Layihənin bütün şəkilləri: örtük + albom.
  function shots(item) {
    var list = [{ type: item.type, src: item.src, poster: item.poster }];
    (item.gallery || []).forEach(function (u) { list.push({ type: "image", src: u }); });
    return list;
  }
  function countBadge(item) {
    var n = shots(item).length;
    return n > 1 ? '<span class="pg-count">▣ ' + n + "</span>" : "";
  }

  // ---- Şəkil baxışı (lightbox): böyük şəkil, oxlar, sürüşdürmə ----
  var lb = null, lbItem = null, lbIdx = 0;
  function lbRender() {
    var list = shots(lbItem), cur = list[lbIdx], many = list.length > 1;
    var media = cur.type === "video"
      ? '<video controls autoplay playsinline' + (cur.poster ? ' poster="' + esc(cur.poster) + '"' : "") + ' src="' + esc(cur.src) + '"></video>'
      : '<img src="' + esc(cur.src) + '" alt="' + esc(txt(lbItem.title)) + '">';
    lb.querySelector(".lb-box").innerHTML =
      '<button type="button" class="lb-close" aria-label="' + esc(t("products.close", "Bağla")) + '">×</button>' +
      '<div class="lb-stage">' + media +
        (many ? '<button type="button" class="lb-arrow prev" aria-label="‹">‹</button><button type="button" class="lb-arrow next" aria-label="›">›</button>' +
          '<span class="lb-count">' + (lbIdx + 1) + " / " + list.length + "</span>" : "") + "</div>" +
      (many ? '<div class="lb-thumbs">' + list.map(function (x, i) {
        var src = x.type === "video" ? (x.poster || "") : x.src;
        return '<button type="button" data-li="' + i + '" class="' + (i === lbIdx ? "on" : "") + '">' + (src ? '<img src="' + esc(src) + '" alt="">' : "▶") + "</button>";
      }).join("") + "</div>" : "") +
      '<div class="lb-foot">' + (txt(lbItem.title) ? "<strong>" + esc(txt(lbItem.title)) + "</strong>" : "") + productLinks(lbItem) + "</div>";
    var on = lb.querySelector(".lb-thumbs .on");
    if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" });
  }
  function lbGo(i) {
    var n = shots(lbItem).length;
    if (n < 2) return;
    lbIdx = (i + n) % n;
    lbRender();
  }
  function lbOpen(item) {
    if (!lb) {
      lb = document.createElement("div");
      lb.className = "lb-back";
      lb.innerHTML = '<div class="lb-box" role="dialog" aria-modal="true"></div>';
      document.body.appendChild(lb);
      lb.addEventListener("click", function (e) {
        if (e.target === lb || e.target.closest(".lb-close")) return lbClose(true);
        if (e.target.closest(".lb-arrow.prev")) return lbGo(lbIdx - 1);
        if (e.target.closest(".lb-arrow.next")) return lbGo(lbIdx + 1);
        var th = e.target.closest("[data-li]");
        if (th) { lbIdx = Number(th.dataset.li); lbRender(); }
      });
      var sx = null;
      lb.addEventListener("touchstart", function (e) { if (e.target.closest(".lb-stage")) sx = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener("touchend", function (e) {
        if (sx === null) return;
        var dx = e.changedTouches[0].clientX - sx;
        if (Math.abs(dx) > 40) lbGo(lbIdx + (dx < 0 ? 1 : -1));
        sx = null;
      });
      document.addEventListener("keydown", function (e) {
        if (lb.hidden) return;
        if (e.key === "Escape") lbClose(true);
        else if (e.key === "ArrowLeft") lbGo(lbIdx - 1);
        else if (e.key === "ArrowRight") lbGo(lbIdx + 1);
      });
      window.addEventListener("popstate", function () { if (!lb.hidden) lbClose(false); });
      document.addEventListener("siteLanguageChanged", function () { if (!lb.hidden) lbRender(); });
    }
    lbItem = item; lbIdx = 0;
    lbRender();
    lb.hidden = false;
    document.documentElement.classList.add("qv-lock");
    try { history.pushState({ mclb: 1 }, ""); } catch (e) {}
  }
  function lbClose(fromUser) {
    if (!lb || lb.hidden) return;
    var v = lb.querySelector("video"); if (v) v.pause();
    lb.hidden = true;
    document.documentElement.classList.remove("qv-lock");
    if (fromUser && history.state && history.state.mclb) { try { history.back(); } catch (e) {} }
  }
  // Layihəyə basanda: yeni səhifə yox, şəkil baxışı açılır.
  document.addEventListener("click", function (e) {
    var el = e.target.closest && e.target.closest("[data-lb]");
    if (!el || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var ref = String(el.dataset.lb).split(":");
    var item = ref.length > 1 ? (LISTS[ref[0]] || [])[Number(ref[1])] : ITEMS[Number(ref[0])];
    if (!item) return;
    e.preventDefault();
    lbOpen(item);
  });

  // ---- Decking səhifəsi: slayder ----
  function initCarousel(box) {
    var track = box.querySelector(".pc-track");
    var prev = box.querySelector(".pc-arrow.prev");
    var next = box.querySelector(".pc-arrow.next");
    var src = box.dataset.source || "decking";
    var all = LISTS[src] || [];
    var list = all.filter(function (i) { return thumb(i); });
    if (!list.length) return;
    // Ana səhifədə layihə varsa statik nümunə şəkilləri gizlədilir.
    box.hidden = false;
    var grid = box.parentNode.querySelector(".project-grid");
    if (src === "all" && grid) grid.hidden = true;

    function sectionLabel(item) {
      if (src !== "all" || !item.section) return "";
      return '<span class="pc-section">' + esc(t("sections." + item.section, item.sectionLabel ? txt(item.sectionLabel) : item.section)) + "</span>";
    }
    function draw() {
      track.innerHTML = list.map(function (item) {
        var i = all.indexOf(item);
        var href = item.section && item.section !== "decking" ? "#" : PAGE + "#layihe-" + ((item.n || i + 1));
        return '<div class="pc-cell"><a class="pc-item" data-lb="' + src + ":" + i + '" href="' + href + '"><img loading="lazy" src="' + esc(thumb(item)) +
          '" alt="' + esc(txt(item.title)) + '">' + (item.type === "video" ? '<span class="pc-play">▶</span>' : "") + sectionLabel(item) + countBadge(item) + "</a>" +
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

    // Avtomatik sürüşmə (admin paneldə sürət saniyə ilə təyin olunur). Siçan üstündə olanda,
    // toxunanda və ya şəkil baxışı açıq olanda dayanır; sona çatanda əvvələ qayıdır.
    var paused = false, resumeT = null;
    function pause(ms) {
      paused = true; clearTimeout(resumeT);
      if (ms) resumeT = setTimeout(function () { paused = false; }, ms);
    }
    box.addEventListener("mouseenter", function () { pause(); });
    box.addEventListener("mouseleave", function () { paused = false; });
    box.addEventListener("touchstart", function () { pause(SPEED * 2000); }, { passive: true });
    box.addEventListener("focusin", function () { pause(); });
    box.addEventListener("focusout", function () { paused = false; });
    if (SPEED > 0) setInterval(function () {
      if (paused || document.hidden || (lb && !lb.hidden)) return;
      if (track.scrollWidth <= track.clientWidth + 4) return;
      var atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 4;
      if (atEnd) track.scrollTo({ left: 0, behavior: "smooth" });
      else track.scrollBy({ left: step(), behavior: "smooth" });
    }, SPEED * 1000);
  }

  // ---- Layihələr səhifəsi: bütün şəkil və videolar ----
  function initGallery(box) {
    var empty = document.querySelector(".projects-empty");
    function render() {
      if (!ITEMS.length) { box.innerHTML = ""; if (empty) empty.hidden = false; return; }
      if (empty) empty.hidden = true;
      box.innerHTML = ITEMS.map(function (item, idx) {
        var title = txt(item.title);
        var media = '<button type="button" class="pg-open" data-lb="decking:' + idx + '" aria-label="' + esc(title || t("decking.projectsTitle", "Layihə")) + '">' +
          '<img loading="lazy" src="' + esc(thumb(item) || item.src) + '" alt="' + esc(title) + '">' +
          (item.type === "video" ? '<span class="pc-play">▶</span>' : "") + countBadge(item) + "</button>";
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
      // Məhsuldan gələn müştəriyə layihənin şəkillərini dərhal göstər.
      setTimeout(function () { if (ITEMS[Number(m[1]) - 1]) lbOpen(ITEMS[Number(m[1]) - 1]); }, 700);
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
