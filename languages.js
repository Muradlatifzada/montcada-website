
const languageFiles = {
  az: "locales/az.json",
  ru: "locales/ru.json",
  en: "locales/en.json"
};

const languageCache = {};

async function loadLanguage(lang) {
  if (!languageFiles[lang]) return null;

  if (languageCache[lang]) {
    return languageCache[lang];
  }

  try {
    const response = await fetch(languageFiles[lang]);

    if (!response.ok) {
      throw new Error("Language file not found");
    }

    languageCache[lang] = await response.json();
    return languageCache[lang];
  } catch (error) {
    console.error("Language loading error:", error);
    return null;
  }
}

function getTranslation(data, key) {
  return key.split(".").reduce((value, part) => {
    return value?.[part];
  }, data);
}

async function applySiteLanguage(lang) {
  const translations = await loadLanguage(lang);

  if (!translations) return;

  localStorage.setItem("montcada-language", lang);
  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const key = element.dataset.i18n;
    const value = getTranslation(translations, key);

    if (value !== undefined) {
      if (element.textContent !== String(value)) {
  element.textContent = value;
}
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

const headerContainer = document.getElementById("siteHeader");

if (headerContainer) {
  const headerObserver = new MutationObserver(() => {
    applySiteLanguage(getSiteLanguage());
  });

  headerObserver.observe(headerContainer, {
    childList: true,
    subtree: true
  });
}

applySiteLanguage(getSiteLanguage());
