/* MONTCADA admin panel. Məlumat montcada/v1 REST ünvanlarından gəlir. */
(function () {
  "use strict";

  var API = window.MC_ADMIN || {};
  var root = document.getElementById("mc-admin");
  if (!root) return;

  var LANGS = ["az", "ru", "en"];
  var I18N_FIELDS = ["name", "desc", "material", "notes"];

  var S = {
    data: null,
    view: "products",
    filter: "all",
    search: "",
    edit: null,          // redaktə olunan məhsul (qaralama)
    textGroup: null,
    textSearch: "",
    textDirty: {},       // key => row
    imageFile: null,
    projects: null,
    busy: false
  };

  // ---------- köməkçilər ----------
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function api(path, method, body) {
    return fetch(API.rest + path, {
      method: method || "GET",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-WP-Nonce": API.nonce },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j.message || "Xəta baş verdi (" + r.status + ")");
        return j;
      });
    });
  }
  function toast(msg, kind) {
    document.querySelectorAll(".mc-toast").forEach(function (old) { old.remove(); });
    var el = document.createElement("div");
    el.className = "mc-toast " + (kind || "ok");
    el.setAttribute("role", "status");
    el.textContent = msg;
    document.body.appendChild(el);
    setTimeout(function () { el.classList.add("show"); }, 10);
    setTimeout(function () { el.classList.remove("show"); setTimeout(function () { el.remove(); }, 300); }, kind === "warn" || kind === "err" ? 7000 : 2600);
  }
  function busy(on) { S.busy = on; root.classList.toggle("is-busy", on); }
  function textMap() {
    var m = {};
    (S.data.texts || []).forEach(function (r) { m[r.key] = r.az; });
    return m;
  }
  function label(key, fallback) { return textMap()[key] || fallback || key; }
  function colorLabel(c) { return c.labelKey ? label(c.labelKey, c.id) : ((c.label && c.label.az) || c.id); }
  function catLabel(id) {
    var out = id;
    S.data.sections.forEach(function (s) {
      s.categories.forEach(function (c) {
        if (c.id === id) out = c.page === s.page ? label(s.labelKey) : label(s.labelKey) + " › " + label(c.labelKey);
      });
    });
    return out;
  }
  function sectionOf(catId) { return String(catId || "").split("/")[0]; }
  function money(v) {
    if (v === "" || v == null) return "—";
    return Number(v).toLocaleString("ru-RU").replace(/,/g, ".") + " ₼";
  }
  function emptyI18n() { return { az: "", ru: "", en: "" }; }
  function media(opts, cb) {
    if (!window.wp || !wp.media) { toast("Media kitabxanası açılmadı.", "err"); return; }
    var frame = wp.media({
      title: opts.title || "Şəkil seç",
      button: { text: "Seç" },
      multiple: !!opts.multiple,
      library: { type: opts.type || "image" }
    });
    frame.on("select", function () {
      cb(frame.state().get("selection").toJSON());
    });
    frame.open();
  }

  // ---------- quruluş ----------
  // Menyu bölmələrə ayrılıb: [başlıq] və ya [görünüş, ad, qısa izah].
  var NAV = [
    ["MAĞAZA"],
    ["products", "Məhsullar", "Məhsul, qiymət, rəng, stok"],
    ["SƏHİFƏLƏR"],
    ["slides", "Yuxarı slaydlar", "Slayd yazıları, şəkilləri, sürəti"],
    ["texts", "Saytın mətnləri", "Bütün yazılar, səhifə-səhifə"],
    ["images", "Şəkillər və kartlar", "Şəkillər, kartların sırası"],
    ["projects", "Layihələr", "Layihə şəkilləri və karusel"],
    ["AYARLAR"],
    ["settings", "Parametrlər", "Əlaqə, rənglər, tərcümə"]
  ];

  // ---- Brauzerin "geri" düyməsi: hər bölmə / məhsul tarixçəyə yazılır ----
  var navRestoring = false, lastNavKey = null;
  function navKey() {
    return [S.view, S.view === "edit" && S.edit ? (S.edit.id || "new") : "", S.filter, S.subFilter || "", S.slidePage || "", S.imageFile || ""].join("|");
  }
  function navState() {
    return { mc: 1, view: S.view, editId: S.view === "edit" && S.edit ? S.edit.id || 0 : null, filter: S.filter, sub: S.subFilter || "", slidePage: S.slidePage || null, imageFile: S.imageFile || null };
  }
  function pushNav() {
    var k = navKey();
    if (k === lastNavKey) return;
    if (lastNavKey === null) history.replaceState(navState(), "");
    else if (!navRestoring) history.pushState(navState(), "");
    lastNavKey = k;
  }
  window.addEventListener("popstate", function (e) {
    var st = e.state;
    if (!st || !st.mc || !S.data) return;
    if (S.view === "edit" && st.view !== "edit" && S.editDirty && !confirm("Yadda saxlanmamış dəyişikliklər itəcək. Çıxılsın?")) {
      history.pushState(navState(), ""); return;
    }
    S.view = st.view; S.filter = st.filter || "all"; S.subFilter = st.sub || "";
    if (st.slidePage) S.slidePage = st.slidePage;
    if (st.imageFile) S.imageFile = st.imageFile;
    if (st.view === "edit") {
      var prod = st.editId ? S.data.products.filter(function (x) { return x.id === st.editId; })[0] : null;
      S.edit = prod ? JSON.parse(JSON.stringify(prod)) : newProduct();
    } else {
      S.edit = null;
    }
    S.editDirty = false;
    navRestoring = true; render(); navRestoring = false;
    window.scrollTo(0, 0);
  });

  root.addEventListener("input", function () { if (S.view === "edit") S.editDirty = true; }, true);

  function render() {
    if (!S.data) return;
    if (S.view !== "edit") S.editDirty = false;
    pushNav();
    var active = S.view === "edit" ? "products" : S.view;
    root.innerHTML =
      '<div class="mc-shell">' +
        '<nav class="mc-side" aria-label="Admin menyu">' +
          '<div class="mc-brand">MONTCADA</div><div class="mc-brand-sub">ADMİN PANEL</div>' +
          NAV.map(function (n) {
            if (n.length === 1) return '<div class="mc-nav-sec">' + n[0] + "</div>";
            return '<button type="button" data-go="' + n[0] + '" class="mc-nav' + (active === n[0] ? " on" : "") + '">' + n[1] +
              '<small>' + n[2] + "</small></button>";
          }).join("") +
          '<a class="mc-nav mc-site-link" href="' + esc(S.data.siteUrl) + '" target="_blank" rel="noopener">Sayta bax ↗</a>' +
        "</nav>" +
        '<main class="mc-main">' + view() + "</main>" +
      "</div>";
    after();
  }

  function view() {
    switch (S.view) {
      case "edit": return viewEdit();
      case "texts": return viewTexts();
      case "slides": return viewSlides();
      case "images": return viewImages();
      case "projects": return viewProjects();
      case "settings": return viewSettings();
      default: return viewProducts();
    }
  }

  // ========== MƏHSULLAR ==========
  function visibleProducts() {
    var q = S.search.trim().toLowerCase();
    return S.data.products.filter(function (p) {
      if (S.filter !== "all" && sectionOf(p.category) !== S.filter) return false;
      if (S.filter !== "all" && S.subFilter && p.category !== S.subFilter) return false;
      if (q && (p.name.az + " " + p.name.ru + " " + p.name.en + " " + (p.code || "")).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  // Brauzerin təsdiq pəncərəsi bloklana bilər: düymənin özündə təsdiq (ikinci basış).
  function confirmInline(btn, text) {
    if (btn.classList.contains("mc-sure")) return true;
    var old = btn.textContent;
    btn.classList.add("mc-sure"); btn.textContent = text;
    setTimeout(function () { if (btn.isConnected && btn.classList.contains("mc-sure")) { btn.classList.remove("mc-sure"); btn.textContent = old; } }, 6000);
    return false;
  }
  // ========== KÖHNƏ SAYTDAN İDXAL ==========
  function importCard() {
    var im = S.data.import || { total: 0, done: 0, left: 0 };
    if (!im.total) return "";
    var pct = Math.round(im.done / im.total * 100);
    return '<section class="mc-card" id="mc-import"><h2>Köhnə montcada.az-dan məhsulların köçürülməsi</h2>' +
      '<p class="mc-hint">Köhnə saytdakı ' + im.total + ' məhsul (ad, təsvir, qiymət, ölçülər və şəkillər) bu sayta köçürülür. ' +
      "Şəkillər köhnə saytdan yüklənir, ona görə domeni dəyişməzdən <b>əvvəl</b> edin. Bir neçə dəqiqə çəkə bilər — səhifəni bağlamayın. " +
      "Yarımçıq qalsa, düyməni yenidən basın: köçürülənlər təkrarlanmır.</p>" +
      '<div class="mc-import-bar"><span style="width:' + pct + '%"></span></div>' +
      '<p class="mc-import-text">' + (S.importRun ? esc(S.importRun) : (im.left ? im.done + " / " + im.total + " köçürülüb" : "✓ Hamısı köçürülüb (" + im.total + ")")) + "</p>" +
      (S.importErrors && S.importErrors.length ? '<details class="mc-import-err"><summary>Yüklənməyən şəkillər (' + S.importErrors.length + ")</summary><ul>" +
        S.importErrors.map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + "</ul></details>" : "") +
      (im.left && im.done ? '<p class="mc-hint" style="margin-top:12px">Bəzi məhsulları özünüz silmisinizsə, <b>“Davam et”</b> onları yenidən köçürəcək. Köçürmə sizin üçün bitibsə, <b>“Köçürməni tamamla”</b> basın — bu bölmə gizlənəcək, silinən məhsullar geri gəlməyəcək.</p>' : "") +
      '<div class="mc-row" style="display:flex;gap:10px;flex-wrap:wrap">' +
      (im.left ? '<button type="button" class="mc-btn gold" data-import' + (S.importRun ? " disabled" : "") + ">" + (im.done ? "Davam et" : "Köçürməyə başla") + "</button>" : "") +
      (im.done ? '<button type="button" class="mc-btn" data-import-close' + (S.importRun ? " disabled" : "") + ">✓ Köçürməni tamamla</button>" : "") +
      "</div></section>" + webpCard();
  }
  // Məhsul şəkillərindən JPG/PNG olanları WebP-ə çevirir (id dəyişmir, məhsullar toxunulmur).
  function webpCard() {
    var n = S.data.webpLeft || 0;
    if (!n && !S.webpRun) return "";
    return '<section class="mc-card"><h2>Məhsul şəkillərini WebP-ə çevir</h2>' +
      '<p class="mc-hint">Məhsullarda ' + n + " şəkil JPG/PNG formatındadır. WebP-ə çevrilsə, daha yüngül olur və sayt tez açılır. Şəkillər məhsullarda yerində qalır.</p>" +
      (S.webpRun ? '<p class="mc-import-text">' + esc(S.webpRun) + "</p>" : "") +
      '<button type="button" class="mc-btn gold" data-webp' + (S.webpRun || S.importRun ? " disabled" : "") + ">WebP-ə çevir (" + n + ")</button></section>";
  }
  function runWebp() {
    var errs = [];
    S.webpRun = "Başlayır…"; render();
    var step = function () {
      api("webp", "POST", { step: 1 }).then(function (r) {
        if (r.error) errs.push(r.error);
        S.data.webpLeft = r.left;
        if (r.products) S.data.products = r.products;
        if (r.left && errs.length < 5) { S.webpRun = "Qalıb: " + r.left; render(); step(); }
        else {
          S.webpRun = ""; render();
          toast(errs.length ? "Bəzi şəkillər çevrilmədi: " + errs.join("; ") : "Bütün şəkillər WebP-ə çevrildi", errs.length ? "err" : undefined);
        }
      }).catch(function (er) { S.webpRun = ""; render(); toast(er.message, "err"); });
    };
    step();
  }
  function runImport() {
    S.importErrors = S.importErrors || [];
    S.importRun = "Başlayır…";
    render();
    var step = function () {
      api("import", "POST", { step: 1 }).then(function (r) {
        S.data.import = { total: r.total, done: r.done, left: r.left };
        var st = r.step || {};
        if (st.errors) S.importErrors = S.importErrors.concat(st.errors.map(function (e) { return st.name + " — " + e; }));
        if (st.ok === false) S.importErrors.push(st.name + " — " + st.error);
        if (r.products) S.data.products = r.products;
        if (r.left && st.ok !== false) {
          S.importRun = r.done + " / " + r.total + " — " + (st.name || "") + " köçürüldü";
          if (S.view === "settings") render();
          step();
        } else {
 S.importRun = "";
          api("webp", "POST", {}).then(function (w) { S.data.webpLeft = w.left; render(); }).catch(function () {});
          render();
          toast(r.left ? "Dayandı: " + (st.error || "xəta") : "Bütün məhsullar köçürüldü", r.left ? "err" : undefined);
        }
      }).catch(function (er) {
        S.importRun = "";
        render();
        toast("Bağlantı kəsildi: " + er.message + ". Yenidən basın — qaldığı yerdən davam edəcək.", "err");
      });
    };
    step();
  }

  // ========== ŞƏKİLDƏN RƏNG GÖTÜRMƏK ==========
  // Məhsulun şəkli böyük açılır; basılan yerin (ətrafı ilə orta) rəngi götürülür.
  function pickColorFromImages(imgs, done) {
    var i = 0, chosen = null;
    var box = document.createElement("div");
    box.className = "mc-picker";
    box.innerHTML = '<div class="mc-picker-in"><div class="mc-picker-head"><b>Şəklin üstündə rəngi götürmək istədiyiniz yerə basın</b>' +
      '<button type="button" class="mc-picker-x" aria-label="Bağla">×</button></div>' +
      '<div class="mc-picker-stage"><canvas></canvas><span class="mc-picker-loupe"></span></div>' +
      '<div class="mc-picker-foot">' +
        (imgs.length > 1 ? '<button type="button" class="mc-btn small" data-pk="-1">‹ Əvvəlki şəkil</button><button type="button" class="mc-btn small" data-pk="1">Növbəti şəkil ›</button>' : "") +
        '<span class="mc-picker-sw"></span><code class="mc-picker-hex">—</code>' +
        '<button type="button" class="mc-btn gold" data-pk-ok disabled>Bu rəngi götür</button></div></div>';
    document.body.appendChild(box);
    var cv = box.querySelector("canvas"), ctx = cv.getContext("2d", { willReadFrequently: true });
    var sw = box.querySelector(".mc-picker-sw"), hx = box.querySelector(".mc-picker-hex"), ok = box.querySelector("[data-pk-ok]");
    var loupe = box.querySelector(".mc-picker-loupe");
    function load() {
      var im = new Image();
      im.onload = function () {
        var max = Math.min(window.innerWidth - 80, 1000), mh = window.innerHeight - 200;
        var sc = Math.min(max / im.naturalWidth, mh / im.naturalHeight, 1);
        cv.width = Math.round(im.naturalWidth * sc); cv.height = Math.round(im.naturalHeight * sc);
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
      };
      im.onerror = function () { toast("Şəkil açılmadı", "err"); };
      im.src = imgs[i].url || imgs[i].thumb;
    }
    function colorAt(x, y) {
      var r = 3, d;
      try { d = ctx.getImageData(Math.max(0, x - r), Math.max(0, y - r), r * 2 + 1, r * 2 + 1).data; } catch (e) { return null; }
      var s = [0, 0, 0], n = 0;
      for (var k = 0; k < d.length; k += 4) { s[0] += d[k]; s[1] += d[k + 1]; s[2] += d[k + 2]; n++; }
      return "#" + s.map(function (v) { return ("0" + Math.round(v / n).toString(16)).slice(-2); }).join("");
    }
    function pos(e) {
      var b = cv.getBoundingClientRect();
      return { x: Math.round((e.clientX - b.left) * cv.width / b.width), y: Math.round((e.clientY - b.top) * cv.height / b.height), cx: e.clientX - b.left, cy: e.clientY - b.top };
    }
    cv.addEventListener("mousemove", function (e) {
      var p = pos(e), c = colorAt(p.x, p.y);
      if (!c) return;
      loupe.style.display = "block"; loupe.style.left = p.cx + "px"; loupe.style.top = p.cy + "px"; loupe.style.background = c;
      if (!chosen) { sw.style.background = c; hx.textContent = c; }
    });
    cv.addEventListener("mouseleave", function () { loupe.style.display = "none"; if (!chosen) { sw.style.background = ""; hx.textContent = "—"; } });
    cv.addEventListener("click", function (e) {
      var p = pos(e), c = colorAt(p.x, p.y);
      if (!c) { toast("Bu şəkildən rəng oxumaq olmadı", "err"); return; }
      chosen = c; sw.style.background = c; hx.textContent = c; ok.disabled = false;
    });
    function close() { box.remove(); document.removeEventListener("keydown", key); }
    function key(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", key);
    box.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (e.target === box || (b && b.classList.contains("mc-picker-x"))) return close();
      if (b && b.dataset.pk) { i = (i + Number(b.dataset.pk) + imgs.length) % imgs.length; chosen = null; ok.disabled = true; load(); return; }
      if (b && b.hasAttribute("data-pk-ok") && chosen) { close(); done(chosen); }
    });
    load();
  }

  function viewProducts() {
    var list = visibleProducts();
    var manual = !S.data.orderAuto;
    var count = function (fn) { return S.data.products.filter(fn).length; };
    var chips = '<button type="button" class="mc-chip' + (S.filter === "all" ? " on" : "") + '" data-filter="all">Hamısı <small>' + S.data.products.length + "</small></button>" +
      S.data.sections.map(function (s) {
        var n = count(function (p) { return sectionOf(p.category) === s.id; });
        return '<button type="button" class="mc-chip' + (S.filter === s.id ? " on" : "") + '" data-filter="' + s.id + '">' + esc(label(s.labelKey, s.id)) + " <small>" + n + "</small></button>";
      }).join("");
    // Bölmə seçiləndə: onun səhifələri (kateqoriyaları) ikinci sırada.
    var sec = S.data.sections.filter(function (s) { return s.id === S.filter; })[0];
    var subChips = sec && sec.categories && sec.categories.length > 1
      ? '<div class="mc-chips mc-subchips"><span class="mc-sub-label">Səhifə:</span>' +
          '<button type="button" class="mc-chip' + (!S.subFilter ? " on" : "") + '" data-sub="">Hamısı <small>' + count(function (p) { return sectionOf(p.category) === sec.id; }) + "</small></button>" +
          sec.categories.map(function (c) {
            var n = count(function (p) { return p.category === c.id; });
            return '<button type="button" class="mc-chip' + (S.subFilter === c.id ? " on" : "") + '" data-sub="' + esc(c.id) + '">' + esc(label(c.labelKey, c.id)) + " <small>" + n + "</small></button>";
          }).join("") + "</div>"
      : "";

    var rows = list.map(function (p, idx) {
      var img = p.images[0];
      var c = S.data.colors.filter(function (x) { return x.id === p.color; })[0];
      return '<tr data-id="' + p.id + '"' + (manual ? ' draggable="true"' : "") + ">" +
        '<td class="mc-no">' + (idx + 1) + "</td>" +
        (manual ? '<td class="mc-drag"><span class="mc-handle" title="Sürüşdür">⋮⋮</span>' +
          '<button type="button" class="mc-icon" data-move="-1" aria-label="Yuxarı">↑</button>' +
          '<button type="button" class="mc-icon" data-move="1" aria-label="Aşağı">↓</button></td>' : "") +
        '<th scope="row"><button type="button" class="mc-prod" data-edit="' + p.id + '">' +
          (img ? '<img src="' + esc(img.thumb) + '" alt="">' : '<span class="mc-noimg"></span>') +
          "<span>" + esc(p.name.az) + (p.code ? ' <small class="mc-code">' + esc(p.code) + "</small>" : "") + (p.is_new ? ' <span class="mc-new-tag">YENİ</span>' : "") +
            (p.stock === "low" ? ' <span class="mc-stock-tag low">AZ QALIB</span>' : p.stock === "out" ? ' <span class="mc-stock-tag out">BİTİB</span>' : "") + "</span></button></th>" +
        "<td>" + esc(catLabel(p.category)) + "</td>" +
        "<td>" + (p.color_hex ? '<button type="button" class="mc-dotbtn" data-listpick="' + p.id + '" title="Rəngi şəkildən yenidən götür"><span class="mc-dot" style="background:' + esc(p.color_hex) + '"></span></button>'
          : c ? '<span class="mc-dot" style="background:' + esc(c.hex) + '"></span>' + esc(colorLabel(c))
          : (sectionOf(p.category) !== "decking" && p.images.length ? '<button type="button" class="mc-link" data-listpick="' + p.id + '">🎯 Rəng götür</button>' : "—")) + "</td>" +
        '<td class="num">' + money(p.price) + "</td>" +
        '<td class="num gold">' + (p.sale_price ? money(p.sale_price) : "—") + "</td>" +
        '<td><span class="mc-status ' + p.status + '">' + (p.status === "publish" ? "Saytda" : "Qaralama") + "</span></td>" +
        '<td class="num"><button type="button" class="mc-link" data-edit="' + p.id + '">Redaktə</button> ' +
          '<button type="button" class="mc-link danger" data-del="' + p.id + '">Sil</button></td>' +
        "</tr>";
    }).join("");

    var imp = S.data.import || {};
    return '<div class="mc-head"><h1>Məhsullar</h1><button type="button" class="mc-btn gold" data-new>+ Yeni məhsul</button></div>' +
      (imp.left ? '<div class="mc-banner">Köhnə montcada.az-dan <b>' + imp.left + "</b> məhsul hələ köçürülməyib. " +
        '<button type="button" class="mc-link" data-go-import>Köçürməyə keç →</button></div>' : "") +
      '<div class="mc-tools">' +
        '<input type="search" class="mc-input mc-search" placeholder="Məhsul axtar…" aria-label="Məhsul axtar" value="' + esc(S.search) + '">' +
        '<div class="mc-chips">' + chips + "</div>" +
      "</div>" + subChips +
      '<div class="mc-order">' + checkbox("order-auto", S.data.orderAuto, "Avtomatik sıralama") +
        '<span class="mc-hint">' + (manual
          ? "Əl ilə sıralama: məhsulu tutub sürüşdür və ya ↑ ↓ düymələrini bas. Saytda bu sıra ilə görünür."
          : "Məhsullar yükləndiyi ardıcıllıqla göstərilir. Quş işarəsini götürsən, əl ilə qurduğun sıra geri qayıdır.") + "</span></div>" +
      (list.length
        ? '<div class="mc-table-wrap"><table class="mc-table"><thead><tr>' +
            '<th scope="col" class="mc-no">№</th>' +
            (manual ? '<th scope="col" style="width:92px">Sürüşdür</th>' : "") +
            '<th scope="col">Məhsul</th><th scope="col">Kateqoriya</th><th scope="col">Rəng</th>' +
            '<th scope="col" class="num">Qiymət</th><th scope="col" class="num">Endirimli</th><th scope="col">Status</th><th scope="col"></th>' +
          "</tr></thead><tbody>" + rows + "</tbody></table></div>"
        : '<div class="mc-empty">' + (S.data.products.length ? "Bu filtrə uyğun məhsul yoxdur." : "Hələ məhsul yoxdur. “+ Yeni məhsul” düyməsini bas.") + "</div>");
  }

  function checkbox(name, on, text) {
    return '<button type="button" class="mc-check' + (on ? " on" : "") + '" data-check="' + name + '" aria-pressed="' + (on ? "true" : "false") + '">' +
      '<span class="box">' + (on ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>' : "") + "</span>" + esc(text) + "</button>";
  }

  function saveOrder(ids) {
    busy(true);
    return api("order", "POST", { auto: false, ids: ids }).then(function (r) {
      S.data.products = r.products; S.data.orderAuto = r.orderAuto; busy(false); render();
    }).catch(function (e) { busy(false); toast(e.message, "err"); });
  }

  /** Görünən (filtrlənmiş) siyahıdakı yeni sıranı ümumi sıraya yerləşdirir. */
  function mergeOrder(visibleIds) {
    var all = S.data.products.map(function (p) { return p.id; });
    var set = {};
    visibleIds.forEach(function (id) { set[id] = true; });
    var k = 0;
    return all.map(function (id) { return set[id] ? visibleIds[k++] : id; });
  }

  // ========== MƏHSUL FORMASI ==========
  function newProduct() {
    var p = {
      id: 0, status: "publish", category: "", color: "", color_hex: "", height: "", width: "", length: "", unit: "sm", is_new: false, code: "", stock: "in",
      price: "", sale_price: "", images: []
    };
    I18N_FIELDS.forEach(function (f) { p[f] = emptyI18n(); p[f + "_auto"] = true; });
    if (S.filter !== "all") {
      var sec = S.data.sections.filter(function (s) { return s.id === S.filter; })[0];
      if (sec && sec.categories.length === 1) p.category = sec.categories[0].id;
    }
    return p;
  }

  function i18nField(f, title, multiline) {
    var p = S.edit, auto = p[f + "_auto"];
    var input = function (lang, disabled) {
      var attrs = ' data-field="' + f + '" data-lang="' + lang + '"' + (disabled ? " disabled" : "") + ' aria-label="' + esc(title) + " " + lang.toUpperCase() + '"';
      return multiline
        ? '<textarea class="mc-input' + (disabled ? " auto" : "") + '" rows="2"' + attrs + ">" + esc(p[f][lang]) + "</textarea>"
        : '<input class="mc-input' + (disabled ? " auto" : "") + '"' + attrs + ' value="' + esc(p[f][lang]) + '">';
    };
    return '<section class="mc-card">' +
      '<div class="mc-card-head"><h2>' + esc(title) + "</h2>" + checkbox("auto:" + f, auto, "Avtomatik tərcümə") + "</div>" +
      '<label class="mc-label">AZ — əsas dil</label>' + input("az", false) +
      '<div class="mc-grid2">' +
        '<div><label class="mc-label">RU · ' + (auto ? "avtomatik" : "əl ilə") + "</label>" + input("ru", auto) + "</div>" +
        '<div><label class="mc-label">EN · ' + (auto ? "avtomatik" : "əl ilə") + "</label>" + input("en", auto) + "</div>" +
      "</div>" +
      '<p class="mc-hint">' + (auto
        ? "Quş işarəsi var: AZ mətnini yaz, RU və EN yadda saxlayanda avtomatik tərcümə olunur."
        : "Quş işarəsi yoxdur: RU və EN-i özün yaz. Saytda sənin yazdığın görünür.") + "</p>" +
      "</section>";
  }

  function viewEdit() {
    var p = S.edit;
    var cats = S.data.sections.map(function (s) {
      return '<optgroup label="' + esc(label(s.labelKey, s.id)) + '">' + s.categories.map(function (c) {
        var name = c.page === s.page ? label(s.labelKey) : label(c.labelKey);
        return '<option value="' + c.id + '"' + (p.category === c.id ? " selected" : "") + ">" + esc(name) + "</option>";
      }).join("") + "</optgroup>";
    }).join("");
    var colors = S.data.colors.map(function (c) {
      return '<button type="button" class="mc-color' + (p.color === c.id ? " on" : "") + '" data-color="' + esc(c.id) + '" aria-pressed="' + (p.color === c.id) + '">' +
        '<span class="mc-dot" style="background:' + esc(c.hex) + '"></span>' + esc(colorLabel(c)) + "</button>";
    }).join("");
    var images = p.images.map(function (im, i) {
      return '<div class="mc-thumb' + (i === 0 ? " main" : "") + '" draggable="true" data-img="' + i + '">' +
        '<img src="' + esc(im.thumb || im.url) + '" alt="">' +
        (i === 0 ? '<span class="mc-tag">Əsas şəkil</span>' : "") +
        '<button type="button" class="mc-x" data-rmimg="' + i + '" aria-label="Şəkli sil">×</button></div>';
    }).join("");
    var sale = Number(p.sale_price), price = Number(p.price);
    var pct = sale && price && sale < price ? Math.round((1 - sale / price) * 100) : 0;

    return '<div class="mc-head"><div><button type="button" class="mc-back" data-go="products">← Məhsullar</button>' +
        "<h1>" + (p.id ? "Məhsulu redaktə et" : "Yeni məhsul") + "</h1></div>" +
        '<div class="mc-head-actions">' +
          (p.id && p.status === "publish" ? '<a class="mc-btn" target="_blank" rel="noopener" href="' + esc(S.data.siteUrl + "mehsul.html?p=" + encodeURIComponent(p.slug)) + '">Saytda bax</a>' : "") +
          '<button type="button" class="mc-btn gold" data-save-product>Yadda saxla</button>' +
        "</div></div>" +
      '<div class="mc-cols">' +
        '<div class="mc-col-main">' +
          i18nField("name", "Məhsulun adı", false) +
          i18nField("desc", "Qısa təsvir", true) +
          '<section class="mc-card"><h2>Parametrlər</h2>' +
            '<div class="mc-grid4">' +
              '<div class="span2"><label class="mc-label" for="mc-cat">Kateqoriya</label><select id="mc-cat" class="mc-input" data-prop="category"><option value="">— seç —</option>' + cats + "</select></div>" +
              '<div class="span2"><label class="mc-label" for="mc-code">Məhsul kodu</label><input id="mc-code" class="mc-input" data-prop="code" maxlength="40" placeholder="məs. DE-ELT-01" value="' + esc(p.code || "") + '"></div>' +
              '<div><label class="mc-label" for="mc-h">Hündürlük</label><input id="mc-h" class="mc-input" inputmode="decimal" data-prop="height" value="' + esc(p.height) + '"></div>' +
              '<div><label class="mc-label" for="mc-w">En</label><input id="mc-w" class="mc-input" inputmode="decimal" data-prop="width" value="' + esc(p.width) + '"></div>' +
              '<div><label class="mc-label" for="mc-l">Uzunluq</label><input id="mc-l" class="mc-input" inputmode="decimal" data-prop="length" value="' + esc(p.length) + '"></div>' +
              '<div><label class="mc-label" for="mc-unit">Ölçü vahidi</label><select id="mc-unit" class="mc-input" data-prop="unit">' +
                [["sm", "sm (santimetr)"], ["mm", "mm (millimetr)"], ["m", "m (metr)"]].map(function (u) {
                  return '<option value="' + u[0] + '"' + ((p.unit || "sm") === u[0] ? " selected" : "") + ">" + u[1] + "</option>";
                }).join("") + "</select></div>" +
              (sectionOf(p.category) !== "decking"
                ? '<div class="span4"><div class="mc-label">Rəng <small class="mc-hint">(saytda yalnız rəng görünür, adı yox)</small></div><div class="mc-colors">' +
                    (p.color_hex
                      ? '<input type="color" class="mc-owncolor" data-prop="color_hex" value="' + esc(p.color_hex) + '" aria-label="Məhsulun rəngi">' +
                        (p.images.length ? '<button type="button" class="mc-color add" data-pickimg="own">🎯 Şəkildən götür</button>' : "") +
                        '<button type="button" class="mc-link danger" data-owncolor="">Rəngi sil</button>'
                      : '<button type="button" class="mc-color add" data-owncolor="#8a6a4a">+ Rəng seç</button>' +
                        (p.images.length ? '<button type="button" class="mc-color add" data-pickimg="own">🎯 Şəkildən götür</button>' : "")) +
                  "</div></div>"
                : "") +
              (sectionOf(p.category) !== "decking" ? "" : '<div class="span4"><div class="mc-label">Rəng</div><div class="mc-colors">' + colors +
                '<button type="button" class="mc-color add" data-add-color>+ Rəng əlavə et</button>' +
                (p.color ? '<button type="button" class="mc-link" data-color="">Rəngi götür</button>' : "") + "</div>" +
                '<div class="mc-newcolor" hidden>' +
                  '<input class="mc-input" data-nc="az" placeholder="Ad (AZ)" aria-label="Rəngin adı AZ">' +
                  '<input class="mc-input" data-nc="ru" placeholder="Ad (RU)" aria-label="Rəngin adı RU">' +
                  '<input class="mc-input" data-nc="en" placeholder="Ad (EN)" aria-label="Rəngin adı EN">' +
                  '<input type="color" data-nc="hex" value="#8a6a4a" aria-label="Rəng">' +
                  (p.images.length ? '<button type="button" class="mc-link" data-pickimg="nc">🎯 Şəkildən götür</button>' : "") +
                  '<button type="button" class="mc-btn gold" data-save-color>Əlavə et</button>' +
                "</div></div>") +
            "</div>" +
          "</section>" +
          i18nField("material", "Material növü", false) +
          i18nField("notes", "Əlavə qeyd", true) +
          '<section class="mc-card"><div class="mc-card-head"><h2>Şəkillər</h2><span class="mc-hint">Sürüşdürüb sıranı dəyiş · birinci şəkil əsasdır</span></div>' +
            '<div class="mc-images">' + images +
              '<button type="button" class="mc-upload" data-add-images>+ Şəkil yüklə</button>' +
            "</div></section>" +
        "</div>" +
        '<aside class="mc-col-side">' +
          '<section class="mc-card"><h2>Qiymət</h2>' +
            '<label class="mc-label" for="mc-price">Qiymət (₼)</label><input id="mc-price" class="mc-input" inputmode="decimal" data-prop="price" value="' + esc(p.price) + '">' +
            '<label class="mc-label" for="mc-pct">Endirim %</label>' +
            '<div class="mc-pct-row"><span class="mc-pct-ico">%</span><select id="mc-pct" class="mc-input" data-pct>' +
              '<option value="0">Endirim yoxdur</option>' +
              (function () {
                var cur = currentPct(p), o = "";
                for (var i = 1; i <= 99; i++) o += '<option value="' + i + '"' + (i === cur ? " selected" : "") + ">−" + i + "%</option>";
                return o;
              })() +
            "</select></div>" +
            '<label class="mc-label" for="mc-sale">Endirimli qiymət (₼)</label><input id="mc-sale" class="mc-input" inputmode="decimal" data-prop="sale_price" value="' + esc(p.sale_price) + '">' +
            '<p class="mc-hint">Qiyməti yazıb faizi seçin — endirimli qiymət özü hesablanır. Ya da endirimli qiyməti yazıb faizi seçin — əvvəlki qiymət özü hesablanır.</p>' +
            '<div class="mc-price-preview">' + pricePreview(p) + "</div>" +
            '<p class="mc-hint">Endirimli qiymət boş qalsa, saytda yalnız əsas qiymət görünür. Qiymət boşdursa, “Qiymət üçün bizə yazın” yazılır.</p>' +
          "</section>" +
          '<section class="mc-card"><h2>Status</h2>' +
            '<label class="mc-radio"><input type="radio" name="mc-status" value="publish"' + (p.status === "publish" ? " checked" : "") + "> Saytda görünür</label>" +
            '<label class="mc-radio"><input type="radio" name="mc-status" value="draft"' + (p.status === "draft" ? " checked" : "") + "> Qaralama (gizli)</label>" +
            '<label class="mc-label" for="mc-stock" style="margin-top:14px">Stok vəziyyəti</label><select id="mc-stock" class="mc-input" data-prop="stock">' +
              [["in", "Stokda var"], ["low", "Az qalıb"], ["out", "Bitib (stokda yoxdur)"]].map(function (o) {
                return '<option value="' + o[0] + '"' + ((p.stock || "in") === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
              }).join("") + "</select>" +
            '<label class="mc-radio mc-newcheck"><input type="checkbox" data-check="is_new"' + (p.is_new ? " checked" : "") + '> <span class="mc-new-tag">YENİ</span> nişanı göstər</label>' +
            '<p class="mc-hint">Saytda məhsulun şəklinin üstündə “Yeni” nişanı görünür. Lazım olmayanda işarəni götürün.</p>' +
          "</section>" +
          '<section class="mc-card"><h2>“Bizə yazın”</h2>' +
            '<p class="mc-hint">Müştəri basanda WhatsApp (' + esc(S.data.settings.whatsapp) + ") açılır və bu mesaj hazır gedir:</p>" +
            '<div class="mc-wa">' + esc(label("products.whatsappMessage")) + "<br>" + esc(p.name.az || "Məhsulun adı") +
              (price ? " — " + money(pct ? sale : price) : "") + '<br><span class="gold">' + esc(S.data.siteUrl) + "mehsul.html?p=…</span></div>" +
            '<p class="mc-hint">Linkin altında məhsulun şəkli önizləmə kimi görünür.</p>' +
          "</section>" +
        "</aside>" +
      "</div>";
  }

  // Endirim faizi (qiymət və endirimli qiymətdən).
  function currentPct(p) {
    var sale = Number(p.sale_price), price = Number(p.price);
    return sale && price && sale < price ? Math.round((1 - sale / price) * 100) : 0;
  }
  function round2(n) { return String(Math.round(n * 100) / 100); }
  // Faiz seçiləndə və ya qiymət yazılanda o biri qiyməti hesabla.
  // S.priceAnchor: istifadəçinin özünün yazdığı sahə ("price" və ya "sale_price").
  function applyPct() {
    var sel = root.querySelector("[data-pct]");
    if (!sel || !S.edit) return;
    var pct = Number(sel.value);
    var priceEl = root.querySelector('[data-prop="price"]'), saleEl = root.querySelector('[data-prop="sale_price"]');
    var price = parseFloat(String(S.edit.price).replace(",", ".")), sale = parseFloat(String(S.edit.sale_price).replace(",", "."));
    if (!pct) {
      // Endirim yoxdur: endirimli qiymət silinir (yalnız o yazılıbsa, əsas qiymətə keçir).
      if (!price && sale) { S.edit.price = String(sale); priceEl.value = S.edit.price; }
      S.edit.sale_price = ""; saleEl.value = "";
    } else if (S.priceAnchor === "sale_price" && sale) {
      S.edit.price = round2(sale / (1 - pct / 100)); priceEl.value = S.edit.price;
    } else if (price) {
      S.edit.sale_price = round2(price * (1 - pct / 100)); saleEl.value = S.edit.sale_price;
    } else if (sale) {
      S.edit.price = round2(sale / (1 - pct / 100)); priceEl.value = S.edit.price;
    }
    var pv = root.querySelector(".mc-price-preview");
    if (pv) pv.innerHTML = pricePreview(S.edit);
  }

  function pricePreview(p) {
    var sale = Number(p.sale_price), price = Number(p.price);
    var pct = sale && price && sale < price ? Math.round((1 - sale / price) * 100) : 0;
    return pct
      ? "<b>" + money(sale) + "</b><s>" + money(price) + '</s><span class="mc-badge">−' + pct + "%</span>"
      : "<b>" + (price ? money(price) : "Qiymət yoxdur") + "</b>";
  }

  function readEditForm() {
    var p = S.edit;
    root.querySelectorAll("[data-field]").forEach(function (el) {
      if (!el.disabled) p[el.dataset.field][el.dataset.lang] = el.value;
    });
    root.querySelectorAll("[data-prop]").forEach(function (el) { p[el.dataset.prop] = el.value; });
    root.querySelectorAll("[data-check]").forEach(function (el) { p[el.dataset.check] = el.checked; });
    var st = root.querySelector('input[name="mc-status"]:checked');
    if (st) p.status = st.value;
  }

  function saveProduct() {
    readEditForm();
    var p = S.edit;
    if (!p.name.az.trim()) { toast("Məhsulun adını AZ dilində yaz.", "err"); return; }
    if (!p.category) { toast("Kateqoriya seç.", "err"); return; }
    var body = JSON.parse(JSON.stringify(p));
    body.images = p.images.map(function (im) { return im.id; });
    busy(true);
    api("products", "POST", body).then(function (r) {
      busy(false);
      S.data.products = r.products;
      // Yadda saxlayandan sonra məhsullar siyahısına qayıt və həmin məhsulu qısa müddət işıqlandır.
      S.edit = null;
      S.view = "products";
      S.flashId = r.product && r.product.id;
      render();
      var row = S.flashId && root.querySelector('tr[data-id="' + S.flashId + '"]');
      if (row) {
        row.classList.add("mc-flash");
        row.scrollIntoView({ block: "center" });
        setTimeout(function () { row.classList.remove("mc-flash"); }, 2500);
      } else {
        window.scrollTo(0, 0);
      }
      if (r.error) toast("Yadda saxlandı, amma tərcümə alınmadı: " + r.error, "warn");
      else toast("Yadda saxlandı");
    }).catch(function (e) { busy(false); toast(e.message, "err"); });
  }

  // ========== SAYTIN MƏTNLƏRİ ==========
  var GROUPS = {
    nav: "Menyu (header)", footer: "Footer", home: "Ana səhifə", hero: "Ana səhifə — slaydlar",
    categories: "Ana səhifə — kateqoriyalar", furniture: "Mebel", furnitureCategoryNav: "Mebel kateqoriyaları",
    decking: "Decking", deckingSeriesNav: "Decking seriyaları", wallPanels: "Divar panelləri",
    wallSeriesNav: "Divar panelləri kateqoriyaları", parket: "Parket", parketSeriesNav: "Parket modelləri",
    laminat: "Laminat", laminatSeriesNav: "Laminat modelləri", spc: "SPC", products: "Məhsul səhifəsi", seo: "Google: səhifə başlıqları"
  };
  function groupOf(key) { return key.split(".")[0]; }
  function groupName(g) { return GROUPS[g] || g; }

  // Mətn qrupları səhifələrə görə: [səhifə, [[qrup, qısa ad], ...]]
  var TEXT_PAGES = [
    ["Ümumi", [["nav", "Menyu (yuxarı)"], ["footer", "Footer (aşağı)"], ["products", "Məhsul pəncərəsi"], ["common", "Digər"], ["seo", "Google başlıqları"]]],
    ["Ana səhifə", [["home", "Səhifənin mətnləri"], ["hero", "Slaydlar"], ["categories", "Kateqoriyalar"]]],
    ["Mebel", [["furniture", "Səhifənin mətnləri"], ["furnitureCategoryNav", "Kateqoriya menyusu"]]],
    ["Decking", [["decking", "Səhifənin mətnləri"], ["deckingSeriesNav", "Seriya menyusu"]]],
    ["SPC", [["spc", "Səhifənin mətnləri"]]],
    ["Divar panelləri", [["wallPanels", "Səhifənin mətnləri"], ["wallSeriesNav", "Kateqoriya menyusu"]]],
    ["Parket", [["parket", "Səhifənin mətnləri"], ["parketSeriesNav", "Model menyusu"]]],
    ["Laminat", [["laminat", "Səhifənin mətnləri"], ["laminatSeriesNav", "Model menyusu"]]]
  ];
  function textNav(groups, q) {
    var used = {};
    var btn = function (g, name) {
      used[g] = 1;
      return '<button type="button" data-group="' + esc(g) + '" class="' + (!q && g === S.textGroup ? "on" : "") + '">' + esc(name) + "</button>";
    };
    var html = TEXT_PAGES.map(function (pg) {
      var items = pg[1].filter(function (x) { return groups.indexOf(x[0]) >= 0; });
      if (!items.length) return "";
      return '<div class="mc-groups-sec">' + esc(pg[0]) + "</div>" + items.map(function (x) { return btn(x[0], x[1]); }).join("");
    }).join("");
    var rest = groups.filter(function (g) { return !used[g]; });
    if (rest.length) html += '<div class="mc-groups-sec">Digər</div>' + rest.map(function (g) { return btn(g, groupName(g)); }).join("");
    return html;
  }

  function viewTexts() {
    var rows = S.data.texts;
    var groups = [];
    rows.forEach(function (r) { var g = groupOf(r.key); if (groups.indexOf(g) < 0) groups.push(g); });
    if (!S.textGroup) S.textGroup = groups.indexOf("decking") >= 0 ? "decking" : groups[0];
    var q = S.textSearch.trim().toLowerCase();
    var shown = rows.filter(function (r) {
      if (q) return (r.az + " " + r.ru + " " + r.en).toLowerCase().indexOf(q) >= 0;
      return groupOf(r.key) === S.textGroup;
    });
    var dirty = Object.keys(S.textDirty).length;

    return '<div class="mc-head"><div><div class="mc-crumb">Saytın mətnləri</div><h1>' + esc(q ? "Axtarış: " + S.textSearch : groupName(S.textGroup)) + "</h1></div>" +
        '<button type="button" class="mc-btn gold" data-save-texts' + (dirty ? "" : " disabled") + ">Yadda saxla" + (dirty ? " (" + dirty + ")" : "") + "</button></div>" +
      '<div class="mc-cols texts">' +
        '<nav class="mc-groups" aria-label="Bölmələr">' +
          '<input type="search" class="mc-input mc-text-search" placeholder="Mətn axtar…" aria-label="Mətn axtar" value="' + esc(S.textSearch) + '">' +
          textNav(groups, q) +
        "</nav>" +
        '<section class="mc-card mc-texts">' +
          '<p class="mc-hint">Quş işarəsi olanda AZ mətni yadda saxlayanda avtomatik RU və EN-ə tərcümə olunur. İşarəni götürsən, RU və EN sahələri açılır və özün yaza bilərsən — saytda sənin yazdığın görünür.</p>' +
          (shown.length ? shown.map(textRow).join("") : '<div class="mc-empty">Heç nə tapılmadı.</div>') +
        "</section>" +
      "</div>";
  }

  // ========== YUXARI SLAYDLAR ==========
  // per: hər slaydın öz yazısı var (şəkil dəyişəndə yazı da dəyişir).
  var SLIDE_PAGES = [
    { file: "index.html", name: "Ana səhifə", per: true, count: 9, title: function (i) { return "hero.slide" + (i + 1) + ".title"; }, desc: function (i) { return "hero.slide" + (i + 1) + ".description"; } },
    { file: "mebel.html", name: "Mebel", per: true, count: 9, eyebrow: "furniture.kicker", buttons: ["furniture.heroCta", "furniture.originCta"], title: function (i) { return "furniture.slides." + i + ".title"; }, desc: function (i) { return "furniture.slides." + i + ".description"; } },
    { file: "decking.html", name: "Decking", eyebrow: "decking.eyebrow", title: "decking.pageTitle", desc: "decking.heroDescription", buttons: ["decking.collectionsCta", "decking.projectsCta"] },
    { file: "spc.html", name: "SPC", eyebrow: "spc.eyebrow", title: "spc.heroTitle", desc: "spc.heroText", buttons: ["spc.collectionsCta", "spc.aboutCta"] },
    { file: "divar-panelleri.html", name: "Divar panelləri", eyebrow: "wallPanels.kicker", title: "wallPanels.heroTitle", desc: "wallPanels.heroDescription", buttons: ["wallPanels.heroPanels", "wallPanels.consultation"] },
    { file: "parket.html", name: "Parket", eyebrow: "parket.eyebrow", title: "parket.heroTitle", desc: "parket.heroText", buttons: ["parket.modelsCta", "parket.technicalCta"] },
    { file: "laminat.html", name: "Laminat", eyebrow: "laminat.eyebrow", title: "laminat.heroTitle", desc: "laminat.heroText", buttons: ["laminat.modelsCta", "laminat.technicalCta"] }
  ];
  function textByKey(key) {
    return S.textDirty[key] || S.data.texts.filter(function (x) { return x.key === key; })[0] || null;
  }
  // Bir yazı sahəsi: AZ + (avtomatik deyilsə) RU / EN. Böyük yazıda Enter = yeni sətir (<br>).
  function slideField(key, label, big) {
    var d = textByKey(key);
    if (!d) return "";
    var auto = d.auto;
    var val = function (lang) { return String(d[lang] || "").replace(/<br\s*\/?>/gi, "\n"); };
    var area = function (lang, disabled) {
      var v = val(lang);
      var rows = Math.min(5, Math.max(big ? 2 : 2, v.split("\n").length, Math.ceil(v.length / 40)));
      return '<textarea class="mc-input' + (big ? " mc-big" : "") + (disabled ? " auto" : "") + '" rows="' + rows + '" data-tkey="' + esc(key) + '" data-tlang="' + lang + '" data-br="1"' +
        (disabled ? " disabled" : "") + ' aria-label="' + esc(label + " " + lang) + '">' + esc(v) + "</textarea>";
    };
    return '<div class="mc-trow mc-sfield' + (S.textDirty[key] ? " dirty" : "") + '">' +
      '<div class="mc-trow-head"><span class="mc-label">' + esc(label) + "</span>" + checkbox("tauto:" + key, auto, "Avtomatik tərcümə") + "</div>" +
      area("az", false) +
      (auto ? "" : '<div class="mc-grid2"><div><span class="mc-label">RU</span>' + area("ru", false) + '</div><div><span class="mc-label">EN</span>' + area("en", false) + "</div></div>") +
      "</div>";
  }
  // 9 yer: [{src, preview}] — boş yer src = "".
  function slideSlots(file) {
    return (S.data.slides && S.data.slides[file]) || [];
  }
  function slideImg(file, slot) {
    var it = slideSlots(file)[slot] || {};
    var n = slot + 1;
    if (!it.src) {
      return '<div class="mc-slide-img"><button type="button" class="mc-slide-add" data-sadd="' + slot + '">' +
        '<span class="mc-slide-no">' + n + "</span><b>+</b>Şəkil əlavə et</button></div>";
    }
    return '<div class="mc-slide-img"><div class="mc-slide-pic"><img loading="lazy" src="' + esc(it.preview || it.src) + '" alt="">' +
      '<span class="mc-slide-no">' + n + "</span></div>" +
      '<div class="mc-imgbtns"><button type="button" class="mc-btn small gold" data-sadd="' + slot + '">Şəkli dəyiş</button>' +
      '<button type="button" class="mc-btn small" data-sdel="' + slot + '">Sil</button></div></div>';
  }
  function saveSlides(file, slots, msg) {
    busy(true);
    api("slides", "POST", { file: file, slots: slots }).then(function (r) {
      busy(false); S.data.slides = r.slides; render(); toast(msg);
    }).catch(function (er) { busy(false); toast(er.message, "err"); });
  }
  function viewSlides() {
    if (!S.slidePage) S.slidePage = SLIDE_PAGES[0].file;
    var pg = SLIDE_PAGES.filter(function (x) { return x.file === S.slidePage; })[0] || SLIDE_PAGES[0];
    var slots = slideSlots(pg.file);
    var filled = slots.filter(function (x) { return x.src; }).length;
    var dirty = Object.keys(S.textDirty).length;
    var st = S.data.settings || {};
    var common = (pg.eyebrow ? slideField(pg.eyebrow, "Üstdəki kiçik yazı", false) : "") +
      (pg.per ? "" : slideField(pg.title, "Böyük yazı (başlıq)", true) + slideField(pg.desc, "Kiçik yazı (izah)", false)) +
      (pg.buttons || []).map(function (k, n) { return slideField(k, "Düymə " + (n + 1), false); }).join("");
    var body;
    if (pg.per) {
      var cards = [];
      for (var i = 0; i < 9; i++) {
        var on = slots[i] && slots[i].src;
        var f = slideField(pg.title(i), "Böyük yazı (başlıq)", true) + slideField(pg.desc(i), "Kiçik yazı (izah)", false);
        cards.push('<section class="mc-card mc-slide' + (on ? "" : " off") + '"><h2>Slayd ' + (i + 1) + (on ? "" : ' <span class="mc-status">boş yer — saytda görünmür</span>') + "</h2>" +
          '<div class="mc-slide-row">' + slideImg(pg.file, i) + '<div class="mc-slide-texts">' + (f || '<p class="mc-hint">Bu slaydın yazısı yoxdur.</p>') + "</div></div></section>");
      }
      body = '<p class="mc-hint mc-slide-hint">9 yer var. Saytda yalnız şəkli olan slaydlar görünür (indi: ' + filled + '). Hər yerin öz yazısı var — şəkil dəyişəndə yazı da dəyişir.</p>' +
        cards.join("") +
        (common ? '<section class="mc-card"><h2>Bütün slaydlarda eyni qalan yazılar</h2>' + common + "</section>" : "");
    } else {
      body = '<section class="mc-card"><h2>Slayd şəkilləri (' + filled + " / 9)</h2>" +
          '<p class="mc-hint">9 yer var. Neçə şəkil qoysanız, saytda o qədər slayd olur; bir şəkil olanda tək şəkil göstərilir. Yazı bütün şəkillərdə eynidir.</p>' +
          '<div class="mc-slide-grid">' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return slideImg(pg.file, k); }).join("") + "</div></section>" +
        '<section class="mc-card"><h2>Yazılar</h2>' + common + "</section>";
    }
    return '<div class="mc-head"><div><div class="mc-crumb">Yuxarı slaydlar</div><h1>' + esc(pg.name) + "</h1></div>" +
        '<button type="button" class="mc-btn gold" data-save-texts' + (dirty ? "" : " disabled") + ">Yadda saxla" + (dirty ? " (" + dirty + ")" : "") + "</button></div>" +
      '<div class="mc-cols texts">' +
        '<nav class="mc-groups" aria-label="Səhifələr">' +
          '<div class="mc-groups-sec">Səhifələr</div>' +
          SLIDE_PAGES.map(function (x) {
            return '<button type="button" data-spage="' + esc(x.file) + '" class="' + (x.file === pg.file ? "on" : "") + '">' + esc(x.name) + "</button>";
          }).join("") +
          '<div class="mc-groups-sec">Sürət</div>' +
          '<div class="mc-speed">' +
            '<label class="mc-label" for="mc-sp-hero">Yuxarı slaydlar (saniyə)</label><input id="mc-sp-hero" class="mc-input" type="number" min="2" max="60" data-speed="hero_speed" value="' + esc(st.hero_speed) + '">' +
            '<label class="mc-label" for="mc-sp-proj">Layihə karuseli (saniyə, 0 = dayanıq)</label><input id="mc-sp-proj" class="mc-input" type="number" min="0" max="60" data-speed="project_speed" value="' + esc(st.project_speed) + '">' +
            '<label class="mc-label" for="mc-sp-prod">Ana səhifə: məhsul kolajı — bir kartın keçmə vaxtı (saniyə, çox = yavaş)</label><input id="mc-sp-prod" class="mc-input" type="number" min="1" max="60" data-speed="products_speed" value="' + esc(st.products_speed || 3) + '">' +
            '<button type="button" class="mc-btn small gold" data-save-speed>Sürəti saxla</button>' +
          "</div>" +
        "</nav>" +
        '<div class="mc-slides">' + body + "</div>" +
      "</div>";
  }

  function textRow(r) {
    var d = S.textDirty[r.key] || r;
    var auto = d.auto;
    var longest = Math.max(d.az.length, d.ru.length, d.en.length);
    var rows = Math.min(8, Math.max(1, Math.ceil(longest / 26)));
    var field = function (lang, disabled) {
      return '<textarea class="mc-input' + (disabled ? " auto" : "") + '" rows="' + rows + '" data-tkey="' + esc(r.key) + '" data-tlang="' + lang + '"' +
        (disabled ? " disabled" : "") + ' aria-label="' + esc(r.key + " " + lang) + '">' + esc(d[lang]) + "</textarea>";
    };
    return '<div class="mc-trow' + (S.textDirty[r.key] ? " dirty" : "") + '">' +
      '<div class="mc-trow-head"><code>' + esc(r.key.split(".").slice(1).join(".") || r.key) + "</code>" +
        checkbox("tauto:" + r.key, auto, "Avtomatik tərcümə") + "</div>" +
      '<div class="mc-grid3"><div><span class="mc-label">AZ</span>' + field("az", false) + "</div>" +
        '<div><span class="mc-label">RU · ' + (auto ? "avtomatik" : "əl ilə") + "</span>" + field("ru", auto) + "</div>" +
        '<div><span class="mc-label">EN · ' + (auto ? "avtomatik" : "əl ilə") + "</span>" + field("en", auto) + "</div></div>" +
      "</div>";
  }

  function dirtyRow(key) {
    if (!S.textDirty[key]) {
      var r = S.data.texts.filter(function (x) { return x.key === key; })[0];
      S.textDirty[key] = JSON.parse(JSON.stringify(r));
    }
    return S.textDirty[key];
  }

  function saveTexts() {
    var changes = Object.keys(S.textDirty).map(function (k) { return S.textDirty[k]; });
    if (!changes.length) return;
    busy(true);
    api("texts", "POST", { changes: changes }).then(function (r) {
      busy(false);
      var byKey = {};
      r.rows.forEach(function (x) { byKey[x.key] = x; });
      S.data.texts = S.data.texts.map(function (x) { return byKey[x.key] || x; });
      S.textDirty = {};
      render();
      if (r.error) toast("Yadda saxlandı, amma tərcümə alınmadı: " + r.error, "warn");
      else toast("Mətnlər yadda saxlandı");
    }).catch(function (e) { busy(false); toast(e.message, "err"); });
  }

  // ========== ŞƏKİLLƏR ==========
  var FILE_NAMES = {
    "index.html": "Ana səhifə", "mebel.html": "Mebel", "decking.html": "Decking", "divar-panelleri.html": "Divar panelləri",
    "parket.html": "Parket", "laminat.html": "Laminat", "spc.html": "SPC", "header.js": "Header (bütün səhifələr)",
    "style.css": "Ümumi dizayn (fon şəkilləri)", "decking-layiheler.html": "Decking layihələri"
  };
  function fileName(f) { return FILE_NAMES[f] || f.replace(".html", ""); }

  function viewImages() {
    var imgs = S.data.images;
    var files = [];
    imgs.forEach(function (i) { var f = i.page || i.file; if (files.indexOf(f) < 0) files.push(f); });
    var ORDER = ["index.html", "header.js", "mebel.html", "decking.html", "decking-layiheler.html", "divar-panelleri.html", "parket.html", "laminat.html", "spc.html", "style.css"];
    var rank = function (f) { var i = ORDER.indexOf(f); return i < 0 ? 100 : i; };
    files.sort(function (a, b) { return rank(a) - rank(b) || (a < b ? -1 : 1); });
    if (!S.imageFile || files.indexOf(S.imageFile) < 0) S.imageFile = files[0];
    var shown = imgs.filter(function (i) { return (i.page || i.file) === S.imageFile; });
    var ROLES = [
      ["bg", "Yuxarıdakı böyük fon şəkli", "Səhifə açılan kimi ən yuxarıda görünən şəkil."],
      ["slide", "Slayd şəkilləri", "Yuxarıda növbə ilə dəyişən şəkillər."],
      ["card", "Kart şəkilləri", "Bölmələrə / seriyalara aparan kartlar."],
      ["detail", "Əsas şəkil (Üstünlüklər bölməsi)", "Rəng seçilməyəndə ortada görünən şəkil."],
      ["about", "Məlumat bölməsinin şəkli", "Haqqımızda / məlumat hissəsindəki şəkil."],
      ["project", "Layihə şəkilləri", "Səhifədəki layihə kartları."],
      ["logo", "Loqo", "Saytın yuxarısındakı loqo."],
      ["other", "Digər şəkillər", ""]
    ];
    var card = function (i, n, title) {
      var src = i.override || i.preview;
      return '<div class="mc-imgcard">' +
        '<div class="mc-imgbox"><img loading="lazy" src="' + esc(src) + '" alt=""></div>' +
        '<div class="mc-imgmeta"><span title="' + esc(i.original) + '"><b>' + esc(title) + " " + n + "</b>" + (i.alt ? " · " + esc(i.alt) : "") + "</span>" +
          (i.override ? '<span class="mc-status publish">dəyişdirilib</span>' : "") + "</div>" +
        '<div class="mc-imgbtns"><button type="button" class="mc-btn small gold" data-replace="' + esc(i.key) + '">Şəkli dəyiş</button>' +
          (i.override ? '<button type="button" class="mc-btn small" data-restore="' + esc(i.key) + '">Əvvəlkinə qaytar</button>' : "") + "</div>" +
        "</div>";
    };
    var SHORT = { bg: "Fon", slide: "Slayd", card: "Kart", detail: "Əsas şəkil", about: "Şəkil", project: "Layihə", logo: "Loqo", other: "Şəkil" };
    var groupsHtml = ROLES.map(function (r) {
      var list = shown.filter(function (i) { return (i.role || "other") === r[0]; });
      if (!list.length) return "";
      if (r[0] === "slide" || (r[0] === "bg" && S.imageFile === "decking.html")) {
        return '<section class="mc-card mc-imggroup"><div class="mc-card-head"><h2>' + esc(r[1]) + "</h2></div>" +
          '<p class="mc-hint">Bu şəkillər indi <b>Yuxarı slaydlar</b> bölməsində idarə olunur (əlavə et, dəyiş, sil).</p>' +
          '<button type="button" class="mc-btn small gold" data-go="slides" data-gopage="' + esc(S.imageFile) + '">Yuxarı slaydlara keç →</button></section>';
      }
      return '<section class="mc-card mc-imggroup"><div class="mc-card-head"><h2>' + esc(r[1]) + " (" + list.length + ")</h2>" +
        (r[2] ? '<span class="mc-hint">' + esc(r[2]) + "</span>" : "") + "</div>" +
        '<div class="mc-imgs">' + list.map(function (i, n) { return card(i, list.length > 1 ? n + 1 : "", SHORT[r[0]]); }).join("") + "</div></section>";
    }).join("");
    return '<div class="mc-head"><div><div class="mc-crumb">Şəkillər və kartlar</div><h1>' + esc(fileName(S.imageFile || "")) + "</h1></div></div>" +
      '<div class="mc-cols texts">' +
        '<nav class="mc-groups" aria-label="Səhifələr">' + files.map(function (f) {
          return '<button type="button" data-ifile="' + esc(f) + '" class="' + (f === S.imageFile ? "on" : "") + '">' + esc(fileName(f)) + "</button>";
        }).join("") + "</nav>" +
        '<div class="mc-imggroups">' +
          cardsEditor(S.imageFile) +
          '<p class="mc-hint">“Şəkli dəyiş” bas və yeni şəkli yüklə — dərhal saytda görünür. Məhsul və layihə şəkilləri öz bölmələrindədir.</p>' +
          groupsHtml +
        "</div>" +
      "</div>";
  }

  // Səhifə kartlarının adı, təsviri (3 dildə), sırası və gizlədilməsi.
  function cardsEditor(page) {
    var list = (S.data.cards || {})[page];
    if (!list || !list.length) return "";
    var rows = list.map(function (c, i) {
      var inp = function (f, l, ph) {
        return '<input class="mc-input" data-kf="' + f + "." + l + '" placeholder="' + ph + " " + l.toUpperCase() + '" value="' + esc((c[f] || {})[l] || "") + '">';
      };
      var st = c.state || "open";
      return '<div class="mc-cardrow' + (st !== "open" ? " is-hidden" : "") + '" data-href="' + esc(c.href) + '">' +
        '<div class="mc-cardrow-head"><b>' + (i + 1) + ".</b> <span>" + esc(c.href.replace(".html", "")) + "</span>" +
          '<button type="button" class="mc-icon" data-kmove="' + i + ':-1" aria-label="Yuxarı"' + (i === 0 ? " disabled" : "") + ">↑</button>" +
          '<button type="button" class="mc-icon" data-kmove="' + i + ':1" aria-label="Aşağı"' + (i === list.length - 1 ? " disabled" : "") + ">↓</button>" +
          '<select class="mc-input mc-cardstate" data-kf="state">' +
            [["open", "✓ Açıq"], ["soon", "⏳ Bağlı — “Tezliklə”"], ["hidden", "✕ Gizli"]].map(function (o) {
              return '<option value="' + o[0] + '"' + (st === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
            }).join("") + "</select></div>" +
        '<div class="mc-cardrow-grid">' + ["az", "ru", "en"].map(function (l) { return inp("title", l, "Ad"); }).join("") +
          (c.hasDesc === false ? "" : ["az", "ru", "en"].map(function (l) { return inp("desc", l, "Təsvir"); }).join("")) + "</div></div>";
    }).join("");
    return '<section class="mc-card"><div class="mc-card-head"><h2>Kartlar: ad, təsvir və sıra</h2>' +
      '<button type="button" class="mc-btn small gold" data-save-cards="' + esc(page) + '">Kartları yadda saxla</button></div>' +
      '<p class="mc-hint">Kartın adını və qısa yazısını 3 dildə dəyişin, oxlarla sıranı dəyişin. <b>Açıq</b> — normal işləyir. <b>Bağlı</b> — kart görünür, amma basılmır və üstündə “Tezliklə” yazılır. <b>Gizli</b> — kart saytda görünmür. Şəkli aşağıdakı “Kart şəkilləri” bölməsindən dəyişin.</p>' +
      '<div class="mc-cardrows">' + rows + "</div></section>";
  }
  function readCards(page) {
    var list = S.data.cards[page];
    root.querySelectorAll(".mc-cardrow").forEach(function (row, i) {
      var c = list[i];
      row.querySelectorAll("[data-kf]").forEach(function (el) {
        if (el.dataset.kf === "state") { c.state = el.value; return; }
        var p = el.dataset.kf.split(".");
        c[p[0]] = c[p[0]] || {};
        c[p[0]][p[1]] = el.value.trim();
      });
    });
    return list;
  }

  function setImage(key, url) {
    busy(true);
    api("images", "POST", { key: key, url: url }).then(function (r) {
      busy(false); S.data.images = r.images; render(); toast(url ? "Şəkil dəyişdirildi" : "Əvvəlki şəkil qaytarıldı");
    }).catch(function (e) { busy(false); toast(e.message, "err"); });
  }

  // ========== LAYİHƏLƏR ==========
  function viewProjects() {
    if (!S.projects) S.projects = JSON.parse(JSON.stringify(S.data.projects));
    var items = S.projects.map(function (it, i) {
      var thumb = it.type === "video" ? it.poster : it.src;
      var gal = it.gallery || [];
      return '<div class="mc-proj">' +
        '<div class="mc-proj-media">' + (thumb ? '<img src="' + esc(thumb) + '" alt="">' : '<span class="mc-noimg"></span>') +
          (it.type === "video" ? '<span class="mc-play">▶</span>' : "") + "</div>" +
        '<div class="mc-proj-body">' +
          '<div class="mc-grid3">' + LANGS.map(function (l) {
            return '<div><span class="mc-label">Ad ' + l.toUpperCase() + '</span><input class="mc-input" data-ptitle="' + i + '" data-plang="' + l + '" value="' + esc(it.title[l] || "") + '"></div>';
          }).join("") + "</div>" +
          '<div class="mc-proj-gal"><span class="mc-label">Bu layihənin şəkilləri (' + (gal.length + 1) + ")</span>" +
            '<div class="mc-proj-thumbs">' + gal.map(function (u, j) {
              return '<span class="mc-proj-th"><img src="' + esc(u) + '" alt=""><button type="button" data-pgrm="' + i + ":" + j + '" aria-label="Sil">×</button></span>';
            }).join("") +
            '<button type="button" class="mc-btn small" data-pgadd="' + i + '">+ Bu layihəyə şəkil əlavə et</button></div></div>' +
          '<div class="mc-proj-sec"><span class="mc-label">Bölmə</span><select class="mc-input" data-psec="' + i + '">' +
            (S.data.sections || []).map(function (sec) {
              return '<option value="' + esc(sec.id) + '"' + ((it.section || "decking") === sec.id ? " selected" : "") + ">" + esc(label(sec.labelKey) || sec.id) + "</option>";
            }).join("") + "</select></div>" +
          projProducts(it, i) +
          '<div class="mc-proj-actions">' +
            '<button type="button" class="mc-icon" data-pmove="' + i + ':-1" aria-label="Yuxarı">↑</button>' +
            '<button type="button" class="mc-icon" data-pmove="' + i + ':1" aria-label="Aşağı">↓</button>' +
            (it.type === "video" ? '<button type="button" class="mc-btn small" data-poster="' + i + '">Örtük şəkli</button>' : "") +
            (i > 0 ? '<button type="button" class="mc-btn small" data-pmerge="' + i + '" title="Bu layihənin şəkillərini yuxarıdakı layihəyə köçür">↑ Yuxarıdakı layihəyə birləşdir</button>' : "") +
            '<button type="button" class="mc-link danger" data-prm="' + i + '">Sil</button>' +
          "</div></div></div>";
    }).join("");
    return '<div class="mc-head"><div><div class="mc-crumb">Layihələr</div><h1>Layihələr</h1></div>' +
        '<button type="button" class="mc-btn gold" data-save-projects>Yadda saxla</button></div>' +
      '<section class="mc-card"><p class="mc-hint">Bu şəkil və videolar Decking səhifəsindəki “Həyata keçirdiyimiz layihələr” slayderində və layihələr səhifəsində görünür. Sıranı oxlarla dəyiş.</p>' +
        '<div class="mc-proj-add"><button type="button" class="mc-btn" data-padd="image">+ Yeni layihə (şəkillər)</button><button type="button" class="mc-btn" data-padd="video">+ Video əlavə et</button></div>' +
        (items || '<div class="mc-empty">Hələ layihə yoxdur.</div>') +
      "</section>";
  }

  // Layihədə istifadə olunan məhsullar: seçilmişlər (×) + əlavə etmək üçün siyahı.
  function projProducts(it, i) {
    var ids = it.products || [];
    var all = S.data.products || [];
    var label = function (p) { return (p.name.az || "—") + (p.code ? " · " + p.code : ""); };
    var chips = ids.map(function (id) {
      var p = all.filter(function (x) { return x.id === id; })[0];
      if (!p) return "";
      return '<span class="mc-chip">' + esc(label(p)) + (p.stock === "out" ? ' <span class="mc-stock-tag out">BİTİB</span>' : "") +
        '<button type="button" data-pprm="' + i + ":" + id + '" aria-label="Götür">×</button></span>';
    }).join("");
    var opts = all.filter(function (p) { return ids.indexOf(p.id) < 0; }).map(function (p) {
      return '<option value="' + p.id + '">' + esc(label(p)) + "</option>";
    }).join("");
    return '<div class="mc-proj-prods"><span class="mc-label">Bu layihədə istifadə olunan məhsul(lar)</span>' +
      '<div class="mc-chips">' + chips +
        '<select class="mc-input mc-chip-add" data-ppadd="' + i + '"><option value="">+ Məhsul əlavə et…</option>' + opts + "</select>" +
      "</div></div>";
  }

  function readProjects() {
    root.querySelectorAll("[data-ptitle]").forEach(function (el) {
      S.projects[Number(el.dataset.ptitle)].title[el.dataset.plang] = el.value;
    });
    root.querySelectorAll("[data-psec]").forEach(function (el) {
      S.projects[Number(el.dataset.psec)].section = el.value;
    });
  }

  // ========== PARAMETRLƏR ==========
  // Rənglər: saytda görünən rəng dairəsi/düyməsi və adı (3 dildə).
  function colorsCard() {
    var rows = (S.data.colors || []).map(function (c) {
      var name = c.labelKey ? { az: label(c.labelKey) || c.id, ru: labelLang(c.labelKey, "ru"), en: labelLang(c.labelKey, "en") } : (c.label || {});
      return '<div class="mc-colorrow" data-cid="' + esc(c.id) + '"' + (c.labelKey ? ' data-base="1"' : "") + ">" +
        '<input type="color" class="mc-colorpick" data-cf="hex" value="' + esc(c.hex) + '" aria-label="Rəng">' +
        ["az", "ru", "en"].map(function (l) {
          return '<input class="mc-input" data-cf="' + l + '" placeholder="Ad ' + l.toUpperCase() + '" value="' + esc(name[l] || "") + '">';
        }).join("") +
        '<button type="button" class="mc-link danger" data-cdel="' + esc(c.id) + '">Sil</button>' +
        "</div>";
    }).join("");
    return '<section class="mc-card"><div class="mc-card-head"><h2>Rənglər</h2>' +
        '<button type="button" class="mc-btn small gold" data-save-colors>Rəngləri yadda saxla</button></div>' +
      '<p class="mc-hint">Rəngin dairəsinə basıb çaları dəyişin, adlarını düzəldin və “Rəngləri yadda saxla” basın. Saytdakı rəng düymələri və məhsul kartları dərhal yenilənir. Yeni rəng məhsul formasında əlavə olunur.</p>' +
      '<div class="mc-colorrows">' + rows + "</div></section>";
  }
  function labelLang(key, l) {
    var all = (S.data.texts || []).filter(function (r) { return r.key === key; })[0];
    return all ? all[l] : "";
  }

  function viewSettings() {
    var s = S.data.settings;
    var f = function (id, title, val, extra, cls) {
      return '<div' + (cls ? ' class="' + cls + '"' : "") + '><label class="mc-label" for="mc-s-' + id + '">' + title + '</label><input id="mc-s-' + id + '" class="mc-input" data-set="' + id + '" value="' + esc(val) + '"' + (extra || "") + "></div>";
    };
    return '<div class="mc-head"><h1>Parametrlər</h1><button type="button" class="mc-btn gold" data-save-settings>Yadda saxla</button></div>' +
      '<div class="mc-cols"><div class="mc-col-main">' +
        '<section class="mc-card"><h2>Əlaqə</h2><div class="mc-grid2">' +
          f("whatsapp", "WhatsApp nömrəsi (“Bizə yazın” buraya gedir)", s.whatsapp) +
          f("email", "E-poçt", s.email) +
          f("phone1", "Telefon 1", s.phone1) +
          f("phone2", "Telefon 2", s.phone2) +
          f("map_url", "Xəritə linki", s.map_url, "", "span2") +
        "</div></section>" +
        '<section class="mc-card"><h2>Sosial şəbəkələr (saytın aşağısında “Bizi izləyin”)</h2><p class="mc-hint">Hər işarəyə basanda açılacaq link. Hələ səhifəniz yoxdursa, montcada.az qalsın.</p><div class="mc-grid2">' +
          f("instagram", "Instagram", s.instagram) +
          f("facebook", "Facebook", s.facebook) +
          f("tiktok", "TikTok", s.tiktok) +
          f("linkedin", "LinkedIn", s.linkedin) +
        "</div></section>" +
        '<section class="mc-card"><h2>Slayd sürəti</h2><p class="mc-hint">Slaydların sürəti indi <b>Yuxarı slaydlar</b> bölməsindədir.</p></section>' +
        '<section class="mc-card"><h2>Sayt ikonu (brauzer vərəqindəki kiçik loqo)</h2>' +
          '<p class="mc-hint">Brauzer vərəqində, telefonda saytı ana ekrana əlavə edəndə və Google axtarışında saytın yanında görünən kiçik şəkil. Kvadrat şəkil seçin (ən azı 512×512 piksel, PNG yaxşıdır). Loqonun yalnız işarəsini (yazısız) seçmək daha yaxşı görünür.</p>' +
          '<div class="mc-icon-row">' +
            (s.site_icon_url ? '<img class="mc-icon-prev" src="' + esc(s.site_icon_url) + '" alt="">' : '<div class="mc-icon-prev empty">W</div>') +
            '<button type="button" class="mc-btn gold" data-site-icon>' + (s.site_icon ? "İkonu dəyiş" : "İkon seç") + "</button>" +
            (s.site_icon ? '<button type="button" class="mc-btn" data-site-icon-del>Sil</button>' : "") +
          "</div></section>" +
        '<section class="mc-card"><h2>Saytın rəngi</h2>' +
          '<p class="mc-hint">Bütün saytın fon rəngi. İstənilən vaxt dəyişmək olar.</p>' +
          '<div class="mc-theme-pick">' +
            '<button type="button" class="mc-theme-opt' + ((s.site_theme || "light") !== "dark" ? " on" : "") + '" data-sitetheme="light"><span style="background:#f6f1e9;border-color:#d6cab8"></span>Açıq krem</button>' +
            '<button type="button" class="mc-theme-opt' + (s.site_theme === "dark" ? " on" : "") + '" data-sitetheme="dark"><span style="background:#07140f"></span>Tünd yaşıl</button>' +
          "</div></section>" +
        importCard() +
        colorsCard() +
        '<section class="mc-card"><h2>Avtomatik tərcümə</h2>' +
          '<p class="mc-hint">Sahə boş qalsa, pulsuz tərcümə (MyMemory) işləyir: açar lazım deyil, gündə təxminən 50 000 simvol. Daha keyfiyyətli tərcümə üçün Google (AIza…) və ya DeepL açarı yaza bilərsiniz. Qeyd: DeepL Rusiyadakı serverlərdə işləmir.</p>' +
          f("deepl_key", "Tərcümə açarı (Google və ya DeepL)", s.deepl_key, ' autocomplete="off" placeholder="AIza… və ya xxxxxxxx-xxxx-…:fx"') +
          '<div class="mc-row-btns"><button type="button" class="mc-btn" data-test-deepl>Tərcüməni yoxla</button>' +
          '<span class="mc-hint">' + (s.deepl_set ? "Açar yazılıb." : "Açar yoxdur — pulsuz tərcümə işləyir.") + "</span></div>" +
        "</section>" +
      "</div></div>";
  }

  // ---------- hadisələr ----------
  function after() {
    var search = root.querySelector(".mc-search");
    if (search) search.addEventListener("input", function () {
      S.search = search.value;
      var pos = search.selectionStart;
      render();
      var s2 = root.querySelector(".mc-search"); s2.focus(); s2.setSelectionRange(pos, pos);
    });
    var tsearch = root.querySelector(".mc-text-search");
    if (tsearch) tsearch.addEventListener("input", function () {
      S.textSearch = tsearch.value;
      var pos = tsearch.selectionStart;
      render();
      var t2 = root.querySelector(".mc-text-search"); t2.focus(); t2.setSelectionRange(pos, pos);
    });
    bindProductDrag();
    bindImageDrag();
  }

  root.addEventListener("change", function (e) {
    var el = e.target;
    if (el.hasAttribute && el.hasAttribute("data-pct")) { applyPct(); return; }
    // Kateqoriya decking ↔ digər bölmə arasında dəyişəndə rəng bloku yenilənir.
    if (el.dataset && el.dataset.prop === "category" && S.view === "edit") {
      var was = sectionOf(S.edit.category);
      readEditForm();
      if ((was === "decking") !== (sectionOf(S.edit.category) === "decking")) render();
      return;
    }
    if (el.dataset && el.dataset.ppadd !== undefined && el.value) {
      readProjects();
      var it = S.projects[Number(el.dataset.ppadd)];
      it.products = (it.products || []).concat([Number(el.value)]);
      render();
    }
  });

  root.addEventListener("input", function (e) {
    var el = e.target;
    if (el.dataset.tkey) {
      var d = dirtyRow(el.dataset.tkey);
      d[el.dataset.tlang] = el.dataset.br ? el.value.replace(/\r?\n/g, "<br>") : el.value;
      el.closest(".mc-trow").classList.add("dirty");
      var btn = root.querySelector("[data-save-texts]");
      var n = Object.keys(S.textDirty).length;
      btn.disabled = false; btn.textContent = "Yadda saxla (" + n + ")";
    }
    if (el.dataset.prop === "price" || el.dataset.prop === "sale_price") {
      // qiymət önizləməsini yenilə (səhifəni yenidən çəkmədən, fokus itməsin)
      S.edit[el.dataset.prop] = el.value;
      S.priceAnchor = el.dataset.prop;
      var psel = root.querySelector("[data-pct]");
      if (psel && Number(psel.value)) {
        applyPct(); // faiz seçilibsə, o biri qiymət dərhal yenilənir
      } else if (psel) {
        psel.value = String(currentPct(S.edit)); // iki qiyməti əllə yazanda faiz özü görünür
      }
      var pv = root.querySelector(".mc-price-preview");
      if (pv) pv.innerHTML = pricePreview(S.edit);
    }
  });

  root.addEventListener("click", function (e) {
    var t = e.target.closest("button, a");
    if (!t || !root.contains(t) || S.busy) return;
    var d = t.dataset;

    if (d.go) {
      if ((S.view === "texts" || S.view === "slides") && Object.keys(S.textDirty).length && !confirm("Yadda saxlanmamış mətnlər var. Çıxılsın?")) return;
      if (d.go === "texts" || d.go === "slides") S.textDirty = {};
      if (d.go === "projects") S.projects = null;
      if (d.gopage) S.slidePage = d.gopage;
      S.view = d.go; render(); window.scrollTo(0, 0); return;
    }
    // Məhsullar
    if (d.filter) { S.filter = d.filter; S.subFilter = ""; render(); return; }
    if (d.sub !== undefined) { S.subFilter = d.sub; render(); return; }
    if (t.hasAttribute("data-new")) { S.priceAnchor = null; S.edit = newProduct(); S.view = "edit"; render(); window.scrollTo(0, 0); return; }
    if (d.edit) {
      var p = S.data.products.filter(function (x) { return String(x.id) === d.edit; })[0];
      S.priceAnchor = null; S.edit = JSON.parse(JSON.stringify(p)); S.view = "edit"; render(); window.scrollTo(0, 0); return;
    }
    if (d.del) {
      var pd = S.data.products.filter(function (x) { return String(x.id) === d.del; })[0];
      if (!confirm("“" + pd.name.az + "” silinsin? Bunu geri qaytarmaq olmur.")) return;
      busy(true);
      api("products/" + d.del, "DELETE").then(function (r) { busy(false); S.data.products = r.products; render(); toast("Məhsul silindi"); })
        .catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (d.move) {
      var id = Number(t.closest("tr").dataset.id);
      var vis = visibleProducts().map(function (x) { return x.id; });
      var i = vis.indexOf(id), j = i + Number(d.move);
      if (j < 0 || j >= vis.length) return;
      vis.splice(i, 1); vis.splice(j, 0, id);
      saveOrder(mergeOrder(vis)); return;
    }
    if (d.check) {
      if (d.check === "order-auto") {
        var to = !S.data.orderAuto;
        if (to && !confirm("Avtomatik sıralamaya keçilsin? Saytda məhsullar yükləndiyi ardıcıllıqla görünəcək.\n\nSizin qurduğunuz sıra silinmir — quş işarəsini yenidən götürsəniz, həmin sıra geri qayıdacaq.")) return;
        busy(true);
        api("order", "POST", { auto: to }).then(function (r) {
          busy(false); S.data.orderAuto = r.orderAuto; S.data.products = r.products; render();
        }).catch(function (er) { busy(false); toast(er.message, "err"); });
        return;
      }
      if (d.check.indexOf("auto:") === 0) {
        readEditForm();
        var f = d.check.slice(5);
        S.edit[f + "_auto"] = !S.edit[f + "_auto"];
        render(); return;
      }
      if (d.check.indexOf("tauto:") === 0) {
        var row = dirtyRow(d.check.slice(6));
        row.auto = !row.auto;
        render(); return;
      }
    }
    // Məhsul forması
    // Siyahıdan birbaşa: məhsulun şəklindən rəng götür və dərhal yadda saxla.
    if (d.listpick) {
      var lp = S.data.products.filter(function (x) { return String(x.id) === d.listpick; })[0];
      if (!lp || !lp.images.length) return;
      pickColorFromImages(lp.images, function (hex) {
        var body = JSON.parse(JSON.stringify(lp));
        body.color_hex = hex;
        body.images = lp.images.map(function (im) { return im.id; });
        busy(true);
        api("products", "POST", body).then(function (r) {
          busy(false); S.data.products = r.products; render(); toast("Rəng yadda saxlandı");
        }).catch(function (e) { busy(false); toast(e.message, "err"); });
      });
      return;
    }
    if (d.pickimg && S.view === "edit") {
      readEditForm();
      pickColorFromImages(S.edit.images, function (hex) {
        if (d.pickimg === "own") { S.edit.color_hex = hex; render(); toast("Rəng şəkildən götürüldü"); }
        else {
          var nc = root.querySelector('[data-nc="hex"]');
          if (nc) nc.value = hex;
        }
      });
      return;
    }
    if (d.owncolor !== undefined && S.view === "edit") { readEditForm(); S.edit.color_hex = d.owncolor; render(); return; }
    if (d.color !== undefined && S.view === "edit") { readEditForm(); S.edit.color = d.color; render(); return; }
    if (t.hasAttribute("data-add-color")) { root.querySelector(".mc-newcolor").hidden = false; return; }
    if (t.hasAttribute("data-save-color")) {
      var nc = {};
      root.querySelectorAll("[data-nc]").forEach(function (el) { nc[el.dataset.nc] = el.value.trim(); });
      if (!nc.az) { toast("Rəngin adını yaz.", "err"); return; }
      var cid = nc.az.toLowerCase().replace(/[əƏ]/g, "e").replace(/[ıİ]/g, "i").replace(/[öÖ]/g, "o").replace(/[üÜ]/g, "u")
        .replace(/[şŞ]/g, "s").replace(/[çÇ]/g, "c").replace(/[ğĞ]/g, "g").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || ("reng-" + Date.now());
      var extra = S.data.colors.map(function (c) { return { id: c.id, hex: c.hex, label: c.labelKey ? { az: label(c.labelKey) || c.id, ru: labelLang(c.labelKey, "ru"), en: labelLang(c.labelKey, "en") } : c.label }; });
      extra.push({ id: cid, hex: nc.hex, label: { az: nc.az, ru: nc.ru || nc.az, en: nc.en || nc.az } });
      readEditForm();
      busy(true);
      api("colors", "POST", { colors: extra }).then(function (r) {
        busy(false); S.data.colors = r.colors; S.edit.color = cid; render(); toast("Rəng əlavə olundu");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (t.hasAttribute("data-add-images")) {
      readEditForm();
      media({ title: "Məhsul şəkilləri", multiple: true }, function (sel) {
        sel.forEach(function (a) {
          var sizes = a.sizes || {};
          S.edit.images.push({ id: a.id, url: (sizes.large || sizes.full || a).url, thumb: (sizes.medium_large || sizes.medium || sizes.full || a).url });
        });
        render();
      });
      return;
    }
    if (d.rmimg !== undefined) { readEditForm(); S.edit.images.splice(Number(d.rmimg), 1); render(); return; }
    if (t.hasAttribute("data-save-product")) { saveProduct(); return; }
    // Mətnlər
    if (d.group) { S.textGroup = d.group; S.textSearch = ""; render(); window.scrollTo(0, 0); return; }
    if (t.hasAttribute("data-save-texts")) { saveTexts(); return; }
    // Şəkillər
    if (d.ifile) { S.imageFile = d.ifile; render(); return; }
    if (d.spage) { S.slidePage = d.spage; render(); window.scrollTo(0, 0); return; }
    if (d.sadd !== undefined || d.sdel !== undefined) {
      var sfile = S.slidePage || "index.html";
      var cur = slideSlots(sfile).map(function (x) { return x.src || ""; });
      while (cur.length < 9) cur.push("");
      if (d.sdel !== undefined) {
        if (cur.filter(Boolean).length < 2) { toast("Ən azı bir şəkil qalmalıdır", "err"); return; }
        if (!confirm("Bu slayd şəkli silinsin?")) return;
        cur[Number(d.sdel)] = "";
        saveSlides(sfile, cur, "Slayd silindi");
        return;
      }
      media({ title: "Slayd şəkli seç" }, function (sel) {
        if (!sel[0]) return;
        cur[Number(d.sadd)] = sel[0].url;
        saveSlides(sfile, cur, "Slayd şəkli yadda saxlandı");
      });
      return;
    }
    if (t.hasAttribute("data-save-speed")) {
      var sp = {};
      root.querySelectorAll("[data-speed]").forEach(function (el) { sp[el.dataset.speed] = el.value; });
      busy(true);
      api("settings", "POST", sp).then(function (r) {
        busy(false); S.data.settings = r.settings; toast("Sürət yadda saxlandı"); render();
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (d.replace) {
      media({ title: "Yeni şəkil seç" }, function (sel) { if (sel[0]) setImage(d.replace, sel[0].url); });
      return;
    }
    if (d.restore) { setImage(d.restore, ""); return; }
    // Layihələr
    if (d.padd) {
      readProjects();
      media({ title: d.padd === "video" ? "Video seç" : "Şəkil seç", multiple: true, type: d.padd }, function (sel) {
        if (d.padd === "image" && sel.length) {
          // Seçilən bütün şəkillər bir layihədə: birincisi örtük, qalanları albom.
          var first = sel[0];
          S.projects.push({ type: "image", src: first.url, poster: "", gallery: sel.slice(1).map(function (a) { return a.url; }),
            title: { az: "", ru: "", en: "" }, products: [] });
        } else {
          sel.forEach(function (a) {
            S.projects.push({ type: d.padd, src: a.url, poster: "", title: { az: a.title || "", ru: a.title || "", en: a.title || "" } });
          });
        }
        render();
      });
      return;
    }
    if (d.pmove) {
      readProjects();
      var parts = d.pmove.split(":"), a = Number(parts[0]), b = a + Number(parts[1]);
      if (b < 0 || b >= S.projects.length) return;
      var it = S.projects.splice(a, 1)[0]; S.projects.splice(b, 0, it); render(); return;
    }
    if (d.prm !== undefined) {
      readProjects();
      if (!confirm("Bu layihə silinsin?")) return;
      S.projects.splice(Number(d.prm), 1); render(); return;
    }
    if (d.poster !== undefined) {
      readProjects();
      media({ title: "Videonun örtük şəkli" }, function (sel) { if (sel[0]) { S.projects[Number(d.poster)].poster = sel[0].url; render(); } });
      return;
    }
    if (d.pgadd !== undefined) {
      readProjects();
      var gp = S.projects[Number(d.pgadd)];
      media({ title: "Layihənin şəkilləri", multiple: true }, function (sel) {
        gp.gallery = (gp.gallery || []).concat(sel.map(function (a) { return a.url; }));
        render();
      });
      return;
    }
    if (d.pgrm !== undefined) {
      readProjects();
      var gr = d.pgrm.split(":"), gpr = S.projects[Number(gr[0])];
      gpr.gallery.splice(Number(gr[1]), 1);
      render();
      return;
    }
    if (d.pmerge !== undefined) {
      readProjects();
      var mi = Number(d.pmerge), from = S.projects[mi], to = S.projects[mi - 1];
      if (from.type === "video" || to.type === "video") { toast("Videonu birləşdirmək olmur.", "err"); return; }
      to.gallery = (to.gallery || []).concat([from.src], from.gallery || []);
      to.products = (to.products || []).concat((from.products || []).filter(function (x) { return (to.products || []).indexOf(x) < 0; }));
      S.projects.splice(mi, 1);
      render();
      toast("Birləşdirildi — “Yadda saxla” basmağı unutmayın");
      return;
    }
    if (d.pprm !== undefined) {
      readProjects();
      var pp = d.pprm.split(":"), pi = S.projects[Number(pp[0])];
      pi.products = (pi.products || []).filter(function (x) { return x !== Number(pp[1]); });
      render();
      return;
    }
    if (t.hasAttribute("data-save-projects")) {
      readProjects();
      busy(true);
      api("projects", "POST", { items: S.projects }).then(function (r) {
        busy(false); S.data.projects = r.projects; S.projects = null; render(); toast("Layihələr yadda saxlandı");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    // Parametrlər
    if (d.kmove !== undefined) {
      var km = d.kmove.split(":"), kl = readCards(S.imageFile), ki = Number(km[0]), kj = ki + Number(km[1]);
      var tmp = kl[ki]; kl[ki] = kl[kj]; kl[kj] = tmp;
      render();
      return;
    }
    if (d.saveCards !== undefined) {
      var cl = readCards(d.saveCards);
      busy(true);
      api("cards", "POST", { page: d.saveCards, cards: cl }).then(function (r) {
        busy(false); S.data.cards = r.cards; render(); toast("Kartlar yadda saxlandı");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (t.hasAttribute("data-save-colors") || d.cdel !== undefined) {
      if (d.cdel !== undefined && !t.classList.contains("mc-sure")) {
        // Brauzerin təsdiq pəncərəsi bloklana bilər — ona görə düymənin özündə təsdiq: ikinci basış silir.
        var used = S.data.products.filter(function (p) { return p.color === d.cdel; }).length;
        root.querySelectorAll(".mc-sure").forEach(function (b) { b.classList.remove("mc-sure"); b.textContent = "Sil"; });
        t.classList.add("mc-sure");
        t.textContent = used ? "Əminsiniz? (" + used + " məhsulda var) — Bəli, sil" : "Əminsiniz? Bəli, sil";
        setTimeout(function () { if (t.isConnected && t.classList.contains("mc-sure")) { t.classList.remove("mc-sure"); t.textContent = "Sil"; } }, 6000);
        return;
      }
      var list = [];
      root.querySelectorAll("[data-cid]").forEach(function (row) {
        if (d.cdel !== undefined && row.dataset.cid === d.cdel) return;
        var v = {};
        row.querySelectorAll("[data-cf]").forEach(function (el) { v[el.dataset.cf] = el.value.trim(); });
        list.push({ id: row.dataset.cid, hex: v.hex, label: { az: v.az, ru: v.ru || v.az, en: v.en || v.az } });
      });
      busy(true);
      api("colors", "POST", { colors: list }).then(function (r) {
        busy(false); S.data.colors = r.colors; render(); toast(d.cdel !== undefined ? "Rəng silindi" : "Rənglər yadda saxlandı");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (t.hasAttribute("data-site-icon") || t.hasAttribute("data-site-icon-del")) {
      var setIcon = function (id) {
        busy(true);
        api("settings", "POST", { site_icon: id }).then(function (r) {
          busy(false); S.data.settings = r.settings; render(); toast(id ? "Sayt ikonu yadda saxlandı" : "Sayt ikonu silindi");
        }).catch(function (er) { busy(false); toast(er.message, "err"); });
      };
      if (t.hasAttribute("data-site-icon-del")) { if (confirm("Sayt ikonu silinsin?")) setIcon(0); return; }
      media({ title: "Sayt ikonu seç (kvadrat şəkil)" }, function (sel) {
        if (!sel[0]) return;
        if (sel[0].width && sel[0].height && Math.abs(sel[0].width - sel[0].height) > 4) toast("Diqqət: şəkil kvadrat deyil, ikon kəsik görünə bilər.", "warn");
        setIcon(sel[0].id);
      });
      return;
    }
    if (d.sitetheme) {
      busy(true);
      api("settings", "POST", { site_theme: d.sitetheme }).then(function (r) {
        busy(false); S.data.settings = r.settings; render(); toast("Saytın rəngi dəyişdi");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (t.hasAttribute("data-import")) { runImport(); return; }
    if (t.hasAttribute("data-import-close")) {
      if (!confirmInline(t, "Əminsiniz? Bəli, tamamla")) return;
      busy(true);
      api("import", "POST", { close: 1 }).then(function (r) {
        busy(false); S.data.import = r; render(); toast("Köçürmə tamamlandı");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (t.hasAttribute("data-webp")) { runWebp(); return; }
    if (t.hasAttribute("data-go-import")) { S.view = "settings"; render(); var ic = document.getElementById("mc-import"); if (ic) ic.scrollIntoView(); return; }
    if (t.hasAttribute("data-save-settings")) {
      var body = {};
      root.querySelectorAll("[data-set]").forEach(function (el) { body[el.dataset.set] = el.value; });
      busy(true);
      api("settings", "POST", body).then(function (r) {
        busy(false); S.data.settings = r.settings; render(); toast("Parametrlər yadda saxlandı");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
      return;
    }
    if (t.hasAttribute("data-test-deepl")) {
      busy(true);
      api("translate-test", "POST", {}).then(function (r) {
        busy(false); toast("İşləyir ✓  “Premium divar panelləri” → “" + r.sample + "”");
      }).catch(function (er) { busy(false); toast(er.message, "err"); });
    }
  });

  // Məhsul sırasını sürüşdürmək (əl ilə rejimdə)
  function bindProductDrag() {
    var body = root.querySelector(".mc-table tbody");
    if (!body || S.data.orderAuto) return;
    var dragId = null;
    body.querySelectorAll("tr").forEach(function (tr) {
      tr.addEventListener("dragstart", function (e) { dragId = Number(tr.dataset.id); tr.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
      tr.addEventListener("dragend", function () { tr.classList.remove("dragging"); });
      tr.addEventListener("dragover", function (e) { e.preventDefault(); tr.classList.add("over"); });
      tr.addEventListener("dragleave", function () { tr.classList.remove("over"); });
      tr.addEventListener("drop", function (e) {
        e.preventDefault(); tr.classList.remove("over");
        var target = Number(tr.dataset.id);
        if (dragId === null || dragId === target) return;
        var vis = visibleProducts().map(function (x) { return x.id; });
        vis.splice(vis.indexOf(dragId), 1);
        vis.splice(vis.indexOf(target) + (e.offsetY > tr.offsetHeight / 2 ? 1 : 0), 0, dragId);
        saveOrder(mergeOrder(vis));
      });
    });
  }

  // Məhsul şəkillərinin sırası
  function bindImageDrag() {
    var box = root.querySelector(".mc-images");
    if (!box) return;
    var from = null;
    box.querySelectorAll(".mc-thumb").forEach(function (el) {
      el.addEventListener("dragstart", function () { from = Number(el.dataset.img); });
      el.addEventListener("dragover", function (e) { e.preventDefault(); });
      el.addEventListener("drop", function (e) {
        e.preventDefault();
        var to = Number(el.dataset.img);
        if (from === null || from === to) return;
        readEditForm();
        var im = S.edit.images.splice(from, 1)[0];
        S.edit.images.splice(to, 0, im);
        render();
      });
    });
  }

  window.addEventListener("beforeunload", function (e) {
    if (Object.keys(S.textDirty).length) { e.preventDefault(); e.returnValue = ""; }
  });

  // ---------- başlanğıc ----------
  api("bootstrap").then(function (d) { S.data = d; render(); })
    .catch(function (e) { root.innerHTML = '<p class="mc-loading">Yüklənmədi: ' + esc(e.message) + "</p>"; });
})();
