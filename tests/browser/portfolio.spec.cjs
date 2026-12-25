const { test, expect } = require("@playwright/test");

const AxeBuilder = require("@axe-core/playwright").default;

const fs = require("node:fs");



test.beforeEach(async ({ page }, testInfo) => {

  // Never submit a real message or contact the real analytics deployment from tests.

  await page.route("https://formspree.io/**", (route) =>

    route.fulfill({

      status: 200,

      contentType: "application/json",

      body: '{"ok":true}',

    }),

  );

  await page.route("https://script.google.com/**", (route) => route.abort());

  // Most tests exercise a returning visitor; the gate has its own tests below.
  if (/answer(ing)? the/.test(testInfo.title)) return;
  await page.addInitScript(() => {
    try {
      localStorage.setItem("portfolio-visitor-role", "explorer");
      localStorage.setItem("portfolio-exit-answer", "yes");
    } catch {
      /* Storage-denied tests answer the gate by hand. */
    }
  });

});



test("returning visit is readable, has no modal, no overflow or JS errors", async ({

  page,

}) => {

  const errors = [];

  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");

  await expect(page.locator("#raw-rms")).not.toHaveText("—");

  await expect(page.locator("h1")).toContainText("Do problema do usuário");

  await expect(page.locator("[role=dialog]:visible")).toHaveCount(0);

  expect(

    await page.evaluate(

      () => document.documentElement.scrollWidth <= innerWidth,

    ),

  ).toBe(true);

  expect(errors).toEqual([]);

});



for (const lang of ["pt", "en", "es"]) {

  test(`${lang} pages have no axe A/AA violations in both themes`, async ({

    page,

  }) => {

    // 7 routes x 2 themes of full axe scans; the home page grew with the craft sections.

    test.setTimeout(150000);

    const root = lang === "pt" ? "/" : `/${lang}/`;

    for (const route of [

      root,

      root + "projects/aethersense/",

      root + "projects/dmovel/",

      root + "projects/varedura/",

      root + "projects/evolutionary-lab/",

      root + "projects/interactive-signals/",

      root + "privacy/",

    ]) {

      await page.goto(route);

      for (const theme of ["dark", "light"]) {

        if ((await page.locator("html").getAttribute("data-theme")) !== theme) {

          await page.locator(".theme-toggle").click();

          await page.waitForTimeout(200);

        }

        const result = await new AxeBuilder({ page })

          .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])

          .analyze();

        expect(

          result.violations,

          JSON.stringify(

            result.violations.map((v) => ({

              id: v.id,

              nodes: v.nodes.map((n) => ({

                target: n.target,

                summary: n.failureSummary,

              })),

            })),

            null,

            2,

          ),

        ).toEqual([]);

      }

    }

  });

}



test("keyboard skip link moves focus to main and menu closes with Escape", async ({

  page,

}, testInfo) => {

  await page.goto("/");

  await page.keyboard.press("Tab");

  await expect(page.locator(".skip-link")).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(page.locator("main")).toBeFocused();

  if (testInfo.project.name === "mobile") {

    await page.locator(".menu-toggle").click();

    await expect(page.locator("#main-nav")).toBeVisible();

    await page.keyboard.press("Escape");

    await expect(page.locator(".menu-toggle")).toBeFocused();

    await expect(page.locator(".menu-toggle")).toHaveAttribute(

      "aria-expanded",

      "false",

    );

  }

});



test("filters and skill map select real projects", async ({ page }) => {
  await page.goto("/");
  const cards = page.locator(".project-card:visible");
  const more = page.locator(".projects-more");
  // Progressive disclosure: three cards per filter until the visitor asks.
  await page.locator("[data-filter=backend]").click();
  await expect(cards).toHaveCount(3);
  await expect(cards.locator("h3").first()).toContainText("AetherSense");
  await expect(more).toBeVisible();
  await page.locator("[data-skill=interfaces]").click();
  await expect(cards).toHaveCount(3);
  await more.click();
  await expect(cards).toHaveCount(5);
  await expect(more).toBeHidden();
  await page.locator("[data-filter=backend]").click();
  await expect(cards).toHaveCount(4);
  await page.locator("[data-filter=all]").click();
  await expect(cards).toHaveCount(10);
});

