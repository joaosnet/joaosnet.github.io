// Hero flow diagram: pulses of light that travel along the edges of the static SVG.
// The geometry is read from the poster in the template (no-JS / reduced-motion
// fallback), so the drawing and the animation can never drift apart. The nodes are
// opaque HTML above this canvas: a pulse passes behind them.
const VIEW = 1000; // the poster viewBox, stretched to the frame
const PULSE_SPEED = 0.16; // px per ms
const TAIL = 64; // px
const AMBIENT_EVERY = 700; // ms between ambient pulses

const parsePoints = (value) =>
  value
    .trim()
    .split(/\s+/)
    .map((pair) => pair.split(",").map(Number));

const buildTrace = (points) => {
  const segments = [];
  let length = 0;
  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    const size = Math.hypot(x2 - x1, y2 - y1);
    segments.push({ x1, y1, x2, y2, start: length, size });
    length += size;
  }
  return { points, segments, length };
};

export function init({ host }) {
  const frame = host?.querySelector(".flow-frame");
  const poster = frame?.querySelector(".hero-mesh-poster");
  if (!frame || !poster) return;

  const canvas = document.createElement("canvas");
  canvas.className = "hero-mesh-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  poster.after(canvas);

  const root = document.documentElement;
  let color = "";
  const readColors = () => {
    color = getComputedStyle(root).getPropertyValue("--cyan").trim();
  };
  readColors();
  // Theme toggle and hue picker both mutate attributes on <html>.
  new MutationObserver(readColors).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme", "style"],
  });

  let width = 0;
  let height = 0;
  let traces = [];
  const pulses = [];
  const resize = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    width = frame.clientWidth;
    height = frame.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The stylesheet shows either the wide or the narrow group of edges.
    traces = [...poster.querySelectorAll("[data-mesh-trace]")]
      .filter((el) => el.getClientRects().length)
      .map((el) =>
        buildTrace(
          parsePoints(el.getAttribute("points")).map(([x, y]) => [
            (x / VIEW) * width,
            (y / VIEW) * height,
          ]),
        ),
      );
    pulses.length = 0;
  };
  resize();
  new ResizeObserver(resize).observe(frame);

  const spawn = (trace) => {
    if (trace && pulses.length < 24) pulses.push({ trace, head: 0 });
  };
  // Pointing at a node sends a pulse along every edge that touches it.
  frame.addEventListener("pointerover", (event) => {
    const node = event.target.closest?.(".flow-node");
    if (!node || node.contains(event.relatedTarget)) return;
    const box = node.getBoundingClientRect();
    const base = frame.getBoundingClientRect();
    const x = box.left + box.width / 2 - base.left;
    const y = box.top + box.height / 2 - base.top;
    traces.forEach((trace) => {
      if (
        [trace.points[0], trace.points.at(-1)].some(
          ([px, py]) => Math.hypot(px - x, py - y) < 8,
        )
      )
        spawn(trace);
    });
  });

  let lastAmbient = 0;
  const draw = (now, dt) => {
    ctx.clearRect(0, 0, width, height);
    if (now - lastAmbient > AMBIENT_EVERY) {
      lastAmbient = now;
      spawn(traces[Math.floor(Math.random() * traces.length)]);
    }
    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    for (let i = pulses.length - 1; i >= 0; i -= 1) {
      const pulse = pulses[i];
      pulse.head += dt * PULSE_SPEED;
      const tail = pulse.head - TAIL;
      if (tail >= pulse.trace.length) {
        pulses.splice(i, 1);
        continue;
      }
      // Drawn segment by segment, so the pulse follows the elbows.
      for (const s of pulse.trace.segments) {
        const from = Math.max(0, tail - s.start) / s.size;
        const to = Math.min(s.size, pulse.head - s.start) / s.size;
        if (from >= 1 || to <= 0 || from >= to) continue;
        ctx.beginPath();
        ctx.moveTo(s.x1 + (s.x2 - s.x1) * from, s.y1 + (s.y2 - s.y1) * from);
        ctx.lineTo(s.x1 + (s.x2 - s.x1) * to, s.y1 + (s.y2 - s.y1) * to);
        ctx.stroke();
      }
    }
  };

  let running = false;
  let visible = true;
  let raf = 0;
  let last = 0;
  const loop = (now) => {
    const dt = Math.min(64, now - (last || now));
    last = now;
    draw(now, dt);
    raf = requestAnimationFrame(loop);
  };
  const sync = () => {
    const shouldRun = visible && !document.hidden;
    if (shouldRun === running) return;
    running = shouldRun;
    if (running) {
      last = 0;
      raf = requestAnimationFrame(loop);
    } else cancelAnimationFrame(raf);
  };
  new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    sync();
  }).observe(frame);
  document.addEventListener("visibilitychange", sync);
  sync();
}
