const audienceGate = document.querySelector("#audience-gate");
const audienceChoices = [...document.querySelectorAll("[data-audience-choice]")];
const siteContent = document.querySelector("#site-content");
const privacyNotice = document.querySelector("#privacy-notice");
const storageRead = (key) => {
  try { return window.sessionStorage.getItem(key); } catch { return null; }
};
const storageWrite = (key, value) => {
  try { window.sessionStorage.setItem(key, value); } catch { /* Continue without session storage. */ }
};
const gateKey = "project-invest-welcome-complete";
const noticeKey = "project-invest-storage-notice-seen";
const gateComplete = storageRead(gateKey) === "1";

if (audienceGate && siteContent) {
  if (gateComplete) {
    audienceGate.hidden = true;
  } else {
    siteContent.inert = true;
    siteContent.setAttribute("aria-hidden", "true");
    document.body.classList.add("audience-gate-open");
    audienceChoices[0]?.focus();
    audienceGate.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        return;
      }
      if (event.key !== "Tab" || !audienceChoices.length) return;
      const first = audienceChoices[0];
      const last = audienceChoices[audienceChoices.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });
    audienceChoices.forEach((choice) => choice.addEventListener("click", () => {
      storageWrite(gateKey, "1");
    }));
  }
}

if (privacyNotice && gateComplete && storageRead(noticeKey) !== "1") {
  privacyNotice.hidden = false;
  requestAnimationFrame(() => privacyNotice.classList.add("is-visible"));
}
privacyNotice?.querySelector(".privacy-notice-close")?.addEventListener("click", () => {
  storageWrite(noticeKey, "1");
  privacyNotice.classList.remove("is-visible");
  privacyNotice.hidden = true;
});

const menuButton = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector(".primary-nav");

if (menuButton && primaryNav) {
  const menuLabel = menuButton.querySelector(".menu-label");
  const setMenuOpen = (open) => {
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    if (menuLabel) menuLabel.textContent = open ? "Close" : "Menu";
    primaryNav.classList.toggle("open", open);
  };
  menuButton.addEventListener("click", () => {
    setMenuOpen(menuButton.getAttribute("aria-expanded") !== "true");
  });
  primaryNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenuOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuButton.getAttribute("aria-expanded") === "true") {
      setMenuOpen(false);
      menuButton.focus();
    }
  });
}

const revealItems = [...document.querySelectorAll(
  ".reveal, .editorial-intro > *, .activity-editorial > *, .people-grid > *, .content-grid > *, .record-preview article, .step-list article, .legal-list article, .approach-art, .activity-art, .detail-panels article, .leadership-copy"
)];
if (revealItems.length) {
  const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (typeof window.IntersectionObserver === "function" && !motionPreference.matches) {
    revealItems.forEach((item) => item.classList.add("reveal"));
    document.body.classList.add("motion-ready");
    const observer = new window.IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("is-visible"));
  }
}

const form = document.querySelector("#contact-form");
if (form) {
  const button = document.querySelector("#submit-enquiry");
  const status = document.querySelector("#form-status");

  fetch("/api/contact/status", { headers: { Accept: "application/json" } })
    .then((response) => response.ok ? response.json() : Promise.reject())
    .then(({ ready }) => {
      if (ready) {
        button.disabled = false;
        status.textContent = "Your enquiry will be sent to info@projectinvestcapital.com. The website does not keep a database copy.";
      } else {
        status.textContent = "This form is not available yet. Please email info@projectinvestcapital.com directly.";
      }
    })
    .catch(() => {
      status.textContent = "";
    });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    button.disabled = true;
    status.textContent = "Sending your message…";
    const data = Object.fromEntries(new FormData(form).entries());
    try {
      const response = await fetch(form.action, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "The message could not be sent.");
      form.reset();
      status.textContent = "Thank you. Your enquiry was accepted for email delivery to the company.";
    } catch (error) {
      status.textContent = error.message || "The message could not be sent. Please try again later.";
      button.disabled = false;
    }
  });
}

const orbitArtwork = document.querySelector(".activity-visual");
const pointerOrb = orbitArtwork?.querySelector(".pointer-orb");
if (orbitArtwork && pointerOrb && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  orbitArtwork.addEventListener("pointermove", (event) => {
    const bounds = orbitArtwork.getBoundingClientRect();
    pointerOrb.style.left = `${event.clientX - bounds.left}px`;
    pointerOrb.style.top = `${event.clientY - bounds.top}px`;
    pointerOrb.classList.add("is-tracking");
  });
  orbitArtwork.addEventListener("pointerleave", () => {
    pointerOrb.classList.remove("is-tracking");
  });
}

const year = document.querySelector("#year");
if (year) year.textContent = new Date().getFullYear();
