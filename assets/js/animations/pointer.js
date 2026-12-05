// Pointer craft for fine pointers (mouse, trackpad): a drawn cursor in the theme colours,
// a reticle that trails the pointer and locks onto controls, a ping on click, a spotlight
// on cards, a light tilt on media and a magnetic main action. Touch never sees any of it,
// reduced motion keeps only the drawn cursor (nothing follows or moves), and the visitor
// can switch everything off in the appearance panel (stored in this browser as "portfolio-pointer").
const KEY = "portfolio-pointer";
const LOCKABLE =
  'a[href], button:not(:disabled), summary, [role="tab"], label[for], select, input[type="range"], input[type="checkbox"], input[type="radio"]';
const QUIET = 'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]), textarea, [contenteditable="true"], iframe';
const SPOTLIGHT = ".project-card, .service-card";
const MAGNETIC = ".hero-actions .button.primary, .header-contact";
const PAD = 6;
const IDLE = 16;
const MAX_LOCK = { width: 560, height: 380 };

const read = () => {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};
const write = (value) => {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* The choice still holds for this page. */
  }
};

export function init({ motion }) {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const root = document.documentElement;
  const lively = motion === "full";
  let enabled = read() !== "off";

  // --- Drawn cursor: an SVG arrow rebuilt from the live theme colours. ---
  const probe = document.createElement("span");
  probe.hidden = true;
  document.body.append(probe);
  const colour = (name) => {
    probe.style.color = `var(${name})`;
    return getComputedStyle(probe).color;
  };
  const arrow = (fill, stroke) => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">' +
      `<path d="M5 3.5 22.5 12.2 14.6 14.9 11.4 23Z" fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 5 4`;
  };
  let painted = "";
  const paintCursor = () => {
    const bg = colour("--bg");
    const text = colour("--text");
    const accent = colour("--cyan");
    // Unchanged colours write nothing: the observer below watches this same style attribute.
    if (painted === bg + text + accent) return;
    painted = bg + text + accent;
    root.style.setProperty("--cursor-default", `${arrow(bg, text)}, auto`);
    root.style.setProperty("--cursor-pointer", `${arrow(accent, bg)}, pointer`);
  };

  // --- Reticle and ping layer. ---
  const layer = document.createElement("div");
  layer.className = "pointer-layer";
  layer.setAttribute("aria-hidden", "true");
  const reticle = document.createElement("div");
  reticle.className = "reticle";
  reticle.innerHTML = '<i></i><i></i><i></i><i></i><span class="reticle-hint"></span>';
  const hint = reticle.lastElementChild;
  layer.append(reticle);

  const pointer = { x: -100, y: -100 };
  const box = { x: -100, y: -100, w: IDLE, h: IDLE };
  let lock = null;
  let hovered = null;
  let frame = 0;
  let seen = false;

  const lockFor = (target) => {
    if (!(target instanceof Element) || target.closest(QUIET)) return null;
    const candidate = target.closest(LOCKABLE);
    if (!candidate) return null;
    const rect = candidate.getBoundingClientRect();
    return rect.width >= 8 &&
      rect.height >= 8 &&
      rect.width <= MAX_LOCK.width &&
      rect.height <= MAX_LOCK.height
      ? candidate
      : null;
  };
  const hintFor = (element) => {
    if (!element?.matches("a[href]")) return "";
    if (element.hasAttribute("download")) return "↓";
    return element.target === "_blank" ? "↗" : "";
  };
  const goal = () => {
    if (lock?.isConnected) {
      const rect = lock.getBoundingClientRect();
      if (rect.width && rect.height) {
        // The frame leans a little towards the pointer, like a magnet.
        const pullX = (pointer.x - (rect.left + rect.width / 2)) * 0.08;
        const pullY = (pointer.y - (rect.top + rect.height / 2)) * 0.08;
        return {
          x: rect.left - PAD + pullX,
          y: rect.top - PAD + pullY,
          w: rect.width + PAD * 2,
          h: rect.height + PAD * 2,
        };
      }
    }
    // Free: a small frame riding behind the arrow.
    return { x: pointer.x + 6, y: pointer.y + 8, w: IDLE, h: IDLE };
  };
  const tick = () => {
    frame = 0;
    const to = goal();
    const ease = lock ? 0.24 : 0.34;
    let moving = false;
    for (const key of ["x", "y", "w", "h"]) {
      const delta = to[key] - box[key];
      if (Math.abs(delta) > 0.1) {
        box[key] += delta * ease;
        moving = true;
      } else box[key] = to[key];
    }
    reticle.style.transform = `translate3d(${box.x.toFixed(1)}px, ${box.y.toFixed(1)}px, 0)`;
    reticle.style.width = `${box.w.toFixed(1)}px`;
    reticle.style.height = `${box.h.toFixed(1)}px`;
    if (moving) frame = requestAnimationFrame(tick);
  };
  const wake = () => {
    if (!frame && enabled && seen) frame = requestAnimationFrame(tick);
  };
  const show = (visible) => reticle.classList.toggle("is-visible", visible && enabled && lively);

  // --- Spotlight, tilt and magnet: plain CSS variables on the element under the pointer. ---
  let tilted = null;
  let pulled = null;
  const release = () => {
    if (tilted) {
      tilted.classList.remove("is-tilting");
      for (const name of ["--rx", "--ry", "--gx", "--gy"]) tilted.style.removeProperty(name);
      tilted = null;
    }
    if (pulled) {
      pulled.style.removeProperty("--tx");
      pulled.style.removeProperty("--ty");
      pulled = null;
    }
  };
  const react = (target) => {
    const card = target.closest(SPOTLIGHT);
    if (card) {
      const rect = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${(pointer.x - rect.left).toFixed(0)}px`);
      card.style.setProperty("--my", `${(pointer.y - rect.top).toFixed(0)}px`);
    }
    const tilt = target.closest("[data-tilt]");
    const magnet = target.closest(MAGNETIC);
    if (tilt !== tilted || magnet !== pulled) release();
    if (tilt) {
      const rect = tilt.getBoundingClientRect();
      const px = (pointer.x - rect.left) / rect.width;
      const py = (pointer.y - rect.top) / rect.height;
      tilt.classList.add("is-tilting");
      tilt.style.setProperty("--rx", `${((0.5 - py) * 7).toFixed(2)}deg`);
      tilt.style.setProperty("--ry", `${((px - 0.5) * 9).toFixed(2)}deg`);
      tilt.style.setProperty("--gx", `${(px * 100).toFixed(0)}%`);
      tilt.style.setProperty("--gy", `${(py * 100).toFixed(0)}%`);
      tilted = tilt;
    }
    if (magnet) {
      const rect = magnet.getBoundingClientRect();
      magnet.style.setProperty("--tx", `${((pointer.x - (rect.left + rect.width / 2)) * 0.12).toFixed(1)}px`);
      magnet.style.setProperty("--ty", `${((pointer.y - (rect.top + rect.height / 2)) * 0.2).toFixed(1)}px`);
      pulled = magnet;
    }
  };

  const onMove = (event) => {
    if (!enabled || !lively) return;
    if (event.pointerType === "touch") {
      show(false);
      return;
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    if (!seen) {
      // First movement: start under the pointer instead of flying in from a corner.
      seen = true;
      Object.assign(box, goal());
    }
    if (target !== hovered) {
      hovered = target;
      lock = lockFor(target);
      reticle.classList.toggle("is-locked", Boolean(lock));
      hint.textContent = hintFor(lock);
      show(!target.closest(QUIET));
    }
    react(target);
    wake();
  };
  const ping = (event) => {
    if (!enabled || !lively || event.pointerType === "touch") return;
    const dot = document.createElement("span");
    dot.className = "pointer-ping";
    dot.style.left = `${event.clientX}px`;
    dot.style.top = `${event.clientY}px`;
    dot.addEventListener("animationend", () => dot.remove());
    layer.append(dot);
  };

  document.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener(
    "pointerdown",
    (event) => {
      reticle.classList.add("is-pressed");
      ping(event);
    },
    { passive: true },
  );
  document.addEventListener("pointerup", () => reticle.classList.remove("is-pressed"), { passive: true });
  root.addEventListener("pointerleave", () => {
    show(false);
    release();
    hovered = null;
  });
  addEventListener("blur", () => show(false));
  // A locked control moves with the page: keep the frame on it while scrolling.
  addEventListener("scroll", wake, { passive: true });

  // --- On/off switch in the appearance panel. ---
  const apply = () => {
    root.classList.toggle("has-cursor", enabled);
    root.classList.toggle("has-pointer-fx", enabled && lively);
    if (enabled) paintCursor();
    else {
      show(false);
      release();
    }
  };
  const row = document.querySelector("[data-pointer-row]");
  const toggle = document.querySelector("[data-pointer-toggle]");
  if (row && toggle) {
    row.hidden = false;
    toggle.setAttribute("aria-pressed", String(enabled));
    toggle.addEventListener("click", () => {
      enabled = !enabled;
      write(enabled ? "on" : "off");
      toggle.setAttribute("aria-pressed", String(enabled));
      apply();
    });
  }
  // Theme and hue changes repaint the arrow.
  let repaint = 0;
  new MutationObserver(() => {
    clearTimeout(repaint);
    repaint = setTimeout(() => enabled && paintCursor(), 120);
  }).observe(root, { attributes: true, attributeFilter: ["data-theme", "style"] });

  if (lively) document.body.append(layer);
  apply();
}