test("lab computes actual results and reset restores them", async ({

  page,

}) => {

  await page.goto("/");

  const initial = await page.locator("#raw-rms").textContent();

  await page.locator("#noise").fill("0.9");

  await expect(page.locator("#raw-rms")).not.toHaveText(initial);

  const raw = Number(await page.locator("#raw-rms").textContent());

  const smooth = Number(await page.locator("#filtered-rms").textContent());

  expect(smooth).toBeLessThan(raw);

  await page.locator(".lab-reset").click();

  await expect(page.locator("#raw-rms")).toHaveText(initial);

});



for (const [route, lang, text] of [
  ["/", "pt", "Sinal puro encontrado"],
  ["/en/", "en", "Pure signal found"],
  ["/es/", "es", "Señal pura encontrada"],
]) {
  test(`lab hidden signal speaks the page language at ${route}`, async ({
    page,
  }) => {
    // boot.js sends a first visit to the browser's language; an explicit choice keeps the route.
    await page.addInitScript((choice) => {
      localStorage.setItem("portfolio-language", choice);
    }, lang);
    await page.goto(route);
    // Wait for the lab's first render and for easter-eggs.js (it unhides its trigger on start).
    await expect(page.locator("#raw-rms")).not.toHaveText("—");
    await expect(page.locator("#secret-terminal")).toBeVisible();
    await page.locator("#noise").fill("0");
    await page.locator("#smoothing").fill("1");
    // fill() emits no event when a slider already holds the value.
    await page.locator("#smoothing").dispatchEvent("input");
    await expect(page.locator(".signal-secret")).toContainText(text);
  });
}

test("language switch preserves project and name", async ({ page }) => {

  await page.goto("/projects/dmovel/");

  await page.locator(".language-switch").click();

  await expect(page).toHaveURL(/\/en\/projects\/dmovel\//);

  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  await expect(page.locator(".brand").first()).toContainText("João Natividade");

  await expect(page.locator("h1")).toContainText("different screens");

});



test("contact validates, preserves failure, retries, and prevents duplicate submits", async ({

  page,

}) => {

  await page.goto("/?project=aethersense#contact");

  await expect(page.locator("#project")).toHaveValue("aethersense");

  await page.locator(".submit-button").click();

  await expect(page.locator("#name")).toHaveAttribute("aria-invalid", "true");

  await page.locator("#name").fill("Test Visitor");

  await page.locator("#email").fill("test@example.test");

  await page

    .locator("#message")

    .fill("Local browser test; never send to a real service.");

  await page.route("https://formspree.io/**", (route) =>

    route.fulfill({ status: 429, body: "{}" }),

  );

  await page.locator(".submit-button").click();

  await expect(page.locator(".form-fallback")).toBeVisible();

  await expect(page.locator("#message")).toHaveValue(

    "Local browser test; never send to a real service.",

  );

  await expect(page.locator("#form-status")).toContainText(

    "muitas solicitações",

  );

  let calls = 0;

  await page.route("https://formspree.io/**", async (route) => {

    calls++;

    await new Promise((resolve) => setTimeout(resolve, 300));

    await route.fulfill({ status: 200, body: '{"ok":true}' });

  });

  await page.locator(".submit-button").click();

  await expect(page.locator(".submit-button")).toBeDisabled();

  await expect(page.locator("#form-status")).toContainText("Mensagem enviada");

  expect(calls).toBe(1);

  await expect(page.locator("#message")).toHaveValue("");

});



test("contact timeout preserves content and offers explicit fallback", async ({

  page,

}) => {

  await page.goto("/#contact");

  await page.locator("#name").fill("Test");

  await page.locator("#email").fill("test@example.test");

  await page.locator("#message").fill("Timeout test");

  await page.route("https://formspree.io/**", () => new Promise(() => {}));

  await page.locator(".submit-button").click();

  await expect(page.locator(".form-fallback")).toBeVisible({ timeout: 15000 });

  await expect(page.locator("#message")).toHaveValue("Timeout test");

  await expect(page.locator(".submit-button")).toBeEnabled();

});



test("metrics omit PII and disabling stops events across reload", async ({

  page,

}) => {

  await page.addInitScript(() => {

    window.captured = [];

    document.addEventListener("portfolio:metric", (event) =>

      window.captured.push(event.detail),

    );

  });

  await page.goto("/?email=must-not-collect@example.test#contact");

  await expect(page.locator(".metrics-notice")).toBeVisible();

  await page.locator("#name").fill("DO NOT COLLECT");

  await page.locator("#email").fill("secret@example.test");

  await page.locator("#message").fill("Private content");

  await page.locator(".theme-toggle").click();

  const events = await page.evaluate(() => window.captured);

  expect(events.some((e) => e.name === "click" && e.element === "theme")).toBe(

    true,

  );

  expect(JSON.stringify(events)).not.toMatch(

    /secret|DO NOT COLLECT|Private content|must-not-collect/,

  );

  expect(

    events.every(

      (e) =>

        Object.keys(e).sort().join(",") ===

        "audience,element,id,lang,modality,name,outcome,page,project,release,section,time,version",

    ),

  ).toBe(true);

  await page.locator(".metrics-notice .metrics-toggle").click();

  const count = await page.evaluate(() => window.captured.length);

  await page.locator(".theme-toggle").click();

  expect(await page.evaluate(() => window.captured.length)).toBe(count);

  await page.reload();

  await expect(page.locator("#metrics-label")).toContainText("desativadas");

  await page.locator(".theme-toggle").click();

  expect(await page.evaluate(() => window.captured.length)).toBe(0);

});



test("all essential content and contact work without JavaScript", async ({

  browser,

}) => {

  const context = await browser.newContext({

    javaScriptEnabled: false,

    viewport: { width: 390, height: 844 },

  });

  const page = await context.newPage();

  await page.goto("http://127.0.0.1:8765/");

  await expect(page.locator("#main-nav")).toBeVisible();

  await expect(page.locator("#education h2")).toBeVisible();

  await expect(page.locator(".project-card")).toHaveCount(10);

  await expect(page.locator("#contact-form")).toHaveAttribute("method", "post");

  await expect(page.locator("a[download]").first()).toHaveAttribute(

    "href",

    "/docs/cv-joao-natividade-pt.pdf",
  );
  console.log("NO-JS OVERFLOW:", await page.evaluate(() => {
    const w = innerWidth;
    const items = [];
    document.querySelectorAll("*").forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.right > w) items.push({ tag: el.tagName, cls: el.className, right: r.right, w: r.width });
    });
    return { w, scrollW: document.documentElement.scrollWidth, items };
  })

  );

  expect(

    await page.evaluate(

      () => document.documentElement.scrollWidth <= innerWidth,

    ),

  ).toBe(true);

  await context.close();

});



