/* Dil sistemi: tərcümələr translations.js-dən gəlir, ona görə hər şey
   dərhal (gözləmədən) tətbiq olunur və səhifə titrəmir. */
const SITE_TRANSLATIONS = window.MONTCADA_TRANSLATIONS || {};

function getTranslation(data, key) {
  return key.split(".").reduce((value, part) => value == null ? undefined : value[part], data);
}

function getSiteLanguage() {
  let saved = null;
  try { saved = localStorage.getItem("montcada-language"); } catch (error) {}
  return SITE_TRANSLATIONS[saved] ? saved : "az";
}

function applySiteLanguage(lang) {
  const translations = SITE_TRANSLATIONS[lang];
  if (!translations) return;

  try { localStorage.setItem("montcada-language", lang); } catch (error) {}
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
  if (!button) return;
  event.preventDefault();
  applySiteLanguage(button.dataset.lang);
});

// Köhnə versiyanın brauzerdə saxladığı tərcümə nüsxələrini təmizlə
try {
  ["az", "ru", "en"].forEach(lang => localStorage.removeItem("montcada-translations-" + lang));
} catch (error) {}

// Səhifə açılan kimi seçilmiş dili tətbiq et
applySiteLanguage(getSiteLanguage());
