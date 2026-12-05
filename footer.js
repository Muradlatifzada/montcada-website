
fetch("footer.html")
  .then(response => {
    if (!response.ok) {
      throw new Error("Footer yüklənmədi");
    }
    return response.text();
  })
  .then(html => {
    const container = document.getElementById("siteFooter");

    if (container) {
      container.innerHTML = html;
    }
  })
  .catch(error => console.error(error));