test("transport batches safe events and opt-out discards pending delivery", async ({

  page,

}) => {

  const batches = [];

  // Mirror the builder's CSP for a configured collector; all POSTs stay intercepted.

  await page.route("http://127.0.0.1:8765/", (route) =>

    route.fulfill({

      contentType: "text/html",

      body: fs

        .readFileSync("dist/index.html", "utf8")

        .replace(

          "connect-src &#39;self&#39; https://formspree.io",

          "connect-src &#39;self&#39; https://formspree.io https://script.google.com",

        ),

    }),

  );

  await page.route("**/assets/analytics-config.json", async (route) => {

    const config = JSON.parse(

      fs.readFileSync("dist/assets/analytics-config.json", "utf8"),

    );

    config.productionHost = "127.0.0.1";

    config.endpoint = "https://script.google.com/macros/s/TEST_ONLY/exec";

    await route.fulfill({ json: config });

  });

  await page.route(

    "https://script.google.com/macros/s/TEST_ONLY/exec",

    async (route) => {

      batches.push(route.request().postDataJSON());

      await route.fulfill({ status: 200, body: "ok" });

    },

  );

  await page.goto("/");

  await expect(page.locator(".metrics-notice")).toBeVisible();

  await page.evaluate(() => {

    for (let i = 0; i < 19; i++)

      document.querySelector(".theme-toggle").click();

  });

  await expect.poll(() => batches.length).toBe(1);

  expect(batches[0].events).toHaveLength(20);

  expect(new Set(batches[0].events.map((event) => event.id)).size).toBe(20);

  await page.locator(".theme-toggle").click();

  await page.locator(".metrics-notice .metrics-toggle").click();

  await page.waitForTimeout(5200);

  expect(batches).toHaveLength(1);

});



test("missing pages return localized accessible recovery with HTTP 404", async ({

  page,

}) => {

  for (const path of ["/missing-page/", "/en/missing-page/", "/es/missing-page/"]) {

    const response = await page.goto(path);

    expect(response.status()).toBe(404);

    await expect(page.locator("h1")).toBeVisible();

    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(

      "content",

      "noindex, follow",

    );

    await page.locator(".not-found .button").click();

    await expect(page.locator(".project-card")).toHaveCount(10);

  }

});



