/* Decking rəng seçimi: seçilən rəng yadda qalır və bütün decking
   səhifələrində (decking, Classic, Natural, Elite) eyni görünür. */
(function () {
  var KEY = "montcada-decking-color";

  function setColor(color) {
    var buttons = document.querySelectorAll(".color-option[data-color]");
    var found = false;
    buttons.forEach(function (button) {
      var on = button.dataset.color === color;
      if (on) found = true;
      button.classList.toggle("selected", on);
      button.setAttribute("aria-pressed", String(on));
    });
    if (!found && buttons[0]) setColor(buttons[0].dataset.color);
  }

  function init() {
    var saved = null;
    try { saved = localStorage.getItem(KEY); } catch (error) {}
    if (saved) setColor(saved);

    document.querySelectorAll(".color-option[data-color]").forEach(function (button) {
      button.addEventListener("click", function () {
        setColor(button.dataset.color);
        try { localStorage.setItem(KEY, button.dataset.color); } catch (error) {}
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
