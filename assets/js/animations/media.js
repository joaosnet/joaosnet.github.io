// Posters first. Project cards and the featured stream paint a light static image; the
// heavy animation behind data-anim is requested only when the visitor asks for motion:
// resting the pointer on a card, or the play button. Scrolling past, crossing a card with the
// pointer and moving the keyboard focus are not requests.
// Touch devices, reduced motion and constrained connections stay on the poster unless
// the visitor presses play.
const HOVER_MS = 300;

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

  // Cards: motion follows a pointer that rests on the card.
  if (auto) {
    document.querySelectorAll(".project-card").forEach((card) => {
      const img = card.querySelector("img[data-anim]");
      if (!img) return;
      let timer = 0;
      card.addEventListener("pointerenter", () => {
        timer = setTimeout(() => play(img), HOVER_MS);
      });
      card.addEventListener("pointerleave", () => {
        clearTimeout(timer);
        stop(img);
      });
    });
  }

  // Featured stream: only the play button starts it, on every device.
  document.querySelectorAll(".stream-media").forEach((figure) => {
    const img = figure.querySelector("img[data-anim]");
    const button = figure.querySelector("[data-media-toggle]");
    if (!img || !button) return;
    const label = button.querySelector(".media-play-text");
    const sync = () => {
      const playing = Boolean(img.dataset.playing);
      button.setAttribute("aria-pressed", String(playing));
      label.textContent = playing ? button.dataset.labelStop : button.dataset.labelPlay;
    };
    img.addEventListener("portfolio:media", sync);
    button.hidden = false;
    button.addEventListener("click", () => {
      if (img.dataset.playing) stop(img);
      else play(img);
    });
  });
}