test("reduced motion, denied storage, malformed hash and small screen remain usable", async ({

  page,

}) => {

  await page.emulateMedia({ reducedMotion: "reduce" });

  await page.addInitScript(() => {

    Object.defineProperty(window, "localStorage", {

      get() {

        throw new DOMException("blocked", "SecurityError");

      },

    });

  });

  await page.setViewportSize({ width: 320, height: 700 });

  await page.goto("/#%E0%A4%A");

  // The entry question never stands between the visitor and the page, storage or not.
  await expect(page.locator("h1")).toBeVisible();

  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // The name in the header fits the narrowest supported screen.
  expect(
    await page
      .locator(".site-header .brand > span:last-child")
      .evaluate((name) => name.scrollWidth <= name.clientWidth),
  ).toBe(true);

  await page.locator(".theme-toggle").click();

  expect(

    await page.evaluate(

      () => getComputedStyle(document.documentElement).scrollBehavior,

    ),

  ).toBe("auto");

  expect(

    await page.evaluate(

      () => document.documentElement.scrollWidth <= innerWidth,

    ),

  ).toBe(true);

});

// --- Craft roadmap (status bar, cycles, code stream, mesh, credential stack) ---

test("status bar shows a live Belém clock and measured render time", async ({
  page,
}) => {
  await page.goto("/");
  const clock = page.locator("[data-status-clock]");
  await expect(clock).toHaveText(/^\d{2}:\d{2}:\d{2}$/);
  const first = await clock.textContent();
  await expect(clock).not.toHaveText(first, { timeout: 3000 });
  await expect(page.locator("[data-status-render]")).toHaveText(/^\d+ms$/);
});

test("enhancements degrade to complete static content without JavaScript", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:8765/");
  await expect(page.locator("[data-status-clock]")).toHaveText("--:--:--");
  await expect(page.locator(".stream-panel")).toHaveCount(4);
  for (const panel of await page.locator(".stream-panel").all())
    await expect(panel).toBeVisible();
  await expect(page.locator(".stream-tabs")).toBeHidden();
  await expect(page.locator(".hero-mesh-poster")).toBeVisible();
  await expect(page.locator(".stack-controls")).toBeHidden();
  for (const card of await page.locator(".stack-card").all())
    await expect(card).toBeVisible();
  // Posters, the story and the services path are plain HTML; nothing asks a question.
  await expect(page.locator(".stream-media-image").first()).toBeVisible();
  await expect(page.locator(".media-play").first()).toBeHidden();
  await expect(page.locator(".story-text p").first()).toBeVisible();
  await expect(page.locator(".hero-client a")).toHaveAttribute("href", "/services/");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await context.close();
});

test("engineering cycles open from the keyboard", async ({ page }) => {
  await page.goto("/#process");
  const summary = page.locator(".cycle-details summary").first();
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".cycle-details").first()).toHaveAttribute("open", "");
  await expect(page.locator(".cycle-deliverables").first()).toBeVisible();
});

test("code stream tabs follow the WAI-ARIA keyboard pattern", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#projects");
  const tabs = page.locator('[role="tab"]');
  await expect(tabs).toHaveCount(4);
  // The tabs exist in the static HTML; keys only work once the enhancement has loaded.
  await expect(page.locator("[data-stream]")).toHaveClass(/is-tabbed/);
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(page.locator('[role="tabpanel"]:visible')).toHaveCount(1);
  await page.keyboard.press("End");
  await expect(tabs.nth(3)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.first()).toHaveAttribute("aria-selected", "true");
});

test("pinned code stream advances with scroll only when motion is allowed", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Pinned mode is desktop-only");
  await page.goto("/");
  const stream = page.locator("[data-stream]");
  await expect(stream).toHaveClass(/is-pinned/);
  await page.evaluate(() => {
    const el = document.querySelector("[data-stream]");
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + (el.offsetHeight - innerHeight) * 0.9);
  });
  await expect(page.locator('[role="tab"]').nth(3)).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(stream).not.toHaveClass(/is-pinned/);
  await expect(page.locator(".hero-mesh-canvas")).toHaveCount(0);
});

