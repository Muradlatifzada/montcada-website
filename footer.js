/* Footer birbaşa JS-in içindədir: yükləmə gözləmədən dərhal görünür. */
const MONTCADA_FOOTER_HTML = `
<footer class="site-footer">
  <div class="footer-main">

    <div class="footer-brand">
      <a href="index.html" class="footer-logo">MONTCADA</a>
      <p data-i18n="footer.tagline">PREMIUM OUTDOOR & INTERIOR</p>
      <span data-i18n="footer.description">İnteryer və eksteryer üçün seçilmiş premium materiallar və mebel həlləri.</span>
    </div>

    <div class="footer-links">
      <h3 data-i18n="footer.products">Məhsullarımız</h3>
      <a href="mebel.html" data-i18n="nav.furniture">Mebel</a>
      <a href="decking.html" data-i18n="nav.decking">Decking</a>
      <a href="spc.html" data-i18n="nav.spc">SPC</a>
      <a href="divar-panelleri.html" data-i18n="nav.panels">Divar panelləri</a>
      <a href="parket.html" data-i18n="nav.parquet">Parket</a>
      <a href="laminat.html" data-i18n="nav.laminate">Laminat</a>
    </div>

    <div class="footer-contact">
      <h3 data-i18n="footer.contact">Əlaqə</h3>
      <a href="tel:+994703640309" data-contact="phone1" data-contact-plain>+994 70 364 03 09</a>
      <a href="tel:+994552046598" data-contact="phone2" data-contact-plain>+994 55 204 65 98</a>
      <a href="mailto:info@montcada.az" data-contact="email" data-contact-plain>info@montcada.az</a>
      <a href="https://maps.app.goo.gl/SySj16duXYWXhycb8" data-contact-href="address"
         target="_blank" rel="noopener">
        <span data-i18n="footer.map">Bakı, Akademik Həsən Əliyev 93 — Xəritədə</span>
      </a>
    </div>

  </div>

  <div class="footer-bottom">
    <span data-i18n="footer.rights">© MONTCADA — Bütün hüquqlar qorunur.</span>
    <span data-i18n="footer.tagline">PREMIUM OUTDOOR & INTERIOR</span>
  </div>
</footer>
`;

(function () {
  const container = document.getElementById("siteFooter");
  if (container) container.innerHTML = MONTCADA_FOOTER_HTML;
  // "Əlaqə" linkləri (#contact) aşağıdakı footer-ə aparsın
  const f = container && container.querySelector(".site-footer");
  if (f && !document.getElementById("contact")) {
    f.id = "contact";
    if (location.hash === "#contact") setTimeout(function () { f.scrollIntoView(); }, 60);
  }
})();
