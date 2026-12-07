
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
    text: "📍 BAKI, AZƏRBAYCAN"
  }
};

window.applyMontcadaContacts = function (root = document) {
  const contacts = window.MONTCADA_CONTACTS;
  if (!contacts || !root) return;

  root.querySelectorAll("[data-contact]").forEach(element => {
    const contact = contacts[element.dataset.contact];
    if (!contact) return;

    if (element.hasAttribute("href")) {
      element.setAttribute("href", contact.href);
    }

    element.textContent = contact.text;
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

