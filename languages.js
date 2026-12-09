const languageFiles = {
  az: "locales/az.json",
  ru: "locales/ru.json",
  en: "locales/en.json"
};

const languageCache = {};

async function loadLanguage(lang) {
  if (!languageFiles[lang]) return null;
  if (languageCache[lang]) return languageCache[lang];
  try {
    const response = await fetch(languageFiles[lang]);
    if (!response.ok) throw new Error("Language file not found");
    languageCache[lang] = await response.json();
    return languageCache[lang];
  } catch (error) {
    console.error("Language loading error:", error);
    return null;
  }
}

function getTranslation(data, key) {
  return key.split(".").reduce((value, part) => value?.[part], data);
}

async function applySiteLanguage(lang) {
  const translations = await loadLanguage(lang);
  if (!translations) return;

  localStorage.setItem("montcada-language", lang);
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18n);
    if (value !== undefined && element.textContent !== String(value)) {
      element.textContent = value;
    }
  });

  document.querySelectorAll("[data-i18n-html]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nHtml);
    if (value !== undefined && element.innerHTML !== String(value)) {
      element.innerHTML = value;
    }
  });

  document.querySelectorAll("[data-i18n-alt]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nAlt);
    if (value !== undefined) element.alt = value;
  });

  document.querySelectorAll("[data-i18n-aria]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nAria);
    if (value !== undefined) element.setAttribute("aria-label", value);
  });

  document.querySelectorAll("[data-lang]").forEach(button => {
    button.classList.toggle("active", button.dataset.lang === lang);
  });

  document.dispatchEvent(new CustomEvent("siteLanguageChanged", {
    detail: { lang, translations }
  }));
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

const headerContainer = document.getElementById("siteHeader");
if (headerContainer) {
  let applying = false;
  const headerObserver = new MutationObserver(() => {
    if (applying) return;
    applying = true;
    applySiteLanguage(getSiteLanguage()).finally(() => { applying = false; });
  });
  headerObserver.observe(headerContainer, { childList: true, subtree: true });
}

applySiteLanguage(getSiteLanguage());
