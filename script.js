const menuButton = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".site-nav");

menuButton?.addEventListener("click", () => {
  const isOpen = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
  navigation?.classList.toggle("is-open", !isOpen);
});

navigation?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    menuButton?.setAttribute("aria-expanded", "false");
    menuButton?.setAttribute("aria-label", "Open navigation");
    navigation.classList.remove("is-open");
  });
});

const year = document.querySelector("#current-year");
if (year) year.textContent = String(new Date().getFullYear());

const themeButton = document.querySelector("#theme-toggle");
const storedTheme = localStorage.getItem("lakshita-portfolio-theme");
if (storedTheme === "dark") document.body.dataset.theme = "dark";
themeButton?.setAttribute("aria-pressed", String(document.body.dataset.theme === "dark"));
themeButton?.setAttribute("aria-label", document.body.dataset.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
themeButton?.addEventListener("click", () => {
  const dark = document.body.dataset.theme !== "dark";
  document.body.dataset.theme = dark ? "dark" : "light";
  localStorage.setItem("lakshita-portfolio-theme", dark ? "dark" : "light");
  themeButton.setAttribute("aria-pressed", String(dark));
  themeButton.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
});

const contactForm = document.querySelector("#contact-form");
const contactStatus = document.querySelector("#contact-status");
contactForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!contactForm.reportValidity()) return;

  const submitButton = contactForm.querySelector("button[type=submit]");
  const buttonText = submitButton?.innerHTML;
  const values = new FormData(contactForm);
  const payload = Object.fromEntries(values.entries());
  if (payload.website) return;

  const openEmailDraft = () => {
    const subject = encodeURIComponent(`Portfolio inquiry from ${payload.name}`);
    const body = encodeURIComponent(`Name: ${payload.name}\nEmail: ${payload.email}\n\n${payload.message}`);
    if (contactStatus) {
      contactStatus.textContent = "Your email app should open with your note ready. Review it there, then send it to Lakshita.";
    }
    window.location.href = `mailto:erlakshitaguptanitj@gmail.com?subject=${subject}&body=${body}`;
  };

  if (window.location.hostname.endsWith(".github.io")) {
    openEmailDraft();
    return;
  }

  if (submitButton) {
    submitButton.disabled = true;
    submitButton.textContent = "Sending…";
  }
  if (contactStatus) contactStatus.textContent = "Sending your note…";

  fetch("/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  })
    .then(async (response) => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || "Please try again.");
      if (contactStatus) contactStatus.textContent = result.message || "Thanks — your note has been received.";
      contactForm.reset();
    })
    .catch(() => {
      openEmailDraft();
    })
    .finally(() => {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.innerHTML = buttonText || "Send message";
      }
    });
});
