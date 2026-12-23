/* Ana səhifə: "Daxili və xarici məkanlar" blokunda bütün məhsullar 3 sütunlu kolaj kimi
   dayanmadan, yavaş-yavaş yuxarı axır (təkər kimi — kəskin dəyişmə yoxdur).
   Şəklə basanda həmin məhsulun səhifəsi açılır. Heç bir ox/nöqtə/yazı göstərilmir.
   Sürət: admin → Yuxarı slaydlar → "Ana səhifə: məhsul karuseli" (bir kartın keçmə vaxtı, saniyə). */
(function () {
  var box = document.querySelector(".about .about-image");
  var all = window.MONTCADA_PRODUCTS || [];
  if (!box || !all.length) return;

  // Bölmələri növbə ilə qarışdır (mebel, decking, mebel, ...).
  var groups = {}, order = [];
  all.forEach(function (p) {
    if (!p.images || !p.images[0]) return;
    var s = String(p.category || "").split("/")[0];
    if (!groups[s]) { groups[s] = []; order.push(s); }
    groups[s].push(p);
  });
  var list = [];
  for (var more = true; more;) {
    more = false;
    order.forEach(function (s) { if (groups[s].length) { list.push(groups[s].shift()); more = true; } });
  }
  if (!list.length) return;

  var root = window.MC_ROOT || "";
  var lang = window.MC_LANG || "az";
  function url(p) { return root + "mehsul.html?p=" + encodeURIComponent(p.slug); }
  function name(p) { var n = p.name || {}; return n[lang] || n.az || ""; }

  // Az məhsul varsa, sütunlar dolsun deyə siyahını təkrarla.
  var COLS = 3;
  while (list.length < COLS * 3) list = list.concat(list);

  box.classList.add("hp-collage");
  box.removeAttribute("role");
  box.innerHTML = "";
  var cols = [];
  for (var c = 0; c < COLS; c++) {
    var col = document.createElement("div");
    col.className = "hp-col";
    var track = document.createElement("div");
    track.className = "hp-ctrack";
    col.appendChild(track);
    box.appendChild(col);
    cols.push({ el: col, track: track, items: [], y: 0, h: 0 });
  }
  list.forEach(function (p, i) { cols[i % COLS].items.push(p); });

  function tile(p) {
    var a = document.createElement("a");
    a.className = "hp-tile";
    a.href = url(p);
    a.setAttribute("aria-label", name(p));
    a.dataset.src = p.images[0].thumb || p.images[0].url;
    if (p.salePrice && Number(p.salePrice) < Number(p.price)) {
      var b = document.createElement("span");
      b.className = "mc-sale";
      b.textContent = "−" + Math.round((1 - p.salePrice / p.price) * 100) + "%";
      a.appendChild(b);
    }
    return a;
  }
  cols.forEach(function (c) {
    // Məzmun iki dəfə: birinci yarı yuxarı çıxanda görünmədən əvvələ qayıdılır (sonsuz dövr).
    for (var k = 0; k < 2; k++) {
      c.items.forEach(function (p) {
        var t = tile(p);
        if (k) { t.setAttribute("aria-hidden", "true"); t.tabIndex = -1; }
        c.track.appendChild(t);
      });
    }
  });

  // Şəkil: şəffaf və ya ağ fonlu məhsul şəklidirsə, krem fonda göstər və boş ağ sahəni kəs.
  function prepare(a, img) {
    try {
      var S = 64, cv = document.createElement("canvas");
      var r = img.naturalWidth / img.naturalHeight;
      cv.width = r >= 1 ? S : Math.max(1, Math.round(S * r)); cv.height = r >= 1 ? Math.max(1, Math.round(S / r)) : S;
      var x = cv.getContext("2d"); x.drawImage(img, 0, 0, cv.width, cv.height);
      var d = x.getImageData(0, 0, cv.width, cv.height).data, W = cv.width, H = cv.height;
      var bg = function (i) { return d[i + 3] < 200 || (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232); };
      if (![0, (W - 1) * 4, (H - 1) * W * 4, ((H - 1) * W + W - 1) * 4].every(bg)) return;
      a.classList.add("cutout");
      var x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
        if (!bg((yy * W + xx) * 4)) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      }
      if (x1 <= x0 || y1 <= y0) return;
      var k = img.naturalWidth / W, pad = 0.1;
      var bw = (x1 - x0 + 1) * k, bh = (y1 - y0 + 1) * k;
      var sx = Math.max(0, x0 * k - bw * pad), sy = Math.max(0, y0 * k - bh * pad);
      var sw = Math.min(img.naturalWidth - sx, bw * (1 + 2 * pad)), sh = Math.min(img.naturalHeight - sy, bh * (1 + 2 * pad));
      var sc = Math.min(1, 700 / Math.max(sw, sh));
      var out = document.createElement("canvas");
      out.width = Math.round(sw * sc); out.height = Math.round(sh * sc);
      out.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, out.width, out.height);
      out.className = "hp-cut";
      a.replaceChild(out, img);
    } catch (e) { /* başqa domendən gələn şəkil: olduğu kimi qalsın */ }
  }
  function load(a) {
    if (a.dataset.loaded) return;
    a.dataset.loaded = "1";
    var img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.onload = function () { a.classList.add("on"); prepare(a, img); };
    img.src = a.dataset.src;
    a.appendChild(img);
  }
  // Yalnız görünməyə yaxınlaşan şəkillər yüklənir.
  var io = "IntersectionObserver" in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { load(e.target); io.unobserve(e.target); } });
  }, { root: box, rootMargin: "400px 0px" }) : null;
  box.querySelectorAll(".hp-tile").forEach(function (t) { io ? io.observe(t) : load(t); });

  // Hərəkət: sütunlar fərqli sürətlə, dayanmadan yuxarı axır.
  var perCard = ((window.MC_SPEED && Number(window.MC_SPEED.products)) || 3); // bir kartın keçmə vaxtı (san.)
  var factors = [1, 0.82, 1.12];
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var paused = false, last = 0;
  function measure() {
    cols.forEach(function (c, i) {
      c.h = c.track.scrollHeight / 2;
      var first = c.track.firstChild;
      c.card = first ? first.getBoundingClientRect().height + (parseFloat(getComputedStyle(c.track || first.parentNode).rowGap) || 14) : 200;
      if (!c.y) c.y = (i === 1 ? c.card * 0.45 : i === 2 ? c.card * 0.2 : 0); // pilləli başlanğıc
    });
  }
  function frame(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
    last = t;
    if (!paused && !document.hidden) {
      cols.forEach(function (c, i) {
        if (!c.h) return;
        c.y += (c.card / perCard) * factors[i] * dt;
        if (c.y >= c.h) c.y -= c.h;
        c.track.style.transform = "translate3d(0," + (-c.y).toFixed(2) + "px,0)";
      });
    }
    requestAnimationFrame(frame);
  }
  measure();
  cols.forEach(function (c) { c.track.style.transform = "translate3d(0," + (-c.y) + "px,0)"; });
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);
  if (!reduce) requestAnimationFrame(frame);
  box.addEventListener("mouseenter", function () { paused = true; });
  box.addEventListener("mouseleave", function () { paused = false; });
  box.addEventListener("touchstart", function () { paused = true; }, { passive: true });
  box.addEventListener("touchend", function () { setTimeout(function () { paused = false; }, 1500); });
})();
