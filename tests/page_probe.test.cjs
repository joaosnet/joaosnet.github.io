"use strict";
// Guardrails of the page probe (scripts/page_probe.cjs): what it serves and what it refuses.
// No browser here: the server and the argument checks are tested on their own.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { cleanSitePath, parseAction, createSite } = require("../scripts/page_probe.cjs");

function siteFolder() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "probe-site-"));
  fs.writeFileSync(path.join(root, "index.html"), "<!doctype html><title>home</title>");
  fs.writeFileSync(path.join(root, "404.html"), "<!doctype html><title>missing</title>");
  fs.mkdirSync(path.join(root, "en"));
  fs.writeFileSync(path.join(root, "en", "index.html"), "<!doctype html><title>english</title>");
  fs.mkdirSync(path.join(root, "assets"));
  fs.writeFileSync(path.join(root, "assets", "app.js"), "console.log(1);");
  // Things a static folder may hold and a page must never be able to read.
  fs.writeFileSync(path.join(root, ".env"), "TOKEN=secret");
  fs.mkdirSync(path.join(root, ".git"));
  fs.writeFileSync(path.join(root, ".git", "config"), "[core]");
  return root;
}

/** One raw request, so the target is sent exactly as written (a proxy-style absolute URL too). */
function ask(origin, target, method = "GET") {
  const { hostname, port } = new URL(origin);
  return new Promise((resolve, reject) => {
    const request = http.request({ hostname, port, method, path: target, agent: false }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk) => (body += chunk));
      response.on("end", () => resolve({ status: response.statusCode, headers: response.headers, body }));
    });
    request.on("error", reject);
    request.end();
  });
}

test("page addresses stay inside the site", () => {
  for (const good of ["/", "/en/", "/projects/dmovel/", "/services/?from=hero#rates", "/a_b-c.d/~x"])
    assert.equal(cleanSitePath(good), good);
  for (const bad of [
    "", "en/", "//evil.example/", "http://evil.example/", "/../secret", "/a/../../secret", "/.git/config", "/.env",
    "/%2e%2e/secret", "/%2Egit/config", "/a\\b", "/a b", "/%00", "/%zz", "/" + "a".repeat(300), null, 7,
  ])
    assert.throws(() => cleanSitePath(bad), /path must be a path inside the site/, String(bad));
});

test("actions are a short fixed vocabulary", () => {
  assert.deepEqual(parseAction("click:#visitor-gate [data-dismiss]"),
                   { kind: "click", value: "#visitor-gate [data-dismiss]", text: "click:#visitor-gate [data-dismiss]" });
  assert.equal(parseAction("hover:.project-card").kind, "hover");
  assert.equal(parseAction("key:Escape").value, "Escape");
  assert.equal(parseAction("key:Shift+Tab").value, "Shift+Tab");
  assert.equal(parseAction("wait:1500").value, "1500");
  for (const bad of ["", "click:", "eval:alert(1)", "goto:https://evil.example", "key:Escape;rm", "key:" + "a".repeat(31),
                     "wait:soon", "wait:99999", "click:a\nb", "click:" + "a".repeat(201)])
    assert.throws(() => parseAction(bad), /action|invalid key|wait takes/, JSON.stringify(bad));
});

test("the probe serves the folder and nothing else", async (t) => {
  const root = siteFolder();
  const site = createSite(root, "");
  const origin = await site.listen();
  t.after(async () => {
    await site.close();
    fs.rmSync(root, { recursive: true, force: true });
  });

  const home = await ask(origin, "/");
  assert.equal(home.status, 200);
  assert.match(home.headers["content-type"], /text\/html/);
  assert.equal(home.headers["cache-control"], "no-store");
  assert.match(home.body, /home/);
  assert.equal((await ask(origin, "/assets/app.js")).status, 200);
  assert.equal((await ask(origin, "/en/")).status, 200);

  const folder = await ask(origin, "/en");
  assert.equal(folder.status, 301);
  assert.equal(folder.headers.location, "/en/");

  // Dot-paths, traversal and unknown files end in the site's own 404 page, never in a file.
  for (const target of ["/.env", "/.git/config", "/%2Eenv", "/en/../.env", "/..%2F..%2Fetc/passwd", "/nothing.html"]) {
    const answer = await ask(origin, target);
    assert.equal(answer.status, 404, target);
    assert.doesNotMatch(answer.body, /secret|\[core\]/, target);
  }

  // Read-only: nothing a page sends can change anything.
  assert.equal((await ask(origin, "/", "POST")).status, 405);
  assert.equal((await ask(origin, "/index.html", "DELETE")).status, 405);

  // The browser uses this server as its proxy; a request for any other origin stops here.
  const outside = await ask(origin, "http://collector.example.test/exec?x=1");
  assert.equal(outside.status, 403);
  assert.ok(site.blocked.has("collector.example.test"));
  const neighbour = await ask(origin, "http://127.0.0.1:9/admin");
  assert.equal(neighbour.status, 403);

  assert.deepEqual(site.log.filter((entry) => entry.status === 200).map((entry) => entry.path),
                   ["/", "/assets/app.js", "/en/"]);
});

test("a project page is served under its repository name, like GitHub Pages", async (t) => {
  const root = siteFolder();
  const site = createSite(root, "my-project");
  const origin = await site.listen();
  t.after(async () => {
    await site.close();
    fs.rmSync(root, { recursive: true, force: true });
  });
  assert.equal((await ask(origin, "/my-project/")).status, 200);
  assert.equal((await ask(origin, "/my-project/assets/app.js")).status, 200);
  assert.equal((await ask(origin, "/")).status, 404);
  assert.equal((await ask(origin, "/my-project-other/")).status, 404);
  assert.equal((await ask(origin, "/my-project/.env")).status, 404);
});