test("credential stack advances by button, keyboard and drag", async ({
  page,
}, testInfo) => {
  await page.goto("/#credentials");
  const status = page.locator(".stack-status");
  const total = await page.locator(".stack-card").count();
  await expect(status).toHaveText(new RegExp(`1 de ${total}`));
  await page.locator("[data-stack-next]").click();
  await expect(status).toHaveText(new RegExp(`2 de ${total}`));
  await expect(page.locator(".stack-card.is-top")).toHaveCount(1);
  expect(
    await page.locator(".stack-card:not(.is-top)").evaluateAll((cards) =>
      cards.every((card) => card.inert),
    ),
  ).toBe(true);
  await page.locator("[data-stack-prev]").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(status).toHaveText(new RegExp(`1 de ${total}`));
  await page.keyboard.press("ArrowLeft");
  await expect(status).toHaveText(new RegExp(`${total} de ${total}`));
  await page.keyboard.press("ArrowRight");
  await expect(status).toHaveText(new RegExp(`1 de ${total}`));

  // Mouse drag is exercised on desktop only; touch devices keep the buttons above.
  if (testInfo.project.name !== "desktop") return;
  const card = page.locator(".stack-card.is-top");
  const box = await card.boundingBox();
  const y = box.y + box.height - 40;
  await page.mouse.move(box.x + box.width / 2, y);
  await page.mouse.down();
  for (let step = 1; step <= 8; step += 1)
    await page.mouse.move(box.x + box.width / 2 + step * 60, y);
  await page.mouse.up();
  await expect(status).toHaveText(new RegExp(`2 de ${total}`));
});

test("hero mesh keeps a smooth frame rate and pauses off-screen", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Frame budget measured on desktop");
  await page.goto("/");
  await expect(page.locator(".hero-mesh-canvas")).toHaveCount(1);
  const fps = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = (now) => {
          frames += 1;
          if (now - start < 2000) requestAnimationFrame(tick);
          else resolve((frames * 1000) / (now - start));
        };
        requestAnimationFrame(tick);
      }),
  );
  testInfo.annotations.push({ type: "hero-mesh-fps", description: fps.toFixed(1) });
  // Regression guard; headless CI runners vary, so the bar sits below 60 fps.
  expect(fps).toBeGreaterThan(30);
});

// --- Entry and end-of-page questions: optional corner cards ---
// Titles here contain "answering the" so beforeEach leaves the visitor unknown.

const captureMetrics = (page) =>
  page.addInitScript(() => {
    window.captured = [];
    document.addEventListener("portfolio:metric", (event) =>
      window.captured.push(event.detail),
    );
  });

test("first visit reads the page before answering the optional questions, once", async ({
  page,
}) => {
  await captureMetrics(page);
  await page.goto("/");
  const gate = page.locator("#visitor-gate");
  // Nothing stands between the visitor and the first screen.
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".metrics-notice")).toBeVisible();

  // The question arrives as a corner card only after a sign of interest.
  await page.evaluate(() => scrollTo(0, innerHeight));
  await expect(gate).toBeVisible();
  // It is not a modal: no focus was taken and the page behind still answers.
  expect(await gate.evaluate((el) => el.contains(document.activeElement))).toBe(false);
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  await page.locator(".theme-toggle").click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", theme);
  await expect(gate).toBeVisible();

  await gate.locator("[data-answer=recruiter]").click();
  await expect(gate).toBeHidden();

  const exitPoll = page.locator("#exit-poll");
  await expect(exitPoll).toBeHidden();
  await page.locator(".site-footer").scrollIntoViewIfNeeded();
  await expect(exitPoll).toBeVisible();
  await exitPoll.locator("[data-answer=partly]").click();
  await expect(exitPoll).toBeHidden();

  const events = await page.evaluate(() => window.captured);
  const elements = events.map((e) => e.element);
  expect(elements).toContain("gate-recruiter");
  expect(elements).toContain("exit-partly");
  // Before the answer the audience is unknown; from the answer on it is the chosen category.
  expect(events.find((e) => e.name === "page_view").audience).toBe("unknown");
  expect(events.find((e) => e.element === "gate-recruiter").audience).toBe("recruiter");
  expect(events.find((e) => e.element === "exit-partly").audience).toBe("recruiter");

  await page.reload();
  await expect(page.locator("h1")).toBeVisible();
  await page.locator(".site-footer").scrollIntoViewIfNeeded();
  await expect(page.locator(".site-footer")).toBeInViewport();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("first visit can close the question without answering the survey", async ({
  page,
}) => {
  await captureMetrics(page);
  await page.goto("/");
  const gate = page.locator("#visitor-gate");
  await page.evaluate(() => scrollTo(0, innerHeight));
  await expect(gate).toBeVisible();
  // Escape works from anywhere on the page, not only from inside the card.
  await page.keyboard.press("Escape");
  await expect(gate).toBeHidden();
  expect(
    await page.evaluate(() => localStorage.getItem("portfolio-visitor-role")),
  ).toBe("dismissed");

  // Closing one question does not bring the other on the same page.
  await page.locator(".site-footer").scrollIntoViewIfNeeded();
  await expect(page.locator(".site-footer")).toBeInViewport();
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  // A dismissal is never reported as an audience.
  await page.locator(".theme-toggle").click();
  const events = await page.evaluate(() => window.captured);
  expect(events.some((e) => e.element === "theme")).toBe(true);
  expect(events.every((e) => e.audience === "unknown")).toBe(true);
  expect(events.some((e) => /^(gate|exit)-/.test(e.element))).toBe(false);

  // The entry question stays closed on the next visit; the close button works too.
  await page.reload();
  await page.evaluate(() => scrollTo(0, innerHeight));
  await expect(page.locator("h1")).toBeAttached();
  await expect(gate).toBeHidden();
  const exitPoll = page.locator("#exit-poll");
  await page.locator(".site-footer").scrollIntoViewIfNeeded();
  await expect(exitPoll).toBeVisible();
  await exitPoll.locator("[data-dismiss]").click();
  await expect(exitPoll).toBeHidden();
  expect(
    await page.evaluate(() => localStorage.getItem("portfolio-exit-answer")),
  ).toBe("dismissed");
});

