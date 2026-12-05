#!/usr/bin/env node
"use strict";

/*
 * Page probe: the eyes of the improvement agent (scripts/portfolio_agent.py).
 *
 * Serves one static directory on 127.0.0.1, opens one page of it in a headless browser and
 * prints a single JSON line. Three modes:
 *   screen   one viewport-sized screenshot at a scroll position
 *   sheet    the whole page as a contact sheet (columns left to right, top to bottom)
 *   measure  facts a visitor would notice: first screen, sections, small text, small touch
 *            targets, covered or clipped text, layers over the content, image weights, errors
 *
 * It is also a guardrail. The browser is forced through this process as its proxy, and this
 * process only answers for its own origin, so a page the model wrote cannot reach the network
 * or any other local service. Dot-paths (.git, .env, .github) and paths that leave the served
 * directory are never served. The model never runs this file itself: the agent passes fixed
 * arguments, without a shell.
 */

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const zlib = require("node:zlib");

const VIEWPORTS = {
  desktop: { width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  // Twice the pixels of a 390 px phone, so small text is as readable as it is on the device.
  mobile: { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
// The browser speaks the language of the address it is sent to, as the visitor of that page does.
const LOCALES = { en: "en-US", es: "es-ES" };
const DEFAULT_LOCALE = "pt-BR";
const MODES = ["screen", "sheet", "measure"];
const SCHEMES = ["dark", "light"];
const MAX_ACTIONS = 6;
// One image may cost at most 4,784 visual tokens (28 px patches): 92 x 52 patches.
const SHEET_MAX_WIDTH = 2576;
const SHEET_MAX_HEIGHT = 1456;
const SHEET_GAP = 8;
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8", ".cjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".map": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8", ".svg": "image/svg+xml", ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8", ".md": "text/plain; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf", ".mp4": "video/mp4",
  ".webm": "video/webm", ".mp3": "audio/mpeg", ".pdf": "application/pdf", ".wasm": "application/wasm",
};
const COMPRESSIBLE = /^(text\/|application\/(json|xml|manifest\+json)|image\/svg)/;

class ProbeError extends Error {}

function parseArgs(argv) {
  const options = { mode: "screen", path: "/", viewport: "desktop", scheme: "dark", scroll: "", actions: [], out: "",
                    root: "", prefix: "" };
  for (let index = 0; index < argv.length; index += 2) {
    const name = argv[index];
    const value = argv[index + 1];
    if (value === undefined) throw new ProbeError(`missing value for ${name}`);
    if (name === "--action") options.actions.push(value);
    else if (/^--(mode|path|viewport|scheme|scroll|out|root|prefix)$/.test(name)) options[name.slice(2)] = value;
    else throw new ProbeError(`unknown argument ${name}`);
  }
  if (!MODES.includes(options.mode)) throw new ProbeError(`mode must be one of ${MODES.join(", ")}`);
  if (!VIEWPORTS[options.viewport]) throw new ProbeError("viewport must be desktop or mobile");
  if (!SCHEMES.includes(options.scheme)) throw new ProbeError("scheme must be dark or light");
  if (!options.root || !fs.existsSync(options.root) || !fs.statSync(options.root).isDirectory())
    throw new ProbeError("root must be an existing directory");
  if (options.prefix && !/^[A-Za-z0-9._-]{1,100}$/.test(options.prefix)) throw new ProbeError("invalid prefix");
  if (options.mode !== "measure" && !options.out) throw new ProbeError("out is required for screenshots");
  if (options.actions.length > MAX_ACTIONS) throw new ProbeError(`at most ${MAX_ACTIONS} actions`);
  options.path = cleanSitePath(options.path);
  options.actions = options.actions.map(parseAction);
  if (options.scroll.length > 200 || /[\u0000-\u001f]/.test(options.scroll)) throw new ProbeError("invalid scroll target");
  return options;
}

/** A path inside the site ("/", "/en/", "/projects/x/?a=1#top"). Never a URL with a host. */
function cleanSitePath(value) {
  const invalid = new ProbeError('path must be a path inside the site, such as "/" or "/en/"');
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.length > 300) throw invalid;
  if (!/^[A-Za-z0-9\/._~%!$&'()*+,;=:@?#-]*$/.test(value)) throw invalid;
  let decoded;
  try {
    decoded = decodeURIComponent(value.split(/[?#]/)[0]);
  } catch {
    throw invalid;
  }
  if (/[\\\u0000-\u001f]/.test(decoded) || decoded.split("/").some((part) => part === ".." || part.startsWith(".")))
    throw invalid;
  return value;
}

function parseAction(text) {
  const match = /^(click|hover|key|wait):([\s\S]{1,200})$/.exec(text);
  if (!match || /[\u0000-\u001f]/.test(match[2]))
    throw new ProbeError('an action is "click:<selector>", "hover:<selector>", "key:<Key>" or "wait:<ms>"');
  const [, kind, value] = match;
  if (kind === "key" && !/^[A-Za-z0-9+]{1,30}$/.test(value)) throw new ProbeError(`invalid key "${value}"`);
  if (kind === "wait" && !/^\d{1,4}$/.test(value)) throw new ProbeError("wait takes milliseconds, at most 3000");
  return { kind, value, text };
}

// --- static server and proxy --------------------------------------------------------------

function createSite(root, prefix) {
  const realRoot = fs.realpathSync(root);
  const log = []; // every file request the browser made
  const blocked = new Set(); // every host the page tried to reach outside this server
  let origin = "";

  /** The file behind a site pathname, or null. Refuses dot-paths, traversal and escaping links. */
  function resolve(pathname) {
    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return null;
    }
    if (prefix) {
      if (decoded !== `/${prefix}` && !decoded.startsWith(`/${prefix}/`)) return null;
      decoded = decoded.slice(prefix.length + 1) || "/";
    }
    const parts = decoded.split("/").filter(Boolean);
    if (parts.some((part) => part.startsWith(".") || /[\\:\u0000-\u001f]/.test(part))) return null;
    let file = path.join(realRoot, ...parts);
    try {
      let stat = fs.statSync(file);
      if (stat.isDirectory()) {
        if (!decoded.endsWith("/")) return { redirect: true };
        file = path.join(file, "index.html");
        stat = fs.statSync(file);
      }
      if (!stat.isFile()) return null;
      // Judged again by where the file really is: a link, or a short Windows name, may lead out
      // of the directory or into a dot-path under another name.
      const real = fs.realpathSync(file);
      if (!real.startsWith(realRoot + path.sep)) return null;
      if (path.relative(realRoot, real).split(path.sep).some((part) => part.startsWith("."))) return null;
      return { file: real, size: stat.size };
    } catch {
      return null;
    }
  }

  function notFoundPage(pathname) {
    const local = prefix ? pathname.slice(prefix.length + 1) : pathname;
    const name = local.startsWith("/es/") ? "es/404.html" : local.startsWith("/en/") ? "en/404.html" : "404.html";
    const page = path.join(realRoot, name);
    return fs.existsSync(page) ? fs.readFileSync(page) : Buffer.from("Not found");
  }

  const server = http.createServer((request, response) => {
    const finish = (status, headers, body) => {
      response.writeHead(status, { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers });
      response.end(request.method === "HEAD" ? undefined : body);
    };
    let url;
    try {
      url = new URL(request.url, origin);
    } catch {
      return finish(400, {}, "bad request");
    }
    if (url.origin !== origin) {
      // The browser uses this server as its proxy: anything for another origin stops here.
      blocked.add(url.host);
      return finish(403, {}, "blocked by the page probe");
    }
    if (request.method !== "GET" && request.method !== "HEAD") {
      blocked.add(`${request.method} ${url.pathname}`.slice(0, 80));
      return finish(405, {}, "read-only preview");
    }
    const found = resolve(url.pathname);
    if (found && found.redirect) return finish(301, { Location: url.pathname + "/" + url.search }, "");
    if (!found) {
      const body = notFoundPage(url.pathname);
      log.push({ path: url.pathname, status: 404, bytes: 0, gzip: 0, type: "" });
      return finish(404, { "Content-Type": "text/html; charset=utf-8" }, body);
    }
    const type = TYPES[path.extname(found.file).toLowerCase()] || "application/octet-stream";
    const body = fs.readFileSync(found.file);
    const gzip = COMPRESSIBLE.test(type) && body.length < 4_000_000 ? zlib.gzipSync(body).length : body.length;
    log.push({ path: url.pathname, status: 200, bytes: body.length, gzip, type });
    const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.range || "");
    if (range && Number(range[1]) < body.length) {
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : body.length - 1, body.length - 1);
      return finish(206, { "Content-Type": type, "Accept-Ranges": "bytes",
                           "Content-Range": `bytes ${start}-${end}/${body.length}` }, body.subarray(start, end + 1));
    }
    return finish(200, { "Content-Type": type, "Accept-Ranges": "bytes" }, body);
  });
  // HTTPS and WebSocket tunnels through the proxy are refused, and remembered.
  server.on("connect", (request, socket) => {
    blocked.add(String(request.url).slice(0, 80));
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
  });
  server.on("upgrade", (request, socket) => {
    blocked.add(`websocket ${String(request.url).slice(0, 70)}`);
    socket.end("HTTP/1.1 403 Forbidden\r\n\r\n");
  });
  server.on("clientError", (_error, socket) => socket.destroy());

  return {
    log,
    blocked,
    resolve,
    listen: () => new Promise((done, failed) => {
      server.once("error", failed);
      server.listen(0, "127.0.0.1", () => {
        origin = `http://127.0.0.1:${server.address().port}`;
        done(origin);
      });
    }),
    close: () => new Promise((done) => {
      server.closeAllConnections();
      server.close(() => done());
    }),
  };
}

// --- code that runs inside the page -------------------------------------------------------

/** Installed before any page script: remembers the largest paint and the layout shifts. */
function observePage() {
  const probe = (window.__probe = { lcp: null, cls: 0 });
  const label = (node) => {
    if (!node || !node.tagName) return "";
    const name = node.tagName.toLowerCase() + (node.id ? `#${node.id}` : "");
    const classes = typeof node.className === "string" ? node.className.trim().split(/\s+/).filter(Boolean) : [];
    return name + classes.slice(0, 2).map((item) => `.${item}`).join("");
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        probe.lcp = { ms: Math.round(entry.startTime), element: label(entry.element),
                      text: ((entry.element && entry.element.innerText) || "").trim().replace(/\s+/g, " ").slice(0, 60) };
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) if (!entry.hadRecentInput) probe.cls += entry.value;
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    // Older engines: the timing block stays empty.
  }
}

/** Helpers shared by the in-page functions. inPage() gives each call its own copy. */
function pageHelpers() {
  const clean = (text, limit = 60) => String(text || "").trim().replace(/\s+/g, " ").slice(0, limit);
  const label = (node) => {
    if (!node || !node.tagName) return "";
    const name = node.tagName.toLowerCase() + (node.id ? `#${node.id}` : "");
    const classes = typeof node.className === "string" ? node.className.trim().split(/\s+/).filter(Boolean) : [];
    return name + classes.slice(0, 2).map((item) => `.${item}`).join("");
  };
  // The named part of the page a node belongs to.
  const region = (node) => {
    const parent = node.parentElement && node.parentElement.closest("[id], header, nav, footer, main, section, dialog");
    return parent ? label(parent) : "";
  };
  const where = (node) => (region(node) ? `${region(node)} ` : "") + label(node);
  const shown = (node) => {
    const box = node.getBoundingClientRect();
    if (box.width < 1 || box.height < 1) return false;
    return node.checkVisibility ? node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : true;
  };
  const ownText = (node) => [...node.childNodes].filter((child) => child.nodeType === 3 && child.nodeValue.trim());
  // Text hidden from sight but kept for screen readers lives in a box of a pixel or two.
  const textLeaves = () => [...document.body.querySelectorAll("*")].filter((node) => {
    if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|OPTION)$/.test(node.tagName) || !ownText(node).length || !shown(node)) return false;
    const box = node.getBoundingClientRect();
    return box.width >= 4 && box.height >= 4;
  });
  const pinned = (node) => {
    for (let current = node; current && current !== document.documentElement; current = current.parentElement) {
      const position = getComputedStyle(current).position;
      if (position === "fixed" || position === "sticky") return current;
    }
    return null;
  };
  const words = (text) => (String(text || "").trim().match(/\S+/g) || []).length;
  const openDialogs = () => [...document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')]
    .filter(shown);
  const isModal = (node) => (node.matches && node.matches(":modal")) || node.getAttribute("aria-modal") === "true";
  // A tall box with a sticky child holds one screen in place while the visitor keeps scrolling.
  const heldScreens = () => {
    const height = window.innerHeight;
    return [...document.body.querySelectorAll("*")]
      .filter((node) => getComputedStyle(node).position === "sticky" && shown(node)
        && node.getBoundingClientRect().height >= height * 0.4 && node.parentElement)
      .map((node) => ({ where: where(node), top: Math.round(node.parentElement.getBoundingClientRect().top + window.scrollY),
                        height: Math.round(node.getBoundingClientRect().height),
                        scroll_px_while_held: Math.round(node.parentElement.getBoundingClientRect().height
                                                         - node.getBoundingClientRect().height) }))
      .filter((item) => item.scroll_px_while_held > height).slice(0, 4);
  };
  return { clean, label, region, where, shown, ownText, textLeaves, pinned, words, openDialogs, isModal, heldScreens };
}

/** Facts read once, at the top of the page. */
function measureStatic(helpers) {
  const { clean, label, where, shown, ownText, textLeaves, words, openDialogs, isModal, heldScreens } = helpers;
  const root = document.documentElement;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const top = (node) => Math.round(node.getBoundingClientRect().top + window.scrollY);
  const onFirstScreen = (node) => {
    const box = node.getBoundingClientRect();
    return box.bottom > 0 && box.top < height && box.right > 0 && box.left < width;
  };
  const large = (node) => {
    const box = node.getBoundingClientRect();
    return box.width >= 200 && box.height >= 120;
  };

  const dialogs = openDialogs();
  const insideDialog = (node) => dialogs.some((dialog) => dialog.contains(node));
  const leaves = textLeaves();
  const sizes = leaves.map((node) => ({ node, px: parseFloat(getComputedStyle(node).fontSize),
                                        decorative: Boolean(node.closest('[aria-hidden="true"]')) }));
  const small = sizes.filter((item) => item.px < 12);
  const samples = [];
  for (const item of [...small].sort((a, b) => Number(a.decorative) - Number(b.decorative) || a.px - b.px)) {
    const text = clean(item.node.innerText || item.node.textContent, 40);
    if (text && !samples.some((sample) => sample.text === text))
      samples.push({ px: Math.round(item.px * 10) / 10, text, where: where(item.node), decorative: item.decorative });
    if (samples.length >= 6) break;
  }

  const controls = [...document.querySelectorAll(
    'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]')]
    .filter(shown)
    .filter((node) => {
      // A link inside a sentence is exempt from target-size rules.
      if (node.tagName !== "A" || getComputedStyle(node).display !== "inline") return true;
      return clean(node.parentElement.innerText, 400).length < clean(node.innerText, 400).length + 20;
    })
    .map((node) => {
      const box = node.getBoundingClientRect();
      return { node, w: Math.round(box.width), h: Math.round(box.height) };
    });
  const name = (node) => clean(node.innerText || node.getAttribute("aria-label") || node.getAttribute("title")
                               || node.value || node.name, 40);
  const tiny = controls.filter((item) => item.w < 44 || item.h < 44).sort((a, b) => a.w * a.h - b.w * b.h);

  const sectionNodes = [...new Set([...document.querySelectorAll("main section[id], main > section, [data-section]")])];
  const sections = sectionNodes.filter(shown).slice(0, 14).map((node) => {
    const heading = node.querySelector("h1, h2, h3");
    return {
      id: node.id || node.dataset.section || label(node), top: top(node),
      height: Math.round(node.getBoundingClientRect().height), heading: clean(heading && heading.innerText, 60),
      words: words(node.innerText),
      images: [...node.querySelectorAll("img, video")].filter((item) => shown(item) && large(item)).length,
    };
  });

  const media = [...document.querySelectorAll("img, video")].filter((node) => shown(node) && large(node)
    && !node.closest("header, nav"));
  const firstScreen = leaves.filter((node) => onFirstScreen(node) && !insideDialog(node));
  const buttons = controls.filter((item) => onFirstScreen(item.node)
    && (item.node.tagName === "BUTTON" || /(^|[\s_-])(button|btn|cta)([\s_-]|$)/i.test(String(item.node.className))));
  const offenders = [...document.body.querySelectorAll("*")].filter(shown)
    .map((node) => ({ node, extra: Math.round(node.getBoundingClientRect().right - width) }))
    .filter((item) => item.extra > 1 && getComputedStyle(item.node).position !== "fixed")
    .sort((a, b) => b.extra - a.extra).slice(0, 4).map((item) => ({ where: where(item.node), beyond_px: item.extra }));
  const anchors = [...document.querySelectorAll('a[href^="#"]')].map((node) => node.getAttribute("href").slice(1))
    .filter((id) => id && !document.getElementById(decodeURIComponent(id)));
  const h1 = document.querySelector("h1");
  const navigation = performance.getEntriesByType("navigation")[0];
  const probe = window.__probe || {};

  return {
    page: {
      title: clean(document.title, 120), lang: root.lang, viewport: [width, height], height: root.scrollHeight,
      screens: Math.round((root.scrollHeight / height) * 10) / 10,
      horizontal_overflow_px: Math.max(0, root.scrollWidth - width), overflowing: offenders,
    },
    entry: {
      open_dialogs: dialogs.slice(0, 3).map((dialog) => ({
        where: label(dialog), modal: isModal(dialog), text: clean(dialog.innerText, 120),
        buttons: [...dialog.querySelectorAll("button, a[href]")].filter(shown).slice(0, 6).map(name),
        backdrop: dialog.tagName === "DIALOG" ? clean(getComputedStyle(dialog, "::backdrop").backdropFilter, 40) : "",
      })),
      first_screen_words_outside_dialogs: firstScreen.reduce(
        (sum, node) => sum + words(ownText(node).map((text) => text.nodeValue).join(" ")), 0),
    },
    first_screen: {
      headings: [...document.querySelectorAll("h1, h2, h3")].filter((node) => shown(node) && onFirstScreen(node))
        .slice(0, 5).map((node) => clean(node.innerText, 80)),
      buttons: buttons.slice(0, 10).map((item) => name(item.node)),
      links_and_buttons: controls.filter((item) => onFirstScreen(item.node)).length,
      large_images: media.filter(onFirstScreen).slice(0, 4).map((node) => ({
        where: label(node), shown: [Math.round(node.getBoundingClientRect().width),
                                    Math.round(node.getBoundingClientRect().height)] })),
    },
    first_large_image_top_px: media.length ? top(media[0]) : null,
    sections,
    held_screens: heldScreens(),
    text: {
      words: words(document.body.innerText), h1: h1 ? { px: parseFloat(getComputedStyle(h1).fontSize),
                                                         text: clean(h1.innerText, 80) } : null,
      body_px: parseFloat(getComputedStyle(document.body).fontSize), pieces: sizes.length, under_12px: small.length,
      under_12px_not_decorative: small.filter((item) => !item.decorative).length, samples,
    },
    touch_targets: {
      controls: controls.length, under_44px: tiny.length,
      under_24px: controls.filter((item) => item.w < 24 || item.h < 24).length,
      smallest: tiny.slice(0, 6).map((item) => ({ label: name(item.node), size: [item.w, item.h] })),
    },
    missing_anchor_targets: [...new Set(anchors)].slice(0, 6),
    motion: {
      running_animations: document.getAnimations ? document.getAnimations().filter(
        (animation) => animation.playState === "running").length : null,
      canvases: document.querySelectorAll("canvas").length, cursor: getComputedStyle(document.body).cursor.slice(0, 60),
    },
    timing_local: {
      note: "local server, no network delay: compare runs with each other, not with production",
      dom_ready_ms: navigation ? Math.round(navigation.domContentLoadedEventEnd) : null,
      load_ms: navigation ? Math.round(navigation.loadEventEnd) : null,
      largest_paint: probe.lcp || null, layout_shift: Math.round((probe.cls || 0) * 1000) / 1000,
    },
  };
}

/** Text on the current screen that something else sits on top of, or that is cut off. */
function findCoveredText(helpers) {
  const { clean, label, region, where, ownText, textLeaves, pinned } = helpers;
  const width = window.innerWidth;
  const height = window.innerHeight;
  const findings = [];
  for (const node of textLeaves()) {
    if (getComputedStyle(node).pointerEvents === "none") continue;
    const range = document.createRange();
    const points = [];
    for (const text of ownText(node)) {
      range.selectNodeContents(text);
      const boxes = [...range.getClientRects()].filter((box) => box.width > 3 && box.height > 3);
      if (!boxes.length) continue;
      const first = boxes[0];
      const last = boxes[boxes.length - 1];
      points.push([first.left + 1.5, first.top + first.height / 2], [last.right - 1.5, last.top + last.height / 2]);
    }
    for (const [x, y] of points) {
      if (x < 0 || y < 0 || x >= width || y >= height) continue;
      const hit = document.elementFromPoint(x, y);
      if (!hit || hit === node || node.contains(hit)) continue;
      const ownLayer = pinned(node);
      const coverLayer = pinned(hit);
      const finding = { text: clean(node.innerText, 50), where: where(node), region: region(node) || label(node),
                        decorative: Boolean(node.closest('[aria-hidden="true"]')) };
      if (hit.contains(node)) {
        findings.push({ kind: "cut off", ...finding, by: label(hit) });
      } else if (ownLayer === coverLayer) {
        findings.push({ kind: "overlapped", ...finding, by: where(hit) });
      } else if (coverLayer) {
        const box = coverLayer.getBoundingClientRect();
        // Content sliding under a bar across the top, or under a slim one across the bottom, is
        // how a page meets the edge of the screen. Any other layer over text is worth a look.
        const edgeBar = box.width >= width * 0.9
          && (box.top <= 1 || (box.bottom >= height - 1 && box.height <= height * 0.12));
        if (!edgeBar) findings.push({ kind: "under a fixed layer", ...finding, by: label(coverLayer) });
      }
      break;
    }
  }
  return { y: Math.round(window.scrollY), findings };
}

/** Images, videos and layers, read after the whole page has been scrolled once. */
function measureLoaded(helpers) {
  const { clean, label, shown } = helpers;
  const local = (value) => {
    try {
      const url = new URL(value, location.href);
      return url.origin === location.origin ? url.pathname : url.href.slice(0, 120);
    } catch {
      return "";
    }
  };
  const box = (node) => [Math.round(node.getBoundingClientRect().width), Math.round(node.getBoundingClientRect().height)];
  const images = [...document.querySelectorAll("img")].map((node) => ({
    src: local(node.currentSrc || node.src), natural: [node.naturalWidth, node.naturalHeight],
    shown: shown(node) ? box(node) : [0, 0], lazy: node.loading === "lazy",
    broken: node.complete && node.naturalWidth === 0 && Boolean(node.currentSrc || node.src),
    no_alt: !node.hasAttribute("alt") && !node.closest('[aria-hidden="true"]'), where: label(node),
  }));
  const videos = [...document.querySelectorAll("video")].map((node) => ({
    src: local(node.currentSrc || node.src || (node.querySelector("source") || {}).src || ""),
    poster: local(node.poster || ""), shown: shown(node) ? box(node) : [0, 0], autoplay: node.autoplay,
    preload: node.preload, controls: node.controls,
  }));
  const layers = [...document.body.querySelectorAll("*")]
    .filter((node) => getComputedStyle(node).position === "fixed" && shown(node))
    .filter((node, _index, all) => !all.some((other) => other !== node && other.contains(node)))
    .map((node) => {
      const rect = node.getBoundingClientRect();
      return { where: label(node), box: [Math.round(rect.left), Math.round(rect.top), Math.round(rect.width),
                                         Math.round(rect.height)],
               screen_percent: Math.round((rect.width * rect.height * 100) / (window.innerWidth * window.innerHeight)),
               text: clean(node.innerText, 60),
               // A layer that lets clicks through only matters for what it paints.
               ...(getComputedStyle(node).pointerEvents === "none" ? { lets_clicks_through: true } : {}) };
    }).filter((layer) => layer.screen_percent >= 1 && layer.box[1] + layer.box[3] > 0
      && layer.box[1] < window.innerHeight).slice(0, 6);
  const links = [...new Set([...document.querySelectorAll("a[href]")].map((node) => {
    try {
      const url = new URL(node.getAttribute("href"), location.href);
      return url.origin === location.origin && url.pathname !== location.pathname ? url.pathname : "";
    } catch {
      return "";
    }
  }).filter(Boolean))].slice(0, 80);
  return { images, videos, layers, links, height: document.documentElement.scrollHeight };
}

// --- driving the browser ------------------------------------------------------------------

/** An in-page function with its helpers attached. Built here because the page's CSP forbids eval. */
function inPage(task) {
  return new Function(`const helpers = (${pageHelpers})(); return (${task})(helpers);`);
}

async function settle(page, wait = 700) {
  await page.evaluate(() => (document.fonts ? document.fonts.ready.then(() => true) : true)).catch(() => {});
  await page.waitForTimeout(wait);
}

async function imagesReady(page, timeout) {
  await page.waitForFunction(() => [...document.images].every((image) => {
    const box = image.getBoundingClientRect();
    const near = box.bottom > -200 && box.top < window.innerHeight + 200 && box.width > 0;
    return !near || image.complete;
  }), null, { timeout }).catch(() => {});
}

async function runActions(page, actions) {
  for (const [index, action] of actions.entries()) {
    try {
      if (action.kind === "click") await page.locator(action.value).first().click({ timeout: 4000 });
      else if (action.kind === "hover") await page.locator(action.value).first().hover({ timeout: 4000 });
      else if (action.kind === "key") await page.keyboard.press(action.value);
      else await page.waitForTimeout(Math.min(Number(action.value), 3000));
    } catch (error) {
      const reason = String(error.message || error).split("\n")[0].slice(0, 160);
      throw new ProbeError(`action ${index + 1} (${action.text}) failed: ${reason}`);
    }
    await page.waitForTimeout(350);
  }
}

async function scrollTo(page, target) {
  if (!target) return;
  if (/^\d{1,7}$/.test(target)) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), Number(target));
  } else {
    try {
      await page.locator(target).first().evaluate(
        (node) => node.scrollIntoView({ block: "start", behavior: "instant" }), null, { timeout: 4000 });
    } catch (error) {
      throw new ProbeError(`scroll target "${target}" was not found: ${String(error.message).split("\n")[0].slice(0, 120)}`);
    }
  }
  await page.waitForTimeout(600);
  await imagesReady(page, 3000);
}

