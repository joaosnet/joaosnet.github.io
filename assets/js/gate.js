"use strict";
/* Entry gate and end-of-page question. The answer stays in this browser; metrics only
   receive the fixed data-track identifier of the chosen button, through analytics.js. */
(() => {
  const root = document.documentElement;
  const gate = document.getElementById("visitor-gate");
  const exitPoll = document.getElementById("exit-poll");
  const ROLE = "portfolio-visitor-role";
  const EXIT = "portfolio-exit-answer";
  // Pages without a gate (privacy, 404) and browsers without <dialog> stay readable.
  if (!gate || typeof gate.showModal !== "function") {
    root.classList.remove("gate-pending");
    return;
  }
  const memory = {};
  const read = (key) => {
    try {
      return localStorage.getItem(key) || memory[key] || "";
    } catch {
      return memory[key] || "";
    }
  };
  const write = (key, value) => {
    memory[key] = value;
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Without storage the answer holds for this page only. */
    }
  };
  const ask = (dialog, key, done) => {
    dialog.addEventListener("cancel", (event) => event.preventDefault());
    // Some browsers let a second Escape close a modal; reopen until answered.
    dialog.addEventListener("close", () => {
      if (!read(key)) dialog.showModal();
    });
    dialog.addEventListener("click", (event) => {
      const button =
        event.target instanceof Element
          ? event.target.closest("[data-answer]")
          : null;
      if (!button) return;
      write(key, button.dataset.answer);
      dialog.close();
      if (done) done();
    });
    dialog.showModal();
  };
  const watchEnd = () => {
    const footer = document.querySelector(".site-footer");
    if (!exitPoll || !footer || read(EXIT) || !("IntersectionObserver" in window))
      return;
    const observer = new IntersectionObserver((entries) => {
      // Only after real reading: the footer is in view and the page was scrolled.
      if (
        !entries.some((entry) => entry.isIntersecting) ||
        window.scrollY < 100 ||
        document.querySelector("dialog[open]")
      )
        return;
      observer.disconnect();
      ask(exitPoll, EXIT);
    });
    observer.observe(footer);
  };
  if (read(ROLE)) {
    root.classList.remove("gate-pending");
    watchEnd();
  } else {
    ask(gate, ROLE, watchEnd);
    root.classList.remove("gate-pending");
  }
})();