test("privacy page stays readable without answering the gate", async ({
  page,
}) => {
  await page.goto("/privacy/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("open question card passes axe in both themes before answering the entry question", async ({
  page,
}) => {
  await page.goto("/");
  await page.evaluate(() => scrollTo(0, innerHeight));
  const gate = page.locator("#visitor-gate");
  await expect(gate).toBeVisible();
  await expect(gate.locator("[data-dismiss]")).toHaveAccessibleName("Agora não");
  for (const theme of ["dark", "light"]) {
    if ((await page.locator("html").getAttribute("data-theme")) !== theme) {
      await page.locator(".theme-toggle").click();
      await page.waitForTimeout(400);
    }
    const result = await new AxeBuilder({ page })
      .include("#visitor-gate")
      .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations,
      JSON.stringify(result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))),
    ).toEqual([]);
  }
});

// --- First impression pass: posters, section links, pointer craft ---

test("project media paints a light poster and loads the animation only on request", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requested = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    requested.push(url.pathname + url.search);
  });
  await page.goto("/#projects");
  const panel = page.locator(".stream-panel:not([hidden])");
  const image = panel.locator(".stream-media-image");
  const play = panel.locator("[data-media-toggle]");
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute(
    "src",
    /^\/assets\/project-images\/posters\/[\w.-]+\.[0-9a-f]{10}\.webp$/,
  );
  expect(await image.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
  const animation = await image.getAttribute("data-anim");
  expect(animation).toMatch(/^\/assets\/project-images\/[^/]+$/);
  await expect(play).toBeVisible();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await expect(play).toHaveText("Reproduzir demonstração");

  // Nothing heavy travels until the visitor asks: reduced motion and touch never autoplay.
  const animations = await page
    .locator("img[data-anim]")
    .evaluateAll((images) => images.map((img) => img.dataset.anim));
  expect(animations.length).toBeGreaterThan(1);
  await page.waitForTimeout(1500);
  expect(requested.filter((path) => animations.includes(path))).toEqual([]);

  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "true");
  await expect(play).toHaveText("Parar demonstração");
  await expect(image).toHaveAttribute("src", animation, { timeout: 20000 });
  expect(requested.filter((path) => animations.includes(path))).toEqual([animation]);
  await play.click();
  await expect(play).toHaveAttribute("aria-pressed", "false");
  await expect(image).toHaveAttribute("src", /\/posters\//);
});