/**
 * Dialogs that opened since the last call (an exit question at the footer, say). They are
 * reported, then closed, so they do not sit on top of the rest of the walk or of the sheet.
 */
function closeNewDialogs() {
  const found = [];
  for (const dialog of document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')) {
    if (dialog.dataset.probeSeen || dialog.getBoundingClientRect().width < 1) continue;
    dialog.dataset.probeSeen = "1";
    if (!window.__probeWalking) continue; // open before the walk: part of how the page greets the visitor
    found.push({ y: Math.round(window.scrollY), text: String(dialog.innerText || "").trim().replace(/\s+/g, " ").slice(0, 100),
                 modal: Boolean(dialog.matches(":modal")) });
    // Pages that reopen a dialog until it is answered listen for "close" on it: stop that here.
    dialog.addEventListener("close", (event) => event.stopImmediatePropagation(), { capture: true, once: true });
    document.addEventListener("close", (event) => event.stopPropagation(), { capture: true, once: true });
    if (typeof dialog.close === "function") dialog.close();
    else dialog.style.setProperty("display", "none", "important");
  }
  window.__probeWalking = true;
  return found;
}

/** Walk the page once so lazy images load and scroll-triggered content appears. */
async function walkPage(page, eachScreen) {
  const opened = await page.evaluate(closeNewDialogs);
  const step = Math.round(page.viewportSize().height * 0.9);
  for (let y = 0, guard = 0; guard < 60; y += step, guard += 1) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
    await page.waitForTimeout(140);
    opened.push(...(await page.evaluate(closeNewDialogs)));
    if (eachScreen) await eachScreen();
    const limit = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    if (y >= limit) break;
  }
  await imagesReady(page, 4000);
  await page.waitForTimeout(200);
  opened.push(...(await page.evaluate(closeNewDialogs)));
  return opened;
}

