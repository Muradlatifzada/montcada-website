
const translations = {
  az: {
    "nav.home": "Ana səhifə",
    "nav.furniture": "Mebel",
    "nav.decking": "Decking",
    "nav.panels": "Divar panelləri",
    "nav.parquet": "Parket",
    "nav.laminate": "Laminat",
    "nav.spc": "SPC",
    "nav.projects": "Layihələr",
    "nav.about": "Haqqımızda",
    "nav.contact": "Əlaqə"
  },

  ru: {
    "nav.home": "Главная",
    "nav.furniture": "Мебель",
    "nav.decking": "Террасная доска",
    "nav.panels": "Стеновые панели",
    "nav.parquet": "Паркет",
    "nav.laminate": "Ламинат",
    "nav.spc": "SPC",
    "nav.projects": "Проекты",
    "nav.about": "О компании",
    "nav.contact": "Контакты"
  },

  en: {
    "nav.home": "Home",
    "nav.furniture": "Furniture",
    "nav.decking": "Decking",
    "nav.panels": "Wall Panels",
    "nav.parquet": "Parquet",
    "nav.laminate": "Laminate",
    "nav.spc": "SPC",
    "nav.projects": "Projects",
    "nav.about": "About Us",
    "nav.contact": "Contact"
  }
};

function applySiteLanguage(lang) {
  if (!translations[lang]) return;

  localStorage.setItem("montcada-language", lang);
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.dataset.i18n;
    const value = translations[lang][key];

    if (value && element.textContent !== value) {
  element.textContent = value;
}
        });

  document.querySelectorAll("[data-lang]").forEach(button => {
    button.classList.toggle("active", button.dataset.lang === lang);
  });
}

function getSiteLanguage() {
  return localStorage.getItem("montcada-language") || "az";
}

document.addEventListener("click", event => {
  const button = event.target.closest("[data-lang]");
  if (!button) return;

  event.preventDefault();
  applySiteLanguage(button.dataset.lang);
});

const headerObserver = new MutationObserver(() => {
  applySiteLanguage(getSiteLanguage());
});

const headerContainer = document.getElementById("siteHeader");

if (headerContainer) {
  headerObserver.observe(headerContainer, {
    childList: true,
    subtree: true
  });
}

applySiteLanguage(getSiteLanguage());

