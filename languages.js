/* Dil sistemi: tərcümələr translations.js-dən gəlir, ona görə hər şey
   dərhal (gözləmədən) tətbiq olunur və səhifə titrəmir. */
const SITE_TRANSLATIONS = window.MONTCADA_TRANSLATIONS || {};

function getTranslation(data, key) {
  return key.split(".").reduce((value, part) => value == null ? undefined : value[part], data);
}

// WordPress saytında hər dilin öz ünvanı var (/ru/, /en/): dil ünvandan götürülür.
const SERVER_LANG = window.MC_LANG && SITE_TRANSLATIONS[window.MC_LANG] ? window.MC_LANG : null;
const SITE_LANGS = window.MC_LANGS || ["az", "ru", "en"];
const SITE_ROOT = window.MC_ROOT || "/";

// Cari səhifənin başqa dildəki ünvanı.
function languageUrl(lang) {
  let rest = location.pathname.indexOf(SITE_ROOT) === 0 ? location.pathname.slice(SITE_ROOT.length) : location.pathname.replace(/^\//, "");
  const parts = rest.split("/");
  if (SITE_LANGS.indexOf(parts[0]) > 0) rest = parts.slice(1).join("/");
  const prefix = lang === SITE_LANGS[0] ? "" : lang + "/";
  return SITE_ROOT + prefix + rest + location.search + location.hash;
}

function getSiteLanguage() {
  if (SERVER_LANG) return SERVER_LANG;
  let saved = null;
  try { saved = localStorage.getItem("montcada-language"); } catch (error) {}
  return SITE_TRANSLATIONS[saved] ? saved : "az";
}

function applySiteLanguage(lang) {
  const translations = SITE_TRANSLATIONS[lang];
  if (!translations) return;

  if (!SERVER_LANG) {
    try { localStorage.setItem("montcada-language", lang); } catch (error) {}
  }
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18n);
    if (value !== undefined && element.textContent !== String(value)) element.textContent = String(value);
  });

  document.querySelectorAll("[data-i18n-html]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nHtml);
    if (value !== undefined && element.innerHTML !== String(value)) element.innerHTML = String(value);
  });

  document.querySelectorAll("[data-i18n-alt]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nAlt);
    if (value !== undefined) element.alt = String(value);
  });

  document.querySelectorAll("[data-i18n-aria]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nAria);
    if (value !== undefined) element.setAttribute("aria-label", String(value));
  });

  document.querySelectorAll("[data-lang]").forEach(button => {
    button.classList.toggle("active", button.dataset.lang === lang);
  });

  document.dispatchEvent(new CustomEvent("siteLanguageChanged", {
    detail: { lang, translations }
  }));
}

// Dil düymələri (AZ / RU / EN)
document.addEventListener("click", event => {
  const target = event.target instanceof Element ? event.target : event.target.parentElement;
  const button = target && target.closest("[data-lang]");
  if (button) {
    event.preventDefault();
    const lang = button.dataset.lang;
    if (SERVER_LANG && SITE_TRANSLATIONS[lang]) {
      try { localStorage.setItem("montcada-language", lang); } catch (error) {}
      if (lang !== SERVER_LANG) location.href = languageUrl(lang);
      return;
    }
    applySiteLanguage(lang);
    return;
  }

  // Ana səhifə linkləri ("/", "/#about") cari dilin ana səhifəsinə getsin.
  const link = SERVER_LANG && SERVER_LANG !== SITE_LANGS[0] && target && target.closest("a[href]");
  if (link && link.origin === location.origin && link.pathname === SITE_ROOT && !link.target) {
    event.preventDefault();
    location.href = SITE_ROOT + SERVER_LANG + "/" + link.search + link.hash;
  }
});

// Əsas (AZ) ünvana girən, amma əvvəl başqa dil seçmiş ziyarətçini öz dilinə apar.
if (SERVER_LANG === SITE_LANGS[0]) {
  let saved = null;
  try { saved = localStorage.getItem("montcada-language"); } catch (error) {}
  if (saved && saved !== SERVER_LANG && SITE_LANGS.indexOf(saved) > 0 && SITE_TRANSLATIONS[saved]) {
    location.replace(languageUrl(saved));
  }
}

// Köhnə versiyanın brauzerdə saxladığı tərcümə nüsxələrini təmizlə
try {
  ["az", "ru", "en"].forEach(lang => localStorage.removeItem("montcada-translations-" + lang));
} catch (error) {}

// Səhifə açılan kimi seçilmiş dili tətbiq et
applySiteLanguage(getSiteLanguage());
