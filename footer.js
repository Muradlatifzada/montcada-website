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

    <div class="footer-social">
      <h3 data-i18n="footer.follow">Bizi izləyin</h3>
      <div class="social-icons">
        <a href="https://montcada.az" data-social="instagram" target="_blank" rel="noopener" aria-label="Instagram" title="Instagram"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17.4" cy="6.6" r="1.2" fill="currentColor"/></svg></a>
        <a href="https://montcada.az" data-social="facebook" target="_blank" rel="noopener" aria-label="Facebook" title="Facebook"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.5 21v-7.6h2.6l.4-3h-3V8.5c0-.9.3-1.5 1.6-1.5h1.6V4.3c-.3 0-1.2-.1-2.3-.1-2.3 0-3.9 1.4-3.9 4v2.2H7.9v3h2.6V21h3z"/></svg></a>
        <a href="https://montcada.az" data-social="tiktok" target="_blank" rel="noopener" aria-label="TikTok" title="TikTok"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M16.6 3h-3v11.9a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.3a5.7 5.7 0 1 0 4.8 5.6V9a7.3 7.3 0 0 0 4.1 1.3V7.2A4.2 4.2 0 0 1 16.6 3z"/></svg></a>
        <a href="https://montcada.az" data-social="linkedin" target="_blank" rel="noopener" aria-label="LinkedIn" title="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.3 8.3h3.1V19H5.3V8.3zM6.9 3.6a1.8 1.8 0 1 1 0 3.6 1.8 1.8 0 0 1 0-3.6zM10.4 8.3h3v1.5c.4-.8 1.5-1.7 3.1-1.7 3.3 0 3.9 2.2 3.9 5V19h-3.1v-5.2c0-1.2 0-2.8-1.7-2.8s-2 1.3-2 2.7V19h-3.1V8.3z"/></svg></a>
      </div>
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
