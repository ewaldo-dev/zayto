(function () {
  var menus = document.querySelectorAll("details.mobile-menu");

  function closeAllMenus() {
    for (var i = 0; i < menus.length; i++) {
      menus[i].removeAttribute("open");
    }
  }

  if (menus.length) {
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeAllMenus();
      }
    });

    document.addEventListener("click", function (event) {
      for (var i = 0; i < menus.length; i++) {
        if (menus[i].hasAttribute("open") && !menus[i].contains(event.target)) {
          menus[i].removeAttribute("open");
        }
      }
    });

    var mq = window.matchMedia("(min-width: 768px)");
    if (mq && typeof mq.addEventListener === "function") {
      mq.addEventListener("change", function (event) {
        if (event.matches) closeAllMenus();
      });
    }
  }

  var dialog = document.getElementById("screenshot-lightbox");
  var triggers = document.querySelectorAll("[data-lightbox-index]");
  if (!dialog || !triggers.length || typeof dialog.showModal !== "function") return;

  var imgEl = dialog.querySelector("[data-lightbox-img]");
  var counterEl = dialog.querySelector("[data-lightbox-counter]");
  var closeBtn = dialog.querySelector("[data-lightbox-close]");
  var prevBtn = dialog.querySelector("[data-lightbox-prev]");
  var nextBtn = dialog.querySelector("[data-lightbox-next]");
  var stageEl = dialog.querySelector(".lightbox-stage");
  if (!imgEl || !counterEl) return;

  var currentIndex = 0;
  var lastTrigger = null;

  function renderSlide(index) {
    var total = triggers.length;
    currentIndex = (index + total) % total;
    var sourceImg = triggers[currentIndex].querySelector("img");
    if (!sourceImg) return;
    imgEl.src = sourceImg.getAttribute("src") || "";
    imgEl.alt = sourceImg.getAttribute("alt") || "";
    counterEl.textContent = currentIndex + 1 + " / " + total;
  }

  function openLightbox(index, trigger) {
    lastTrigger = trigger;
    renderSlide(index);
    document.body.classList.add("lightbox-open");
    dialog.showModal();
  }

  for (var j = 0; j < triggers.length; j++) {
    (function (btn, idx) {
      btn.addEventListener("click", function () {
        openLightbox(idx, btn);
      });
    })(triggers[j], j);
  }

  if (closeBtn) {
    closeBtn.addEventListener("click", function () {
      dialog.close();
    });
  }

  if (prevBtn) {
    prevBtn.addEventListener("click", function () {
      renderSlide(currentIndex - 1);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", function () {
      renderSlide(currentIndex + 1);
    });
  }

  dialog.addEventListener("click", function (event) {
    if (event.target === dialog || event.target === stageEl) {
      dialog.close();
    }
  });

  dialog.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      renderSlide(currentIndex - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      renderSlide(currentIndex + 1);
    }
  });

  dialog.addEventListener("close", function () {
    document.body.classList.remove("lightbox-open");
    if (lastTrigger && typeof lastTrigger.focus === "function") {
      lastTrigger.focus();
    }
  });
})();
