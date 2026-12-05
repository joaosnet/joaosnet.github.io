// Progressive enhancement entry point. The static HTML is complete without it;
// each module only upgrades markup that already works on its own.
const root = document.documentElement;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const connection = navigator.connection;
const constrained =
  Boolean(connection?.saveData) ||
  /(^|-)2g$/.test(connection?.effectiveType || "") ||
  (navigator.hardwareConcurrency || 4) <= 2;
const motion = reducedMotion || constrained ? "reduced" : "full";
root.dataset.motion = motion;

const load = (path, options) =>
  import(path)
    .then((module) => module.init?.(options))
    .catch(() => {
      /* Enhancement failed; the static layout stays fully usable. */
    });

const context = { motion };
// Modules that change the page height (pinned stream, stacked cards).
const layout = [load("./status-bar.js", context)];
if (document.querySelector("[data-stream]")) layout.push(load("./scroll-stream.js", context));
if (document.querySelector("[data-stack]")) layout.push(load("./draggable-cards.js", context));
if (document.querySelector("[data-reveal]")) load("./reveal.js", context);
if (document.querySelector("img[data-anim]")) load("./media.js", context);
// Mouse and trackpad only; touch screens never download the pointer module.
if (matchMedia("(hover: hover) and (pointer: fine)").matches) load("./pointer.js", context);

// A link to a section (/#education, /#contact) must still land on it after the
// enhancements above resize the page, unless the visitor already moved on their own.
if (location.hash.length > 1) {
  let moved = false;
  const stop = () => {
    moved = true;
  };
  const inputs = ["wheel", "touchstart", "keydown", "pointerdown"];
  inputs.forEach((type) => addEventListener(type, stop, { once: true, passive: true }));
  Promise.all(layout).then(() =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        inputs.forEach((type) => removeEventListener(type, stop));
        if (moved) return;
        let target = null;
        try {
          target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        } catch {
          /* Malformed hash: nothing to land on. */
        }
        target?.scrollIntoView({ block: "start", behavior: "instant" });
      }),
    ),
  );
}

const heroArt = document.querySelector("[data-hero-mesh]");
if (heroArt && motion === "full" && "IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      load("../3d/hero-mesh.js", { ...context, host: heroArt });
    }
  });
  observer.observe(heroArt);
}
