// Posters first. Project cards and the featured stream paint a light static image; the
// heavy animation behind data-anim is requested only when the visitor asks for motion:
// hover or keyboard focus on a card, dwelling on a featured panel (home only), or the play button.
// Touch devices, reduced motion and constrained connections stay on the poster unless
// the visitor presses play.
const DWELL_MS = 900;

export function init({ motion }) {
  const images = [...document.querySelectorAll("img[data-anim]")];
  if (!images.length) return;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const auto = motion === "full" && fine;

  const holder = (img) => img.closest(".stream-media-frame, .project-visual");
  // Every state change is announced on the image, so a play button never disagrees with it.
  const changed = (img) => img.dispatchEvent(new Event("portfolio:media"));
  const stop = (img) => {
    delete img.dataset.playing;
    holder(img)?.classList.remove("is-loading", "is-playing");
    if (img.dataset.poster) img.src = img.dataset.poster;
    changed(img);
  };
  const play = (img) => {
    if (img.dataset.playing) return;
    img.dataset.playing = "1";
    img.dataset.poster ||= img.getAttribute("src");
    const frame = holder(img);
    frame?.classList.add("is-loading");
    changed(img);
    // Loaded off-screen first, so the poster stays until the animation can start.
    const loader = new Image();
    loader.onload = () => {
      frame?.classList.remove("is-loading");
      if (!img.dataset.playing) return;
      img.src = img.dataset.anim;
      frame?.classList.add("is-playing");
    };
    loader.onerror = () => stop(img);
    loader.src = img.dataset.anim;
  };

  // Cards: motion follows the pointer or the keyboard focus.
  if (auto) {
    document.querySelectorAll(".project-card").forEach((card) => {
      const img = card.querySelector("img[data-anim]");
      if (!img) return;
      card.addEventListener("pointerenter", () => play(img));
      card.addEventListener("pointerleave", () => {
        if (!card.contains(document.activeElement)) stop(img);
      });
      card.addEventListener("focusin", () => play(img));
      card.addEventListener("focusout", (event) => {
        if (!card.contains(event.relatedTarget) && !card.matches(":hover")) stop(img);
      });
    });
  }

  // Featured stream: a real play button everywhere, plus autoplay after a short dwell.
  document.querySelectorAll(".stream-media").forEach((figure) => {
    const img = figure.querySelector("img[data-anim]");
    const button = figure.querySelector("[data-media-toggle]");
    if (!img || !button) return;
    const label = button.querySelector(".media-play-text");
    let timer = 0;
    let declined = false;
    const sync = () => {
      const playing = Boolean(img.dataset.playing);
      button.setAttribute("aria-pressed", String(playing));
      label.textContent = playing ? button.dataset.labelStop : button.dataset.labelPlay;
    };
    img.addEventListener("portfolio:media", sync);
    button.hidden = false;
    button.addEventListener("click", () => {
      declined = Boolean(img.dataset.playing);
      if (declined) stop(img);
      else play(img);
    });
    // On a case page the picture is on screen at load, so only the play button starts it.
    if (!auto || figure.closest(".case-page") || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(
      (entries) => {
        const visible = entries[entries.length - 1].isIntersecting;
        clearTimeout(timer);
        if (!visible) {
          declined = false;
          stop(img);
        } else if (!declined) {
          timer = setTimeout(() => play(img), DWELL_MS);
        }
      },
      { threshold: 0.6 },
    ).observe(figure);
  });
}
