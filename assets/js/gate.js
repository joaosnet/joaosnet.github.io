"use strict";
/* Entry and end-of-page questions. Both are optional corner cards: the page is readable
   from the first paint and nothing traps the visitor. The answer (or the dismissal) stays
   in this browser; metrics only receive the fixed data-track identifier of the chosen
   button, through analytics.js. */
(() => {
  const gate = document.getElementById("visitor-gate");
  const exitPoll = document.getElementById("exit-poll");
  const ROLE = "portfolio-visitor-role";
  const EXIT = "portfolio-exit-answer";
  const DISMISSED = "dismissed";
  // Pages without the questions (privacy, 404) have nothing to do.
  if (!gate) return;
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
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      // Escape closes the card from anywhere, so a keyboard visitor never has to walk
      // the whole page to reach it. A layer opened by the visitor (terminal, menu,
      // palette) takes the key first.
      const inside = dialog.contains(document.activeElement);
      if (
        !inside &&
        document.querySelector(
          'dialog[open]:not(.gate-dialog), [aria-expanded="true"]',
        )
      )
        return;
      if (inside) event.preventDefault();
      finish(DISMISSED);
    };
    const finish = (value) => {
      document.removeEventListener("keydown", onKey, true);
      write(key, value);
      // Keyboard users who answered from inside the card continue from the content.
      if (dialog.contains(document.activeElement))
        document.getElementById("main-content")?.focus({ preventScroll: true });
      dialog.removeAttribute("open");
      if (done) done(value);
    };
    dialog.addEventListener("click", (event) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      const answer = target.closest("[data-answer]");
      if (answer) finish(answer.dataset.answer);
      else if (target.closest("[data-dismiss]")) finish(DISMISSED);
    });
    // Capture phase: read the page state before other handlers react to the same key.
    document.addEventListener("keydown", onKey, true);
    // Opened through the attribute, not show(): a non-modal card must not move focus
    // away from what the visitor is reading.
    dialog.setAttribute("open", "");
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
    watchEnd();
    return;
  }
  // The entry question waits for a sign of interest, so the first screen stays clean.
  const engaged = () => window.scrollY > window.innerHeight * 0.6;
  const onScroll = () => {
    if (!engaged()) return;
    window.removeEventListener("scroll", onScroll);
    // Whoever closed the first question is not asked a second one on the same page.
    ask(gate, ROLE, (value) => {
      if (value !== DISMISSED) watchEnd();
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