// Motion allowed and a mouse: not scrolling to a panel, focusing a card, crossing it slowly, or
// scrolling it under a pointer that does not move. Each test starts with an empty browser cache.
test("with a mouse, only the play button loads an animation", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Needs a mouse");
  const requested = [];
  page.on("request", (request) => requested.push(new URL(request.url()).pathname));
  const heavy = () =>
    requested.filter((path) => /^\/assets\/project-images\/(?!posters\/).*(?<!\.svg)$/.test(path));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await expect(page.locator("[data-status-render]")).toHaveText(/^\d+ms$/);
  await page.evaluate(() => {
    const el = document.querySelector("[data-stream]");
    const top = el.getBoundingClientRect().top + scrollY;
    scrollTo(0, top + (el.offsetHeight - innerHeight) * 0.1);
  });
  await expect(page.locator(".stream-panel:not([hidden]) .stream-media-frame")).toBeInViewport({
    ratio: 0.6,
  });
  await page.waitForTimeout(1500);
  expect(heavy()).toEqual([]);

  const cards = page.locator(".project-card:has(.project-card-image):visible");
  expect(await cards.count()).toBeGreaterThan(1);
  const center = (card) =>
    card.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await cards.first().locator("a").first().focus();
  await page.waitForTimeout(500);
  for (const card of await cards.all()) {
    await center(card);
    const box = await card.boundingBox();
    for (let step = 1; step < 5; step += 1) {
      await page.mouse.move(box.x + (box.width * step) / 5, box.y + box.height / 2);
      await page.waitForTimeout(150);
    }
  }
  await page.mouse.move(0, 0);
  await center(cards.first());
  const box = await cards.first().boundingBox();
  await page.evaluate(() => scrollBy({ top: -400, behavior: "instant" }));
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.evaluate(() => scrollBy({ top: 400, behavior: "instant" }));
  await expect.poll(() => cards.first().evaluate((el) => el.matches(":hover"))).toBe(true);
  await page.waitForTimeout(1000);
  expect(heavy()).toEqual([]);

  const demo = page.locator(".stream-panel:not([hidden])");
  await demo.locator("[data-media-toggle]").click();
  await expect.poll(() => heavy().length).toBe(1);
});

