/* Footer birbaşa JS-in içindədir: yükləmə gözləmədən dərhal görünür. */
const MONTCADA_FOOTER_HTML = `
<footer class="site-footer">
  <div class="footer-main">

    <div class="footer-brand">
      <a href="index.html" class="footer-logo">MONTCADA</a>
      <p>PREMIUM OUTDOOR & INTERIOR</p>
      <span>
        İnteryer və eksteryer üçün seçilmiş premium materiallar və mebel həlləri.
      </span>
    </div>

    <div class="footer-links">
      <h3>Məhsullarımız</h3>
      <a href="mebel.html">Mebel</a>
      <a href="decking.html">Decking</a>
      <a href="divar-panelleri.html">Divar panelləri</a>
      <a href="parket.html">Parket</a>
      <a href="laminat.html">Laminat</a>
      <a href="spc.html">SPC</a>
    </div>

    <div class="footer-contact">
      <h3>Əlaqə</h3>
      <a href="tel:+994703640309">+994 70 364 03 09</a>
      <a href="tel:+994552046598">+994 55 204 65 98</a>
      <a href="mailto:info@montcada.az">info@montcada.az</a>
      <a href="https://maps.app.goo.gl/SySj16duXYWXhycb8"
         target="_blank" rel="noopener">
        Bakı, Azərbaycan — Xəritədə
      </a>
    </div>

  </div>

  <div class="footer-bottom">
    <span>© MONTCADA — Bütün hüquqlar qorunur.</span>
    <span>PREMIUM OUTDOOR & INTERIOR</span>
  </div>
</footer>
`;

(function () {
  const container = document.getElementById("siteFooter");
  if (container) container.innerHTML = MONTCADA_FOOTER_HTML;
})();
