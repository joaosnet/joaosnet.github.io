// Posters first. Every project picture paints a light static image; the heavy animation behind
// data-anim is requested only by its play button, on every device. Scrolling, hovering and
// moving the keyboard focus are not requests. Project cards have no play button, so they stay
// on the poster; the animation plays in the featured stream and on the project page.
export function init() {
  const images = [...document.querySelectorAll("img[data-anim]")];
  if (!images.length) return;

  const holder = (img) => img.closest(".stream-media-frame");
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