function pageState(page) {
  return page.evaluate(() => ({
    scroll_y: Math.round(window.scrollY), page_height: document.documentElement.scrollHeight,
    open_dialogs: [...document.querySelectorAll('dialog[open], [role="dialog"], [aria-modal="true"]')]
      .filter((node) => node.getBoundingClientRect().width > 0)
      .map((node) => String(node.innerText || "").trim().replace(/\s+/g, " ").slice(0, 80)).slice(0, 3),
  }));
}

function weigh(log) {
  const served = log.filter((entry) => entry.status === 200);
  return { requests: served.length, bytes: served.reduce((sum, entry) => sum + entry.bytes, 0),
           gzip_bytes: served.reduce((sum, entry) => sum + entry.gzip, 0) };
}

async function captureScreen(page, options) {
  await scrollTo(page, options.scroll);
  await page.screenshot({ path: options.out, type: "jpeg", quality: 74, animations: "disabled", caret: "hide" });
  const viewport = VIEWPORTS[options.viewport];
  return { image: { file: options.out, width: viewport.width * viewport.deviceScaleFactor,
                    height: viewport.height * viewport.deviceScaleFactor }, ...(await pageState(page)) };
}

async function captureSheet(browser, page, options) {
  const opened = await walkPage(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.waitForTimeout(400);
  const width = VIEWPORTS[options.viewport].width;
  const height = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 60000);
  const held = await page.evaluate(inPage((helpers) => helpers.heldScreens()));
  let best = null;
  for (let columns = 1; columns <= 12; columns += 1) {
    const part = Math.ceil(height / columns);
    const scale = Math.min((SHEET_MAX_WIDTH - SHEET_GAP * (columns - 1)) / (columns * width), SHEET_MAX_HEIGHT / part, 1);
    if (!best || scale > best.scale + 0.001) best = { columns, part, scale };
  }
  const shots = [];
  for (let index = 0; index < best.columns; index += 1) {
    const y = index * best.part;
    const partHeight = Math.min(best.part, height - y);
    if (partHeight <= 0) break;
    const buffer = await page.screenshot({ type: "jpeg", quality: 82, fullPage: true, scale: "css", caret: "hide",
                                           animations: "disabled", clip: { x: 0, y, width, height: partHeight } });
    shots.push({ y, height: partHeight, data: buffer.toString("base64") });
  }
  const columnWidth = Math.floor(width * best.scale);
  const sheetWidth = columnWidth * shots.length + SHEET_GAP * (shots.length - 1);
  const sheetHeight = Math.ceil(best.part * best.scale);
  const context = await browser.newContext({ viewport: { width: sheetWidth, height: sheetHeight }, deviceScaleFactor: 1 });
  try {
    const sheet = await context.newPage();
    const cells = shots.map((shot) => `<div style="position:relative;flex:none;width:${columnWidth}px;`
      + `height:${Math.round(shot.height * best.scale)}px"><img src="data:image/jpeg;base64,${shot.data}" `
      + `style="display:block;width:100%;height:100%"><b style="position:absolute;left:0;top:0;background:#000;`
      + `color:#fff;font:11px/1.5 monospace;padding:0 4px">y=${shot.y}</b></div>`).join("");
    await sheet.setContent(`<body style="margin:0;background:#777;display:flex;gap:${SHEET_GAP}px;`
                           + `align-items:flex-start">${cells}</body>`);
    await sheet.evaluate(() => Promise.all([...document.images].map((image) => image.decode().catch(() => {}))));
    await sheet.screenshot({ path: options.out, type: "jpeg", quality: 80 });
  } finally {
    await context.close();
  }
  return { image: { file: options.out, width: sheetWidth, height: sheetHeight }, page_height: height,
           columns: shots.length, column_covers_px: best.part, scale: Math.round(best.scale * 100) / 100,
           open_dialogs: (await pageState(page)).open_dialogs, opened_while_scrolling: opened,
           // A sheet is one still of the whole page, so a held screen appears once, followed by an
           // empty stretch as long as the scrolling it is held for.
           ...(held.length ? { held_screens: held.map((item) => ({
             ...item, note: `empty on the sheet from about y=${item.top + item.height} to `
               + `y=${item.top + item.height + item.scroll_px_while_held}: the visitor sees this screen held there. `
               + "Look at it with single screens at several scroll_to positions" })) } : {}) };
}

