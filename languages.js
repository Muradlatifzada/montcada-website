const languageFiles = {
  az: "locales/az.json",
  ru: "locales/ru.json",
  en: "locales/en.json"
};

const languageCache = {};
let languageRequestId = 0;


async function loadLanguage(lang) {
  if (!languageFiles[lang]) return null;

  if (languageCache[lang]) {
    return languageCache[lang];
  }

  const storageKey = "montcada-translations-" + lang;

  try {
    const savedData = localStorage.getItem(storageKey);

    if (savedData) {
      const data = JSON.parse(savedData);
      languageCache[lang] = data;
      return data;
    }
  } catch (error) {
    console.warn("Saved language data error:", error);
  }

  try {
    const response = await fetch(languageFiles[lang]);

    if (!response.ok) {
      throw new Error("Language file not found: " + lang);
    }

    const data = await response.json();

    languageCache[lang] = data;
    localStorage.setItem(storageKey, JSON.stringify(data));

    return data;
  } catch (error) {
    console.error("Language loading error:", error);
    return null;
  }
}


function getTranslation(data, key) {
  return key.split(".").reduce((value, part) => value == null ? undefined : value[part], data);
}

async function applySiteLanguage(lang) {
  if (!languageFiles[lang]) return;

  // Save the user's choice immediately and ignore older, slower requests.
  localStorage.setItem("montcada-language", lang);
  const requestId = ++languageRequestId;
  const translations = await loadLanguage(lang);
  if (!translations || requestId !== languageRequestId) return;

  document.documentElement.lang = lang;

  document.querySelectorAll("[data-i18n]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18n);
    if (value !== undefined) {
      const text = String(value);
      if (element.textContent !== text) element.textContent = text;
    }
  });

  document.querySelectorAll("[data-i18n-html]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nHtml);
    if (value !== undefined) {
      const html = String(value);
      if (element.innerHTML !== html) element.innerHTML = html;
    }
  });

  document.querySelectorAll("[data-i18n-alt]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nAlt);
    if (value !== undefined && element.alt !== String(value)) element.alt = String(value);
  });

  document.querySelectorAll("[data-i18n-aria]").forEach(element => {
    const value = getTranslation(translations, element.dataset.i18nAria);
    if (value !== undefined && element.getAttribute("aria-label") !== String(value)) {
      element.setAttribute("aria-label", String(value));
    }
  });

  document.querySelectorAll("[data-lang]").forEach(button => {
    button.classList.toggle("active", button.dataset.lang === lang);
  });

  document.dispatchEvent(new CustomEvent("siteLanguageChanged", {
    detail: { lang, translations }
  }));
const headerReady = !headerContainer || headerContainer.querySelector("[data-lang]");

if (headerReady) {
  document.documentElement.classList.remove("language-pending");
}
}

function getSiteLanguage() {
  const saved = localStorage.getItem("montcada-language");
  return languageFiles[saved] ? saved : "az";
}

// Delegated listener works even though header.html is loaded after this file.
document.addEventListener("click", event => {
  const target = event.target instanceof Element ? event.target : event.target.parentElement;
  const button = target && target.closest("[data-lang]");
  if (!button) return;
  event.preventDefault();
  applySiteLanguage(button.dataset.lang);
});

// header.js injects header.html asynchronously. Re-apply the selected language
// when the header appears; text is only changed when different, so this settles.
const headerContainer = document.getElementById("siteHeader");
if (headerContainer) {
  let headerReady = false;
  const headerObserver = new MutationObserver(() => {
    if (!headerReady && headerContainer.querySelector("[data-lang]")) {
      headerReady = true;
      applySiteLanguage(getSiteLanguage());
    }
  });
  headerObserver.observe(headerContainer, { childList: true, subtree: true });
}

applySiteLanguage(getSiteLanguage());
