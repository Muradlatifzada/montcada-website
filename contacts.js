
window.MONTCADA_CONTACTS = {
  phone1: {
    href: "tel:+994703640309",
    text: "☎ +994 70 364 03 09"
  },
  phone2: {
    href: "tel:+994552046598",
    text: "☎ +994 55 204 65 98"
  },
  email: {
    href: "mailto:info@montcada.az",
    text: "✉ info@montcada.az"
  },
  address: {
    href: "https://maps.app.goo.gl/SySj16duXYWXhycb8",
    text: "📍 Bakı, Akademik Həsən Əliyev 93"
  },
  social: {
    whatsapp: "https://wa.me/994703640309",
    instagram: "https://instagram.com/montcada.az",
    facebook: "https://www.facebook.com/montcada.az",
    tiktok: "https://www.tiktok.com/@montcada.az",
    linkedin: "https://www.linkedin.com/company/montcada-az/"
  }
};

window.applyMontcadaContacts = function (root = document) {
  const contacts = window.MONTCADA_CONTACTS;
  if (!contacts || !root) return;

  root.querySelectorAll("[data-contact]").forEach(element => {
    const contact = contacts[element.dataset.contact];
    if (!contact) return;

    if (contact.href) {
      element.setAttribute("href", contact.href);
    }

    // data-contact-plain: ikonsuz yazılır (məs. footer-də)
    element.textContent = element.hasAttribute("data-contact-plain")
      ? String(contact.text).replace(/^[^0-9A-Za-z+\u00C0-\u024F\u0400-\u04FF]+/, "")
      : contact.text;
  });

  root.querySelectorAll("[data-contact-href]").forEach(element => {
    const contact = contacts[element.dataset.contactHref];
    if (contact && contact.href) element.setAttribute("href", contact.href);
  });

  root.querySelectorAll("[data-social]").forEach(element => {
    const url = contacts.social && contacts.social[element.dataset.social];
    if (url) element.setAttribute("href", url);
  });

  root.querySelectorAll("[data-contact-text]").forEach(element => {
    const contact = contacts[element.dataset.contactText];
    if (contact) element.textContent = contact.text;
  });
};

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    window.applyMontcadaContacts(document);
  });
} else {
  window.applyMontcadaContacts(document);
}

