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

  // Without storage the entry question still has to be answered on each page.
  await page.locator("#visitor-gate [data-answer=explorer]").click();

  await expect(page.locator("h1")).toBeVisible();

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

// --- Entry gate and end-of-page question ---

test("first visit must answer the entry and exit questions, once", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.captured = [];
    document.addEventListener("portfolio:metric", (event) =>
      window.captured.push(event.detail),
    );
  });
  await page.goto("/");
  const gate = page.locator("#visitor-gate");
  await expect(gate).toBeVisible();
  // Escape does not dismiss the question.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(gate).toBeVisible();
  await expect(page.locator(".metrics-notice")).toBeVisible();
  await gate.locator("[data-answer=recruiter]").click();
  await expect(gate).toBeHidden();
  await expect(page.locator("h1")).toBeVisible();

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
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("privacy page stays readable without answering the gate", async ({
  page,
}) => {
  await page.goto("/privacy/");
  await expect(page.locator("h1")).toBeVisible();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});
