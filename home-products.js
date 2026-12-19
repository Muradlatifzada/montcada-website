/* Ana səhifə: "Daxili və xarici məkanlar" blokunda bütün məhsulların şəkilləri karusel kimi fırlanır.
   Şəklə basanda həmin məhsulun səhifəsi açılır. Heç bir nişan/ox/nöqtə göstərilmir. */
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

  var root = (window.MC_ROOT || "");
  function url(p) { return root + "mehsul.html?p=" + encodeURIComponent(p.slug); }
  function name(p) {
    var n = p.name || {}, l = window.MC_LANG || "az";
    return n[l] || n.az || "";
  }

  box.classList.add("hp-carousel");
  box.removeAttribute("role");
  box.innerHTML = '<div class="hp-track"></div>';
  var track = box.firstChild;
  var slides = list.map(function (p) {
    var a = document.createElement("a");
    a.className = "hp-slide";
    a.href = url(p);
    a.setAttribute("aria-label", name(p));
    a.dataset.src = p.images[0].url || p.images[0].thumb;
    track.appendChild(a);
    return a;
  });

  // Şəffaf fonlu (kəsilmiş) məhsul şəkilləri tam görünsün; adi fotolar bloku doldursun.
  function load(i) {
    var a = slides[(i + slides.length) % slides.length];
    if (!a || a.dataset.loaded) return;
    a.dataset.loaded = "1";
    var img = new Image();
    img.alt = "";
    img.decoding = "async";
    img.onload = function () {
      try {
        // Kiçik nüsxədə künclərə bax: şəffaf və ya ağ fonlu məhsul şəklidirsə, krem fonda göstər
        // və ətrafdakı boş ağ sahəni kəs ki, məhsul böyük görünsün.
        var S = 80, c = document.createElement("canvas");
        var r = img.naturalWidth / img.naturalHeight;
        c.width = r >= 1 ? S : Math.round(S * r); c.height = r >= 1 ? Math.round(S / r) : S;
        var x = c.getContext("2d"); x.drawImage(img, 0, 0, c.width, c.height);
        var d = x.getImageData(0, 0, c.width, c.height).data, W = c.width, H = c.height;
        var bgPx = function (i) { return d[i + 3] < 200 || (d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232); };
        var corners = [0, (W - 1) * 4, (H - 1) * W * 4, ((H - 1) * W + W - 1) * 4];
        if (corners.every(bgPx)) {
          a.classList.add("cutout");
          var x0 = W, y0 = H, x1 = -1, y1 = -1;
          for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
            if (!bgPx((yy * W + xx) * 4)) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
          }
          if (x1 > x0 && y1 > y0) {
            var k = img.naturalWidth / W, pad = 0.08;
            var bw = (x1 - x0 + 1) * k, bh = (y1 - y0 + 1) * k;
            var sx0 = Math.max(0, x0 * k - bw * pad), sy0 = Math.max(0, y0 * k - bh * pad);
            var sw = Math.min(img.naturalWidth - sx0, bw * (1 + 2 * pad)), sh = Math.min(img.naturalHeight - sy0, bh * (1 + 2 * pad));
            var sc = Math.min(1, 1200 / Math.max(sw, sh));
            var cv = document.createElement("canvas");
            cv.width = Math.round(sw * sc); cv.height = Math.round(sh * sc);
            cv.getContext("2d").drawImage(img, sx0, sy0, sw, sh, 0, 0, cv.width, cv.height);
            cv.className = "hp-cut";
            a.replaceChild(cv, img);
          }
        }
      } catch (e) { /* başqa domendən gələn şəkil: yoxlamadan keç */ }
    };
    img.src = a.dataset.src;
    a.appendChild(img);
  }

  // Sonsuz dövr: sonuncudan sonra birincinin surəti gəlir, sonra görünmədən əvvələ qayıdılır.
  if (slides.length > 1) {
    var clone = slides[0].cloneNode(true);
    clone.setAttribute("aria-hidden", "true");
    clone.tabIndex = -1;
    track.appendChild(clone);
  }
  var cur = 0, timer = null, paused = false;
  var speed = ((window.MC_SPEED && Number(window.MC_SPEED.products)) || 3) * 1000;
  function place(i, animate) {
    track.style.transition = animate ? "" : "none";
    track.style.transform = "translateX(" + (-i * 100) + "%)";
    if (!animate) { void track.offsetWidth; track.style.transition = ""; }
  }
  function show(i) {
    var n = slides.length;
    if (i === n && n > 1) {
      // birincinin surətinə sürüş, sonra əsl birinciyə keç
      load(0);
      var c = track.lastChild;
      if (!c.querySelector("img") && slides[0].querySelector("img")) c.innerHTML = slides[0].innerHTML, c.className = slides[0].className;
      place(n, true);
      cur = 0;
      setTimeout(function () { place(0, false); }, 950);
      load(1);
      return;
    }
    cur = (i + n) % n;
    load(cur); load(cur + 1);
    place(cur, true);
  }
  function tick() { if (!paused && !document.hidden) show(cur + 1); }
  show(0);
  if (slides.length > 1) timer = setInterval(tick, speed);
  box.addEventListener("mouseenter", function () { paused = true; });
  box.addEventListener("mouseleave", function () { paused = false; });

  // Barmaqla sürüşdürmə (telefon).
  var sx = null, moved = false;
  box.addEventListener("touchstart", function (e) { sx = e.touches[0].clientX; moved = false; paused = true; }, { passive: true });
  box.addEventListener("touchend", function (e) {
    if (sx !== null) {
      var dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) { moved = true; show(cur + (dx < 0 ? 1 : -1)); }
    }
    sx = null; paused = false;
  });
  box.addEventListener("click", function (e) { if (moved) { e.preventDefault(); moved = false; } });
})();
