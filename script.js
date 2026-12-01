(function () {
  var header = document.querySelector(".site-header");
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  var links = nav ? nav.querySelectorAll("a") : [];
  var form = document.getElementById("contact-form");
  var success = document.getElementById("form-success");
  var errorEl = document.getElementById("form-error");

  function setMenu(open) {
    if (!header || !toggle) return;
    header.classList.toggle("nav-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    document.body.style.overflow = open ? "hidden" : "";
  }

  if (toggle) {
    toggle.addEventListener("click", function () {
      setMenu(!header.classList.contains("nav-open"));
    });
  }

  links.forEach(function (link) {
    link.addEventListener("click", function () {
      setMenu(false);
    });
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") setMenu(false);
  });

  document.addEventListener("click", function (event) {
    if (header && !header.contains(event.target)) setMenu(false);
  });

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var name = form.elements.name.value.trim();
      var email = form.elements.email.value.trim();
      var message = form.elements.message.value.trim();
      var validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
      if (!name || !email || !message || !validEmail) {
        if (errorEl) errorEl.hidden = false;
        return;
      }
      if (errorEl) errorEl.hidden = true;
      form.hidden = true;
      if (success) success.hidden = false;
    });
  }

  /* Fleet photo carousel: scroll-snap + drag, arrows, dots, thumbs, keyboard */
  var carousel = document.querySelector("[data-carousel]");
  if (carousel) {
    var track = carousel.querySelector("[data-carousel-track]");
    var slides = Array.prototype.slice.call(carousel.querySelectorAll(".fleet-carousel-slide"));
    var prevBtn = carousel.querySelector("[data-carousel-prev]");
    var nextBtn = carousel.querySelector("[data-carousel-next]");
    var dotsWrap = carousel.querySelector("[data-carousel-dots]");
    var thumbsWrap = carousel.querySelector("[data-carousel-thumbs]");
    var status = carousel.querySelector("[data-carousel-status]");
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var current = 0;
    var drag = { active: false, startX: 0, startScroll: 0, moved: false, pointerId: null };

    function captionFor(index) {
      var cap = slides[index] && slides[index].querySelector("figcaption");
      return cap ? cap.textContent.trim() : "";
    }

    function scrollToIndex(index, instant) {
      index = Math.max(0, Math.min(slides.length - 1, index));
      var slide = slides[index];
      var left = slide.offsetLeft - (track.clientWidth - slide.clientWidth) / 2;
      track.scrollTo({ left: left, behavior: instant || reduceMotion ? "auto" : "smooth" });
      setCurrent(index);
    }

    function setCurrent(index) {
      current = index;
      slides.forEach(function (slide, i) {
        slide.classList.toggle("is-active", i === index);
        slide.classList.toggle("is-prev", i === index - 1);
        slide.classList.toggle("is-next", i === index + 1);
        slide.setAttribute("aria-hidden", i === index ? "false" : "true");
      });
      if (prevBtn) {
        prevBtn.disabled = index === 0;
        prevBtn.setAttribute("aria-disabled", index === 0 ? "true" : "false");
      }
      if (nextBtn) {
        nextBtn.disabled = index === slides.length - 1;
        nextBtn.setAttribute("aria-disabled", index === slides.length - 1 ? "true" : "false");
      }
      if (dotsWrap) {
        Array.prototype.forEach.call(dotsWrap.children, function (dot, i) {
          if (i === index) dot.setAttribute("aria-current", "true");
          else dot.removeAttribute("aria-current");
        });
      }
      if (thumbsWrap) {
        Array.prototype.forEach.call(thumbsWrap.children, function (thumb, i) {
          if (i === index) thumb.setAttribute("aria-current", "true");
          else thumb.removeAttribute("aria-current");
        });
        var activeThumb = thumbsWrap.children[index];
        if (activeThumb && activeThumb.scrollIntoView) {
          activeThumb.scrollIntoView({ inline: "center", block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
        }
      }
      if (status) status.textContent = (index + 1) + " of " + slides.length + " — " + captionFor(index);
    }

    function nearestIndex() {
      var mid = track.scrollLeft + track.clientWidth / 2;
      var best = 0;
      var bestDist = Infinity;
      slides.forEach(function (slide, i) {
        var center = slide.offsetLeft + slide.offsetWidth / 2;
        var dist = Math.abs(center - mid);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      });
      return best;
    }

    slides.forEach(function (slide, i) {
      var img = slide.querySelector("img");
      var cap = captionFor(i);
      if (dotsWrap) {
        var dot = document.createElement("button");
        dot.type = "button";
        dot.setAttribute("aria-label", "Show photo " + (i + 1) + (cap ? ": " + cap : ""));
        if (i === 0) dot.setAttribute("aria-current", "true");
        dot.addEventListener("click", function () { scrollToIndex(i); });
        dotsWrap.appendChild(dot);
      }
      if (thumbsWrap && img) {
        var thumb = document.createElement("button");
        thumb.type = "button";
        thumb.setAttribute("aria-label", cap || ("Photo " + (i + 1)));
        if (i === 0) thumb.setAttribute("aria-current", "true");
        var thumbImg = document.createElement("img");
        thumbImg.src = img.currentSrc || img.src;
        thumbImg.alt = "";
        thumbImg.loading = "lazy";
        thumb.appendChild(thumbImg);
        thumb.addEventListener("click", function () { scrollToIndex(i); });
        thumbsWrap.appendChild(thumb);
      }
    });

    if (prevBtn) prevBtn.addEventListener("click", function () { scrollToIndex(current - 1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { scrollToIndex(current + 1); });

    carousel.addEventListener("keydown", function (event) {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        scrollToIndex(current - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        scrollToIndex(current + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        scrollToIndex(0);
      } else if (event.key === "End") {
        event.preventDefault();
        scrollToIndex(slides.length - 1);
      }
    });

    var scrollTick = false;
    track.addEventListener("scroll", function () {
      if (drag.active) return;
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(function () {
        scrollTick = false;
        setCurrent(nearestIndex());
      });
    }, { passive: true });

    track.addEventListener("pointerdown", function (event) {
      if (event.pointerType !== "mouse" || event.button !== 0) return;
      drag.active = true;
      drag.moved = false;
      drag.startX = event.clientX;
      drag.startScroll = track.scrollLeft;
      drag.pointerId = event.pointerId;
      track.classList.add("is-dragging");
      try { track.setPointerCapture(event.pointerId); } catch (err) {}
    });

    track.addEventListener("pointermove", function (event) {
      if (!drag.active || event.pointerId !== drag.pointerId) return;
      var dx = event.clientX - drag.startX;
      if (Math.abs(dx) > 4) drag.moved = true;
      track.scrollLeft = drag.startScroll - dx;
    });

    function endDrag(event) {
      if (!drag.active || (event && event.pointerId !== drag.pointerId)) return;
      drag.active = false;
      track.classList.remove("is-dragging");
      try { if (drag.pointerId != null) track.releasePointerCapture(drag.pointerId); } catch (err) {}
      scrollToIndex(nearestIndex());
    }

    track.addEventListener("pointerup", endDrag);
    track.addEventListener("pointercancel", endDrag);

    window.addEventListener("resize", function () {
      scrollToIndex(current, true);
    });

    setCurrent(0);
    scrollToIndex(0, true);
  }


  /* Ship supplies category tabs */
  var tabBlocks = document.querySelectorAll("[data-supply-tabs]");
  Array.prototype.forEach.call(tabBlocks, function (root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (tab) {
      return document.getElementById(tab.getAttribute("aria-controls"));
    });

    function activate(index, moveFocus) {
      tabs.forEach(function (tab, i) {
        var on = i === index;
        tab.setAttribute("aria-selected", on ? "true" : "false");
        tab.tabIndex = on ? 0 : -1;
        if (panels[i]) panels[i].hidden = !on;
      });
      if (moveFocus) tabs[index].focus();
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { activate(i, false); });
      tab.addEventListener("keydown", function (event) {
        var next = i;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (i + 1) % tabs.length;
        else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (i - 1 + tabs.length) % tabs.length;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = tabs.length - 1;
        else return;
        event.preventDefault();
        activate(next, true);
      });
    });
  });


  /* Certificate thumbnails: open a larger view */
  var certLinks = document.querySelectorAll('[data-lightbox="cert"]');
  var certDialog = document.getElementById("cert-lightbox");
  if (certLinks.length && certDialog && typeof certDialog.showModal === "function") {
    var certImage = certDialog.querySelector("img");
    var certCaption = certDialog.querySelector(".cert-lightbox-caption");
    var certClose = certDialog.querySelector(".cert-lightbox-close");

    function openCert(link) {
      if (!certImage) return;
      certImage.src = link.getAttribute("href");
      certImage.alt = (link.querySelector("img") && link.querySelector("img").getAttribute("alt")) || "";
      if (certCaption) certCaption.textContent = link.getAttribute("data-caption") || "";
      certDialog.showModal();
    }

    Array.prototype.forEach.call(certLinks, function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        openCert(link);
      });
    });

    if (certClose) {
      certClose.addEventListener("click", function () { certDialog.close(); });
    }
    certDialog.addEventListener("click", function (event) {
      if (event.target === certDialog) certDialog.close();
    });
    certDialog.addEventListener("close", function () {
      if (certImage) certImage.removeAttribute("src");
    });
  }

})();
