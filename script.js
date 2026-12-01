(function () {
  var header = document.querySelector(".site-header");
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  var links = nav ? nav.querySelectorAll("a") : [];
  var form = document.getElementById("rfq-form") || document.getElementById("contact-form");
  var statusEl = document.getElementById("form-status");
  var errorEl = document.getElementById("form-error");

  /* === Form delivery =======================================================
   * Set FORM_ENDPOINT to your form service URL. The RFQ form will POST to it
   * (including any attached requisition). Until this is set, the form opens a
   * pre-filled email instead. It will not show a "sent" message unless the
   * form service actually accepts the request.
   *
   * Examples:
   *   Formspree:  "https://formspree.io/f/xxxxxxxx"
   *   Web3Forms: "https://api.web3forms.com/submit?access_key=YOUR_KEY"
   *              (the access_key query parameter is sent as a form field)
   *
   * When a form service is set up, put its URL in FORM_ENDPOINT below, including quotes.
   * ======================================================================= */
  var FORM_ENDPOINT = "";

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

  function fieldValue(name) {
    var el = form.elements[name];
    if (!el) return "";
    if (el.length && el[0] && el[0].type === "checkbox") {
      return Array.prototype.filter.call(el, function (box) { return box.checked; })
        .map(function (box) { return box.value; }).join(", ");
    }
    return (el.value || "").trim();
  }

  function selectedServices() {
    return Array.prototype.filter.call(form.querySelectorAll('input[name="services"]:checked'), function (box) {
      return true;
    }).map(function (box) { return box.value; });
  }

  function showStatus(message, isError) {
    if (!statusEl) return;
    statusEl.hidden = false;
    statusEl.classList.toggle("is-error", !!isError);
    statusEl.innerHTML = message;
  }

  function hideStatus() {
    if (!statusEl) return;
    statusEl.hidden = true;
    statusEl.textContent = "";
    statusEl.classList.remove("is-error");
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function validateRfq() {
    var company = fieldValue("company");
    var name = fieldValue("name");
    var email = fieldValue("email");
    var vessel = fieldValue("vessel");
    var port = fieldValue("port");
    var items = fieldValue("items");
    var imo = fieldValue("imo");
    var services = selectedServices();
    if (!company || !name || !email || !validEmail(email) || !vessel || !port || !items || !services.length) {
      if (errorEl) {
        errorEl.hidden = false;
        errorEl.textContent = "Please complete the required fields, including a valid email address, a port and at least one service.";
      }
      return false;
    }
    if (imo && !/^[0-9]{7}$/.test(imo)) {
      if (errorEl) {
        errorEl.hidden = false;
        errorEl.textContent = "The IMO number should be seven digits, or left blank.";
      }
      return false;
    }
    if (errorEl) errorEl.hidden = true;
    return true;
  }

  function rfqBody() {
    var lines = [
      "Port Said quote request",
      "",
      "Company: " + fieldValue("company"),
      "Name: " + fieldValue("name"),
      "Email: " + fieldValue("email"),
      "Phone / WhatsApp: " + (fieldValue("phone") || "(not given)"),
      "Vessel: " + fieldValue("vessel"),
      "IMO: " + (fieldValue("imo") || "(not given)"),
      "ETA: " + (fieldValue("eta") || "(not given)"),
      "Port: " + fieldValue("port"),
      "Services: " + selectedServices().join(", "),
      "",
      "Items / notes:",
      fieldValue("items")
    ];
    return lines.join("\n");
  }

  function endpointIsReady(value) {
    if (!value) return false;
    value = value.trim();
    if (!value) return false;
    if (value.indexOf("http") !== 0) return false;
    return true;
  }

  function parseEndpoint(raw) {
    var url = raw.trim();
    var accessKey = "";
    try {
      var parsed = new URL(url);
      if (parsed.searchParams.get("access_key")) {
        accessKey = parsed.searchParams.get("access_key");
        parsed.searchParams.delete("access_key");
        url = parsed.toString();
      }
    } catch (err) {}
    return { url: url, accessKey: accessKey };
  }

  function openMailtoFallback(withAttachmentNote) {
    var to = "info@astarmaritimeservices.com";
    var vessel = fieldValue("vessel") || "quote request";
    var subject = "RFQ: " + vessel + " — " + fieldValue("port");
    var body = rfqBody();
    if (withAttachmentNote) {
      body += "\n\n(A file was selected on the form. Please attach it to this email before sending — a mailto link cannot include the file.)";
    }
    var href = "mailto:" + to + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
    window.location.href = href;
    var note = "Your email app should open with this request filled in. If it does not, send the same details to <a href=\"mailto:info@astarmaritimeservices.com\">info@astarmaritimeservices.com</a>.";
    if (withAttachmentNote) {
      note += " Please attach your requisition or stores list to the email before you send it.";
    }
    showStatus(note, false);
  }

  function postToEndpoint(raw) {
    var parsed = parseEndpoint(raw);
    var data = new FormData(form);
    // Collect checkbox values into one field for services that expect a single string
    data.set("services", selectedServices().join(", "));
    data.set("subject", "RFQ: " + (fieldValue("vessel") || "quote request") + " — " + fieldValue("port"));
    if (parsed.accessKey) data.set("access_key", parsed.accessKey);
    data.set("from_name", fieldValue("name"));
    data.set("replyto", fieldValue("email"));

    var submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    showStatus("Sending your request…", false);

    fetch(parsed.url, {
      method: "POST",
      body: data,
      headers: { "Accept": "application/json" }
    }).then(function (response) {
      if (!response.ok) throw new Error("Form service returned " + response.status);
      form.reset();
      showStatus("Thank you. Your request has been sent. We will come back to you as soon as we can.", false);
    }).catch(function () {
      showStatus("We could not send the form just now. You can try again, or email <a href=\"mailto:info@astarmaritimeservices.com\">info@astarmaritimeservices.com</a> with the same details.", true);
    }).then(function () {
      if (submitBtn) submitBtn.disabled = false;
    });
  }

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      hideStatus();
      if (!validateRfq()) return;
      var fileInput = form.elements.attachment;
      var hasFile = fileInput && fileInput.files && fileInput.files.length > 0;
      if (endpointIsReady(FORM_ENDPOINT)) {
        postToEndpoint(FORM_ENDPOINT);
        return;
      }
      openMailtoFallback(hasFile);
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
        if (activeThumb) {
          thumbsWrap.scrollTo({
            left: activeThumb.offsetLeft - (thumbsWrap.clientWidth - activeThumb.clientWidth) / 2,
            behavior: reduceMotion ? "auto" : "smooth"
          });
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
