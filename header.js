/* Header birbaşa JS-in içindədir: yükləmə gözləmədən dərhal görünür. */
const MONTCADA_HEADER_HTML = `
<div class="topbar">
  
<div class="top-contacts">
  <a href="tel:+994703640309" data-contact="phone1">☎ +994 70 364 03 09</a>
  <a href="tel:+994552046598" data-contact="phone2">☎ +994 55 204 65 98</a>
</div>

<a class="top-email" href="mailto:info@montcada.az" data-contact="email">
  ✉ info@montcada.az
</a>


  <div class="languages">
    <a href="#" data-lang="az">AZ</a>
    <a href="#" data-lang="ru">RU</a>
    <a href="#" data-lang="en">EN</a>
  </div>
</div>

<header>
  <a class="brand" href="index.html#home" aria-label="MONTCADA ana səhifə">
    <img src="montcada-logo.webp" alt="MONTCADA">
  </a>

  <button class="menu-toggle" id="menuToggle"
    type="button" aria-label="Menyunu aç" aria-expanded="false">☰</button>

 <nav id="mainNav">
  <a href="index.html#home" data-i18n="nav.home">Ana səhifə</a>
  <a href="mebel.html" data-i18n="nav.furniture">Mebel</a>
  <a href="decking.html" data-i18n="nav.decking">Decking</a>
  <a href="divar-panelleri.html" data-i18n="nav.panels">Divar panelləri</a>
  <a href="parket.html" data-i18n="nav.parquet">Parket</a>
  <a href="laminat.html" data-i18n="nav.laminate">Laminat</a>
  <a href="spc.html" data-i18n="nav.spc">SPC</a>
  <a href="index.html#projects" data-i18n="nav.projects">Layihələr</a>
  <a href="index.html#about" data-i18n="nav.about">Haqqımızda</a>
  <a href="index.html#contact" data-i18n="nav.contact">Əlaqə</a>
</nav>
</header>
`;

(function () {
const container = document.getElementById("siteHeader");
if (container) {
container.innerHTML = MONTCADA_HEADER_HTML;

// Mərkəzi əlaqə məlumatlarını header-ə tətbiq et
if (window.applyMontcadaContacts) {
  window.applyMontcadaContacts(container);
}

const currentPage = location.pathname.split("/").pop() || "index.html";
const nav = container.querySelector("#mainNav");
const links = nav.querySelectorAll("a");

links.forEach(link => {
  const url = new URL(link.getAttribute("href"), location.href);
  const targetPage = url.pathname.split("/").pop() || "index.html";

  if (
    targetPage === currentPage &&
    (!url.hash || (currentPage === "index.html" && url.hash === "#home"))
  ) {
    link.classList.add("active");
    link.setAttribute("aria-current", "page");
  } else {
    link.classList.remove("active");
    link.removeAttribute("aria-current");
  }
});

const menuToggle = container.querySelector("#menuToggle");

menuToggle.addEventListener("click", () => {
  const opened = nav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(opened));
  menuToggle.textContent = opened ? "×" : "☰";
});

nav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => {
    nav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.textContent = "☰";
  });
});
}
})();