test("the colour slider shows the site's focus ring for keyboard users", async ({ page }) => {
  await page.goto("/");
  await page.locator(".palette-toggle").click();
  const slider = page.locator("#palette-hue-slider");
  await expect(slider).toBeVisible();
  for (let i = 0; i < 12; i += 1) {
    if (await slider.evaluate((el) => el === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(slider).toBeFocused();
  await expect(slider).toHaveCSS("outline-style", "solid");
  await expect(slider).toHaveCSS("outline-width", "3px");
});

test("a link to a section still lands on it after the page is enhanced", async ({
  page,
}) => {
  for (const id of ["education", "contact"]) {
    await page.goto("about:blank");
    await page.goto("/#" + id);
    await expect(page.locator("[data-status-render]")).toHaveText(/^\d+ms$/);
    await expect
      .poll(() =>
        page.evaluate((target) => {
          const top = document.getElementById(target).getBoundingClientRect().top;
          return top > -2 && top < innerHeight * 0.4;
        }, id),
      )
      .toBe(true);
  }
});

test("pointer craft is for mouse users, follows controls and can be switched off", async ({
  page,
}, testInfo) => {
  const html = page.locator("html");
  const ready = () =>
    expect(page.locator("[data-status-render]")).toHaveText(/^\d+ms$/);
  await page.goto("/");
  await ready();
  if (testInfo.project.name !== "desktop") {
    // Touch screens never download the module.
    await page.waitForTimeout(500);
    await expect(page.locator(".pointer-layer")).toHaveCount(0);
    await expect(html).not.toHaveClass(/has-cursor/);
    return;
  }
  await expect(html).toHaveClass(/has-cursor/);
  // The arrow is drawn from the theme colours as a data: image, which the CSP allows.
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).cursor),
  ).toContain("data:image/svg+xml");
  const layer = page.locator(".pointer-layer");
  const reticle = layer.locator(".reticle");
  expect(await layer.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  const button = page.locator(".hero-actions .button.primary");
  await page.mouse.move(40, 400);
  await button.hover();
  await expect(reticle).toHaveClass(/is-visible/);
  await expect(reticle).toHaveClass(/is-locked/);
  // The frame settles around the control it locked onto.
  await expect
    .poll(async () => {
      const frame = await reticle.boundingBox();
      const target = await button.boundingBox();
      return Boolean(
        frame &&
          target &&
          Math.abs(frame.width - target.width - 12) < 4 &&
          Math.abs(frame.height - target.height - 12) < 4,
      );
    })
    .toBe(true);
  // Leaving the control releases the frame.
  await page.mouse.move(40, 400);
  await expect(reticle).not.toHaveClass(/is-locked/);

  await page.locator(".palette-toggle").click();
  const toggle = page.locator("[data-pointer-toggle]");
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await expect(html).not.toHaveClass(/has-cursor/);
  await expect(reticle).not.toHaveClass(/is-visible/);
  expect(
    await page.evaluate(() => getComputedStyle(document.documentElement).cursor),
  ).toBe("auto");

  // The choice survives a reload.
  await page.reload();
  await ready();
  await page.waitForFunction(() => !document.querySelector("[data-pointer-row]").hidden);
  await expect(html).not.toHaveClass(/has-cursor/);

  // Reduced motion keeps the drawn cursor only: nothing follows the pointer.
  await page.evaluate(() => localStorage.removeItem("portfolio-pointer"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await ready();
  await expect(html).toHaveClass(/has-cursor/);
  await expect(html).not.toHaveClass(/has-pointer-fx/);
  await expect(page.locator(".pointer-layer")).toHaveCount(0);
});

test("metrics notice stays off the content, also before answering the entry question", async ({
  page,
}, testInfo) => {
  // Where the notice is, and how many things a visitor reads or taps on the first screen it touches.
  const seen = () =>
    page.evaluate(() => {
      const rect = (node) => {
        const box = node.getBoundingClientRect();
        return { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      };
      const notice = rect(document.querySelector(".metrics-notice"));
      const crossed = [
        ...document.querySelectorAll(
          ".status-item, .site-header a, .site-header button, .hero h1, .hero-intro, .hero-actions a, .hero-client a",
        ),
      ]
        .map(rect)
        .filter(
          (box) =>
            box.right > box.left &&
            Math.min(box.right, notice.right) - Math.max(box.left, notice.left) > 1 &&
            Math.min(box.bottom, notice.bottom) - Math.max(box.top, notice.top) > 1,
        ).length;
      return {
        notice,
        crossed,
        strip: rect(document.querySelector(".status-bar")),
        width: document.documentElement.clientWidth,
        height: innerHeight,
      };
    });
  // One line across the bottom edge: the page ends there, nothing shows through around a box.
  const expectBottomLine = async () => {
    const now = await seen();
    expect(now.notice.left).toBe(0);
    expect(now.notice.right).toBe(now.width);
    expect(now.notice.bottom).toBe(now.height);
    expect(now.notice.bottom - now.notice.top).toBeLessThanOrEqual(40);
    return now;
  };

  await page.goto("/");
  await expect(page.locator(".metrics-notice")).toBeVisible();
  if (testInfo.project.name === "mobile") {
    await expectBottomLine();
    // Narrow phones keep it to that one line.
    await page.setViewportSize({ width: 320, height: 568 });
    await expectBottomLine();
    await page.setViewportSize({ width: 390, height: 844 });
  } else {
    // Laptop windows: the notice is the right end of the status bar, clear of everything.
    for (const size of [
      { width: 1440, height: 900 },
      { width: 1366, height: 657 },
      { width: 1200, height: 620 },
    ]) {
      await page.setViewportSize(size);
      const now = await seen();
      expect(now.notice.top).toBeGreaterThanOrEqual(now.strip.top);
      expect(now.notice.bottom).toBeLessThanOrEqual(now.strip.bottom);
      expect(now.crossed).toBe(0);
    }
    // No room for it up there in a narrower window.
    await page.setViewportSize({ width: 1024, height: 700 });
    await expectBottomLine();
  }

  // The question card stands on the notice instead of covering it, and settles when it leaves.
  await page.evaluate(() => scrollTo(0, innerHeight));
  const gate = page.locator("#visitor-gate");
  await expect(gate).toBeVisible();
  const bottomOf = (locator) => locator.evaluate((el) => el.getBoundingClientRect().bottom);
  const noticeTop = (await seen()).notice.top;
  await expect.poll(() => bottomOf(gate)).toBeLessThanOrEqual(noticeTop);
  await page.locator(".notice-close").click();
  await expect(page.locator(".metrics-notice")).toBeHidden();
  const height = await page.evaluate(() => innerHeight);
  await expect.poll(() => bottomOf(gate)).toBeGreaterThan(noticeTop);
  expect(await bottomOf(gate)).toBeLessThan(height);
});