async function measurePage(browser, page, site, errors, visitor) {
  const facts = await page.evaluate(inPage(measureStatic));
  facts.weight = { first_load: weigh(site.log) };
  const modal = facts.entry.open_dialogs.some((dialog) => dialog.modal);

  const covered = [];
  facts.entry.opened_while_scrolling = await walkPage(page, modal ? null : async () => {
    const { y, findings } = await page.evaluate(inPage(findCoveredText));
    for (const { kind, text, where, region, decorative, by } of findings) {
      // One entry per layer that sits on text, and one per part of the page whose texts sit on
      // each other, however many texts are involved: a deck of cards is one finding, not ten.
      const layer = kind === "under a fixed layer";
      const known = covered.find((item) => item.kind === kind && (layer ? item.by === by : item.region === region));
      if (known) {
        known.times += 1;
        known.decorative = known.decorative && decorative;
        if (known.texts.length < 4 && !known.texts.includes(text)) known.texts.push(text);
      } else {
        covered.push({ kind, region, where, texts: [text], by, decorative, y, times: 1 });
      }
    }
  });
  facts.covered_text = modal
    ? "not checked: a modal dialog is open. Pass actions that answer or close it to measure the page behind."
    : { note: "candidates from hit-testing, grouped by part of the page, with the first place each was seen (y) and "
              + "how many times; cards stacked on purpose show up here too. Confirm with view_page before acting",
        found: covered.sort((a, b) => Number(a.decorative) - Number(b.decorative) || a.y - b.y).slice(0, 10)
          .map(({ kind, region, where, times, ...rest }) => (
            { kind, ...rest, where: kind !== "under a fixed layer" && times > 1 ? region : where, times })) };

  const loaded = await page.evaluate(inPage(measureLoaded));
  facts.weight.after_scrolling_whole_page = weigh(site.log);
  facts.page.height_after_loading = loaded.height;
  const size = (source) => {
    const found = source.startsWith("/") ? site.resolve(source) : null;
    return found && found.size ? found.size : 0;
  };
  const images = loaded.images.map((image) => {
    const bytes = size(image.src);
    const oversized = bytes > 150_000 && image.shown[0] > 0 && image.natural[0] > image.shown[0] * 3;
    return { ...image, bytes, oversized };
  });
  const unique = new Map(images.filter((image) => image.bytes).map((image) => [image.src, image.bytes]));
  facts.images = {
    count: images.length, files: unique.size, total_bytes: [...unique.values()].reduce((sum, bytes) => sum + bytes, 0),
    broken: images.filter((image) => image.broken).map((image) => image.src).slice(0, 5),
    without_alt: images.filter((image) => image.no_alt).length,
    larger_than_needed: images.filter((image) => image.oversized).length,
    heaviest: [...images].sort((a, b) => b.bytes - a.bytes).filter((image) => image.bytes).slice(0, 6)
      .map(({ src, bytes, natural, shown, lazy, oversized }) => ({ src: src.slice(-70), bytes, natural, shown, lazy,
                                                                  oversized })),
  };
  if (loaded.videos.length)
    facts.videos = loaded.videos.slice(0, 5).map((video) => ({ ...video, bytes: size(video.src) }));
  facts.other_heavy_files = site.log.filter((entry) => entry.status === 200 && entry.bytes > 300_000
    && !/^(image|video)\//.test(entry.type)).slice(0, 4).map((entry) => ({ path: entry.path.slice(-70), bytes: entry.bytes }));
  facts.fixed_layers = loaded.layers;
  facts.broken_internal_links = loaded.links.filter((link) => !site.resolve(link)).slice(0, 8);

  if (modal) {
    await page.keyboard.press("Escape");
    await page.waitForTimeout(350);
    const still = (await pageState(page)).open_dialogs.length > 0;
    facts.entry.open_dialogs.forEach((dialog) => { if (dialog.modal) dialog.closes_with_escape = !still; });
  }

  // The same page for a visitor who asked the system for less motion.
  const calm = await browser.newContext({ ...visitor, reducedMotion: "reduce" });
  try {
    const quiet = await calm.newPage();
    await quiet.goto(page.url().split("#")[0], { waitUntil: "load", timeout: 20000 });
    await settle(quiet, 500);
    facts.motion.running_animations_with_reduced_motion = await quiet.evaluate(
      () => (document.getAnimations ? document.getAnimations().filter((item) => item.playState === "running").length : null));
  } catch {
    facts.motion.running_animations_with_reduced_motion = null;
  } finally {
    await calm.close();
  }

  facts.errors = {
    console: [...new Set(errors)].slice(0, 6),
    missing_files: [...new Set(site.log.filter((entry) => entry.status === 404).map((entry) => entry.path))].slice(0, 8),
  };
  return facts;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  let playwright;
  try {
    playwright = require("@playwright/test");
  } catch {
    throw new ProbeError("the page viewer is not installed here (npm ci and npx playwright install chromium)");
  }
  const site = createSite(options.root, options.prefix);
  const origin = await site.listen();
  const start = (options.prefix ? `/${options.prefix}` : "") + options.path;
  if (!site.resolve(start.split(/[?#]/)[0])) {
    await site.close();
    throw new ProbeError(`there is no page at ${options.path} in the site`);
  }
  let browser;
  try {
    browser = await playwright.chromium.launch({
      headless: true,
      channel: process.platform === "win32" ? "msedge" : "chromium",
      args: [
        // Everything, loopback included, goes through this process, which only serves its own origin.
        `--proxy-server=${origin}`, "--proxy-bypass-list=<-loopback>",
        "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1",
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp", "--disable-quic",
        "--disable-background-networking", "--disable-component-update", "--disable-sync", "--no-first-run",
      ],
    });
  } catch (error) {
    await site.close();
    throw new ProbeError(`the browser could not start: ${String(error.message || error).split("\n")[0].slice(0, 200)}`);
  }
  try {
    const viewport = VIEWPORTS[options.viewport];
    // A site may send a visitor to the pages in the language of their browser before anything
    // is painted. To see the page that was asked for, the browser speaks its language.
    const spoken = /^\/(en|es)(?=\/|$)/.exec(options.path);
    const visitor = {
      viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: viewport.deviceScaleFactor,
      isMobile: viewport.isMobile, hasTouch: viewport.hasTouch, locale: spoken ? LOCALES[spoken[1]] : DEFAULT_LOCALE,
      timezoneId: "America/Belem", colorScheme: options.scheme, serviceWorkers: "block", acceptDownloads: false,
    };
    const context = await browser.newContext({ ...visitor, reducedMotion: "no-preference" });
    context.setDefaultTimeout(8000);
    const page = await context.newPage();
    const errors = [];
    const outside = new Set(); // what the page itself asked for beyond this server; the proxy refused it
    page.on("request", (request) => {
      try {
        const url = new URL(request.url());
        if (/^(https?|wss?):$/.test(url.protocol) && url.origin !== origin) outside.add(url.host);
      } catch {
        // data: and blob: URLs never leave the browser.
      }
    });
    page.on("websocket", (socket) => outside.add(`websocket ${String(socket.url()).slice(0, 70)}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text().replace(origin, "").slice(0, 160));
    });
    page.on("pageerror", (error) => errors.push(String(error.message || error).slice(0, 160)));
    page.on("dialog", (dialog) => dialog.dismiss().catch(() => {}));
    await page.addInitScript(observePage);
    await page.goto(origin + start, { waitUntil: "load", timeout: 20000 });
    await settle(page);
    // Said out loud when the page sent the visitor somewhere else: the picture is of that place.
    const landed = new URL(page.url());
    const moved = landed.origin === origin && landed.pathname !== start.split(/[?#]/)[0]
      ? { redirected_to: landed.pathname.slice(options.prefix ? options.prefix.length + 1 : 0) || "/" } : {};
    await runActions(page, options.actions);

    let result;
    if (options.mode === "screen") result = await captureScreen(page, options);
    else if (options.mode === "sheet") result = await captureSheet(browser, page, options);
    else result = await measurePage(browser, page, site, errors, visitor);
    if (result.image) result.image.bytes = fs.statSync(options.out).size;
    return { ok: true, mode: options.mode, path: options.path, ...moved, viewport: options.viewport,
             scheme: options.scheme, browser_language: visitor.locale, ...result, console_errors: errors.length,
             blocked_outside_requests: [...outside].slice(0, 8) };
  } finally {
    await browser.close().catch(() => {});
    await site.close();
  }
}

if (require.main === module) {
  // Leave only after stdout is flushed: pipes are asynchronous on Windows.
  const finish = (result, code) => process.stdout.write(JSON.stringify(result) + "\n", () => process.exit(code));
  const watchdog = setTimeout(() => finish({ ok: false, error: "the page probe timed out" }, 2), 150_000);
  main().then((result) => {
    clearTimeout(watchdog);
    finish(result, 0);
  }).catch((error) => {
    clearTimeout(watchdog);
    const known = error instanceof ProbeError;
    finish({ ok: false, error: known ? error.message : `probe failed: ${String(error.message || error).slice(0, 300)}` }, 1);
  });
}

module.exports = { cleanSitePath, parseAction, createSite };
